import { useEffect, useRef, useState } from 'react';
import { FilesBody, LORE_COUNT, loreFound } from './CaseFile.tsx';
import { endingsFound } from './Title.tsx';
import { badges, evidence, items } from '../data.ts';
import { sfx } from '../game/audio.ts';
import { Photo } from './Photo.tsx';
import { MAIN_ENDINGS } from '../game/story.ts';

type Status = 'FINE' | 'CAUTION' | 'DANGER';
type Props = {
  have: Set<string>; flags: string[]; fixed: number; time: number; room: string; status: Status;
  sound: boolean; reduceFlash: boolean;
  onSound(v: boolean): void; onReduceFlash(v: boolean): void; onRestart(): void; onClose(): void;
};

const TABS = ['ITEMS', 'FILES', 'MAP', 'OPTIONS'] as const;
type Tab = (typeof TABS)[number];

const ITEM_INFO: Record<string, { icon: string; text: string }> = {
  brief: { icon: '📁', text: 'A brown case folder. The client\'s name is smudged. The handwriting looks a lot like yours.' },
  flashlight: { icon: '🔦', text: 'A steel flashlight with fresh batteries from the cyber café. Keep it on anything that moves, and FLASH to finish it.' },
  collegeKey: { icon: '🗝️', text: 'A brass key on a string, from the watchman. Opens the IEM college gate.' },
  fuse: { icon: '🔌', text: 'A heavy fuse from the bottom of the tunnel, stamped RADIO TRIBENI. The tower gate needs it.' },
  chai: { icon: '🍵', text: 'Lemon tea, no sugar, from Haru-da\'s stall. His usual. Still warm, somehow.' },
  photo: { icon: '📷', text: 'A faded photo from the ghat. Him mid-explanation, three chai glasses laid out like a binary tree. Her laughing at him, an algorithms book on her knees.' },
};

export const fmtTime = (s: number) => [s / 3600, (s % 3600) / 60, s % 60].map((v) => String(Math.floor(v)).padStart(2, '0')).join(':');

/** The ECG strip: a heartbeat traced across a dark screen, faster and redder the worse you are. */
function Ecg({ status }: { status: Status }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!, g = c.getContext('2d')!;
    const col = status === 'FINE' ? '#4cdd6a' : status === 'CAUTION' ? '#e8c547' : '#e03030';
    const bpm = status === 'FINE' ? 60 : status === 'CAUTION' ? 85 : 120;
    let raf = 0, x = 0, last = performance.now();
    const W = c.width, H = c.height, mid = H * 0.6;
    const beat = (t: number) => {   // one PQRST complex over [0,1)
      if (t < 0.1) return Math.sin((t / 0.1) * Math.PI) * 4;
      if (t > 0.18 && t < 0.2) return 6;
      if (t >= 0.2 && t < 0.24) return -H * 0.45;
      if (t >= 0.24 && t < 0.28) return H * 0.18;
      if (t > 0.42 && t < 0.58) return Math.sin(((t - 0.42) / 0.16) * Math.PI) * -7;
      return 0;
    };
    let prevY = mid;
    const frame = (now: number) => {
      const dt = (now - last) / 1000; last = now;
      const steps = Math.max(1, Math.round(dt * 90));
      for (let i = 0; i < steps; i++) {
        x = (x + 1) % W;
        const y = mid + beat(((now / 1000) * (bpm / 60) + i / 90) % 1);
        g.fillStyle = '#050605'; g.fillRect(x, 0, 6, H);   // erase ahead of the pen
        g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 1, prevY); g.lineTo(x, y); g.stroke();
        prevY = y;
      }
      raf = requestAnimationFrame(frame);
    };
    g.fillStyle = '#050605'; g.fillRect(0, 0, W, H);
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [status]);
  return <canvas ref={ref} width={220} height={70} className="re-ecg" aria-hidden="true" />;
}

const MAP: { id: string; label: string; area: string }[] = [
  { id: 'station', label: 'STATION', area: 'a' }, { id: 'ticket', label: 'BOOTH', area: 'b' },
  { id: 'street', label: 'G.T. ROAD', area: 'c' }, { id: 'cafe', label: 'CYBER CAFÉ', area: 'd' },
  { id: 'lobby', label: 'OLD OFFICES', area: 'e' }, { id: 'office1', label: '1F', area: 'f' }, { id: 'office2', label: '2F', area: 'g' }, { id: 'office3', label: '3F', area: 'h' },
  { id: 'hall', label: 'COLLEGE', area: 'i' }, { id: 'auditorium', label: 'AUDITORIUM', area: 'j' },
  { id: 'tunnel', label: 'TUNNEL', area: 'k' }, { id: 'python', label: 'PYTHON', area: 'l' }, { id: 'rust', label: 'RUST', area: 'm' }, { id: 'go', label: 'GO', area: 'n' },
  { id: 'c', label: 'C', area: 'o' }, { id: 'asm', label: 'ASM', area: 'p' }, { id: 'silicon', label: 'SILICON', area: 'q' },
  { id: 'towerBase', label: 'RADIO TOWER', area: 'r' }, { id: 'towerTop', label: 'BROADCAST', area: 's' }, { id: 'rooftop', label: 'PARIS ROOF', area: 't' },
];

export function Pause(p: Props) {
  const [tab, setTab] = useState<Tab>('ITEMS');
  const [sel, setSel] = useState<string | null>(null);
  const [photo, setPhoto] = useState(false);
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => { first.current?.focus(); }, []);
  const owned = [...Object.keys(items).filter((k) => p.have.has(k)), ...badges.filter((b) => p.have.has(b.id)).map((b) => b.id)];
  const slots = [...owned, ...Array(Math.max(0, 10 - owned.length)).fill(null)];
  const shown = sel && p.have.has(sel) ? sel : owned[0];
  const info = (id: string) => ITEM_INFO[id] ?? (() => { const b = badges.find((v) => v.id === id)!; return { icon: '🏆', text: `${b.title} · ${b.result}. ${b.where}, ${b.when}.` }; })();
  const name = (id: string) => items[id] ?? badges.find((b) => b.id === id)?.title ?? id;
  const seen = new Set(p.flags.filter((f) => f.startsWith('seen:')).map((f) => f.slice(5)));

  return (
    <div className="re-pause" role="dialog" aria-modal="true" aria-label="Pause menu" data-native-keys>
      <aside className="re-status">
        <img src="/art/investigator.png" alt="" className="re-portrait" />
        <p className="re-cond-label">CONDITION</p>
        <p className={`re-cond ${p.status.toLowerCase()}`}>{p.status}</p>
        <Ecg status={p.status} />
        <dl>
          <dt>TIME</dt><dd>{fmtTime(p.time)}</dd>
          <dt>EVIDENCE</dt><dd>{evidence.filter((e) => p.have.has(e.id)).length} / {evidence.length}</dd>
          <dt>NOTES</dt><dd>{loreFound(p.have)} / {LORE_COUNT}</dd>
          <dt>GLITCHES</dt><dd>{p.fixed}</dd>
          <dt>ENDINGS</dt><dd>{endingsFound().filter((id) => (MAIN_ENDINGS as string[]).includes(id)).length} / {MAIN_ENDINGS.length}{endingsFound().includes('step') ? ' ★' : ''}</dd>
        </dl>
      </aside>
      <section className="re-main">
        <nav className="re-tabs" role="tablist">
          {TABS.map((t, i) => (
            <button key={t} ref={i === 0 ? first : undefined} role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => { sfx.text(); setTab(t); }}>{t}</button>
          ))}
          <button type="button" className="re-x" onClick={p.onClose} aria-label="Close (Esc)">✕</button>
        </nav>

        {tab === 'ITEMS' && (
          <div className="re-items">
            <div className="re-grid">
              {slots.map((id, i) => id ? (
                <button key={id} type="button" className={`re-slot${shown === id ? ' on' : ''}`} onClick={() => { sfx.text(); setSel(id); }}>
                  <span aria-hidden="true">{info(id).icon}</span><small>{name(id)}</small>
                </button>
              ) : <div key={`e${i}`} className="re-slot empty" aria-hidden="true" />)}
            </div>
            <div className="re-desc">
              {shown ? (<><h3>{name(shown).toUpperCase()}</h3><p>{info(shown).text}</p>
                {shown === 'photo' && <button type="button" className="re-examine" onClick={() => { sfx.click(); setPhoto(true); }}>EXAMINE</button>}</>)
                : <p>Nothing yet. The town keeps its things close.</p>}
            </div>
          </div>
        )}

        {tab === 'FILES' && <div className="re-files"><FilesBody have={p.have} fixed={p.fixed} /></div>}

        {tab === 'MAP' && (
          <div className="re-map">
            <p className="re-map-title">TRIBENI</p>
            <div className="re-map-grid">
              {MAP.map((m) => (
                <div key={m.id} style={{ gridArea: m.area }} className={`re-node${seen.has(m.id) ? ' seen' : ''}${p.room === m.id ? ' here' : ''}`}>
                  {seen.has(m.id) ? m.label : '???'}
                  {p.room === m.id && <i aria-label="you are here" />}
                </div>
              ))}
            </div>
            <p className="re-map-key"><i className="dot" /> you are here · lit rooms have been visited</p>
          </div>
        )}

        {tab === 'OPTIONS' && (
          <div className="re-opts">
            <label><input type="checkbox" checked={p.sound} onChange={(e) => p.onSound(e.target.checked)} /> Sound and voices</label>
            <label><input type="checkbox" checked={p.reduceFlash} onChange={(e) => p.onReduceFlash(e.target.checked)} /> Reduce flashing</label>
            <p>← → move · E use · SPACE jump · F flash · SHIFT run · M / ESC menu</p>
            <p><a href="#file">Read the whole file without playing →</a></p>
            <button className="danger" onClick={() => { if (confirm('Start a new case? Progress will be lost.')) p.onRestart(); }}>NEW GAME</button>
          </div>
        )}
      </section>
      {photo && <Photo onClose={() => setPhoto(false)} />}
    </div>
  );
}
