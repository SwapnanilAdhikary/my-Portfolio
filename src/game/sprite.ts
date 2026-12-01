// Hand-painted 2D sprites (made with agent-sprite-forge, packed by art/pack.py) standing in the 3D PS1 world.
import * as THREE from 'three';
import sheetData from './sprites.json';
import { mat } from './ps1.ts';

type Sheet = { url: string; frames: number; fps: number; cell: number[]; cols?: number; rows?: number; size: number[]; pad: number; anchor: number[]; height: number };
const sheets = sheetData as Record<string, Sheet>;
export type SheetName = string;

export const has = (n: string) => n in sheets;
export const frameCount = (n: string) => sheets[n].frames;
export const aspect = (n: string) => sheets[n].size[0] / sheets[n].size[1];
/** Seconds one pass of a sheet takes at its own frame rate. */
export const duration = (n: string) => (sheets[n] ? sheets[n].frames / sheets[n].fps : 0);

const loader = new THREE.TextureLoader();
const textures = new Map<string, THREE.Texture>();
function sheetTexture(s: Sheet) {
  let t = textures.get(s.url);
  if (!t) {
    t = loader.load(s.url);
    // Bilinear + mipmaps keep a painted sprite readable at 240p; the 2 px gutters stop frames bleeding.
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    textures.set(s.url, t);
  }
  return t;
}

/** One quad whose origin is the character's feet; play(name, frame) swaps sheet and frame. */
export class SpriteActor {
  mesh: THREE.Mesh;
  private material: THREE.ShaderMaterial;
  private sheet!: Sheet;
  private facing = 1;

  constructor(first: SheetName, emissive = 0.3, color = '#ffffff') {
    this.material = mat({ map: sheetTexture(sheets[first]), worldUV: false, emissive, color, side: THREE.DoubleSide, unique: true });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.material);
    this.play(first, 0);
  }

  /** Frame `frame` of sheet `name` (wraps). A sheet that was never generated keeps the current one. */
  play(name: SheetName, frame: number) {
    const s = sheets[name] ?? this.sheet;
    if (s !== this.sheet) {
      this.sheet = s;
      const [w, h] = s.size, [ax, ay] = s.anchor;
      // Move the plane so the feet anchor sits on the mesh origin.
      this.mesh.geometry.dispose();
      this.mesh.geometry = new THREE.PlaneGeometry(1, 1).translate(0.5 - ax / w, ay / h - 0.5, 0);
      this.material.uniforms.map.value = sheetTexture(s);
      this.setFacing(this.facing);
    }
    const [cw, ch] = s.cell, [w, h] = s.size, i = ((Math.floor(frame) % s.frames) + s.frames) % s.frames;
    const cols = s.cols ?? s.frames, rows = s.rows ?? 1;   // grid atlas; old packs are one row
    const W = cw * cols, H = ch * rows, c = i % cols, r = Math.floor(i / cols);
    (this.material.uniforms.uUv.value as THREE.Vector4).set((c * cw + s.pad) / W, 1 - (r * ch + s.pad + h) / H, w / W, h / H);
  }

  /** Play a sheet by elapsed seconds; one-shots hold their last frame. */
  playAt(name: SheetName, seconds: number, loop = true) {
    const s = sheets[name];
    if (!s) return this.play(name, 0);
    const f = seconds * s.fps;
    this.play(name, loop ? f : Math.min(s.frames - 1, f));
  }

  /** Stretch to an exact world size (painted fronts tiled across a lot). */
  fit(w: number, h: number) { this.mesh.scale.set(w, h, 1); }

  tint(hex: string) { (this.material.uniforms.uColor.value as THREE.Color).set(hex); }

  setFacing(f: number) {
    this.facing = f;
    const [w, h] = this.sheet.size;
    this.mesh.scale.set(this.sheet.height * (w / h) * f, this.sheet.height, 1);
  }
}
