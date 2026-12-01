import { useEffect, useRef, useState } from 'react';
import { initAudio, playMusic, sfx } from '../game/audio.ts';
import { ENDINGS, MAIN_ENDINGS } from '../game/story.ts';

export const ENDINGS_KEY = 'kuasha.endings';
export function endingsFound(): string[] {
  try { return JSON.parse(localStorage.getItem(ENDINGS_KEY) ?? '[]'); } catch { return []; }
}

type Props = { phase: string; hasSave: boolean; sound: boolean; error: string; devMsg: string; onDev(): void; onStart(fresh: boolean): void; onSound(): void };

/** One line under the menu, the way a survival-horror menu explains the item you are on. */
const ABOUT: Record<string, string> = {
  continue: 'Pick up where you left off.',
  new: 'Arrive in Tribeni on the last local train. About twenty minutes.',
  files: 'Skip the game and read the case file: the resume, the projects, how to reach him.',
  sound: 'Music, voices and effects.',
};

/** Survival-horror title: no hero shot, just the town in the rain and the radio tower's light; logo and menu on the left. */
export function Title(p: Props) {
  const [awake, setAwake] = useState(false);
  const [focus, setFocus] = useState(p.hasSave ? 'continue' : 'new');
  const [taps, setTaps] = useState(0);   // Android-style: tap the credits 7 times to become a developer
  const menu = useRef<HTMLElement>(null);
  const all = endingsFound();
  const found = all.filter((id) => (MAIN_ENDINGS as string[]).includes(id)).length;
  const star = all.some((id) => ENDINGS[id as keyof typeof ENDINGS]?.secret);

  const wake = () => {
    if (awake) return;
    setAwake(true);
    sfx.click();
    if (p.sound) { initAudio(true); playMusic('title', 0.6); }   // the first press is the gesture browsers need for audio
  };

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!awake) { e.preventDefault(); wake(); return; }
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;   // menu cursor
      const items = [...(menu.current?.querySelectorAll<HTMLElement>('button, a') ?? [])];
      const i = items.indexOf(document.activeElement as HTMLElement);
      items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
      e.preventDefault();
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  });
  useEffect(() => { if (awake) menu.current?.querySelector<HTMLElement>('button, a')?.focus(); }, [awake, p.phase]);

  // keyboard focus and mouse hover share one highlight; each move ticks
  const item = (id: string) => ({
    className: focus === id ? 'on' : '',
    onFocus: () => { if (focus !== id) sfx.text(); setFocus(id); },
    onMouseEnter: (e: React.MouseEvent<HTMLElement>) => e.currentTarget.focus(),
  });

  return (
    <div className="re-title" onClick={wake}>
      <div className="re-bg" aria-hidden="true"><div className="re-bg-img"><i className="re-beacon" /></div></div>
      <div className="re-rain" aria-hidden="true" />
      <div className="fogs" aria-hidden="true"><i /><i /><i /></div>
      <div className="re-bolt" aria-hidden="true" />
      <div className="re-grain" aria-hidden="true" />

      <div className="re-left">
        <div className="re-logo">
          <h1>TRIBENI</h1>
          <p className="re-sub">THE CASE OF SWAPNANIL ADHIKARY</p>
          <p className="re-bn" lang="bn">ত্রিবেণী</p>
        </div>
        <div className="re-under">
          {!awake ? (
            <button type="button" className="re-press">PRESS ANY BUTTON</button>
          ) : p.phase === 'loading' ? (
            <p className="re-press">NOW LOADING</p>
          ) : (
            <>
              <nav className="re-menu" ref={menu} aria-label="Main menu">
                {p.hasSave && <button type="button" {...item('continue')} onClick={() => p.onStart(false)}>CONTINUE</button>}
                <button type="button" {...item('new')} onClick={() => p.onStart(true)}>NEW GAME</button>
                <a href="#file" {...item('files')}>FILES</a>
                <button type="button" {...item('sound')} onClick={p.onSound}>SOUND <span className="re-val">{p.sound ? 'ON' : 'OFF'}</span></button>
              </nav>
              <p className="re-about" aria-live="polite">{ABOUT[focus]}</p>
            </>
          )}
          {p.error && <p className="error" role="alert">{p.error}</p>}
        </div>
      </div>

      <a className="re-recruiter" href="#file">Recruiter? Read the file →</a>
      {(p.devMsg || (taps >= 3 && taps < 7)) && <p className="re-dev" role="status">{p.devMsg || `You are now ${7 - taps} steps away from being a developer.`}</p>}
      <footer className="re-foot">
        <p className="re-endings">ENDINGS FOUND {found} / {MAIN_ENDINGS.length}{star ? ' ★' : ''}</p>
        <p className="re-copy" onClick={() => { const n = taps + 1; setTaps(n); if (n === 7) p.onDev(); }}>© 2026 SWAPNANIL ADHIKARY · A SHORT SURVIVAL-HORROR PORTFOLIO</p>
        {awake && <p className="re-keys" aria-hidden="true"><kbd>↑</kbd><kbd>↓</kbd> SELECT <kbd>ENTER</kbd> CONFIRM</p>}
      </footer>
    </div>
  );
}
