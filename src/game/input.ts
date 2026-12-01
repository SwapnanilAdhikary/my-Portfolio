// One input bus for keyboard and touch. The engine polls it; the React UI subscribes to presses.
export type Btn = 'left' | 'right' | 'up' | 'flash' | 'jump' | 'run' | 'file';

const KEYS: Record<string, Btn> = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up', KeyE: 'up', Enter: 'up', KeyZ: 'up',
  Space: 'jump', KeyK: 'jump', KeyF: 'flash', KeyJ: 'flash', KeyX: 'flash',
  ShiftLeft: 'run', ShiftRight: 'run',
  Escape: 'file', KeyM: 'file', KeyQ: 'file',
};

export class Input {
  held = new Set<Btn>();
  private pressed = new Set<Btn>();
  private subs = new Set<(b: Btn) => void>();

  down(b: Btn) {
    if (!this.held.has(b)) {
      this.pressed.add(b);
      this.subs.forEach((f) => f(b));
    }
    this.held.add(b);
  }
  up(b: Btn) { this.held.delete(b); }
  take(b: Btn) { const p = this.pressed.has(b); this.pressed.delete(b); return p; }
  clear() { this.pressed.clear(); }
  onPress(f: (b: Btn) => void) { this.subs.add(f); return () => { this.subs.delete(f); }; }

  private kd = (e: KeyboardEvent) => {
    const b = KEYS[e.code];
    if (!b || e.metaKey || e.ctrlKey || e.altKey) return;
    // Let buttons/links in overlays keep native Enter/Space behaviour.
    const el = e.target as HTMLElement;
    if ((e.code === 'Enter' || e.code === 'Space') && el?.closest?.('button, a, input, [role="tab"]')) return;
    if (b !== 'file' && el?.closest?.('[data-native-keys]')) return;   // menus keep native scrolling/focus keys
    e.preventDefault();
    if (!e.repeat) this.down(b);
  };
  private ku = (e: KeyboardEvent) => { const b = KEYS[e.code]; if (b) this.up(b); };
  private blur = () => this.held.clear();

  attach() {
    window.addEventListener('keydown', this.kd);
    window.addEventListener('keyup', this.ku);
    window.addEventListener('blur', this.blur);
    return () => {
      window.removeEventListener('keydown', this.kd);
      window.removeEventListener('keyup', this.ku);
      window.removeEventListener('blur', this.blur);
    };
  }
}
