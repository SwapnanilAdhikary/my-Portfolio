// Prints every voiced line in the game as JSON: node art/voice/lines.ts > art/voice/lines.json
import { INTRO, TALK, PHONE, TAPE, ROOFTOP, MISSING, ENDINGS } from '../../src/game/story.ts';
import { rooms } from '../../src/game/rooms.ts';
import { voiceId, splitLine } from '../../src/game/voiceid.ts';

const all = [
  ...INTRO, ...PHONE, ...TAPE, ...ROOFTOP, ...MISSING,
  ...Object.values(TALK).flatMap((t) => [...t.rounds.flat(), ...t.after]),
  ...Object.values(ENDINGS).flatMap((e) => [...e.beats.flat(), ...e.epilogue.lines]),
  ...rooms.flatMap((r) => r.things.flatMap((t) => ('lines' in t ? t.lines : []))),
];
const out = new Map<string, { id: string; speaker: string; text: string }>();
for (const line of all) {
  const s = splitLine(line);
  if (s) out.set(voiceId(line), { id: voiceId(line), ...s });
}
console.log(JSON.stringify([...out.values()], null, 1));
