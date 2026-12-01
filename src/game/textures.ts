// Procedural low-res textures drawn on canvas. NearestFilter + no mipmaps = PS1 shimmer.
import * as THREE from 'three';

const cache = new Map<string, THREE.CanvasTexture>();

export function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function make(key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D, r: () => number) => void, repeat = true) {
  const hit = cache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  draw(g, rng(key.length * 7919 + w));
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  cache.set(key, t);
  return t;
}

const shade = (hex: string, k: number) => {
  const c = new THREE.Color(hex).multiplyScalar(k);
  return `#${c.getHexString()}`;
};

function noise(g: CanvasRenderingContext2D, r: () => number, w: number, h: number, base: string, amt = 0.18, px = 1, y0 = 0) {
  g.fillStyle = base; g.fillRect(0, y0, w, h);
  for (let y = y0; y < y0 + h; y += px) for (let x = 0; x < w; x += px) {
    g.fillStyle = shade(base, 1 - amt + r() * amt * 2);
    g.fillRect(x, y, px, px);
  }
}

type Painter = (g: CanvasRenderingContext2D, r: () => number) => void;
const S = 32;
const painters: Record<string, Painter> = {
  white: (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, S, S); },
  concrete: (g, r) => {
    noise(g, r, S, S, '#77746c', 0.12);
    g.fillStyle = '#4c4a45'; g.fillRect(0, 31, S, 1); g.fillRect(31, 0, 1, S);
    for (let i = 0; i < 6; i++) { g.fillStyle = '#5a5852'; g.fillRect(r() * S, r() * S, 2, 1); }
  },
  asphalt: (g, r) => {
    noise(g, r, S, S, '#2c2d31', 0.25);
    for (let i = 0; i < 10; i++) { g.fillStyle = '#4f5866'; g.fillRect(r() * S, r() * S, 1 + r() * 3, 1); }
  },
  tile: (g, r) => {
    for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) {
      g.fillStyle = (x + y) % 2 ? '#8b8a7c' : '#a4a08c'; g.fillRect(x * 16, y * 16, 16, 16);
    }
    for (let i = 0; i < 60; i++) { g.fillStyle = 'rgba(40,40,30,.15)'; g.fillRect(r() * S, r() * S, 1, 1); }
    g.fillStyle = '#545248'; g.fillRect(0, 0, S, 1); g.fillRect(0, 16, S, 1); g.fillRect(0, 0, 1, S); g.fillRect(16, 0, 1, S);
  },
  planks: (g, r) => {
    for (let y = 0; y < S; y += 8) {
      const b = ['#5d3f28', '#6b4a2f', '#553a25', '#614329'][(y / 8) | 0];
      noise(g, r, S, 8, b, 0.08, 1, y);
      g.fillStyle = '#2e1f14'; g.fillRect(0, y + 7, S, 1); g.fillRect(((r() * S) | 0), y, 1, 7);
    }
  },
  wood: (g, r) => {
    noise(g, r, S, S, '#4a3422', 0.1);
    for (let x = 0; x < S; x += 8) { g.fillStyle = '#2b1d12'; g.fillRect(x, 0, 1, S); }
    g.fillStyle = '#5c4430'; g.fillRect(0, 20, S, 2);
  },
  plaster: (g, r) => {
    noise(g, r, S, S, '#b7ae8f', 0.07);
    for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(70,60,40,.18)'; g.fillRect(r() * S, r() * S * 0.5 + 16, 3 + r() * 6, 6 + r() * 10); }
  },
  brick: (g, r) => {
    noise(g, r, S, S, '#4a2a22', 0.1);
    for (let y = 0; y < S; y += 8) for (let x = (y / 8) % 2 ? -8 : 0; x < S; x += 16) {
      g.fillStyle = shade('#8a4a36', 0.8 + r() * 0.3); g.fillRect(x + 1, y + 1, 14, 6);
    }
  },
  tin: (g, r) => {
    for (let x = 0; x < S; x += 4) { g.fillStyle = '#6e7377'; g.fillRect(x, 0, 2, S); g.fillStyle = '#4b4f53'; g.fillRect(x + 2, 0, 2, S); }
    for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(140,70,30,.5)'; g.fillRect(r() * S, 0, 1 + r() * 2, r() * S); }
  },
  rock: (g, r) => {
    noise(g, r, S, S, '#3a342e', 0.3, 2);
    for (let i = 0; i < 5; i++) { g.fillStyle = '#211d19'; g.fillRect(r() * S, r() * S, 4 + r() * 8, 1); }
  },
  rust: (g, r) => {
    noise(g, r, S, S, '#6b3a22', 0.2, 2);
    g.fillStyle = '#3a1f12'; g.fillRect(0, 15, S, 1); g.fillRect(15, 0, 1, S);
    g.fillStyle = '#a0663f'; for (const [x, y] of [[3, 3], [28, 3], [3, 28], [28, 28]]) g.fillRect(x, y, 2, 2);
  },
  metal: (g, r) => {
    noise(g, r, S, S, '#3d4248', 0.1);
    g.fillStyle = '#1c1f22'; for (let i = 0; i < S; i += 4) { g.fillRect(i, 0, 1, S); g.fillRect(0, i, S, 1); }
  },
  die: (g, r) => {
    g.fillStyle = '#1b1530'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 18; i++) {
      g.fillStyle = r() > 0.5 ? '#b58a2c' : '#6a4ec0';
      const x = (r() * S) | 0, y = (r() * S) | 0;
      if (r() > 0.5) g.fillRect(x, y, 6 + r() * 12, 1); else g.fillRect(x, y, 1, 6 + r() * 12);
    }
  },
  dirt: (g, r) => noise(g, r, S, S, '#3b3226', 0.25, 2),
  zinc: (g, r) => {
    noise(g, r, S, S, '#6f7c86', 0.08);
    for (let x = 0; x < S; x += 8) { g.fillStyle = '#4a545c'; g.fillRect(x, 0, 1, S); g.fillStyle = '#9aa6ae'; g.fillRect(x + 1, 0, 1, S); }
  },
  curtain: (g) => {
    for (let x = 0; x < S; x++) { const k = 0.55 + 0.45 * Math.sin((x / S) * Math.PI * 4); g.fillStyle = shade('#7a1220', k); g.fillRect(x, 0, 1, S); }
  },
  pine: (g, r) => noise(g, r, S, S, '#13231c', 0.35, 2),
  bark: (g, r) => noise(g, r, S, S, '#2a1d15', 0.3, 2),
  hill: (g, r) => noise(g, r, S, S, '#10161a', 0.2, 4),
};

// Hand-painted tiles generated with agent-sprite-forge (fal.ai) and sliced by art/textures.py.
const PAINTED = new Set(['asphalt', 'plaster', 'brick', 'tin', 'planks', 'tile', 'rock', 'rust', 'zinc', 'wood', 'curtain', 'die', 'metal', 'dirt', 'concrete', 'pine', 'hill']);
const painted = new Map<string, THREE.Texture>();
const loader = new THREE.TextureLoader();

export function tex(name: string) {
  if (!PAINTED.has(name)) return make(name, S, S, painters[name] ?? painters.white);
  let t = painted.get(name);
  if (!t) {
    t = loader.load(`/tex/${name}.png`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.NearestFilter;            // chunky texels up close, like the real thing
    t.minFilter = THREE.LinearMipmapLinearFilter; // but no shimmer when far away
    painted.set(name, t);
  }
  return t;
}

/** Big painted backdrops (night ridge, Paris dawn). */
export function backdrop(name: string) {
  const t = loader.load(`/tex/${name}.jpg`);
  t.wrapS = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearFilter;
  return t;
}

/** Text drawn on a small canvas: signs, posters, CRT screens, chalkboards. */
export function textTex(text: string, w: number, h: number, bg: string, fg: string, font = 'bold 9px monospace', align: CanvasTextAlign = 'center') {
  return make(`t:${text}:${w}:${h}:${bg}:${fg}:${font}:${align}`, w, h, (g, r) => {
    if (bg === 'chalk') { noise(g, r, w, h, '#1f2a22', 0.08, 2); fg = '#d8dccf'; } else if (bg !== 'none') { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
    g.fillStyle = fg; g.font = font; g.textAlign = align; g.textBaseline = 'middle';
    const lines = text.split('\n');
    const lh = h / (lines.length + 0.6);
    lines.forEach((l, i) => g.fillText(l, align === 'center' ? w / 2 : 4, lh * (i + 0.8)));
  }, false);
}

/** Face: two eyes and a mouth on skin, drawn on the front face of the head box. */
export function faceTex(skin: string, eyes = '#111', mouth = '#5a2b22') {
  return make(`face:${skin}:${eyes}`, 8, 8, (g) => {
    g.fillStyle = skin; g.fillRect(0, 0, 8, 8);
    g.fillStyle = eyes; g.fillRect(1, 3, 2, 1); g.fillRect(5, 3, 2, 1);
    g.fillStyle = mouth; g.fillRect(3, 6, 2, 1);
  }, false);
}

/** Animated static: a texture whose canvas is redrawn by the caller each frame. */
export function staticTex() {
  const c = document.createElement('canvas');
  c.width = 32; c.height = 24;
  const g = c.getContext('2d')!;
  const t = new THREE.CanvasTexture(c);
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  const redraw = () => {
    const d = g.createImageData(32, 24);
    for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
    g.putImageData(d, 0, 0);
    t.needsUpdate = true;
  };
  redraw();
  return { tex: t, redraw };
}
