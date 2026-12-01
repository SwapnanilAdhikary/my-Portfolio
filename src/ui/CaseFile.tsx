import { useState } from 'react';
import { profile, jobs, education, badges, evidence, skills } from '../data.ts';
import { rooms } from '../game/rooms.ts';
import { display } from '../game/voiceid.ts';

// Every lore scrap in the world, in the order you'd walk past them.
const LORE = rooms.flatMap((r) => r.things.flatMap((t) => (t.kind === 'note' && t.id && !t.silent ? [{ id: t.id, room: r.name, lines: t.lines }] : [])));

export const LORE_COUNT = LORE.length;
/** Lore notes collected (secret, silent notes are not lore). */
export const loreFound = (have: Set<string>) => LORE.filter((l) => have.has(`lore:${l.id}`)).length;

const TABS = ['Subject', 'Evidence', 'Timeline', 'Trophies', 'Skills', 'Notes'] as const;
type Tab = (typeof TABS)[number];

const Redacted = ({ hint }: { hint: string }) => (
  <p className="redacted"><span aria-hidden="true">████████ ██████ ███</span> <em>not found yet · {hint}</em></p>
);

/** The typewritten dossier: what the player has recovered about Swapnanil (the FILES screen of the pause menu). */
export function FilesBody(p: { have: Set<string>; fixed: number }) {
  const [tab, setTab] = useState<Tab>('Evidence');
  const found = evidence.filter((e) => p.have.has(e.id)).length;
  const total = evidence.length + badges.length + jobs.length + 2;
  const got = found + badges.filter((b) => p.have.has(b.id)).length + jobs.filter((j) => p.have.has(j.id)).length + (p.have.has('iem') ? 1 : 0) + (p.have.has('skills') ? 1 : 0);

  return (
      <div className="casefile embedded">
        <header>
          <div>
            <p className="stamp">CONFIDENTIAL</p>
            <h2 id="cf-title">CASE FILE · No. 0x7C00</h2>
            <p className="meta">Subject: {profile.name} · {Math.round((got / total) * 100)}% complete · {p.fixed} glitches fixed</p>
          </div>
        </header>
        <nav role="tablist" aria-label="Case file sections">
          {TABS.map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t}</button>
          ))}
        </nav>
        <section className="cf-body" role="tabpanel">
          {tab === 'Subject' && (p.have.has('brief') ? (
            <>
              <h3>{profile.name}</h3>
              <p className="sub">{profile.role} · {profile.location}</p>
              <p>{profile.summary}</p>
              <ul className="facts">{profile.facts.map((f) => <li key={f}>{f}</li>)}</ul>
              <p className="links">
                <a href={`mailto:${profile.email}`}>{profile.email}</a>
                {profile.links.map((l) => <a key={l.url} href={l.url} target="_blank" rel="noreferrer">{l.label}</a>)}
                <a href={profile.resume} download>Resume (PDF)</a>
              </p>
            </>
          ) : <Redacted hint="the ticket booth at the station has a folder" />)}

          {tab === 'Evidence' && (
            <>
              <p className="count">{found} / {evidence.length} recovered</p>
              <div className="ev-grid">
                {evidence.map((e) => p.have.has(e.id) ? (
                  <article key={e.id} className="ev">
                    {e.img && <img src={e.img} alt="" loading="lazy" />}
                    <h4>{e.title}</h4>
                    <p className="sub">{e.stack}</p>
                    <p>{e.text}</p>
                    <a href={e.url} target="_blank" rel="noreferrer">View on GitHub →</a>
                  </article>
                ) : (
                  <article key={e.id} className="ev missing"><h4>EVIDENCE #{evidence.indexOf(e) + 1}</h4><p>Last seen: {e.where}</p></article>
                ))}
              </div>
            </>
          )}

          {tab === 'Timeline' && (
            <>
              {jobs.map((j) => p.have.has(j.id) ? (
                <article key={j.id} className="job">
                  <h4>{j.org} <span>· {j.role}</span></h4>
                  <p className="sub">{j.place} · {j.when}</p>
                  <ul>{j.points.map((pt) => <li key={pt}>{pt}</li>)}</ul>
                </article>
              ) : <Redacted key={j.id} hint="the Old Offices on G.T. Road" />)}
              {p.have.has('iem') ? (
                <article className="job">
                  <h4>{education.school} <span>· {education.degree}</span></h4>
                  <p className="sub">{education.place} · {education.when} · GPA {education.gpa}</p>
                </article>
              ) : <Redacted hint="the college gate is locked" />}
            </>
          )}

          {tab === 'Trophies' && (
            <div className="trophies">
              {badges.map((b) => (
                <article key={b.id} className={p.have.has(b.id) ? 'trophy' : 'trophy missing'}>
                  <span className="cup" aria-hidden="true">{p.have.has(b.id) ? '🏆' : '·'}</span>
                  {p.have.has(b.id) ? (<><h4>{b.title}</h4><p className="sub">{b.result}</p><p>{b.where} · {b.when}</p></>) : (<><h4>Unclaimed trophy</h4><p>IEM College auditorium</p></>)}
                </article>
              ))}
            </div>
          )}

          {tab === 'Skills' && (p.have.has('skills') ? (
            <>
              <h4>Languages</h4>
              <p>{skills.languages.join(' · ')}</p>
              <h4>Tools</h4>
              <p>{skills.tech.join(' · ')}</p>
              <h4>Public repos by primary language</h4>
              <ul className="bars">
                {skills.repos.map((r) => (
                  <li key={r.lang}><span>{r.lang}</span><i style={{ width: `${(r.n / 49) * 100}%` }} /><b>{r.n}</b></li>
                ))}
              </ul>
            </>
          ) : <Redacted hint="a broadcast from the radio tower" />)}

          {tab === 'Notes' && (
            <>
              <p className="count">{LORE.filter((l) => p.have.has(`lore:${l.id}`)).length} / {LORE.length} notes · things the town left lying around</p>
              {LORE.map((l) => p.have.has(`lore:${l.id}`) ? (
                <article key={l.id} className="job">
                  <p className="sub">{l.room}</p>
                  {l.lines.map((line) => <p key={line} style={{ margin: '2px 0' }}>{display(line)}</p>)}
                </article>
              ) : <Redacted key={l.id} hint={`somewhere in ${l.room.toLowerCase()}`} />)}
            </>
          )}

        </section>
      </div>
  );
}
