import { useEffect, useState } from 'react';
import { sfx } from '../game/audio.ts';

const Headphones = () => (
  <svg viewBox="0 0 64 64" width="76" height="76" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true">
    <path d="M10 40v-8a22 22 0 0 1 44 0v8" /><rect x="7" y="38" width="11" height="19" rx="3" /><rect x="46" y="38" width="11" height="19" rx="3" />
  </svg>
);
const Phone = () => (
  <svg viewBox="0 0 64 64" width="54" height="54" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true">
    <rect x="20" y="8" width="24" height="46" rx="4" /><path d="M29 47h6" strokeLinecap="round" />
  </svg>
);

function usePortrait() {
  const q = '(orientation: portrait)';
  const [on, setOn] = useState(() => matchMedia(q).matches);
  useEffect(() => { const m = matchMedia(q); const f = () => setOn(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  return on;
}

/** Before the game, like a console boot card: headphones, a fair warning and, on phones, which way to hold it. */
export function Boot({ ask, onChoose }: { ask: boolean; onChoose(landscape: boolean): void }) {
  const [chosen, setChosen] = useState<boolean | null>(ask ? null : false);
  const portrait = usePortrait();
  const pick = (landscape: boolean) => { sfx.click(); setChosen(landscape); onChoose(landscape); };
  return (
    <div className="boot" role="dialog" aria-modal="true" aria-label="Before you start">
      <Headphones />
      <p className="boot-main">BEST EXPERIENCED WITH HEADPHONES</p>
      <p className="boot-sub">Contains flashing lights and sudden sounds. You can reduce flashing in OPTIONS.</p>
      {chosen === null ? (
        <div className="boot-orient">
          <Phone />
          <p>Best experienced horizontally.</p>
          <div className="boot-choices">
            <button type="button" className="rec" autoFocus onClick={() => pick(true)}>HORIZONTAL<small>RECOMMENDED</small></button>
            <button type="button" onClick={() => pick(false)}>VERTICAL</button>
          </div>
        </div>
      ) : (
        <p className="boot-load">{chosen && portrait ? 'TURN YOUR PHONE SIDEWAYS' : 'NOW LOADING'}</p>
      )}
    </div>
  );
}
