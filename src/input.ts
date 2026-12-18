export type Action = 'left' | 'right' | 'up' | 'down' | 'hit' | 'lob' | 'start' | 'pause' | 'mute';

const KEYS: Record<Action, string[]> = {
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  hit: ['KeyZ', 'KeyJ', 'Space'],
  lob: ['KeyX', 'KeyK'],
  start: ['Enter'],
  pause: ['KeyP', 'Escape'],
  mute: ['KeyM'],
};

const GAME_KEYS = new Set(Object.values(KEYS).flat());

export class Input {
  private down = new Set<string>();
  private justPressed = new Set<string>();
  private pad = new Set<Action>();
  private prevPad = new Set<Action>();
  private typed: string[] = [];
  /** While true, key presses are also recorded as text (see takeTyped). */
  textMode = false;

  constructor(target: Window) {
    target.addEventListener('keydown', (e) => {
      if (this.textMode && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (e.key.length === 1 || e.key === 'Backspace') e.preventDefault();
        this.typed.push(e.key);
      }
      if (GAME_KEYS.has(e.code)) e.preventDefault();
      if (!e.repeat) this.justPressed.add(e.code);
      this.down.add(e.code);
    });
    target.addEventListener('paste', (e) => {
      if (!this.textMode) return;
      e.preventDefault();
      this.typed.push(...(e.clipboardData?.getData('text') ?? ''));
    });
    target.addEventListener('keyup', (e) => this.down.delete(e.code));
    target.addEventListener('blur', () => this.down.clear());
  }

  /** Read the first connected gamepad. Call once per fixed step, before using the input. */
  poll() {
    this.pad.clear();
    const gp = navigator.getGamepads?.().find((g) => g !== null);
    if (!gp) return;
    const btn = (i: number) => gp.buttons[i]?.pressed ?? false;
    const ax = gp.axes[0] ?? 0;
    const ay = gp.axes[1] ?? 0;
    if (btn(14) || ax < -0.5) this.pad.add('left');
    if (btn(15) || ax > 0.5) this.pad.add('right');
    if (btn(12) || ay < -0.5) this.pad.add('up');
    if (btn(13) || ay > 0.5) this.pad.add('down');
    if (btn(0)) this.pad.add('hit');
    if (btn(1) || btn(2)) this.pad.add('lob');
    if (btn(9)) {
      this.pad.add('start');
      this.pad.add('pause');
    }
  }

  held(a: Action) {
    return KEYS[a].some((k) => this.down.has(k)) || this.pad.has(a);
  }

  pressed(a: Action) {
    return KEYS[a].some((k) => this.justPressed.has(k)) || (this.pad.has(a) && !this.prevPad.has(a));
  }

  /** Keys typed since the last call: single characters or names like 'Enter'. */
  takeTyped() {
    const t = this.typed;
    this.typed = [];
    return t;
  }

  /** Clear the "just pressed" edges. Call after each fixed step. */
  endStep() {
    this.justPressed.clear();
    this.prevPad = new Set(this.pad);
  }
}
