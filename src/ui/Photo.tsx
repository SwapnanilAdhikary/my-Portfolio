import { useEffect, useRef } from 'react';

/** The Mystery Girl's photo, examined like a survival-horror key item: a living print that loops. */
export function Photo({ onClose }: { onClose(): void }) {
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    btn.current?.focus();
    // capture phase, so Esc closes the photo instead of reaching the game's menu key
    const key = (e: KeyboardEvent) => {
      if (!['Escape', 'Enter', ' ', 'e', 'E', 'm', 'M'].includes(e.key)) return;
      e.preventDefault(); e.stopPropagation(); onClose();
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [onClose]);
  return (
    <div className="re-photo" role="dialog" aria-modal="true" aria-label="Old photo" data-native-keys onClick={onClose}>
      <figure onClick={(e) => e.stopPropagation()}>
        <video src="/art/photo.mp4" poster="/art/photo.png" autoPlay loop muted playsInline aria-label="Two college friends on the ghat steps at sunset. He is explaining something with three glasses of tea laid out like a binary tree; she is laughing at him, an algorithms book on her knees." />
        <figcaption>ghat, sunday · placement prep<br /><small>(he drank the root)</small></figcaption>
      </figure>
      <button ref={btn} type="button" onClick={onClose}>CLOSE</button>
    </div>
  );
}
