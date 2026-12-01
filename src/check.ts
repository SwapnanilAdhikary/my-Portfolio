// Self-check for the world data: `npm run check`. Fails loudly if a door leads nowhere,
// an id is unknown, or the game cannot be finished from a fresh save.
import assert from 'node:assert/strict';
import { rooms, roomById } from './game/rooms.ts';
import { evidence, badges, jobs, items, education } from './data.ts';
import { TALK } from './game/story.ts';

const evidenceIds = new Set(evidence.map((e) => e.id));
const badgeIds = new Set(badges.map((b) => b.id));
const recordIds = new Set([...jobs.map((j) => j.id), education.id, 'skills']);
const placed: string[] = [];

for (const r of rooms) {
  const inside = (x: number, what: string) => assert.ok(x > 0 && x < r.width, `${r.id}: ${what} x=${x} outside 0..${r.width}`);
  for (const [side, l] of Object.entries({ left: r.left, right: r.right })) {
    if (!l) continue;
    assert.ok(roomById[l.to], `${r.id}.${side} -> unknown room ${l.to}`);
    const t = roomById[l.to];
    assert.ok(l.x > 0.6 && l.x < t.width - 0.6, `${r.id}.${side} lands on ${l.to} edge (x=${l.x}) and would bounce back`);
  }
  for (const t of r.things) {
    inside(t.x, t.kind);
    if (t.kind === 'door') {
      assert.ok(roomById[t.to], `${r.id}: door to unknown room ${t.to}`);
      const to = roomById[t.to];
      assert.ok(t.tx > 0.6 && t.tx < to.width - 0.6, `${r.id}: door lands outside ${t.to} (tx=${t.tx})`);
    }
    if (t.kind === 'evidence') { assert.ok(evidenceIds.has(t.id), `${r.id}: unknown evidence ${t.id}`); placed.push(t.id); }
    if (t.kind === 'trophy') assert.ok(badgeIds.has(t.id), `${r.id}: unknown badge ${t.id}`);
    if (t.kind === 'record') assert.ok(recordIds.has(t.id), `${r.id}: unknown record ${t.id}`);
    if (t.kind === 'item') assert.ok(items[t.id], `${r.id}: unknown item ${t.id}`);
  }
  for (const g of r.glitches ?? []) inside(g.x, 'glitch');
}
assert.equal(new Set(placed).size, placed.length, 'evidence placed twice');

// Progression BFS: start at the station with nothing, keep collecting until nothing changes.
const have = new Set<string>();
const seen = new Set(['station']);
const ok = (req?: string) => !req || have.has(req);
for (let changed = true; changed; ) {
  changed = false;
  const add = (set: Set<string>, v?: string) => { if (v && !set.has(v)) { set.add(v); changed = true; } };
  for (const id of [...seen]) {
    const r = roomById[id];
    for (const l of [r.left, r.right]) if (l && ok(l.requires)) add(seen, l.to);
    for (const t of r.things) {
      if (t.kind === 'door' && ok(t.requires)) add(seen, t.to);
      if (t.kind === 'item' || t.kind === 'record' || t.kind === 'evidence') add(have, t.id);
      if (t.kind === 'note' && t.id) add(have, `lore:${t.id}`);
      if (t.kind === 'npc') Object.values(TALK[t.npc]?.gives ?? {}).forEach((g) => add(have, g));
      if (t.kind === 'trophy') { add(have, t.id); add(have, badges.find((b) => b.id === t.id)?.project); }
      if (t.kind === 'ending') add(have, 'ending');
    }
  }
}
assert.ok(have.has('ending'), 'the rooftop ending is unreachable');
const missing = [...evidenceIds, ...badgeIds, ...recordIds, ...Object.keys(items)].filter((id) => !have.has(id));
assert.deepEqual(missing, [], `never obtainable: ${missing.join(', ')}`);
const unreached = rooms.filter((r) => !seen.has(r.id)).map((r) => r.id);
assert.deepEqual(unreached, [], `rooms never reached: ${unreached.join(', ')}`);

console.log(`ok: ${rooms.length} rooms, ${evidence.length} evidence, ${badges.length} badges, game is finishable`);
