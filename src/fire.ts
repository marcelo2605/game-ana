// Flames trailing the ball after a cheat-mode serve.

import { NES } from './art';
import { rand } from './util';

interface Flame {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
}

/** Hot to cold: the last entry is smoke. */
const RAMP: [number, string][] = [
  [0.8, NES.white],
  [0.62, NES.paleYellow],
  [0.45, NES.yellow],
  [0.3, NES.darkOrange],
  [0.17, NES.red],
  [0, NES.charcoal],
];

export class FireTrail {
  private flames: Flame[] = [];
  private last: { x: number; y: number } | null = null;
  private lastFrame = 0;

  /**
   * Advance one or more 60 Hz frames. `at` is the ball on screen, or null when
   * it isn't burning. New flames fill the gap since the last position, so a
   * fast ball leaves an unbroken trail.
   */
  update(frame: number, at: { x: number; y: number } | null) {
    const steps = Math.min(4, Math.max(0, frame - this.lastFrame));
    this.lastFrame = frame;
    for (let s = 0; s < steps; s++) {
      for (const f of this.flames) {
        f.x += f.vx;
        f.y += f.vy;
        f.vy -= 0.04; // flames rise
        f.life--;
      }
    }
    this.flames = this.flames.filter((f) => f.life > 0);

    if (at && steps > 0) {
      const from = this.last ?? at;
      const n = 5 + Math.ceil(Math.hypot(at.x - from.x, at.y - from.y) / 1.5);
      for (let i = 0; i < n; i++) {
        const t = i / n;
        const max = Math.round(rand(10, 24));
        this.flames.push({
          x: from.x + (at.x - from.x) * t + rand(-2, 2),
          y: from.y + (at.y - from.y) * t + rand(-2, 2),
          vx: rand(-0.3, 0.3),
          vy: rand(-0.8, -0.2),
          life: max,
          max,
        });
      }
    }
    this.last = at;
  }

  /** Flickering ring of heat around the burning ball. */
  drawGlow(ctx: CanvasRenderingContext2D, x: number, y: number, frame: number) {
    const r = frame % 4 < 2 ? 4 : 3;
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = NES.darkOrange;
    ctx.fillRect(Math.round(x - r), Math.round(y - r + 1), r * 2, r * 2 - 2);
    ctx.fillRect(Math.round(x - r + 1), Math.round(y - r), r * 2 - 2, r * 2);
    ctx.globalAlpha = 1;
  }

  draw(ctx: CanvasRenderingContext2D) {
    for (const f of this.flames) {
      const k = f.life / f.max;
      const color = RAMP.find(([min]) => k > min)![1];
      const size = k > 0.7 ? 3 : k > 0.4 ? 2 : 1;
      ctx.globalAlpha = color === NES.charcoal ? 0.6 : 1;
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(f.x - size / 2), Math.round(f.y - size / 2), size, size);
    }
    ctx.globalAlpha = 1;
  }
}
