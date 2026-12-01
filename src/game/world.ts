// The game: loop, player, camera, rooms, interactions, glitch combat, scripted spooks, saving.
import * as THREE from 'three';
import { shared, MOODS, MAX_LIGHTS, glow, mat, disposeOwned } from './ps1.ts';
import { buildRoom, type Built, type Light } from './props.ts';
import { roomById, INTRO, TROPHY_WAVES, type Link, type Room, type Thing } from './rooms.ts';
import { TALK, ENDINGS, MISSING, MISSING_BELOW, stashed, type EndingId } from './story.ts';
import { makeGlitch } from './characters.ts';
import { SpriteActor, frameCount, has, duration } from './sprite.ts';
import { staticTex } from './textures.ts';
import { Input } from './input.ts';
import { ambience, sfx, setTension } from './audio.ts';
import { evidence, badges, items, byId } from '../data.ts';
import { SAVE_KEY, type SaveState } from './save.ts';

export type { SaveState };

export type UI = {
  /** Show lines; with `choices`, end on a choice and pass the chosen id to `done`. */
  say(lines: string[], done: (choice?: string) => void, choices?: { id: string; label: string }[]): void;
  toast(text: string): void;
  room(name: string, time: string): void;
  prompt(text: string | null): void;
  progress(s: SaveState): void;
  fx(kind: 'flash' | 'hit' | 'fade-out' | 'fade-in' | 'bars-on' | 'bars-off' | 'npm'): void;
  ending(id: EndingId): void;
  fps(n: number): void;
};
export type Opts = { reduceFlash: boolean; debug: boolean };

// Four kinds of glitch, painted and animated with agent-sprite-forge; the old shard mesh is the fallback.
type Kind = { sheet: string; height: number; y: number; bob: number; speed: number; hp: number; ground: boolean };
const KINDS: Record<string, Kind> = {
  wraith: { sheet: 'wraith-idle', height: 2.0, y: 0.1, bob: 0.12, speed: 1.15, hp: 4, ground: false },
  crawler: { sheet: 'crawler-walk', height: 0.8, y: 0, bob: 0, speed: 1.0, hp: 2, ground: true },
  hound: { sheet: 'hound-run', height: 1.1, y: 0, bob: 0, speed: 2.2, hp: 2, ground: true },
  moth: { sheet: 'moth-idle', height: 1.3, y: 0.95, bob: 0.35, speed: 1.6, hp: 3, ground: false },
  stalker: { sheet: 'stalker-walk', height: 2.3, y: 0, bob: 0, speed: 0.75, hp: 7, ground: false },
};
const KIND_OF: Record<string, string> = {
  NullPointer: 'wraith', Deadlock: 'wraith', Heisenbug: 'moth', UndefinedBehavior: 'stalker', Broadcaster: 'stalker',
  SegFault: 'crawler', MemoryLeak: 'crawler', MergeConflict: 'crawler',
  RaceCondition: 'hound', OffByOne: 'hound', FlakyTest: 'moth',
};
type Glitch = { obj: THREE.Object3D; actor?: SpriteActor; mesh?: ReturnType<typeof makeGlitch>; kind: Kind; x: number; hp: number; name: string; key?: string; wave?: string; born: number; hitT: number; seed: number; atk: number };
/** Things you reach out and touch (the interact animation plays first); doors and people are immediate. */
const REACH = new Set(['evidence', 'item', 'note', 'record', 'trophy']);
const LORE_TOTAL = Object.values(roomById).reduce((n, r) => n + r.things.filter((t) => t.kind === 'note' && t.id && !t.silent).length, 0);
type Anim = (dt: number) => boolean | void;

// The walk clip covers STRIDE metres per cycle; frames advance by distance so feet never slide.
const SPEED = 2.4, RUN = 4.0, NEAR = 0.85, STRIDE = 1.7, STRIDE_RUN = 2.8;

export class Game {
  input = new Input();
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(40, 1, 0.1, 160);
  private player = new SpriteActor('investigator-idle');
  private cone: THREE.Mesh;
  private rain: THREE.LineSegments;
  private room!: Room;
  private built!: Built;
  private glitches: Glitch[] = [];
  private waves = new Map<string, { left: number; done: () => void }>();
  private anims: Anim[] = [];
  private bursts: { pts: THREE.Points; vel: Float32Array; life: number }[] = [];
  private staticScreen = staticTex();
  private staticMat = mat({ map: this.staticScreen.tex, worldUV: false, emissive: 1.2, unique: true });
  private have: Set<string>;
  private flags: Set<string>;
  private fixed: number;
  private px = 2.5; private vx = 0; private knock = 0; private facing = 1;
  private phase = 0; private stepT = 0; private stun = 0; private flashCd = 0; private flashT = 0; private useCd = 0; private idleT = 0; private talking = ''; private playTime = 0; private hurtAt: number[] = []; private scareT = 30; private beatT = 0;
  /** The one-shot the investigator is playing (jump, aim, interact, hurt); `lock` stops walking. */
  private act: { name: string; t: number; lock: boolean } | null = null;
  private camX = 0; private t = 0; private last = 0; private raf = 0;
  private frozen = false; private moving = false; private disposed = false; paused = false;
  // ending cutscenes: input off, the detective is walked (or hidden) by the scene
  private cutscene = false; private walkTo: { x: number; done: () => void } | null = null; private hidePlayer = false;
  private promptText: string | null = null;
  private lowH = 240; private size = { w: 1, h: 1 };
  private perf = { frames: 0, time: 0 };
  private detach: () => void;

  constructor(canvas: HTMLCanvasElement, private ui: UI, save: SaveState | null, private opts: Opts) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(1);
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;

    this.scene.add(this.player.mesh);
    this.cone = new THREE.Mesh(new THREE.ConeGeometry(1.6, 7, 12, 1, true), glow('#ffe9b0', 0.1, true));
    this.scene.add(this.cone);

    const N = 280, pos = new Float32Array(N * 6);
    for (let i = 0; i < N; i++) { pos[i * 6] = pos[i * 6 + 3] = Math.random() * 24 - 12; pos[i * 6 + 1] = Math.random() * 8; pos[i * 6 + 2] = pos[i * 6 + 5] = Math.random() * 7 - 3; }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.rain = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0x8fa3c0, transparent: true, opacity: 0.45 }));
    this.rain.frustumCulled = false;
    this.scene.add(this.rain);

    const q = new URLSearchParams(location.search);
    const s = save ?? { room: 'station', x: 2.5, have: [], flags: [], fixed: 0 };
    this.have = new Set(s.have);
    this.flags = new Set(s.flags);
    this.fixed = s.fixed;
    this.playTime = s.time ?? 0;
    if (opts.debug) q.get('give')?.split(',').forEach((g) => this.have.add(g));
    const room = opts.debug && q.get('room') && roomById[q.get('room')!] ? q.get('room')! : s.room;
    this.load(room, opts.debug && q.get('x') ? Number(q.get('x')) : s.x);
    this.camX = this.px;
    if (!save && !opts.debug) this.say(INTRO, () => this.flags.add('intro'));
    if (opts.debug) Object.assign(window, { __game: this });
    this.detach = this.input.attach();   // last: a throw above must not leave a window key listener behind
  }

  start() {
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.glitches.forEach((g) => this.dropGlitch(g));
    this.detach();
    this.built?.dispose();
    this.renderer.dispose();
  }

  setOpts(o: Partial<Opts>) { Object.assign(this.opts, o); }

  resize(w: number, h: number) {
    this.size = { w, h };
    const aspect = Math.max(0.5, w / Math.max(1, h));
    const lowW = Math.round(this.lowH * aspect);
    this.renderer.setSize(lowW, this.lowH, false);
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    shared.uSnap.value.set(lowW / 3, this.lowH / 3);
  }

  state(): SaveState {
    return { room: this.room.id, x: Math.round(this.px * 10) / 10, have: [...this.have], flags: [...this.flags], fixed: this.fixed, time: Math.round(this.playTime) };
  }

  private save() {
    const s = this.state();
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch { /* private mode: progress lives in memory only */ }
    this.ui.progress(s);
  }

  private say(lines: string[], done?: (choice?: string) => void, choices?: { id: string; label: string }[]) {
    this.frozen = true;
    this.ui.prompt(null); this.promptText = null;
    this.ui.say(lines, (choice) => {
      this.frozen = false;
      this.useCd = 0.6;   // mashing through a dialog must not reopen it
      this.input.clear();
      done?.(choice);
    }, choices);
  }

  /** RE-style condition for the status screen: recent hits make the ECG line go yellow, then red. */
  status(): 'FINE' | 'CAUTION' | 'DANGER' {
    const recent = this.hurtAt.filter((t) => this.t - t < 20).length;
    return recent >= 3 ? 'DANGER' : recent >= 1 ? 'CAUTION' : 'FINE';
  }

  private get evidenceCount() { return evidence.filter((e) => this.have.has(e.id)).length; }
  /** Reach the roof with too little evidence and he is not there. */
  private get missing() { return this.room.id === 'rooftop' && this.evidenceCount < MISSING_BELOW; }

  // ───────────────────────── endings: a short scene where you are, an epilogue somewhere else, then the results card
  private walk(x: number) { return new Promise<void>((done) => { this.walkTo = { x, done }; }); }
  private wait(s: number) { return new Promise<void>((done) => this.after(s, done)); }
  private line(lines: string[]) { return lines.length ? new Promise<void>((done) => this.say(lines, () => done())) : Promise.resolve(); }
  private cutTo(room: string, x: number, place?: string, time?: string) {
    return new Promise<void>((done) => {
      this.ui.fx('fade-out');
      setTimeout(() => {
        if (this.disposed) return;
        this.load(room, x, true);
        this.camX = this.px;
        if (place) this.ui.room(place, time ?? '');
        this.ui.fx('fade-in');
        done();
      }, 900);
    });
  }
  /** Tribeni after the rain: the night room re-lit as a pale, foggy morning. */
  private morning() {
    shared.uAmbient.value.setHex(0x8d929c); shared.uSky.value.setHex(0xc9ccd2); shared.uGround.value.setHex(0x58534c);
    shared.uFogColor.value.setHex(0xa9afb7); shared.uFogDensity.value = 0.045;
    this.scene.background = new THREE.Color(0xa9afb7);
    this.rain.visible = false;
    ambience('dawn');
  }
  /** A painted extra for a scene (someone sitting, a bench); it leaves with the room. */
  private extra(sheet: string, x: number, z: number, facing = 1) {
    if (!has(sheet)) return;
    const a = new SpriteActor(sheet, 0.25);
    a.mesh.position.set(x, 0, z);
    a.setFacing(facing);
    this.built.group.add(a.mesh);
    this.anims.push(() => { a.playAt(sheet, this.t + x); return false; });
  }

  private async finish(id: EndingId) {
    const e = ENDINGS[id];
    this.cutscene = true; this.talking = '';
    this.ui.prompt(null); this.promptText = null;
    this.ui.fx('bars-on');
    const him = this.built.rigs.find((r) => r.id === 'swapnanil');
    const beside = (him?.x ?? 17.75) - 1.05;
    const reach = async () => { if (this.oneShot('interact', true)) await this.wait(0.6); };
    const leave = async () => { await this.walk(2.2); sfx.door(); };

    if (id === 'home') {
      await this.line(e.beats[0]);
      await leave();
      await this.cutTo('station', 20, 'TRIBENI STATION', '5:08 AM');
      const tr = this.built.named.train;
      if (tr) { tr.visible = true; this.light('train').forEach((l) => (l.on = true)); }
      await this.walk(9);   // the first coach's door
      await reach();
      sfx.door(); this.hidePlayer = true;
      await this.wait(1.2);
      this.script('trainLeaves', true);
      await this.wait(4.5);
      await this.line(e.beats[1]);
      await this.cutTo('office3', 12, e.epilogue.place, e.epilogue.time);
      this.extra('sofa', 12, -1.6); this.extra('swapnanil-idle', 12, -1.42);
      ambience('dawn');
    } else if (id === 'merge') {
      await this.walk(beside); this.facing = 1;
      await this.line(e.beats[0]);
      sfx.musicbox();
      const amb = shared.uAmbient.value, warm = new THREE.Color(0xfff0dc);
      this.anims.push((dt) => { amb.lerp(warm, Math.min(1, dt * 0.5)); return false; });
      for (let i = 0; i < 9; i++) { this.hidePlayer = !this.hidePlayer; await this.wait(0.45 - i * 0.04); }   // he flickers out
      this.hidePlayer = true;
      await this.wait(1.6);
      await this.line(e.beats[1]);
      await this.cutTo('cafe', 6, e.epilogue.place, e.epilogue.time);
      this.extra('bench', 5, -1.15); this.extra('swapnanil-idle', 5, -1.03, -1);
      const lamp = this.light('heedLamp');
      lamp.forEach((l) => (l.on = false));
      await this.wait(1);
      await this.line(e.epilogue.lines.slice(0, -1));
      lamp.forEach((l) => (l.on = true)); sfx.click();
      await this.wait(0.8);
      await this.line(e.epilogue.lines.slice(-1));
      return this.closeEnding(id);
    } else if (id === 'missing') {
      await this.walk(16.4);
      await reach();
      await this.line(MISSING);
      await this.wait(0.6);
      await leave();
      await this.cutTo('street', 11, e.epilogue.place, e.epilogue.time);
      this.morning();
      this.extra('bench', 12.2, -1.15);
    } else if (id === 'chai') {
      await this.walk(beside); this.facing = 1;
      await reach(); sfx.pickup();
      await this.line(e.beats[0]);
      this.ui.fx('npm');
      await this.wait(5.6);
      await this.line(e.beats[1]);
      await this.cutTo('street', 11, e.epilogue.place, e.epilogue.time);
      this.morning();
      this.extra('bench', 12.2, -1.15); this.extra('swapnanil-idle', 12.2, -1.03, 1);
    } else if (id === 'step') {
      if (!this.have.has('photo')) this.have.add('photo');   // the cheat brings the photo with it
      await this.walk(beside); this.facing = 1;
      await reach();
      await this.line(e.beats[0]);
      await this.line(e.beats[1]);
      await leave();
      await this.cutTo('ghat', 11, e.epilogue.place, e.epilogue.time);
      this.morning();
      this.extra('swapnanil-idle', 10.45, -1.03, -1);   // on her bench, turned towards her
    }
    this.hidePlayer = true;
    await this.wait(1.2);
    await this.line(e.epilogue.lines);
    return this.closeEnding(id);
  }

  private async closeEnding(id: EndingId) {
    await this.wait(0.8);
    this.ui.fx('bars-off');
    this.cutscene = false; this.hidePlayer = false;
    this.flags.add('ending'); this.flags.add(`ending:${id}`);
    try {
      const seen = new Set<string>(JSON.parse(localStorage.getItem('kuasha.endings') ?? '[]'));
      seen.add(id);
      localStorage.setItem('kuasha.endings', JSON.stringify([...seen]));
    } catch { /* storage blocked: the ending still plays */ }
    this.save();
    this.ui.ending(id);
  }

  private after(sec: number, fn: () => void) {
    let left = sec;
    this.anims.push((dt) => { left -= dt; if (left <= 0) { fn(); return true; } });
  }

  private get flashlightOn() { return this.have.has('flashlight') && this.room.flashlight !== false && !this.hidePlayer; }   // no beam from a detective who has left the scene

  // ───────────────────────── rooms
  private load(id: string, x: number, quiet = false) {
    if (this.built) { this.scene.remove(this.built.group); this.built.dispose(); }
    for (const g of this.glitches) this.dropGlitch(g);
    this.glitches = []; this.anims = []; this.waves.clear();
    this.room = roomById[id];
    this.built = buildRoom(this.room);
    this.scene.add(this.built.group);
    const m = MOODS[this.room.mood];
    shared.uAmbient.value.setHex(m.ambient);
    shared.uSky.value.setHex(m.sky);
    shared.uGround.value.setHex(m.ground);
    shared.uFogColor.value.setHex(m.fog);
    shared.uFogDensity.value = m.density;
    this.scene.background = new THREE.Color(m.fog);
    this.rain.visible = !!this.room.rain;
    this.px = Math.min(Math.max(x, 0.6), this.room.width - 0.6);
    this.vx = this.knock = 0;
    this.room.glitches?.forEach((g, i) => {
      const key = `g:${id}:${i}`;
      if (!this.flags.has(key)) this.spawn(g.x, g.name, { key, born: 1 });
    });
    this.applyState();
    if (id === 'station' && this.flags.has('trainLeaves') && this.built.named.train) {
      this.built.named.train.visible = false;
      this.light('train').forEach((l) => (l.on = false));
    }
    ambience(this.room.ambience);
    if (id === 'ghat' && !this.cutscene && !this.flags.has('seen:ghat')) this.ui.toast('SECRET LOCATION FOUND');
    this.flags.add(`seen:${id}`);   // the map remembers where you have been
    if (!quiet) this.ui.room(this.room.name, this.room.time);
    this.save();
  }

  /** Make the world reflect what the player already has. */
  private applyState() {
    if (this.missing) for (const r of this.built.rigs) if (r.id === 'swapnanil') { if (r.actor) r.actor.mesh.visible = false; if (r.rig) r.rig.root.visible = false; }
    const n = this.built.named;
    for (const [id, mk] of Object.entries(this.built.markers)) {
      mk.visible = !this.have.has(id);
      this.light(`clue:${id}`).forEach((l) => (l.on = !this.have.has(id)));
    }
    this.light('heedLamp').forEach((l) => (l.on = this.have.has('heed')));
    if (n.fogDoor) { n.fogDoor.visible = this.have.has('skills'); this.light('fogDoor').forEach((l) => (l.on = this.have.has('skills'))); }
    if (n.fuse && this.have.has('fuse')) { n.fuse.visible = false; this.light('fuse').forEach((l) => (l.on = false)); }
    for (const b of badges) if (n[`trophy_${b.id}`]) n[`trophy_${b.id}`].visible = !this.have.has(b.id);
  }

  private light(tag: string) { return this.built.lights.filter((l) => l.tag === tag); }

  private transition(to: string, x: number) {
    if (this.moving) return;
    this.moving = true;
    this.ui.prompt(null); this.promptText = null;
    sfx.door();
    this.ui.fx('fade-out');
    setTimeout(() => {
      if (this.disposed) return;
      this.load(to, x);
      this.camX = this.px;
      this.ui.fx('fade-in');
      setTimeout(() => { this.moving = false; this.input.clear(); }, 220);
    }, 330);
  }

  private tryLink(l: Link, side: -1 | 1) {
    if (l.requires && !this.have.has(l.requires)) {
      this.px = side < 0 ? 1.2 : this.room.width - 1.2;
      this.vx = 0;
      this.say(l.locked ?? ['The way is blocked.']);
    } else this.transition(l.to, l.x);
  }

  // ───────────────────────── interactions
  private nearest(): Thing | null {
    let best: Thing | null = null, bd = NEAR;
    for (const t of this.room.things) {
      if (t.kind === 'item' && this.have.has(t.id)) continue;
      if (t.kind === 'door' && t.to === 'rooftop' && !this.have.has('skills')) continue;
      if (t.kind === 'door' && t.hidden && t.requires && !this.have.has(t.requires)) continue;   // secret: not even a prompt
      const d = Math.abs(t.x - this.px);
      if (d < bd) { bd = d; best = t; }
    }
    return best;
  }

  private collect(id: string, toast: string) {
    if (this.have.has(id)) return;
    this.have.add(id);
    const mk = this.built.markers[id];
    if (mk) mk.visible = false;
    this.light(`clue:${id}`).forEach((l) => (l.on = false));
    sfx.pickup();
    this.ui.toast(toast);
    this.save();
  }

  private interact(t: Thing) {
    switch (t.kind) {
      case 'door':
        if (t.requires && !this.have.has(t.requires)) this.say(t.locked ?? ['Locked.']);
        else this.transition(t.to, t.tx);
        break;
      case 'note':
        this.say(t.lines, () => {
          if (t.id && t.silent) { this.have.add(`lore:${t.id}`); this.save(); }   // a secret: no toast, not counted as lore
          else if (t.id && !this.have.has(`lore:${t.id}`)) {
            const n = [...this.have].filter((h) => h.startsWith('lore:')).length + 1 - (this.have.has('lore:tuition') ? 1 : 0);   // ponytail: the one silent note, by id
            this.collect(`lore:${t.id}`, `NOTE ${n}/${LORE_TOTAL} · FILED UNDER LORE`);
          }
        });
        break;
      case 'evidence': {
        const e = byId[t.id];
        if (this.have.has(t.id)) { this.say([`${e.title}. Already in the Case File.`]); break; }
        if (t.id === 'heed') { this.light('heedLamp').forEach((l) => (l.on = true)); sfx.click(); }
        this.say([...t.lines, `${e.title} (${e.stack}). ${e.text}`], () => {
          const n = evidence.filter((v) => this.have.has(v.id)).length + 1;
          this.collect(t.id, `EVIDENCE ${n}/${evidence.length} · ${e.title}`);
        });
        break;
      }
      case 'record':
        this.say(t.lines, () => {
          const first = !this.have.has(t.id);
          this.collect(t.id, 'CASE FILE UPDATED');
          if (first && t.id === 'skills') this.revealFogDoor();
        });
        break;
      case 'item':
        if (t.id === 'flashlight') sfx.click();
        this.say(t.lines, () => {
          this.collect(t.id, `GOT · ${items[t.id].toUpperCase()}`);
          if (t.id === 'fuse' && this.built.named.fuse) { this.built.named.fuse.visible = false; this.light('fuse').forEach((l) => (l.on = false)); }
          if (t.wave) {
            if (this.room.id === 'cafe') this.script('crtStatic', true);
            this.startWave(`item:${t.id}`, t.wave, () => this.ui.toast('THE STATIC SETTLES'));
          }
        });
        break;
      case 'npc': {
        // four rounds, each said once, in order; then their closing line forever
        const talk = TALK[t.npc];
        const round = [...this.flags].filter((f) => f.startsWith(`talk:${t.npc}:`)).length;
        const fresh = round < talk.rounds.length;
        this.talking = t.npc === 'chai' ? 'chai-seller' : t.npc;
        this.say(fresh ? talk.rounds[round] : talk.after, () => {
          this.talking = '';
          if (fresh) {
            this.flags.add(`talk:${t.npc}:${round + 1}`);
            const g = talk.gives?.[round + 1];
            if (g && !this.have.has(g)) this.collect(g, `GOT · ${items[g].toUpperCase()}`);
          }
          this.save();
        });
        break;
      }
      case 'trophy': {
        const b = badges.find((v) => v.id === t.id)!;
        if (this.have.has(b.id)) { this.say([`${b.title} · ${b.result}. Already in the file.`]); break; }
        if (this.waves.has(`trophy:${b.id}`)) break;
        if (!this.have.has('flashlight')) { this.say(['The trophy is freezing cold. You get the feeling the seats are watching you.', 'Better come back with a light.']); break; }
        this.say(['The trophy is freezing cold.', 'Behind you, a seat creaks. Then another one.'], () => {
          sfx.stinger();
          this.startWave(`trophy:${b.id}`, TROPHY_WAVES[b.id] ?? ['MergeConflict', 'FlakyTest'], () => {
            const p = b.project ? byId[b.project] : null;
            this.say([
              `The static clears. The trophy is warm in your hands.`,
              `${b.title} · ${b.result}`,
              `${b.where} · ${b.when}. ${b.note}`,
              ...(p ? [`Evidence: ${p.title} (${p.stack}). ${p.text}`] : []),
            ], () => {
              this.have.add(b.id);
              if (p) this.have.add(p.id);
              this.applyState();
              sfx.pickup();
              this.ui.toast(`TROPHY · ${b.title.toUpperCase()}`);
              this.save();
            });
          });
        });
        break;
      }
      case 'ending': {
        if (this.missing) { void this.finish('missing'); break; }
        const choices = [
          { id: 'merge', label: 'Stay with him' },
          { id: 'home', label: 'Go back to the station' },
          ...(this.have.has('chai') ? [{ id: 'chai', label: 'Give him the lemon tea' }] : []),
          ...(stashed() ? [{ id: 'step', label: 'Show him the photo' }] : []),   // the stashed ending: developer cheat only
        ];
        this.talking = 'swapnanil';
        this.say(t.lines, (choice) => { this.talking = ''; void this.finish((choice ?? 'merge') as EndingId); }, choices);
        break;
      }
    }
  }

  private revealFogDoor() {
    const d = this.built.named.fogDoor;
    if (!d) return;
    sfx.stinger();
    d.visible = true;
    d.scale.set(1, 0.01, 1);
    this.light('fogDoor').forEach((l) => (l.on = true));
    this.anims.push((dt) => { d.scale.y = Math.min(1, d.scale.y + dt * 0.7); return d.scale.y >= 1; });
  }

  // ───────────────────────── glitches
  private spawn(x: number, name: string, o: { key?: string; wave?: string; born?: number } = {}) {
    const kind = KINDS[KIND_OF[name] ?? 'wraith'];
    const g: Glitch = { obj: new THREE.Group(), kind, x, hp: kind.hp, name, key: o.key, wave: o.wave, born: o.born ?? 0, hitT: 0, seed: Math.random() * 10, atk: -1 };
    if (has(kind.sheet)) {
      g.actor = new SpriteActor(kind.sheet, 0.18);
      g.obj = g.actor.mesh;
    } else {
      g.mesh = makeGlitch();
      g.obj = g.mesh.group;
    }
    this.scene.add(g.obj);
    this.glitches.push(g);
  }

  private startWave(id: string, names: string[], done: () => void) {
    this.waves.set(id, { left: names.length, done });
    sfx.static(0.8);
    names.forEach((n, i) => {
      const x = Math.min(this.room.width - 0.8, Math.max(0.8, this.px - this.facing * (3.6 + i * 2.4)));
      this.after(i * 0.5, () => this.spawn(x, n, { wave: id }));
    });
  }

  private dropGlitch(g: Glitch) {
    this.scene.remove(g.obj);
    g.obj.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); disposeOwned(o.material); } });
  }

  private kill(g: Glitch) {
    this.dropGlitch(g);
    this.glitches = this.glitches.filter((v) => v !== g);
    this.burst(g.x, g.obj.position.y + g.kind.height * 0.5);
    sfx.glitchDie();
    this.ui.toast(g.name === 'SegFault' && this.room.id === 'rust' ? 'SEGFAULT FIXED (IN RUST? IT WAS LOST)' : `${g.name.toUpperCase()} FIXED`);
    this.fixed++;
    if (g.key) this.flags.add(g.key);
    if (g.wave) {
      const w = this.waves.get(g.wave);
      if (w && --w.left === 0) { this.waves.delete(g.wave); this.after(0.5, w.done); }
    }
    this.save();
  }

  private burst(x: number, y: number) {
    const n = 40, pos = new Float32Array(n * 3), vel = new Float32Array(n * 3), col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos.set([x, y, 0.1], i * 3);
      vel.set([(Math.random() - 0.5) * 5, Math.random() * 4, (Math.random() - 0.5) * 2], i * 3);
      const red = Math.random() < 0.35;
      col.set(red ? [1, 0.15, 0.2] : [0.85, 0.85, 0.85], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 2, sizeAttenuation: false, vertexColors: true }));
    this.scene.add(pts);
    this.bursts.push({ pts, vel, life: 0.9 });
  }

  private doFlash() {
    if (!this.flashlightOn || this.flashCd > 0 || this.act?.lock) return;
    this.flashCd = 0.75;
    // raise the light, then fire on the thrust (the aim clip's hit frame is ~40% in)
    const fire = () => {
      this.flashT = 0.2;
      sfx.flash();
      for (const g of [...this.glitches]) {
        const dx = g.x - this.px;
        if (dx * this.facing > -0.3 && Math.abs(dx) < 6.5 && g.born > 0.4) {
          g.hp--; g.hitT = 0.12; g.x += this.facing * 0.9;
          sfx.glitchHurt();
          if (g.hp <= 0) this.kill(g);
        }
      }
    };
    if (this.oneShot('aim', true)) this.after(duration('investigator-aim') * 0.4, fire); else fire();
  }

  private oneShot(name: string, lock: boolean) {
    if (!has(`investigator-${name}`)) return false;
    this.act = { name, t: 0, lock };
    return true;
  }

  /** Mid-jump the feet are off the ground: low glitches pass underneath. */
  private get airborne() {
    if (this.act?.name !== 'jump') return false;
    const d = duration('investigator-jump');
    return this.act.t > d * 0.22 && this.act.t < d * 0.78;
  }

  private updateGlitches(dt: number) {
    const W = this.room.width;
    for (const g of this.glitches) {
      g.born = Math.min(1, g.born + dt / 0.7);
      g.hitT -= dt;
      const k = g.kind, dx = this.px - g.x, dist = Math.abs(dx);
      const inBeam = this.flashlightOn && (g.x - this.px) * this.facing > 0 && dist < 7;
      const speed = dist < 10 && g.born >= 1 ? (inBeam ? k.speed * 0.35 : k.speed) : 0;
      if (dist > 0.3) g.x += Math.sign(dx) * speed * dt;
      g.x = Math.min(W - 0.6, Math.max(0.6, g.x));
      const y = k.y + Math.sin(this.t * 3 + g.seed) * k.bob;
      if (g.actor) {
        const atkSheet = k.sheet.replace(/-(idle|walk|run)$/, '-attack');
        if (g.atk < 0 && dist < 1.6 && g.born >= 1 && has(atkSheet)) { g.atk = 0; if (k === KINDS.stalker) sfx.radio(); }
        if (g.atk >= 0) {
          g.atk += dt;
          g.actor.playAt(atkSheet, g.atk, false);
          if (g.atk > duration(atkSheet) + 1) g.atk = -1;   // a beat of cooldown before it can lunge again
        } else g.actor.playAt(k.sheet, this.t + g.seed);
        g.actor.setFacing(dx > 0 ? -1 : 1);   // painted facing left; turn toward you
        g.obj.scale.multiplyScalar(g.born);
        g.actor.tint(g.hitT > 0 ? '#ffffff' : '#9a9aa6');   // a little darker than painted: they live in the dark
        g.obj.position.set(g.x + (Math.random() - 0.5) * 0.03, y, 0.15);
      } else if (g.mesh) {
        const { group, core, body, halo } = g.mesh;
        group.position.set(g.x + (Math.random() - 0.5) * 0.04, 1.1 + Math.sin(this.t * 3 + g.seed) * 0.15, 0.1);
        group.scale.setScalar(g.born * (1 + Math.random() * 0.08));
        core.rotation.set(Math.sin(this.t * 7 + g.seed) * 0.4, this.t * 2 + g.seed, Math.random() * 0.2);
        (body.uniforms.uColor.value as THREE.Color).setHex(g.hitT > 0 ? 0xffffff : 0x070708);
        halo.visible = Math.random() > 0.15;
      }
      if (dist < 0.6 && this.stun <= 0 && g.born >= 1 && !(k.ground && this.airborne)) {
        this.stun = 0.45;
        this.knock = Math.sign(dx || 1) * 7;
        g.x -= Math.sign(dx || 1) * 2;
        this.oneShot('hurt', true);
        this.hurtAt.push(this.t);
        sfx.hit();
        this.ui.fx('hit');
        if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(40);
      }
    }
  }

  // ───────────────────────── scripted spooks
  private script(id: string, force = false) {
    if (!force) { if (this.flags.has(id)) return; this.flags.add(id); this.save(); }
    const n = this.built.named;
    const flash = () => { this.ui.fx('flash'); sfx.thunder(); };
    switch (id) {
      case 'trainLeaves': {
        const tr = n.train; if (!tr) break;
        sfx.horn();
        let v = 0;
        const lights = this.light('train');
        this.anims.push((dt) => {
          v += dt * 1.4; tr.position.x += v * dt;
          lights.forEach((l) => (l.x = tr.position.x - 5));
          if (tr.position.x > this.room.width + 40) { tr.visible = false; lights.forEach((l) => (l.on = false)); return true; }
        });
        break;
      }
      case 'clockSpin': {
        const { clockHour: h, clockMin: m } = n; if (!h || !m) break;
        let left = 2.6;
        this.anims.push((dt) => {
          left -= dt; m.rotation.z -= dt * 26; h.rotation.z -= dt * 2.2;
          if (left <= 0) { h.rotation.z = 0.05; m.rotation.z = 0.2; return true; }
        });
        break;
      }
      case 'benchFigure': {
        const f = n.benchFigure; if (!f) break;
        f.visible = true; flash();
        this.after(1.5, () => { flash(); f.visible = false; sfx.stinger(); });
        break;
      }
      case 'lightsOut': {
        const lamps = this.built.lights.filter((l) => ['lamp', 'neon', 'cafeWin', 'stall'].includes(l.tag)).sort((a, b) => Math.abs(b.x - this.px) - Math.abs(a.x - this.px));
        lamps.forEach((l, i) => this.after(i * 0.22, () => { l.on = false; sfx.lampOff(); }));
        this.after(lamps.length * 0.22 + 0.9, () => {
          sfx.whisper();
          this.say(['The little radio on the tea stall switches itself on. A presenter, mid-sentence:', '"...and if anyone sees the Adhikary boy, tell him his mother called. Again."', 'Static. The streetlights come back on, one at a time.'], () => {
            lamps.reverse().forEach((l, i) => this.after(i * 0.12, () => { l.on = true; }));
          });
        });
        break;
      }
      case 'crtStatic': {
        sfx.static(2.3);
        const scr = this.built.screens;
        scr.forEach((s) => (s.mesh.material = this.staticMat));
        let left = 2.3;
        this.anims.push((dt) => {
          left -= dt; this.staticScreen.redraw();
          if (left <= 0) { scr.forEach((s) => (s.mesh.material = s.mat)); return true; }
        });
        break;
      }
      case 'lockerBang': {
        const l = n.locker; if (!l) break;
        sfx.clang();
        let t = 0;
        const x0 = l.position.x;   // the whole bank of lockers rattles once
        this.anims.push((dt) => { t += dt; l.position.x = x0 + (t < 0.6 ? Math.sin(t * 90) * 0.04 * (1 - t / 0.6) : 0); if (t > 0.7) { l.position.x = x0; return true; } });
        break;
      }
      case 'footsteps': {
        const facing = this.facing;
        let i = 0, cd = 0.6, stopped = false;
        this.anims.push((dt) => {
          if (stopped) return true;
          if (this.facing !== facing) { stopped = true; this.say(['You turn around.', 'Nobody. The footsteps stop when you do.']); return true; }
          cd -= dt;
          if (cd <= 0) { cd = 0.5; sfx.step(-facing * 0.8); if (++i >= 9) return true; }
        });
        break;
      }
      case 'stalkerGlimpse': {
        // the TV-head stands at the far end of the street under a dead lamp; lightning, and it is closer; lightning, gone
        const a = new SpriteActor(has('stalker-walk') ? 'stalker-walk' : 'investigator-idle', 0.08, '#8a8a96');
        a.setFacing(1);
        const x0 = Math.min(this.room.width - 2, this.px + 9.5);
        a.mesh.position.set(x0, 0, -1.0);
        this.built.group.add(a.mesh);
        flash(); sfx.radio();
        this.after(1.6, () => { flash(); a.mesh.position.x = x0 - 3.2; sfx.heartbeat(); });
        this.after(3.0, () => { flash(); a.mesh.visible = false; sfx.stinger(); });
        break;
      }
      case 'phoneRing': {
        let rings = 0;
        const ring = () => { if (this.room.id === 'ticket' && rings++ < 4) { sfx.phone(); this.after(3.2, ring); } };
        this.after(0.8, ring);
        break;
      }
      case 'silhouette': {
        const f = n.silhouette, a = this.built.actors.silhouette; if (!f || !a) break;
        f.visible = true;
        a.setFacing(1);   // it walks away from you, in your own stride
        sfx.stinger();
        let t = 0;
        this.anims.push((dt) => {
          t += dt; f.position.x += dt * 0.9;
          a.play('investigator-walk', ((t * 0.9) / STRIDE) * frameCount('investigator-walk'));
          if (t > 4.5 || this.px > f.position.x - 3) { f.visible = false; return true; }
        });
        break;
      }
    }
  }

  // ───────────────────────── frame
  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (this.paused) return;
    this.update(dt);
    this.renderer.render(this.scene, this.camera);
    this.trackPerf(dt);
  };

  /** Rare, cheap scares between the scripted ones: lightning outside, whispers and groans in the dark, a heartbeat near the stalker. */
  private ambientScares(dt: number) {
    const stalkerNear = this.glitches.some((g) => g.kind === KINDS.stalker && Math.abs(g.x - this.px) < 5.5);
    if (stalkerNear && (this.beatT -= dt) <= 0) { this.beatT = 1.15; sfx.heartbeat(); }
    if ((this.scareT -= dt) > 0) return;
    this.scareT = 28 + Math.random() * 40;
    const mood = this.room.mood;
    if (mood === 'night' && this.room.rain) { this.ui.fx('flash'); sfx.thunder(); }
    else if (mood === 'dark') (Math.random() < 0.5 ? sfx.whisper : sfx.groan)();
    else if (mood === 'indoor' && Math.random() < 0.4) sfx.musicbox();
  }

  private trackPerf(dt: number) {
    this.perf.frames++; this.perf.time += dt;
    if (this.perf.time < 2) return;
    const fps = this.perf.frames / this.perf.time;
    this.perf = { frames: 0, time: 0 };
    if (this.opts.debug) this.ui.fps(Math.round(fps));
    if (fps < 38 && this.lowH > 180) {   // ponytail: one step of adaptive res is enough for this scene
      this.lowH = 180;
      this.resize(this.size.w, this.size.h);
    }
  }

  private update(dt: number) {
    this.t += dt;
    if (!this.frozen) this.playTime += dt;
    const W = this.room.width, inp = this.input;
    const busy = this.frozen || this.moving || this.cutscene;
    this.flashCd -= dt; this.flashT = Math.max(0, this.flashT - dt);

    if (this.walkTo) {   // a cutscene is walking the detective somewhere
      const d = this.walkTo.x - this.px;
      if (Math.abs(d) < 0.05) { this.vx = 0; const done = this.walkTo.done; this.walkTo = null; done(); }
      else {
        this.facing = d > 0 ? 1 : -1;
        this.vx = this.facing * SPEED * 0.85;
        this.px += this.facing * Math.min(Math.abs(d), SPEED * 0.85 * dt);
        if ((this.stepT -= dt) <= 0) { this.stepT = 0.42; sfx.step(); }
      }
    } else if (!busy) {
      let dir = (inp.held.has('right') ? 1 : 0) - (inp.held.has('left') ? 1 : 0);
      if (this.stun > 0) { this.stun -= dt; dir = 0; }
      if (this.act?.lock) dir = 0;
      if (dir) this.facing = dir;
      const target = dir * (inp.held.has('run') ? RUN : SPEED);
      this.vx += (target - this.vx) * Math.min(1, dt * 12);
      this.px += (this.vx + this.knock) * dt;
      this.knock *= Math.exp(-dt * 7);
      if (this.px < 0.55) { if (this.room.left) this.tryLink(this.room.left, -1); else this.px = 0.55; }
      if (this.px > W - 0.55) { if (this.room.right) this.tryLink(this.room.right, 1); else this.px = W - 0.55; }

      if (Math.abs(this.vx) > 0.5 && (this.stepT -= dt) <= 0) { this.stepT = 0.36 * (SPEED / Math.abs(this.vx)); sfx.step(); }

      const near = this.nearest();
      const label = !near || near.silent ? null : near.kind === 'ending' && this.missing ? 'Look at the laptop' : near.label;
      if (label !== this.promptText) { this.promptText = label; this.ui.prompt(label); }
      this.useCd -= dt;
      if (inp.take('up') && near && this.useCd <= 0 && !this.act?.lock) {
        if (REACH.has(near.kind) && this.oneShot('interact', true)) {
          this.useCd = 1;
          this.after(0.4, () => this.interact(near));   // reach first, then read
        } else this.interact(near);
      }
      if (inp.take('flash')) this.doFlash();
      if (inp.take('jump') && (!this.act || !this.act.lock) && this.act?.name !== 'jump' && this.oneShot('jump', false)) {
        sfx.jump();
        this.after(duration('investigator-jump') * 0.78, () => sfx.land());
      }
      inp.take('file');

      for (const tr of this.room.triggers ?? []) if (this.px >= tr.x && !this.flags.has(tr.id) && (!tr.requires || this.have.has(tr.requires))) this.script(tr.id);
      this.ambientScares(dt);
      this.updateGlitches(dt);
      const close = this.glitches.reduce((m, g) => Math.min(m, Math.abs(g.x - this.px)), 99);
      setTension((9 - close) / 6);   // the score tightens as they close in
    } else this.vx = 0;

    // player animation: one-shots win, then run / walk (distance-driven, no foot slide) / idle
    const speed = Math.abs(this.vx);
    if (this.act) {
      this.act.t += dt;
      const n = `investigator-${this.act.name}`;
      if (this.act.t >= duration(n)) this.act = null;
      else this.player.playAt(n, this.act.t, false);
    }
    if (!this.act) {
      if (speed > 0.25) {
        const run = speed > 3.2 && has('investigator-run');
        const n = run ? 'investigator-run' : 'investigator-walk';
        this.phase += (speed * dt) / (run ? STRIDE_RUN : STRIDE);
        this.player.play(n, this.phase * frameCount(n));
        this.idleT = 0;
      } else {
        this.idleT += dt;
        this.player.playAt('investigator-idle', this.idleT);
      }
    }
    this.player.setFacing(this.facing);
    this.player.mesh.position.set(this.px, 0, 0);
    this.player.mesh.visible = !this.hidePlayer && !(this.stun > 0 && Math.floor(this.t * 20) % 2);

    // NPCs: painted ones idle and turn to face you; low-poly ones glance
    for (const r of this.built.rigs) {
      const d = this.px - r.x;
      if (r.actor) {
        const talk = `${r.id}-talk`;
        r.actor.playAt(this.talking === r.id && has(talk) ? talk : `${r.id}-idle`, this.t + r.x);
        r.actor.setFacing((d > 0 ? 1 : -1) * r.artFacing);
      } else if (r.rig) {
        const want = Math.abs(d) < 5 ? Math.max(-1, Math.min(1, Math.atan2(d, 2))) * 0.8 : 0;
        r.rig.root.rotation.y += (want - r.rig.root.rotation.y) * Math.min(1, dt * 3);
      }
    }

    // anims & props
    // Run this frame's anims; anything scheduled *during* the pass (e.g. a flash kill that ends a wave
    // and schedules the trophy award) must survive, so collect it separately instead of filtering in place.
    const running = this.anims;
    this.anims = [];
    const kept = running.filter((a) => !a(dt));
    this.anims = kept.concat(this.anims);
    for (const f of this.built.tick) f(this.t, dt, this.px);
    this.updateLights();
    this.updateCamera(dt);
    this.updateFx(dt);
  }

  private updateLights() {
    const t = this.t;
    const ls: Light[] = this.built.lights;
    for (const l of ls) {
      let k = l.on ? 1 : 0;
      if (l.on && l.flicker) {
        const n = Math.sin(t * 23 + l.x * 7) * Math.sin(t * 7.3 + l.x * 3) + Math.sin(t * 1.7 + l.x);
        k = n > -0.9 ? 0.9 + Math.sin(t * 50) * 0.1 : 0.08;
      }
      l.k = k;
      if (l.tag !== 'fogDoor') for (const v of l.vis) v.visible = k > 0.5;
    }
    const pick = ls.filter((l) => l.k > 0).sort((a, b) => Math.abs(a.x - this.camX) - Math.abs(b.x - this.camX)).slice(0, MAX_LIGHTS - 1);
    pick.forEach((l, i) => {
      shared.uLightPos.value[i].set(l.x, l.y, l.z, l.range);
      shared.uLightCol.value[i].copy(l.color).multiplyScalar(l.k);
    });
    // Fill light that follows the investigator, so a dark coat never vanishes into a dark room.
    const fill = this.room.mood === 'dark' ? 0.55 : this.room.mood === 'night' ? 0.4 : 0.14;
    shared.uLightPos.value[pick.length].set(this.px + this.facing * 0.3, 1.7, 1.8, 3.6);
    shared.uLightCol.value[pick.length].setRGB(fill, fill * 0.92, fill * 0.8);
    shared.uLightCount.value = pick.length + 1;

    const on = this.flashlightOn;
    const spot = shared.uSpotPos.value.set(this.px + this.facing * 0.5, 1.36, 0.25);   // the sprite's flashlight lens
    const dir = shared.uSpotDir.value.set(this.facing, -0.1, -0.08).normalize();
    const pulse = (1 + this.flashT * 7) * (0.94 + 0.06 * Math.sin(t * 37));
    shared.uSpotCol.value.setRGB(1.5, 1.38, 1.05).multiplyScalar(on ? pulse : 0);
    this.cone.visible = on;
    if (on) {
      this.cone.position.copy(spot).addScaledVector(dir, 3.5);
      this.cone.rotation.set(0, 0, this.facing > 0 ? Math.PI / 2 : -Math.PI / 2);
      (this.cone.material as THREE.ShaderMaterial).uniforms.uOpacity.value = 0.1 + this.flashT * 1.2;
    }
  }

  private updateCamera(dt: number) {
    const W = this.room.width, aspect = this.camera.aspect;
    const tan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const dist = Math.max(6.8, 3.2 / (tan * aspect));   // closer than before: painted sprites need the pixels   // portrait phones: keep ~7 m of street in view
    const half = dist * tan * aspect;
    this.camX += (this.px + this.facing * 1.1 - this.camX) * Math.min(1, dt * 3);
    const cx = W > half * 2 - 1 ? Math.min(Math.max(this.camX, half - 0.5), W - half + 0.5) : W / 2;
    this.camera.position.set(cx, 1.9 + (dist - 6.8) * 0.1, dist);
    if (this.built.named.backdrop) this.built.named.backdrop.position.x = cx * 0.9 + this.room.width * 0.05;   // slow parallax
    this.camera.lookAt(cx, 1.25, 0);
  }

  private updateFx(dt: number) {
    if (this.rain.visible) {
      const a = this.rain.geometry.getAttribute('position') as THREE.BufferAttribute, p = a.array as Float32Array;
      const cx = this.camera.position.x;
      for (let i = 0; i < p.length; i += 6) {
        p[i + 1] -= 13 * dt; p[i] -= 1.5 * dt;
        if (p[i + 1] < -0.2 || Math.abs(p[i] - cx) > 13) { p[i + 1] = 7 + Math.random() * 2; p[i] = cx + Math.random() * 26 - 13; p[i + 2] = Math.random() * 7 - 3; }
        p[i + 3] = p[i] + 0.06; p[i + 4] = p[i + 1] + 0.38; p[i + 5] = p[i + 2];
      }
      a.needsUpdate = true;
    }
    this.bursts = this.bursts.filter((b) => {
      b.life -= dt;
      const a = b.pts.geometry.getAttribute('position') as THREE.BufferAttribute, p = a.array as Float32Array;
      for (let i = 0; i < p.length; i += 3) {
        b.vel[i + 1] -= 7 * dt;
        p[i] += b.vel[i] * dt; p[i + 1] += b.vel[i + 1] * dt; p[i + 2] += b.vel[i + 2] * dt;
      }
      a.needsUpdate = true;
      if (b.life > 0) return true;
      this.scene.remove(b.pts); b.pts.geometry.dispose();
      return false;
    });
  }
}
