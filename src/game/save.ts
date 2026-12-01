// Save format + loader, kept apart from world.ts so the title screen can check for a save without loading three.js.
import { roomById } from './rooms.ts';

export type SaveState = { room: string; x: number; have: string[]; flags: string[]; fixed: number; time?: number };
export const SAVE_KEY = 'kuasha.save.v1';

export function loadSave(): SaveState | null {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null');
    if (!s || !Object.prototype.hasOwnProperty.call(roomById, s.room) || !Array.isArray(s.have)) return null;
    return { room: s.room, x: Number.isFinite(s.x) ? s.x : 2, have: s.have, flags: Array.isArray(s.flags) ? s.flags : [], fixed: Number.isFinite(s.fixed) ? s.fixed : 0, time: Number.isFinite(s.time) ? s.time : 0 };
  } catch {
    return null;
  }
}

export function clearSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch { /* storage blocked */ }
}
