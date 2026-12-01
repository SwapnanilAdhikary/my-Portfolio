// Segmented low-poly NPCs (rigid limbs on pivots, like PS1 models) and glitch creatures.
// ponytail: NPCs stay low-poly until their sprites are generated; the investigator is a sprite (sprite.ts).
import * as THREE from 'three';
import { mat, glow } from './ps1.ts';
import { faceTex } from './textures.ts';

type Look = { skin: string; hair: string; top: string; legs: string; shoes?: string; hat?: 'cap' | 'monkey'; extra?: 'stick' | 'shawl' | 'glasses' };

const LOOKS: Record<string, Look> = {
  chai: { skin: '#9a6a48', hair: '#ddd8cc', top: '#ece6d6', legs: '#5a4a3a', hat: 'monkey', extra: 'shawl' },
  watchman: { skin: '#8d5f40', hair: '#1c1714', top: '#8a7a50', legs: '#6e623f', hat: 'cap', extra: 'stick' },
  swapnanil: { skin: '#9b6646', hair: '#121010', top: '#22304a', legs: '#2b2b30', extra: 'glasses' },
  audience: { skin: '#0c0c0e', hair: '#08080a', top: '#0e0e12', legs: '#0e0e12' },
};

const box = (w: number, h: number, d: number, m: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z);
  return mesh;
};

export type Rig = {
  root: THREE.Group; body: THREE.Group; head: THREE.Object3D;
  armL: THREE.Group; armR: THREE.Group; legL: THREE.Group; legR: THREE.Group;
  pose(phase: number, amount: number, aim: boolean): void;
};

export function makeCharacter(kind: keyof typeof LOOKS, sitting = false): Rig {
  const L = LOOKS[kind];
  const c = (hex: string) => mat({ color: hex });
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const limb = (x: number, y: number, w: number, h: number, color: string, shoe?: string) => {
    const g = new THREE.Group();
    g.position.set(x, y, 0);
    g.add(box(w, h, w + 0.02, c(color), 0, -h / 2, 0));
    if (shoe) g.add(box(w + 0.02, 0.08, w + 0.12, c(shoe), 0, -h + 0.02, 0.04));
    body.add(g);
    return g;
  };
  const legL = limb(-0.11, 0.86, 0.16, 0.84, L.legs, L.shoes ?? '#1a1512');
  const legR = limb(0.11, 0.86, 0.16, 0.84, L.legs, L.shoes ?? '#1a1512');
  body.add(box(0.46, 0.64, 0.27, c(L.top), 0, 1.18, 0));
  if (L.extra === 'shawl') body.add(box(0.56, 0.3, 0.33, c('#6e1f2a'), 0, 1.36, 0));
  const armL = limb(-0.3, 1.46, 0.13, 0.62, L.top);
  const armR = limb(0.3, 1.46, 0.13, 0.62, L.top);
  for (const a of [armL, armR]) a.add(box(0.11, 0.1, 0.11, c(L.skin), 0, -0.66, 0));
  if (L.extra === 'stick') { const s = box(0.04, 1.1, 0.04, c('#5a3d22'), 0, -0.6, 0.1); armR.add(s); }

  // Head: face texture on the front (+z) face only.
  const skin = c(L.skin);
  const face = mat({ map: faceTex(L.skin, kind === 'audience' ? L.skin : '#111'), worldUV: false });
  const head = box(0.27, 0.3, 0.28, [skin, skin, skin, skin, face, skin], 0, 1.66, 0);
  body.add(head);
  head.add(box(0.29, 0.1, 0.3, c(L.hair), 0, 0.12, -0.01));
  if (L.extra === 'glasses') head.add(box(0.24, 0.05, 0.02, c('#0b0b0b'), 0, 0.02, 0.15));
  if (L.hat === 'cap') head.add(box(0.3, 0.08, 0.3, c('#4d4630'), 0, 0.17, 0), box(0.26, 0.02, 0.12, c('#3a3524'), 0, 0.13, 0.18));
  if (L.hat === 'monkey') head.add(box(0.31, 0.2, 0.31, c('#3f4a6a'), 0, 0.1, -0.02));

  if (sitting) {
    for (const l of [legL, legR]) l.rotation.x = -Math.PI / 2;
    body.position.y = -0.42;
  }

  return {
    root, body, head, armL, armR, legL, legR,
    pose(phase, amount, aim) {
      if (sitting) return;
      const s = Math.sin(phase) * 0.62 * amount;
      legL.rotation.x = s; legR.rotation.x = -s;
      armL.rotation.x = -s * 0.8;
      armR.rotation.x = aim ? -1.35 + Math.sin(phase * 0.5) * 0.04 : s * 0.8;
      body.position.y = Math.abs(Math.cos(phase)) * 0.045 * amount;
    },
  };
}

/** A glitch: a jittering black shard-cluster with red eyes. */
export function makeGlitch() {
  const g = new THREE.Group();
  const black = mat({ color: '#070708', unique: true });
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 0), black);
  g.add(core);
  for (let i = 0; i < 5; i++) {
    const s = new THREE.Mesh(new THREE.TetrahedronGeometry(0.18 + Math.random() * 0.12), black);
    s.position.set((Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.3);
    s.rotation.set(Math.random() * 6, Math.random() * 6, 0);
    core.add(s);
  }
  const eye = mat({ color: '#ff2a2a', emissive: 1.4 });
  core.add(box(0.07, 0.05, 0.02, eye, -0.1, 0.06, 0.33), box(0.07, 0.05, 0.02, eye, 0.1, 0.06, 0.33));
  const halo = new THREE.Mesh(new THREE.SphereGeometry(0.5, 6, 4), glow('#ff0030', 0.05));
  g.add(halo);
  return { group: g, core, body: black, halo };
}
