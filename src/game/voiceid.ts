// Stable id for a voiced line (FNV-1a, 32-bit). Shared by the game and art/voice/lines.ts so both agree on file names.
export function voiceId(line: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < line.length; i++) { h ^= line.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}
/** "SPEAKER: [cue] text" -> speaker and text; narration (no speaker) is not voiced. */
export function splitLine(line: string): { speaker: string; text: string } | null {
  const m = /^(DETECTIVE|CHAI SELLER|WATCHMAN|SWAPNANIL|RADIO|PHONE|MYSTERY GIRL): (.*)$/.exec(line);   // the cast; "SUBJECT:" in a file is not a voice
  return m ? { speaker: m[1], text: m[2] } : null;
}
/** What the player reads: voice-direction cues like [whispers] are for the actor, not the screen. */
export const display = (line: string) => line.replace(/\s*\[[^\]]+\]\s*/g, ' ').replace(/\s+([,.!?])/g, '$1').trim();
