import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Classic } from './ui/Classic.tsx';
import { Title } from './ui/Title.tsx';
import { Pause } from './ui/Pause.tsx';
import { Ending } from './ui/Ending.tsx';
import { Photo } from './ui/Photo.tsx';
import { Boot } from './ui/Boot.tsx';
import { initAudio, setMuted, sfx, stopAudio, suspend, voice } from './game/audio.ts';
import { loadSave, clearSave, type SaveState } from './game/save.ts';
import type { Game, UI } from './game/world.ts';
import type { Btn, Input } from './game/input.ts';
import { popStash, stashed, type EndingId } from './game/story.ts';
import { voiceId, splitLine, display } from './game/voiceid.ts';
import voiced from './game/voices.json';
import { evidence } from './data.ts';

const VOICED = new Set<string>(voiced);

const OPTS_KEY = 'kuasha.opts.v1';
type Opts = { sound: boolean; reduceFlash: boolean };
const reducedMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
function loadOpts(): Opts {
  try { return { sound: true, reduceFlash: reducedMotion(), ...JSON.parse(localStorage.getItem(OPTS_KEY) ?? '{}') }; } catch { return { sound: true, reduceFlash: reducedMotion() }; }
}

export default function App() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const f = () => setHash(location.hash);
    addEventListener('hashchange', f);
    return () => removeEventListener('hashchange', f);
  }, []);
  return hash === '#file' ? <Classic /> : <Shell />;
}

type Choice = { id: string; label: string };
type Dialog = { lines: string[]; done: (choice?: string) => void; choices?: Choice[] };

function Shell() {
  const debug = useMemo(() => new URLSearchParams(location.search).has('debug'), []);
  const [phase, setPhase] = useState<'title' | 'loading' | 'playing'>('title');
  const [opts, setOpts] = useState(loadOpts);
  const [hasSave] = useState(() => !!loadSave());
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [prompt, setPrompt] = useState<string | null>(null);
  const [card, setCard] = useState<{ name: string; time: string; key: number } | null>(null);
  const [toasts, setToasts] = useState<{ id: number; text: string }[]>([]);
  const [progress, setProgress] = useState<SaveState | null>(null);
  const [caseOpen, setCaseOpen] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [bars, setBars] = useState(false);   // ending cutscene: letterbox, no HUD, no controls
  const [npm, setNpm] = useState(0);
  const npmDone = useCallback(() => setNpm(0), []);
  const [devMsg, setDevMsg] = useState('');
  const [ending, setEnding] = useState<EndingId | null>(null);
  const [fade, setFade] = useState(false);
  const [fx, setFx] = useState<{ kind: 'flash' | 'hit' | 'dim'; key: number } | null>(null);
  const [fps, setFps] = useState(0);
  const [error, setError] = useState('');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Game | null>(null);
  const optsRef = useRef(opts);
  optsRef.current = opts;
  const lastFlash = useRef(0);

  useEffect(() => { try { localStorage.setItem(OPTS_KEY, JSON.stringify(opts)); } catch { /* ignore */ } setMuted(!opts.sound); }, [opts]);

  const ui = useMemo<UI>(() => ({
    say: (lines, done, choices) => setDialog({ lines, done, choices }),
    toast: (text) => {
      const id = Math.random();
      setToasts((t) => [...t.slice(-2), { id, text }]);
      setTimeout(() => setToasts((t) => t.filter((v) => v.id !== id)), 2800);
    },
    room: (name, time) => setCard({ name, time, key: Math.random() }),
    prompt: setPrompt,
    progress: setProgress,
    fx: (kind) => {
      if (kind === 'fade-out') return setFade(true);
      if (kind === 'fade-in') return setFade(false);
      if (kind === 'bars-on' || kind === 'bars-off') return setBars(kind === 'bars-on');
      if (kind === 'npm') return setNpm(performance.now());
      if (kind === 'flash') {
        // WCAG 2.3.1: never more than 3 flashes a second; "reduce flashing" swaps white for a dim pulse.
        const now = performance.now();
        if (now - lastFlash.current < 340) return;
        lastFlash.current = now;
        return setFx({ kind: optsRef.current.reduceFlash ? 'dim' : 'flash', key: now });
      }
      setFx({ kind: 'hit', key: performance.now() });
    },
    ending: (id) => setEnding(id),
    fps: setFps,
  }), []);

  // Developer cheat: type `git stash pop` anywhere (or tap the title credits 7 times) to restore the stashed ending.
  const unlock = useCallback(() => {
    const msg = stashed() ? 'Nothing to pop. The stash is already applied.' : 'Dropped refs/stash@{0}. Something unfinished is back.';
    popStash();
    sfx.pickup();
    if (phase === 'playing') ui.toast(`$ git stash pop · ${msg}`); else setDevMsg(`$ git stash pop · ${msg}`);
  }, [phase, ui]);
  useEffect(() => {
    let buf = '';
    const k = (e: KeyboardEvent) => {
      if (e.key.length !== 1 || e.metaKey || e.ctrlKey || e.altKey) return;
      buf = (buf + e.key.toLowerCase()).slice(-13);
      if (buf === 'git stash pop') { buf = ''; unlock(); }
    };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [unlock]);

  const starting = useRef(false);
  const [askOrient, setAskOrient] = useState(false);
  const chooseRef = useRef<((landscape: boolean) => void) | null>(null);
  const start = useCallback(async (fresh: boolean) => {
    if (starting.current) return;   // StrictMode/dev double effects and double clicks must not create two Games
    starting.current = true;
    initAudio(optsRef.current.sound);   // inside the click: browsers only allow audio after a gesture
    // The boot card (headphones; on phones, horizontal or vertical) stays up while the engine loads.
    const phone = !debug && matchMedia('(pointer: coarse)').matches;
    setAskOrient(phone);
    setPhase('loading');
    const ready = phone
      ? new Promise<void>((done) => { chooseRef.current = (landscape) => { if (landscape) goLandscape(); done(); }; })
      : new Promise<void>((done) => setTimeout(done, debug ? 0 : 2600));
    try {
      const [{ Game }] = await Promise.all([import('./game/world.ts'), ready]);
      if (fresh) clearSave();
      const g = new Game(canvasRef.current!, ui, fresh ? null : loadSave(), { reduceFlash: optsRef.current.reduceFlash, debug });
      gameRef.current = g;
      const r = stageRef.current!.getBoundingClientRect();
      g.resize(r.width, r.height);
      g.start();
      setProgress(g.state());
      setPhase('playing');
    } catch (e) {
      console.error(e);
      setError('Your browser could not start WebGL. You can still read the whole case file.');
      setPhase('title');
      starting.current = false;
    }
  }, [ui, debug]);

  // ?debug starts straight into the game (used by the automated checks).
  useEffect(() => { if (debug) void start(false); }, [debug, start]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => gameRef.current?.resize(e.contentRect.width, e.contentRect.height));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => () => { gameRef.current?.dispose(); stopAudio(); }, []);

  const game = gameRef.current;
  const overlay = caseOpen || !!ending || photoOpen;
  useEffect(() => {
    if (!game) return;
    game.paused = overlay;
    game.input.clear();
    game.input.held.clear();   // the touch deck unmounts under overlays; never leave a direction stuck
  }, [game, overlay]);

  useEffect(() => {
    if (!game) return;
    return game.input.onPress((b) => {
      if (b === 'file' && !dialog && !ending && !photoOpen && !bars) { sfx.click(); setCaseOpen((o) => !o); }
    });
  }, [game, dialog, ending, photoOpen, bars]);

  // The Mystery Girl's photo opens by itself the moment she hands it over (not when a save that has it loads)
  const hadPhoto = useRef<boolean | null>(null);
  useEffect(() => {
    if (!progress) return;
    const now = progress.have.includes('photo');
    if (hadPhoto.current === false && now) setPhotoOpen(true);
    hadPhoto.current = now;
  }, [progress]);

  useEffect(() => {
    const f = () => suspend(document.hidden);
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, []);

  const have = useMemo(() => new Set(progress?.have ?? []), [progress]);
  const objective = !have.has('brief') ? 'Check the ticket booth on the platform.'
    : !have.has('flashlight') ? 'The tunnel needs a light. Try the cyber café on G.T. Road.'
    : !have.has('fuse') ? 'Take the old rail tunnel at the end of G.T. Road, all the way down.'
    : !have.has('skills') ? 'Get the radio tower on G.T. Road running, then climb it.'
    : !progress?.flags.includes('ending') ? 'Go through the door in the fog.'
    : 'Case closed. Keep exploring, or open the file.';
  const objectiveEl = <p className="objective"><b>NEXT</b>{objective}</p>;
  const pct = Math.round((evidence.filter((e) => have.has(e.id)).length / evidence.length) * 100);

  return (
    <div className="shell">
      <div className={`stage${bars ? ' cine' : ''}`} ref={stageRef}>
        <canvas ref={canvasRef} aria-label="TRIBENI game view" role="img" />
        <div className="crt" aria-hidden="true" />
        <div className={`fade${fade ? ' on' : ''}`} aria-hidden="true" />
        {fx && <div key={fx.key} className={`fx ${fx.kind}`} aria-hidden="true" />}
        <div className="bars" aria-hidden="true" />
        {npm > 0 && <Npm key={npm} onDone={npmDone} />}

        {phase === 'playing' && (
          <>
            {card && <div key={card.key} className="card" aria-live="polite"><b>{card.name}</b><span>{card.time}</span></div>}
            <div className="hud-top">
              <button type="button" className="hud-btn" onClick={(e) => { e.currentTarget.blur(); setOpts((o) => ({ ...o, sound: !o.sound })); }} aria-label={opts.sound ? 'Mute sound' : 'Unmute sound'}>{opts.sound ? '♪' : '×'}</button>
              <button type="button" className="hud-btn file" disabled={!!dialog || bars} onClick={(e) => { e.currentTarget.blur(); sfx.click(); setCaseOpen(true); }}>MENU <small>{pct}%</small></button>
            </div>
            <div className="toasts" aria-live="polite">{toasts.map((t) => <div key={t.id} className="toast">{t.text}</div>)}</div>
            {objectiveEl}
            <p className="keys" aria-hidden="true">← → move · E use · SPACE jump · F flash · SHIFT run · M menu</p>
            {debug && <div className="fps">{fps} fps</div>}
          </>
        )}

        {phase === 'loading' && <Boot ask={askOrient} onChoose={(l) => chooseRef.current?.(l)} />}
        {phase !== 'playing' && <Title phase={phase} hasSave={hasSave} sound={opts.sound} error={error} devMsg={devMsg} onDev={unlock} onStart={start} onSound={() => setOpts((o) => ({ ...o, sound: !o.sound }))} />}
      </div>

      {phase === 'playing' && !overlay && (
        <>
          <div className="dock">
            {dialog ? (
              <DialogBox key={dialog.lines.join('|')} dialog={dialog} input={game!.input} instant={opts.reduceFlash} onDone={(c) => { const d = dialog; setDialog(null); voice(null); d.done(c); }} />
            ) : prompt ? (
              <button type="button" className="prompt" onClick={(e) => { e.currentTarget.blur(); game!.input.down('up'); game!.input.up('up'); }}>✋ {prompt}</button>
            ) : bars ? null : objectiveEl}
          </div>
          {!bars && <Deck input={game!.input} />}
        </>
      )}

      {caseOpen && progress && game && (
        <Pause
          have={have} flags={progress.flags} fixed={progress.fixed} time={progress.time ?? 0} room={progress.room} status={game.status()}
          sound={opts.sound} reduceFlash={opts.reduceFlash}
          onSound={(v) => setOpts((o) => ({ ...o, sound: v }))}
          onReduceFlash={(v) => { setOpts((o) => ({ ...o, reduceFlash: v })); game.setOpts({ reduceFlash: v }); }}
          onRestart={() => { clearSave(); location.reload(); }}
          onClose={() => setCaseOpen(false)}
        />
      )}
      {photoOpen && <Photo onClose={() => setPhotoOpen(false)} />}
      {ending && progress && (
        <Ending id={ending} have={have} fixed={progress.fixed} time={progress.time ?? 0}
          onClose={() => setEnding(null)} onFile={() => { setEnding(null); setCaseOpen(true); }} onTitle={() => location.reload()} />
      )}
    </div>
  );
}

function DialogBox({ dialog, input, instant, onDone }: { dialog: Dialog; input: Input; instant: boolean; onDone(choice?: string): void }) {
  const [i, setI] = useState(0);
  const [n, setN] = useState(0);
  const [pick, setPick] = useState(0);
  const raw = dialog.lines[i];
  const who = splitLine(raw);
  const line = display(who ? who.text : raw);
  const full = instant || n >= line.length;
  const last = i + 1 >= dialog.lines.length;
  const choosing = full && last && !!dialog.choices?.length;
  // a choice must be a decision, not the tail end of mashing through the lines before it
  const [armedAt, setArmedAt] = useState(Infinity);
  useEffect(() => { setArmedAt(choosing ? performance.now() + 1200 : Infinity); }, [choosing]);
  // speak the line (if it was voiced) as soon as it appears; the next line cuts it off
  useEffect(() => { const id = voiceId(raw); voice(splitLine(raw) && VOICED.has(id) ? id : null); }, [raw]);
  useEffect(() => {
    if (full) return;
    const id = setTimeout(() => { setN((v) => v + 2); if (n % 8 === 0) sfx.text(); }, 22);
    return () => clearTimeout(id);
  }, [n, full]);
  const advance = useCallback(() => {
    if (!full) return setN(line.length);
    if (choosing) { if (performance.now() < armedAt) return; sfx.click(); return onDone(dialog.choices![pick].id); }
    if (!last) { setI(i + 1); setN(0); } else onDone();
  }, [full, line, i, last, choosing, pick, dialog.choices, onDone, armedAt]);
  useEffect(() => input.onPress((b) => {
    if (choosing && (b === 'left' || b === 'right')) { sfx.text(); setPick((v) => (v + (b === 'right' ? 1 : -1) + dialog.choices!.length) % dialog.choices!.length); return; }
    if (b === 'up' || b === 'flash' || b === 'jump') advance();
  }), [input, advance, choosing, dialog.choices]);
  const shown = full ? line : line.slice(0, n);
  return (
    <div className="dialog re-dialog" onClick={choosing ? undefined : advance} role="button" tabIndex={-1} aria-label="Continue">
      {who && <span className="speaker">{who.speaker}</span>}
      <p aria-hidden="true">{shown}</p>
      <p className="sr" aria-live="polite">{who ? `${who.speaker}: ` : ''}{line}</p>
      {choosing ? (
        <div className="re-choices" role="listbox" aria-label="Choose">
          {dialog.choices!.map((c, k) => (
            <button key={c.id} type="button" role="option" aria-selected={k === pick} className={k === pick ? 'on' : ''}
              onClick={(e) => { e.stopPropagation(); sfx.click(); onDone(c.id); }} onPointerEnter={() => setPick(k)}>{c.label}</button>
          ))}
        </div>
      ) : full && <span className="more" aria-hidden="true">{last ? '■' : '▼'}</span>}
    </div>
  );
}

/** The chai ending's punchline, typed out like a real install. */
function Npm({ onDone }: { onDone(): void }) {
  const [t, setT] = useState(0);
  useEffect(() => {
    const t0 = performance.now();
    const id = setInterval(() => { const e = performance.now() - t0; setT(e); if (e > 5600) { clearInterval(id); onDone(); } }, 40);
    return () => clearInterval(id);
  }, [onDone]);
  const typed = 'npm install chai'.slice(0, Math.max(0, Math.floor((t - 300) / 75)));
  useEffect(() => { if (typed) sfx.text(); }, [typed]);
  const spin = '⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏'[Math.floor(t / 80) % 10];
  return (
    <div className="npm-term" role="status">
      <p><span className="ps">~/tribeni $</span> {typed}{t < 1900 && <i className="cur">▋</i>}</p>
      {t >= 1900 && t < 3300 && <p className="dim">{spin} reify:chai: http fetch GET 200 https://registry.npmjs.org/chai</p>}
      {t >= 3300 && <p>added 1 package, and audited 1,338 packages in 0.2s</p>}
      {t >= 3700 && <p className="ok">found <b>0</b> vulnerabilities</p>}
      {t >= 4100 && <p><span className="ps">~/tribeni $</span> <i className="cur">▋</i></p>}
    </div>
  );
}

function Deck({ input }: { input: Input }) {
  const pad = useRef<HTMLDivElement>(null);
  const setDir = (d: Btn | null) => (['left', 'right'] as Btn[]).forEach((b) => (b === d ? input.down(b) : input.up(b)));
  const side = (e: React.PointerEvent) => {
    const r = pad.current!.getBoundingClientRect();
    return e.clientX < r.left + r.width / 2 ? 'left' : 'right';
  };
  const hold = (b: Btn) => ({
    onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); input.down(b); },
    onPointerUp: () => input.up(b),
    onPointerCancel: () => input.up(b),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });
  return (
    <div className="deck">
      <div
        className="pad" ref={pad} role="group" aria-label="Move"
        onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); setDir(side(e)); }}
        onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) setDir(side(e)); }}
        onPointerUp={() => setDir(null)} onPointerCancel={() => setDir(null)} onContextMenu={(e) => e.preventDefault()}
      >
        <span aria-hidden="true">◀</span><span aria-hidden="true">▶</span>
      </div>
      <div className="acts">
        <button type="button" className="act use" aria-label="Use / talk / enter" {...hold('up')}>✋</button>
        <button type="button" className="act jump" aria-label="Jump" {...hold('jump')}>⤒</button>
        <button type="button" className="act flash" aria-label="Flash the light" {...hold('flash')}>⚡</button>
      </div>
    </div>
  );
}

/** Horizontal, as far as the browser allows: fullscreen + orientation lock works on Android; iOS can only be asked. */
function goLandscape() {
  const o = screen.orientation as ScreenOrientation & { lock?(kind: string): Promise<void> };
  document.documentElement.requestFullscreen?.().then(() => o.lock?.('landscape')).catch(() => { /* iOS / desktop: the boot card asks them to turn it */ });
}
