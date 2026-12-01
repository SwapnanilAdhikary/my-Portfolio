import { useEffect } from 'react';
import { profile, jobs, education, badges, evidence, skills } from '../data.ts';

const GROUPS = [
  { kind: 'ai', title: 'AI that acts' },
  { kind: 'systems', title: 'Systems, from first principles' },
  { kind: 'hack', title: 'Hackathon builds' },
] as const;

/** The plain, fast, accessible version: every word of the game, no game. */
export function Classic() {
  useEffect(() => { document.title = `${profile.name} · Case File`; window.scrollTo(0, 0); }, []);
  return (
    <main className="classic">
      <p className="back"><a href="#">← Play TRIBENI, the game version</a></p>
      <header>
        <h1>{profile.name}</h1>
        <p className="role">{profile.role} · {profile.location}</p>
        <p>{profile.summary}</p>
        <p className="links">
          <a href={`mailto:${profile.email}`}>{profile.email}</a>
          {profile.links.map((l) => <a key={l.url} href={l.url} target="_blank" rel="noreferrer">{l.label}</a>)}
          <a href={profile.resume} download>Resume (PDF)</a>
        </p>
      </header>

      <section>
        <h2>Experience</h2>
        {jobs.map((j) => (
          <article key={j.id}>
            <h3>{j.org} <span>· {j.role}</span></h3>
            <p className="when">{j.place} · {j.when}</p>
            <ul>{j.points.map((p) => <li key={p}>{p}</li>)}</ul>
          </article>
        ))}
      </section>

      <section>
        <h2>Education</h2>
        <article>
          <h3>{education.school} <span>· {education.degree}</span></h3>
          <p className="when">{education.place} · {education.when} · GPA {education.gpa}</p>
        </article>
      </section>

      {GROUPS.map((g) => (
        <section key={g.kind}>
          <h2>{g.title}</h2>
          <div className="grid">
            {evidence.filter((e) => e.kind === g.kind).map((e) => (
              <article key={e.id}>
                <h3><a href={e.url} target="_blank" rel="noreferrer">{e.title}</a></h3>
                <p className="when">{e.stack}</p>
                <p>{e.text}</p>
              </article>
            ))}
          </div>
        </section>
      ))}

      <section>
        <h2>Hackathons · 4× winner</h2>
        <ul>
          {badges.map((b) => <li key={b.id}><strong>{b.title}</strong> · {b.result} · {b.where}, {b.when}</li>)}
        </ul>
      </section>

      <section>
        <h2>Skills</h2>
        <p><strong>Languages:</strong> {skills.languages.join(', ')}</p>
        <p><strong>Technologies:</strong> {skills.tech.join(', ')}</p>
      </section>
      <footer><a href="#">Play the game →</a></footer>
    </main>
  );
}
