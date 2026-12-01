// WebAudio: generated music beds (fal.ai Stable Audio 3, looped by art/audio/loop.py) and sampled horror effects,
// over procedural beds, a music-box motif and synth blips for everything small.
type Bed = { gain: GainNode; stop: () => void };

let ctx: AudioContext | null = null;
let master: GainNode;
let noiseBuf: AudioBuffer;
let bed: Bed | null = null;
let bedKind = '';
let muted = false;
let motifTimer = 0;

export function initAudio(on: boolean) {
  muted = !on;
  if (ctx) return;
  try {
    ctx = new AudioContext();
  } catch {
    return;
  }
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.8;
  master.connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  motifTimer = window.setInterval(() => { if (!muted && Math.random() < 0.5) motif(); }, 14000);
}

export function setMuted(m: boolean) {
  muted = m;
  if (ctx) master.gain.setTargetAtTime(m ? 0 : 0.8, ctx.currentTime, 0.1);
}

export function suspend(s: boolean) {
  if (!ctx) return;
  if (s) void ctx.suspend(); else void ctx.resume();
}

export function stopAudio() {
  window.clearInterval(motifTimer);
  bed?.stop();
  music?.src.stop(); tension?.src.stop();
  music = tension = null; musicName = '';
  void ctx?.close();
  ctx = null; bed = null; bedKind = '';
}

const noise = (filter: BiquadFilterType, freq: number, q = 1) => {
  const src = ctx!.createBufferSource();
  src.buffer = noiseBuf; src.loop = true;
  const f = ctx!.createBiquadFilter();
  f.type = filter; f.frequency.value = freq; f.Q.value = q;
  src.connect(f);
  return { src, f };
};

// ── files: decoded once, on first use (each room only fetches its own bed)
const files = new Map<string, Promise<AudioBuffer | null>>();
function load(name: string) {
  if (!ctx) return Promise.resolve(null);
  let p = files.get(name);
  if (!p) {
    const c = ctx;
    p = fetch(`/audio/${name}.mp3`).then((r) => r.arrayBuffer()).then((b) => c.decodeAudioData(b)).catch(() => null);
    files.set(name, p);
  }
  return p;
}

type Loop = { src: AudioBufferSourceNode; gain: GainNode };
let music: Loop | null = null, tension: Loop | null = null, musicName = '';
function startLoop(name: string, vol: number, fade = 2): Promise<Loop | null> {
  return load(name).then((buf) => {
    if (!buf || !ctx) return null;
    const src = ctx.createBufferSource(), gain = ctx.createGain();
    src.buffer = buf; src.loop = true;
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(vol, ctx.currentTime, fade / 3);
    src.connect(gain).connect(master);
    src.start(0, Math.random() * buf.duration * 0.5);   // never the same entrance twice
    return { src, gain };
  });
}
function stopLoop(l: Loop | null, fade = 1.5) {
  if (!l || !ctx) return;
  l.gain.gain.setTargetAtTime(0, ctx.currentTime, fade / 3);
  const src = l.src;
  setTimeout(() => { try { src.stop(); } catch { /* already stopped */ } }, fade * 1500);
}

/** The room's music bed: rain, hum, cave, wind, dawn or title. */
export function playMusic(name: string, vol = 0.55) {
  if (!ctx || name === musicName) return;
  musicName = name;
  stopLoop(music);
  music = null;
  void startLoop(name, vol).then((l) => { if (musicName === name) music = l; else stopLoop(l, 0.1); });
}

let tensionLevel = 0, tensionStarting = false;
/** 0..1: how close the glitches are. The tension bed swells in and drains away. */
export function setTension(level: number) {
  if (!ctx) return;
  const lv = Math.max(0, Math.min(1, level));
  if (lv > 0 && !tension && !tensionStarting) {
    tensionStarting = true;
    void startLoop('tension', 0, 0.1).then((l) => { tension = l; tensionStarting = false; });
  }
  if (tension && Math.abs(lv - tensionLevel) > 0.02) {
    tension.gain.gain.setTargetAtTime(lv * 0.6, ctx.currentTime, 0.6);
    tensionLevel = lv;
  }
}

// ── voice acting (ElevenLabs v3 via fal, art/voice/gen.py): one line at a time, cut when the next one starts
let speaking: AudioBufferSourceNode | null = null;
const voices = new Map<string, Promise<AudioBuffer | null>>();
export function voice(id: string | null) {
  try { speaking?.stop(); } catch { /* already over */ }
  speaking = null;
  if (!id || !ctx) return;
  const c = ctx;
  let p = voices.get(id);
  if (!p) {
    p = fetch(`/voice/${id}.mp3`).then((r) => r.arrayBuffer()).then((b) => c.decodeAudioData(b)).catch(() => null);
    voices.set(id, p);
  }
  void p.then((buf) => {
    if (!buf || !ctx || ctx.state !== 'running') return;
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = buf; g.gain.value = 1.15;
    src.connect(g).connect(master);
    src.start();
    speaking = src;
    // duck the music under the voice
    music?.gain.gain.setTargetAtTime(0.2, ctx.currentTime, 0.2);
    src.onended = () => { if (speaking === src && ctx && music) music.gain.gain.setTargetAtTime(0.55, ctx.currentTime, 0.6); };
  });
}

/** A one-shot sample from public/audio (sfx-*.mp3). */
function sample(name: string, vol = 1, pan = 0, rate = 1) {
  void load(`sfx-${name}`).then((buf) => {
    if (!buf || !ctx || ctx.state !== 'running') return;
    const src = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner();
    src.buffer = buf; src.playbackRate.value = rate;
    g.gain.value = vol; p.pan.value = pan;
    src.connect(g).connect(p).connect(master);
    src.start();
  });
}

/** Crossfade to an ambience bed for the room (procedural texture under the music bed). */
export function ambience(kind: string) {
  if (!ctx || kind === bedKind) return;
  bedKind = kind;
  playMusic(kind);
  const old = bed;
  if (old) { old.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.4); setTimeout(old.stop, 2000); }
  const out = ctx.createGain();
  out.gain.value = 0;
  out.gain.setTargetAtTime(1, ctx.currentTime, 0.6);
  out.connect(master);
  const stops: (() => void)[] = [];
  const add = (node: AudioScheduledSourceNode, tail: AudioNode, vol: number) => {
    const g = ctx!.createGain(); g.gain.value = vol;
    tail.connect(g).connect(out);
    node.start();
    stops.push(() => node.stop());
  };
  // A low detuned drone under everything (except dawn, which gets a warm major pad).
  const pad = kind === 'dawn' ? [130.8, 164.8, 196] : [55, 55.4, 82.4];
  for (const hz of pad) {
    const o = ctx.createOscillator();
    o.type = kind === 'dawn' ? 'triangle' : 'sawtooth'; o.frequency.value = hz;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = kind === 'dawn' ? 900 : 240;
    o.connect(lp);
    add(o, lp, kind === 'dawn' ? 0.012 : 0.02);
  }
  if (kind === 'rain' || kind === 'wind') { const n = noise('bandpass', 1800, 0.4); add(n.src, n.f, 0.22); }
  if (kind === 'wind' || kind === 'cave') {
    const n = noise('lowpass', 420, 2);
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.13;
    const lg = ctx.createGain(); lg.gain.value = 260;
    lfo.connect(lg).connect(n.f.frequency); lfo.start(); stops.push(() => lfo.stop());
    add(n.src, n.f, kind === 'cave' ? 0.12 : 0.3);
  }
  if (kind === 'hum') {   // 50 Hz mains + tube buzz
    for (const hz of [50, 100, 150]) {
      const o = ctx.createOscillator(); o.frequency.value = hz;
      add(o, o, 0.03 / (hz / 50));
    }
  }
  if (kind === 'cave') {
    const mine = out;   // this bed's drip loop dies with the bed, even if we come back to a cave quickly
    const drip = () => { if (bed?.gain === mine) { blip(1400 + Math.random() * 900, 0.05, 'sine', 0.08); setTimeout(drip, 1500 + Math.random() * 4000); } };
    setTimeout(drip, 1200);
  }
  if (kind === 'dawn') { const n = noise('highpass', 3000, 0.3); add(n.src, n.f, 0.02); }
  bed = { gain: out, stop: () => stops.forEach((s) => s()) };
}

function blip(freq: number, dur: number, type: OscillatorType = 'square', vol = 0.12, slide = 0, when = 0) {
  if (!ctx || ctx.state !== 'running') return;   // timers keep firing in hidden tabs; don't stack notes on a frozen clock
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t); o.stop(t + dur + 0.02);
}

function burst(filter: BiquadFilterType, freq: number, dur: number, vol: number, when = 0, pan = 0) {
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime + when;
  const { src, f } = noise(filter, freq, 1.2);
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  const p = ctx.createStereoPanner(); p.pan.value = pan;
  f.connect(g).connect(p).connect(master);
  src.start(t, Math.random()); src.stop(t + dur + 0.05);
}

function motif() {   // sparse minor music box, a little out of tune
  const notes = [659, 587, 523, 494, 440, 494, 523, 392];
  const start = (Math.random() * 3) | 0;
  for (let i = 0; i < 5; i++) blip(notes[(start + i) % notes.length] * (1 + (Math.random() - 0.5) * 0.008), 1.4, 'sine', 0.035, 0, i * 0.55);
}

export const sfx = {
  sample,
  creak: () => sample('creak', 0.6),
  phone: () => sample('phone', 0.7),
  heartbeat: () => sample('heartbeat', 0.9),
  musicbox: () => sample('musicbox', 0.6),
  groan: () => sample('groan', 0.7, 0, 0.9),
  radio: () => sample('radio', 0.8),
  step: (pan = 0) => burst('lowpass', 500 + Math.random() * 300, 0.09, 0.12, 0, pan),
  click: () => { blip(1800, 0.03, 'square', 0.06); blip(900, 0.04, 'square', 0.05, 0, 0.03); },
  flash: () => { burst('highpass', 2500, 0.25, 0.18); blip(300, 0.3, 'sawtooth', 0.08, 4); },
  hit: () => { burst('bandpass', 1200, 0.35, 0.35); blip(80, 0.3, 'square', 0.15, 0.5); },
  glitchHurt: () => { blip(220 + Math.random() * 200, 0.08, 'square', 0.08, 0.3); sample('screech', 0.25, 0, 1 + Math.random() * 0.4); },
  glitchDie: () => { for (let i = 0; i < 5; i++) blip(880 - i * 140, 0.08, 'square', 0.07, 1, i * 0.05); burst('bandpass', 3000, 0.3, 0.15); },
  pickup: () => { blip(660, 0.15, 'triangle', 0.12); blip(990, 0.3, 'triangle', 0.1, 0, 0.12); },
  door: () => { burst('lowpass', 180, 0.4, 0.4); blip(70, 0.25, 'sine', 0.2, 0.7); sample('creak', 0.35, 0, 1.1 + Math.random() * 0.3); },
  text: () => blip(320 + Math.random() * 40, 0.025, 'square', 0.025),
  static: (d = 1.2) => { burst('bandpass', 2000, d, 0.25); if (d > 1) sample('radio', 0.5); },
  stinger: () => { blip(46, 2.6, 'sawtooth', 0.18, 0.7); burst('lowpass', 300, 2.4, 0.3); blip(1244, 2.2, 'sine', 0.025, 0.98, 0.4); sample('groan', 0.5, 0, 0.8); },
  horn: () => { blip(233, 1.1, 'sawtooth', 0.08); blip(277, 1.1, 'sawtooth', 0.06); },
  clang: () => { blip(180, 0.5, 'square', 0.15, 0.6); burst('bandpass', 900, 0.4, 0.3); },
  whisper: () => { burst('bandpass', 3200, 2.2, 0.06); sample('whisper', 0.9, (Math.random() - 0.5) * 1.6); },
  thunder: () => { burst('lowpass', 120, 3, 0.3, 0.3); sample('thunder', 1); },
  lampOff: () => { blip(120, 0.12, 'square', 0.1, 0.5); burst('bandpass', 4000, 0.06, 0.1); },
  jump: () => { burst('bandpass', 900, 0.12, 0.12); blip(180, 0.12, 'sine', 0.06, 1.6); },
  land: () => { burst('lowpass', 260, 0.16, 0.3); },
};
