import { useEffect, useRef } from 'react';
import { ENDINGS, type EndingId } from '../game/story.ts';
import { playMusic } from '../game/audio.ts';
import { profile, evidence, badges } from '../data.ts';
import { endingsFound } from './Title.tsx';
import { fmtTime } from './Pause.tsx';
import { LORE_COUNT, loreFound } from './CaseFile.tsx';

type Props = { id: EndingId; have: Set<string>; fixed: number; time: number; onClose(): void; onTitle(): void; onFile(): void };

/** S/A/B/C, survival-horror style: how much of him you found, how long it took. */
export function rank(have: Set<string>, time: number) {
  const ev = evidence.filter((e) => have.has(e.id)).length / evidence.length;
  const notes = loreFound(have) / LORE_COUNT;
  const tr = badges.filter((b) => have.has(b.id)).length / badges.length;
  const score = ev * 50 + notes * 20 + tr * 20 + (time < 20 * 60 ? 10 : time < 35 * 60 ? 5 : 0);
  return score >= 85 ? 'S' : score >= 65 ? 'A' : score >= 40 ? 'B' : 'C';
}

export function Ending(p: Props) {
  const e = ENDINGS[p.id];
  const found = new Set(endingsFound());
  const ref = useRef<HTMLAnchorElement>(null);
  useEffect(() => { ref.current?.focus(); playMusic(p.id === 'chai' ? 'dawn' : 'title', 0.55); }, [p.id]);
  return (
    <div className="re-ending" role="dialog" aria-modal="true" aria-labelledby="end-title" data-native-keys>
      <p className="re-end-n">ENDING {e.n}</p>
      <h2 id="end-title">{e.title}</h2>
      <p className="re-end-tag">{e.tag}</p>
      <div className="re-results">
        <dl>
          <dt>CLEAR TIME</dt><dd>{fmtTime(p.time)}</dd>
          <dt>EVIDENCE</dt><dd>{evidence.filter((v) => p.have.has(v.id)).length} / {evidence.length}</dd>
          <dt>NOTES</dt><dd>{loreFound(p.have)} / {LORE_COUNT}</dd>
          <dt>TROPHIES</dt><dd>{badges.filter((b) => p.have.has(b.id)).length} / {badges.length}</dd>
          <dt>GLITCHES FIXED</dt><dd>{p.fixed}</dd>
        </dl>
        <div className="re-rank"><small>RANK</small><b>{rank(p.have, p.time)}</b></div>
      </div>
      <ol className="re-end-list" aria-label="Endings found">
        {(Object.keys(ENDINGS) as EndingId[]).filter((k) => !ENDINGS[k].secret || found.has(k)).map((k) => (
          <li key={k} className={found.has(k) ? 'got' : ''}>{ENDINGS[k].n}. {found.has(k) ? ENDINGS[k].title : '? ? ?'}</li>
        ))}
      </ol>
      <p className="re-end-who">{profile.name} · {profile.role} · {profile.location}</p>
      <div className="cta">
        <a ref={ref} className="primary" href={`mailto:${profile.email}?subject=Found%20you%20in%20Tribeni`}>Email me</a>
        {profile.links.map((l) => <a key={l.url} href={l.url} target="_blank" rel="noreferrer">{l.label}</a>)}
        <a href={profile.resume} download>Resume (PDF)</a>
      </div>
      <div className="end-actions">
        <button type="button" onClick={p.onClose}>Keep exploring</button>
        <button type="button" onClick={p.onFile}>Open the files</button>
        <button type="button" onClick={p.onTitle}>Title screen</button>
      </div>
    </div>
  );
}
