// Turns a Room (pure data) into low-poly geometry, lights and little animations.
import * as THREE from 'three';
import type { Room, Prop } from './rooms.ts';
import { mat, glow, disposeOwned } from './ps1.ts';
import { textTex, rng, backdrop } from './textures.ts';
import { makeCharacter, type Rig } from './characters.ts';
import { SpriteActor, aspect, has, duration, type SheetName } from './sprite.ts';

export type Light = {
  x: number; y: number; z: number; color: THREE.Color; range: number;
  flicker: boolean; on: boolean; tag: string; k: number; vis: THREE.Object3D[];
};
export type Built = {
  group: THREE.Group;
  lights: Light[];
  tick: ((t: number, dt: number, px: number) => void)[];
  named: Record<string, THREE.Object3D>;
  screens: { mesh: THREE.Mesh; mat: THREE.Material }[];
  rigs: { rig?: Rig; actor?: SpriteActor; artFacing: number; x: number; z: number; id: string }[];
  markers: Record<string, THREE.Object3D>;
  actors: Record<string, SpriteActor>;
  dispose(): void;
};

const segs = (v: number) => Math.max(1, Math.min(8, Math.round(v / 1.2)));

export function buildRoom(room: Room): Built {
  const group = new THREE.Group();
  const lights: Light[] = [];
  const tick: Built['tick'] = [];
  const named: Built['named'] = {};
  const screens: Built['screens'] = [];
  const rigs: Built['rigs'] = [];
  const markers: Built['markers'] = {};
  const actors: Built['actors'] = {};
  const r = rng(room.id.length * 131 + room.width);
  const W = room.width;

  // ── primitives (y0 = bottom of the shape)
  const B = (w: number, h: number, d: number, m: THREE.Material | THREE.Material[], x: number, y0: number, z: number, parent: THREE.Object3D = group) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d, segs(w), segs(h), segs(d)), m);
    mesh.position.set(x, y0 + h / 2, z);
    parent.add(mesh);
    return mesh;
  };
  const C = (rt: number, rb: number, h: number, n: number, m: THREE.Material, x: number, y0: number, z: number, parent: THREE.Object3D = group) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, n), m);
    mesh.position.set(x, y0 + h / 2, z);
    parent.add(mesh);
    return mesh;
  };
  const label = (text: string, w: number, h: number, x: number, y: number, z: number, bg: string, fg: string, font?: string, emissive = 0, parent: THREE.Object3D = group) => {
    const px = Math.min(256, Math.round(w * 48));
    const m = mat({ map: textTex(text, px, Math.round((px * h) / w), bg, fg, font ?? `bold ${Math.round(((px * h) / w) * (0.7 / (text.split('\n').length + 0.4)))}px monospace`), worldUV: false, emissive });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const light = (x: number, y: number, z: number, color: string, range: number, flicker = false, tag = 'light', vis: THREE.Object3D[] = [], strength = 1) => {
    const l: Light = { x, y, z, color: new THREE.Color(color).multiplyScalar(strength), range, flicker, on: true, tag, k: 1, vis };
    lights.push(l);
    return l;
  };
  const glowMesh = (geo: THREE.BufferGeometry, color: string, opacity: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(geo, glow(color, opacity));
    m.position.set(x, y, z);
    group.add(m);
    return m;
  };
  const M = (color: string, map?: string, emissive = 0) => mat({ color, map, emissive });
  /** A painted prop (agent-sprite-forge) standing on its feet at (x, y, z). */
  const sprite = (name: SheetName, x: number, z: number, y = 0, emissive = 0.15) => {
    const a = new SpriteActor(name, emissive);
    a.mesh.position.set(x, y, z);
    group.add(a.mesh);
    return a;
  };
  const coveredByFacade = (x: number) => room.props.some((q) => q.t === 'facade' && x > (q.x ?? 0) && x < (q.x ?? 0) + (q.w ?? 6));

  // ── room shell
  const floorTex = room.floor;
  const station = room.props.some((p) => p.t === 'tracks') && room.mood === 'night';
  if (room.mood === 'night' || room.mood === 'dawn') {
    const gy = station ? -1.2 : -0.02;
    B(W + 60, 0.2, 60, M(room.mood === 'dawn' ? '#2a2026' : '#151412', room.mood === 'dawn' ? 'zinc' : 'dirt'), W / 2, gy - 0.2, -27);
    if (station) B(W + 2, 1.2, 4.4, M('#8a877e', 'concrete'), W / 2, -1.2, 1.4);
    else B(W + 6, 0.2, 5.2, M(room.mood === 'dawn' ? '#9aa6ae' : '#ffffff', floorTex), W / 2, -0.2, 0.8);
    // Painted panorama far behind (night ridge or Paris dawn); world.ts slides it with the camera for parallax.
    const bd = mat({ map: backdrop(room.mood === 'dawn' ? 'bg-dawn' : 'bg-night'), worldUV: false, unique: true,
      emissive: room.mood === 'dawn' ? 0.35 : 1, color: room.mood === 'dawn' ? '#e8d8d8' : '#7f8798' });
    bd.uniforms.uFogDensity = { value: 0.006 };   // its own fog: the painting already has the haze in it
    const dawn = room.mood === 'dawn';
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(dawn ? 80 : 100, dawn ? 34 : 43), bd);
    panel.position.set(W / 2, dawn ? 6 : 9, -48);
    group.add(panel);
    named.backdrop = panel;
    // ponytail: no 3D pines any more; the painted backdrop carries the forest
  } else {
    // interiors & caves: floor, back wall, ceiling, end walls
    const cave = room.wall === 'rock' || room.wall === 'rust' || room.wall === 'die';
    const wallM = M(cave ? '#ffffff' : room.wall === 'curtain' ? '#ffffff' : '#d8d0c0', room.wall ?? 'plaster');
    B(W + 2, 0.2, 6.2, M('#ffffff', floorTex), W / 2, -0.2, 0.4);
    B(W + 2, 4, 0.3, wallM, W / 2, -0.2, -2.65);
    B(W + 2, 0.3, 6.2, M(cave ? '#5a5048' : '#6a645a', cave ? room.wall : 'plaster'), W / 2, 3.4, 0.4);
    B(0.3, 3.8, 6.2, wallM, -0.15, -0.2, 0.4);
    B(0.3, 3.8, 6.2, wallM, W + 0.15, -0.2, 0.4);
    if (room.wall === 'plaster') B(W, 1.15, 0.04, M('#5f7a62', 'plaster'), W / 2, 0, -2.48); // institutional green dado
    if (room.wall === 'wood' || room.wall === 'plaster') B(W, 0.14, 0.06, M('#2b1d12', 'wood'), W / 2, 0, -2.46);
    if (cave) {
      for (let x = 0; x < W; x += 0.9 + r() * 1.4) {
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.4 + r() * 0.7, 0), M('#6a5e52', room.wall));
        rock.position.set(x, 3.1 + r() * 0.4, -1.2 + r() * 3.5);
        rock.rotation.set(r() * 3, r() * 3, 0);
        group.add(rock);
        if (r() > 0.45) {
          const b = new THREE.Mesh(new THREE.DodecahedronGeometry(0.3 + r() * 0.5, 0), M('#5a5048', room.wall));
          b.position.set(x + 0.4, 0.1, -2.2 + r() * 0.4);
          group.add(b);
        }
      }
    }
  }

  // ── props
  const marker = (id: string, x: number, y = 1.95) => {
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), glow('#fff2b0', 0.9));
    m.position.set(x, y, -0.4);
    group.add(m);
    markers[id] = m;
    light(x, 1.3, -0.5, '#fff0c0', 2.6, false, `clue:${id}`, [], 0.5);   // faint glow so clues read in the dark
    tick.push((t) => { m.rotation.y = t * 2; m.position.y = y + Math.sin(t * 2.5 + x) * 0.06; });
  };
  const desk = (x: number, z = -1.7, w = 1.3) => {
    const wood = M('#5a4030', 'wood');
    B(w, 0.06, 0.7, wood, x, 0.74, z);
    for (const dx of [-w / 2 + 0.06, w / 2 - 0.06]) B(0.06, 0.74, 0.6, wood, x + dx, 0, z);
  };
  const crt = (x: number, text: string, id?: string, z = -1.75) => {
    sprite('crt-desk', x, z);
    // the painted screen spans 0.32-0.67 of the sprite's width and 0.10-0.36 from its top
    const scr = label(text, 0.5, 0.36, x, 1.12, z + 0.01, id === 'os' ? '#24104a' : '#04140a', id === 'os' ? '#ffd36e' : '#57ff7a', undefined, 1.1);
    screens.push({ mesh: scr, mat: scr.material as THREE.Material });
    light(x, 1.1, z + 0.9, id === 'os' ? '#a070ff' : '#3cff90', 3, false, 'crt', [], 0.5);
  };

  const build = (p: Prop) => {
    const x = p.x ?? 0;
    switch (p.t) {
      case 'lamp': {
        const z = p.z ?? -1.6, metal = M('#2a2c30');
        C(0.05, 0.08, 4.2, 6, metal, x, 0, z);
        B(0.8, 0.06, 0.06, metal, x + 0.35, 4.1, z);
        B(0.36, 0.14, 0.26, metal, x + 0.7, 3.96, z);
        const bulb = B(0.22, 0.04, 0.16, M('#ffd28a', undefined, 2), x + 0.7, 3.92, z);
        const cone = glowMesh(new THREE.ConeGeometry(1.3, 3.9, 8, 1, true), '#ffb860', 0.05, x + 0.7, 1.98, z);
        light(x + 0.7, 3.7, z + 0.8, '#ffb860', 8.5, !!p.flicker, 'lamp', [bulb, cone], 1.1);
        break;
      }
      case 'bulb': {
        B(0.02, 0.5, 0.02, M('#111'), x, 2.9, -0.6);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 4), M('#ffe0a0', undefined, 2));
        bulb.position.set(x, 2.86, -0.6);
        group.add(bulb);
        light(x, 2.6, -0.3, '#ffc98a', 7, !!p.flicker, 'bulb', [bulb], 1);
        break;
      }
      case 'neon': {
        const w = (p.text ?? '').length * 0.2 + 0.4;
        B(w + 0.2, 0.62, 0.08, M('#0b0b0e'), x, (p.y ?? 3) - 0.31, -2.5);
        const sign = label(p.text ?? '', w, 0.5, x, p.y ?? 3, -2.45, '#0b0b0e', p.color ?? '#3fe0ff', undefined, 1.6);
        const halo = glowMesh(new THREE.PlaneGeometry(w + 1.2, 1.3), p.color ?? '#3fe0ff', 0.12, x, p.y ?? 3, -2.4);
        light(x, (p.y ?? 3) - 0.4, -1.2, p.color ?? '#3fe0ff', 6.5, true, 'neon', [sign, halo], 0.9);
        break;
      }
      case 'sign': {
        const w = p.w ?? 1.5, h = p.h ?? 0.5, z = p.z ?? -1.5, y = p.y ?? 1.8;
        for (const dx of [-w / 2 + 0.1, w / 2 - 0.1]) B(0.06, y, 0.06, M('#2a2c30'), x + dx, 0, z - 0.04);
        label(p.text ?? '', w, h, x, y, z, p.color ?? '#e8d27a', '#141414');
        break;
      }
      case 'boardSign': {
        for (const dx of [-1.4, 1.4]) B(0.1, 2.6, 0.1, M('#2a2c30'), x + dx, 0, -1.3);
        B(3.3, 0.9, 0.08, M('#1a1a1a'), x, 1.85, -1.32);
        label(p.text ?? '', 3.1, 0.75, x, 2.3, -1.27, '#e6c62e', '#111', 'bold 22px sans-serif');
        break;
      }
      case 'facade': {
        // Painted fronts, repeated to fill the lot; the sign text is ours, drawn on the blank signboard.
        const w = p.w ?? 6, h = p.h ?? 4, cx = x + w / 2;
        const art: SheetName = p.id === 'cafe' ? 'cafe-front' : h > 6 ? 'office-building' : 'shopfront';
        const n = Math.max(1, Math.round(w / (h * aspect(art))));
        for (let i = 0; i < n; i++) sprite(art, x + (w / n) * (i + 0.5), -2.62, 0, 0.12).fit(w / n, h);
        if (p.text) label(p.text, Math.min(w / n - 0.4, p.text.length * 0.22 + 0.5), 0.42, cx - (n > 1 ? w / n / 2 : 0), h * 0.9, -2.6, '#d9cfae', '#3a2a1a');
        if (p.id === 'cafe') for (const dx of [-2.2, 2.2]) light(cx + dx, 1.4, -1.2, '#38d8ff', 4.5, true, 'cafeWin', [], 0.7);
        break;
      }
      case 'door': {
        if (coveredByFacade(x)) break;   // the painted front already has its door
        const z = room.mood === 'night' ? -2.57 : -2.47;
        B(1.3, 2.36, 0.05, M('#1e1712', 'wood'), x, 0, z);
        B(1.06, 2.2, 0.08, M('#4a3423', 'wood'), x, 0, z + 0.03);
        B(0.08, 0.08, 0.06, M('#d6b45a', undefined, 0.6), x + 0.38, 1.0, z + 0.09);
        break;
      }
      case 'stairs': {
        B(1.5, 2.6, 0.05, M('#020203'), x, 0, -2.45);
        for (let i = 0; i < 4; i++) {
          const up = p.dir === 'up';
          B(1.3, 0.18, 0.3, M('#4a4440', 'concrete'), x, up ? i * 0.18 : 0.02, -2.25 + (up ? i * 0.02 : 0));
          if (!up) break;
        }
        label(p.dir === 'up' ? '▲ UP' : '▼ DOWN', 0.9, 0.28, x, 2.85, -2.42, '#1a1a1a', '#e6e0c8', 'bold 14px monospace', 0.4);
        break;
      }
      case 'booth': {
        // painted booth; its door sits ~0.28 of its width right of centre, the barred window ~0.12 left
        const a = sprite('ticket-booth', x - 0.86, -1.0);
        label(p.text ?? '', 1.1, 0.28, x - 1.2, 2.24, -0.98, '#d9d4c0', '#1f3a5a');
        light(x - 1.2, 1.5, 0.2, '#ffc070', 4.5, false, 'booth', [], 0.9);
        named.booth = a.mesh;
        break;
      }
      case 'fence':
        for (let fx = x; fx <= (p.x1 ?? x + 3); fx += 0.5) B(0.07, 1.1, 0.07, M('#3a3530'), fx, 0, -0.6);
        B(0.05, 0.06, 0.06, M('#3a3530'), x, 0.9, -0.6).scale.x = 30;
        break;
      case 'clock': {
        C(0.05, 0.05, 3, 6, M('#2a2c30'), x, 0, -1.4);
        const face = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.08, 12), [M('#1a1a1a'), M('#e8e2cc', undefined, 0.5), M('#1a1a1a')]);
        face.rotation.x = Math.PI / 2;
        face.position.set(x, 3.2, -1.4);
        group.add(face);
        const hands = new THREE.Group();
        hands.position.set(x, 3.2, -1.34);
        group.add(hands);
        const hand = (len: number, w: number, z: number) => {
          const m = new THREE.Mesh(new THREE.BoxGeometry(w, len, 0.02), M('#111'));
          m.geometry.translate(0, len / 2, 0);   // pivot at the clock centre
          m.position.z = z;
          hands.add(m);
          return m;
        };
        const hr = hand(0.2, 0.035, 0), mn = hand(0.3, 0.025, 0.01);
        hr.rotation.z = 0.05; mn.rotation.z = 0.2;   // 11:58
        named.clockHour = hr; named.clockMin = mn;
        break;
      }
      case 'bench': {
        sprite('bench', x, -1.15);
        break;
      }
      case 'figure': {
        // Your own sprite, unlit and black: a doppelganger that is there, then isn't.
        const a = new SpriteActor('investigator-idle', 0.22, '#2c2e38');
        a.setFacing(-1);
        a.mesh.position.set(x, 0, -0.8);
        a.mesh.visible = false;
        group.add(a.mesh);
        named[p.id ?? 'figure'] = a.mesh;
        actors[p.id ?? 'figure'] = a;
        break;
      }
      case 'tracks': {
        const y = station ? -1.0 : 0.0, z = station ? -2.4 : -1.6;
        if (station) B(W + 20, 0.2, 2.4, M('#5a5048', 'rock'), W / 2, y - 0.2, z);
        for (let sx = -6; sx < W + 6; sx += 0.7) B(0.2, 0.08, 1.4, M('#3b2a1d', 'wood'), sx, y, z);
        for (const dz of [-0.45, 0.45]) B(W + 20, 0.1, 0.07, M('#6a6e74'), W / 2, y + 0.08, z + dz);
        break;
      }
      case 'train': {
        // painted engine + two coaches, facing right; the whole group pulls away in world.ts
        const t = new THREE.Group();
        const eng = new SpriteActor('train-engine', 0.2);
        t.add(eng.mesh);
        const ew = 2.6 * aspect('train-engine'), cw = 2.5 * aspect('train-coach');
        for (let c = 0; c < 2; c++) {
          const coach = new SpriteActor('train-coach', 0.35);
          coach.mesh.position.x = -(ew / 2 + cw / 2 + 0.15) - c * (cw + 0.15);
          t.add(coach.mesh);
        }
        t.position.set(x, -0.98, -2.4);
        group.add(t);
        named.train = t;
        light(x - 5, 0.8, -1.4, '#ffcf80', 6, false, 'train', [], 0.8);
        break;
      }
      case 'stall': {
        sprite('chai-stall', x, -1.5);
        label('চা · CHAI', 1.25, 0.28, x - 0.08, 2.44, -1.47, '#cbb68a', '#7a1f1f', 'bold 11px sans-serif');
        light(x, 1.9, -0.6, '#ffb870', 5.5, false, 'stall', [], 1.1);
        break;
      }
      case 'flags': {
        const cols = ['#2a5fb0', '#f0f0e8', '#c0302a', '#2f8a4a', '#e0c030'];
        const x1 = p.x1 ?? x + 10, n = Math.floor((x1 - x) / 0.5), y = p.y ?? 4;
        const fl: THREE.Mesh[] = [];
        for (let i = 0; i <= n; i++) {
          const fx = x + i * 0.5, sag = Math.sin((i / n) * Math.PI) * 0.6;
          const f = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.36), mat({ color: cols[i % 5], side: THREE.DoubleSide }));
          f.position.set(fx, y - sag - 0.2, -2.0);
          group.add(f);
          fl.push(f);
        }
        tick.push((t) => fl.forEach((f, i) => { f.rotation.y = Math.sin(t * 2.2 + i) * 0.5; }));
        break;
      }
      case 'gate': {
        sprite('college-gate', x, -2.5);
        label(p.text ?? '', 1.5, 0.3, x, 3.98, -2.47, '#e8e0cc', '#1f2a3a');
        break;
      }
      case 'postbox': {
        sprite('postbox', x, -1.4);
        break;
      }
      case 'tgate': {
        const metal = M('#3a3d42', 'metal');
        for (const dx of [-1.2, 1.2]) B(0.12, 2.4, 0.12, metal, x + dx, 0, -2.3);
        B(2.4, 2.0, 0.04, M('#2a2d32', 'metal'), x, 0.1, -2.3);
        label(p.text ?? '', 2.2, 0.36, x, 2.6, -2.25, '#3a1010', '#ffdcdc');
        const led = B(0.1, 0.1, 0.05, M('#ff2020', undefined, 2), x + 1.5, 1.3, -2.2);
        B(0.3, 0.4, 0.15, M('#222'), x + 1.5, 1.05, -2.3);
        tick.push((t) => { led.visible = Math.sin(t * 4) > 0; });
        break;
      }
      case 'mast': {
        const z = p.z ?? -20, h = z < -10 ? 26 : 14, metal = M('#40444a');
        for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          const leg = B(0.12, h, 0.12, metal, x + dx * 0.6, 0, z + dz * 0.6);
          leg.rotation.set(dz * 0.025, 0, -dx * 0.025);
        }
        for (let y = 2; y < h; y += 2) B(1.2, 0.06, 0.06, metal, x, y, z + 0.6);
        const beacon = glowMesh(new THREE.SphereGeometry(z < -10 ? 1.2 : 0.4, 6, 4), '#ff2020', 0.9, x, h + 0.3, z);
        tick.push((t) => { beacon.visible = (t % 2) < 0.9; });
        break;
      }
      case 'tunnelMouth': {
        const rock = M('#5a5048', 'rock');
        B(0.8, 3.8, 0.8, rock, x, 0, 2.6);
        B(0.8, 3.8, 0.8, rock, x, 0, -2.6);
        B(0.9, 1.0, 6.2, rock, x, 3.8, 0);
        B(14, 9, 9, rock, x + 7.4, 3.9, -0.5);
        B(13, 3.95, 6, M('#000000'), x + 7.8, -0.05, 0);
        label('⚠ DANGER · DARK', 1.6, 0.4, x - 0.6, 2.4, -2.18, '#c8a020', '#111');
        break;
      }
      case 'lift': {
        B(2.2, 3.2, 2, M('#6a6660', 'concrete'), x, 0, -3.6);
        B(1.4, 2.3, 0.06, M('#4a4e54', 'metal'), x, 0, -2.58);
        label('SERVICE LIFT', 1.3, 0.28, x, 2.6, -2.56, '#1a1a1a', '#d8d8c8');
        break;
      }
      case 'liftDoor': {
        B(1.5, 2.4, 0.06, M('#5a5e64', 'metal'), x, 0, -2.46);
        B(0.02, 2.4, 0.08, M('#111'), x, 0, -2.44);
        label(room.id === 'silicon' ? '▲ STREET' : '▼ 1998', 0.6, 0.22, x, 2.65, -2.44, '#1a0a0a', '#ff6a3a', 'bold 12px monospace', 1.2);
        break;
      }
      case 'counter': {
        const w = p.w ?? 2;
        B(w, 1.0, 0.7, M('#5a4030', 'wood'), x, 0, -1.7);
        B(w + 0.1, 0.06, 0.8, M('#2e2016', 'wood'), x, 1.0, -1.7);
        break;
      }
      case 'poster': {
        const lines = (p.text ?? '').split('\n').length;
        label(p.text ?? '', 1.3, 0.35 + lines * 0.2, x, p.y ?? 1.8, -2.46, '#d9d0b0', '#2a1f14');
        break;
      }
      case 'deskLamp': {
        sprite('lamp-desk', x, -1.7);
        const l = light(x + 0.15, 1.15, -1.0, '#ffd590', 5, false, 'heedLamp', [], 1.2);
        l.on = false;
        break;
      }
      case 'phone': {
        sprite('phone-table', x, -1.6);
        break;
      }
      case 'crt': {
        crt(x, p.text ?? '', p.id);
        break;
      }
      case 'desk': if (!room.props.some((q) => q.t === 'crt' && Math.abs((q.x ?? 0) - x) < 0.3)) desk(x); break;
      case 'arcade': {
        sprite('arcade', x, -1.8);
        label('LAYA', 0.62, 0.17, x + 0.03, 1.8, -1.79, '#1a0830', '#ff6ad5', 'bold 14px monospace', 1.5);
        const c = document.createElement('canvas');
        c.width = 24; c.height = 18;
        const g = c.getContext('2d')!;
        const ct = new THREE.CanvasTexture(c);
        ct.magFilter = ct.minFilter = THREE.NearestFilter; ct.generateMipmaps = false;
        // sits over the painted screen (measured at 0.36-0.68 x, 0.26-0.42 y of the sprite)
        const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.3), mat({ map: ct, worldUV: false, emissive: 1.2, unique: true }));
        scr.position.set(x + 0.03, 1.29, -1.79);
        group.add(scr);
        screens.push({ mesh: scr, mat: scr.material as THREE.Material });
        let next = 0;
        tick.push((t) => {
          if (t < next) return;
          next = t + 0.12;
          g.fillStyle = '#100818'; g.fillRect(0, 0, 24, 18);
          for (let i = 0; i < 3; i++) {   // three games, one model
            g.fillStyle = ['#ff6ad5', '#6af0ff', '#ffe36a'][i];
            g.fillRect(i * 8 + 1, 2, 6, 14);
            g.fillStyle = '#100818';
            g.fillRect(i * 8 + 2 + ((t * 7 + i * 3) % 4), 4 + ((t * 11 + i) % 9), 2, 2);
          }
          ct.needsUpdate = true;
        });
        light(x, 1.4, -0.8, '#d070ff', 3.5, false, 'crt', [], 0.7);
        break;
      }
      case 'rack': {
        sprite('server-rack', x, -1.9);
        break;
      }
      case 'frame': {
        B(1.0, 0.78, 0.05, M('#2a1d12', 'wood'), x, (p.y ?? 1.8) - 0.39, -2.46);
        const inner = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.62), mat({ map: textTex('▁▂▅▂▁\n▙▟ ▙▟', 42, 31, '#e8dcc0', '#555'), worldUV: false, unique: true }));
        inner.position.set(x, p.y ?? 1.8, -2.43);
        group.add(inner);
        const pal = ['#ffffff', '#ffd0c0', '#c0e0ff', '#d0ffc8', '#fff0a0'];
        let next = 0;
        tick.push((t) => { if (t > next) { next = t + 2 + Math.random() * 2; ((inner.material as THREE.ShaderMaterial).uniforms.uColor.value as THREE.Color).set(pal[(Math.random() * 5) | 0]); } });
        break;
      }
      case 'sofa': {
        const a = sprite('sofa', x, -1.9);
        const pal = ['#ffffff', '#9fc0ff', '#b8e0a0', '#ffe0a0', '#d0b0ff', '#ffb0b0'];
        let next = 3;
        // "every time you blink, the furniture is different"
        tick.push((t, _dt, px) => { if (t > next && Math.abs(px - x) > 2.5) { next = t + 3; a.tint(pal[(Math.random() * pal.length) | 0]); } });
        break;
      }
      case 'window': {
        B(1.5, 1.5, 0.06, M('#2a1d12', 'wood'), x, 1.0, -2.47);
        const pane = B(1.3, 1.3, 0.05, p.lit ? M('#ffeac8', undefined, 1.4) : M('#0a1020'), x, 1.1, -2.44);
        B(0.05, 1.3, 0.07, M('#2a1d12'), x, 1.1, -2.42);
        if (p.lit) light(x, 1.8, -1.2, '#ffe2b0', 7, false, 'window', [pane], 1.1);
        break;
      }
      case 'mapBoard': {
        B(1.7, 1.15, 0.05, M('#8a6a40'), x, 1.2, -2.46);
        label('FIELD MAP\n· · ·  ·\n ·  · ·', 1.5, 0.95, x, 1.77, -2.43, '#c8b890', '#3a5a2a');
        for (let i = 0; i < 7; i++) B(0.05, 0.05, 0.04, M('#d02020', undefined, 0.6), x - 0.6 + r() * 1.2, 1.35 + r() * 0.75, -2.4);
        break;
      }
      case 'plant': {
        sprite('plant', x, -2.1);
        break;
      }
      case 'board': {
        B(3.1, 1.5, 0.06, M('#3a2616', 'wood'), x, 1.0, -2.47);
        label(p.text ?? '', 2.9, 1.3, x, 1.75, -2.43, 'chalk', '#ddd', 'bold 13px monospace', 0.2);
        break;
      }
      case 'lockers': {
        named.locker = sprite('lockers', x + ((p.n ?? 4) - 1) * 0.27, -2.2).mesh;
        break;
      }
      case 'webcam': {
        const cam = new THREE.Group();
        cam.position.set(x, 0.8, -1.6);
        group.add(cam);
        B(0.18, 0.14, 0.14, M('#1a1a1a'), 0, 0.05, 0, cam);
        B(0.06, 0.06, 0.03, M('#ff3030', undefined, 2), 0, 0.09, 0.08, cam);
        tick.push((_t, _dt, px) => { cam.rotation.y = Math.max(-1.2, Math.min(1.2, Math.atan2(px - x, 1.6))); });
        break;
      }
      case 'stage': {
        const x1 = p.x1 ?? W;
        B(x1 - x, 0.5, 1.6, M('#ffffff', 'planks'), (x + x1) / 2, 0, -1.75);
        B(x1 - x, 0.06, 0.06, M('#d0a040', undefined, 0.3), (x + x1) / 2, 0.5, -0.94);
        break;
      }
      case 'pedestal': {
        C(0.22, 0.28, 0.9, 6, M('#3a3530', 'concrete'), x, 0.5, -1.6);
        const trophy = sprite('trophy', x, -1.3, 1.4, 0.35).mesh;
        named[`trophy_${p.id}`] = trophy;
        tick.push((t) => { trophy.position.y = 1.4 + Math.sin(t * 1.3 + x) * 0.03; });
        label((p.id ?? '').toUpperCase(), 0.5, 0.14, x, 1.15, -1.37, '#2a2620', '#d8c070', 'bold 9px monospace');
        break;
      }
      case 'seats': {
        const x1 = p.x1 ?? W, seat = M('#4a1418');
        for (let sx = x; sx < x1; sx += 0.85) {
          B(0.7, 0.4, 0.55, seat, sx, 0, 2.3);
          B(0.7, 0.55, 0.1, seat, sx, 0.4, 2.62);
          if (r() < 0.38 && has('audience-cast')) {
            // painted, seen from behind; when you pass, it slowly turns to look at you (once)
            const a = new SpriteActor('audience-cast', 0.05);
            a.mesh.position.set(sx, 0.05, 2.45);
            group.add(a.mesh);
            let start = -1, done = false;
            tick.push((t, _dt, px) => {
              if (!done && start < 0 && Math.abs(px - sx) < 1.6) start = t;
              if (start >= 0 && t - start > duration('audience-cast')) { start = -1; done = true; }   // once per visit
              a.playAt('audience-cast', start < 0 ? 0 : t - start, false);
            });
          } else if (!has('audience-cast') && r() < 0.38) {
            const rig = makeCharacter('audience', true);
            rig.root.position.set(sx, 0.45, 2.35);
            rig.root.rotation.y = Math.PI;
            group.add(rig.root);
            const head = rig.head;
            tick.push((_t, dt, px) => {
              const want = Math.max(-1.1, Math.min(1.1, -Math.atan2(px - sx, 2.3)));
              head.rotation.y += (want - head.rotation.y) * Math.min(1, dt * 1.5);
            });
          }
        }
        break;
      }
      case 'arches':
        for (let ax = 2; ax < W; ax += 4) {
          const rock = M('#6a5e52', 'rock');
          B(0.55, 3.5, 0.5, rock, ax, 0, -2.3);
          B(0.55, 0.5, 5.4, rock, ax, 3.1, 0.2);
          if (Math.round((ax - 2) / 4) % 2 === 0) {
            const bulb = B(0.14, 0.14, 0.1, M('#ff4020', undefined, 2), ax + 0.4, 2.6, -2.2);
            light(ax + 0.4, 2.4, -1.6, '#ff3020', 4.5, true, 'emergency', [bulb], 0.9);
          }
        }
        break;
      case 'graffiti':
        label(p.text ?? '', 2.6, 0.6, x, 2.0, -2.46, 'none', '#d8d8d0', 'bold 18px sans-serif');
        break;
      case 'shaft':
        build({ t: 'stairs', x, dir: 'down' });
        for (const dx of [-0.35, 0.35]) B(0.05, 2.5, 0.05, M('#6a6e74'), x + dx, 0, -2.38);
        break;
      case 'strata': {
        const col = p.color ?? '#ffffff';
        for (let i = 0; i < 3; i++) B(W, 0.18, 0.04, mat({ color: col, map: 'rock', emissive: 0.05 }), W / 2, 0.5 + i * 0.95, -2.48);
        label(p.text ?? '', (p.text ?? '').length * 0.42 + 0.6, 0.8, x, 2.3, -2.46, 'none', col, 'bold 26px monospace', 0.6);
        break;
      }
      case 'cage': {
        sprite('robot-cage', x, -1.7);
        light(x, 1.6, -1.0, '#80d8ff', 4, true, 'cage', [], 0.6);
        break;
      }
      case 'glowstick': {
        const col = ['#40ff80', '#40d0ff', '#ffd040'][Math.floor(x) % 3];
        B(0.04, 0.3, 0.04, M(col, undefined, 2), x, 0, -1.9).rotation.z = 1.2;
        light(x, 0.4, -1.4, col, 4, false, 'glow', [], 0.8);
        break;
      }
      case 'conveyor': {
        sprite('conveyor', x, -1.8);
        break;
      }
      case 'catalog': {
        sprite('catalog', x, -2.1);
        break;
      }
      case 'gpu': {
        const block = B(1.1, 1.1, 1.1, mat({ map: textTex('3.14 0.27\n1.61 2.71\n0.57 1.41', 64, 64, '#062030', '#60f0ff'), worldUV: false, emissive: 1.3 }), x, 0.2, -1.8);
        tick.push((t) => { block.rotation.y = t * 0.3; });
        light(x, 1.2, -0.9, '#40e0ff', 5.5, false, 'gpu', [block], 1);
        break;
      }
      case 'tape': {
        sprite('tape-reader', x, -2.0);
        break;
      }
      case 'servers': {
        const leds: THREE.Mesh[] = [];
        [-1.6, 0, 1.6].forEach((dx, i) => {
          B(0.9, 1.6, 0.8, M('#2a2d32', 'metal'), x + dx, 0, -1.9);
          leds.push(B(0.14, 0.08, 0.02, M('#40ff60', undefined, 2.4), x + dx, 1.3, -1.49));
          label(`NODE ${i + 1}`, 0.6, 0.16, x + dx, 1.05, -1.49, '#111', '#bbb', 'bold 9px monospace');
        });
        tick.push((t) => { const leader = Math.floor(t / 4) % 3; leds.forEach((l, i) => { l.visible = i === leader || Math.sin(t * 9 + i) > 0.6; }); });
        light(x, 1.4, -1.0, '#40ff80', 4, false, 'servers', [], 0.6);
        break;
      }
      case 'chip': {
        B(2.6, 0.2, 0.6, M('#2a2a2a', 'metal'), x, 0, -1.9);
        const die = B(2.2, 2.2, 0.14, mat({ map: 'die', color: '#ffffff', emissive: 0.9, scale: 1 }), x, 0.2, -1.95);
        for (let i = 0; i < 14; i++) B(0.06, 0.12, 0.05, M('#d8b040', undefined, 0.5), x - 1.0 + i * 0.155, 0.2, -1.85);
        light(x, 1.3, -0.8, '#b080ff', 7, true, 'chip', [die], 1.2);
        break;
      }
      case 'fusebox': {
        sprite('fusebox', x, -2.3, 0.6, 0.25);
        light(x, 1.2, -1.6, '#ff9a30', 3.5, true, 'fuse', [], 0.9);
        break;
      }
      case 'generator': {
        sprite('generator', x, -1.8);
        break;
      }
      case 'ladder': {
        const metal = M('#6a6e74');
        for (const dx of [-0.25, 0.25]) B(0.05, 6, 0.05, metal, x + dx, 0, -1.9);
        for (let y = 0.3; y < 6; y += 0.35) B(0.5, 0.04, 0.04, metal, x, y, -1.9);
        break;
      }
      case 'railing': {
        const metal = M('#3a3d42');
        for (let rx = x; rx <= (p.x1 ?? W); rx += 1.2) for (const z of [-2.2, 2.2]) B(0.06, 1.1, 0.06, metal, rx, 0, z);
        for (const z of [-2.2, 2.2]) B(W, 0.06, 0.06, metal, W / 2, 1.1, z);
        break;
      }
      case 'console': {
        sprite('console', x, -1.8);
        light(x, 1.4, -0.8, '#ffb040', 5, true, 'console', [], 1);
        break;
      }
      case 'fogDoor': {
        const d = new THREE.Group();
        d.position.set(x, 0, -1.0);
        group.add(d);
        B(1.3, 2.4, 0.12, M('#1a1210', 'wood'), 0, 0, 0, d);
        B(1.0, 2.2, 0.14, M('#ffd8c0', undefined, 2.2), 0, 0, 0.01, d);
        named.fogDoor = d;
        const l = light(x, 1.5, -0.2, '#ffc0b0', 6, false, 'fogDoor', [d], 1.2);
        l.on = false;
        break;
      }
      case 'roofs': {
        // the Paris skyline is the painted backdrop now; only the parapets of our own roof are geometry
        B(W + 2, 0.45, 0.3, M('#8a7f78', 'concrete'), W / 2, 0, 2.7);
        B(W + 2, 0.6, 0.3, M('#7a706a', 'concrete'), W / 2, 0, -2.4);
        break;
      }
      case 'chimney': {
        B(0.7, 1.3, 0.6, M('#a05a40', 'brick'), x, 0, -2.0);
        for (const dx of [-0.18, 0.18]) C(0.09, 0.1, 0.35, 6, M('#b8704a'), x + dx, 1.3, -2.0);
        break;
      }
      case 'laptop': {
        if (!has('swapnanil-idle')) {   // the painted Swapnanil brings his own laptop
          B(0.4, 0.03, 0.3, M('#2a2a30'), x, 0.62, -1.15);
          const s = B(0.4, 0.28, 0.02, M('#b8d8ff', undefined, 1.2), x, 0.65, -1.3);
          s.rotation.x = -0.25;
        }
        B(1.8, 0.5, 0.5, M('#8a7f78', 'concrete'), x - 0.4, 0, -1.45);
        break;
      }
      default:
        console.warn('unknown prop', p.t);
    }
  };
  room.props.forEach(build);

  // ── things that need visuals: NPCs and clue markers
  for (const t of room.things) {
    if (t.kind === 'npc' || t.kind === 'ending') {
      const sit = t.npc === 'swapnanil';
      const id = t.npc === 'chai' ? 'chai-seller' : t.npc;
      const z = t.npc === 'chai' ? -1.25 : t.npc === 'watchman' ? -2.15 : -1.15;   // the chai seller stands in front of his painted stall
      if (has(`${id}-idle`)) {
        const actor = new SpriteActor(`${id}-idle`, 0.25);
        const nx = t.x + (id === 'watchman' ? 0 : 0.75);   // stand beside the talk spot, not under the player
        const nz = id === 'mystery-girl' ? z + 0.12 : z;   // just in front of her bench
        actor.mesh.position.set(nx, 0, nz);
        group.add(actor.mesh);
        rigs.push({ actor, artFacing: id === 'swapnanil' ? -1 : 1, x: nx, z: nz, id });
      } else {
        const rig = makeCharacter(t.npc as 'chai', sit);
        rig.root.position.set(t.x, sit ? 0.6 : 0, z);
        group.add(rig.root);
        rigs.push({ rig, artFacing: 1, x: t.x, z, id });
      }
    }
    if (t.kind === 'evidence' || t.kind === 'item' || t.kind === 'record') marker(t.id, t.x);
    if (t.kind === 'note' && t.id && t.paper) {
      // a scrap of paper pinned at eye height; its marker key matches the 'lore:<id>' the player collects
      const outdoors = room.mood === 'night' || room.mood === 'dawn';
      const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.44), mat({ map: textTex('~~~~~\n~~~ ~~\n~~~~', 34, 44, '#d9d0b4', '#5a4a3a', 'bold 8px monospace'), worldUV: false, emissive: 0.35 }));
      paper.position.set(t.x, 1.35, outdoors ? -1.5 : -2.43);
      paper.rotation.z = (r() - 0.5) * 0.3;
      group.add(paper);
      marker(`lore:${t.id}`, t.x, 1.85);
    }
  }

  return {
    group, lights, tick, named, screens, rigs, markers, actors,
    dispose() {
      // ponytail: the arcade's 24x18 CanvasTexture is not freed; a few hundred bytes per café visit
      group.traverse((o) => {
        if (o instanceof THREE.Mesh) { o.geometry.dispose(); disposeOwned(o.material); }
      });
    },
  };
}
