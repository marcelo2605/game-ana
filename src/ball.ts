import {
  BOUNCE_FRICTION,
  BOUNCE_RESTITUTION,
  GRAVITY,
  NET_HALF_W,
  NET_HEIGHT,
  NET_Z,
} from './config';

export type BallEvent = 'bounce' | 'net';

export class Ball {
  x = 0;
  y = 0;
  z = 0;
  vx = 0;
  vy = 0;
  vz = 0;
  /** Held in the server's paw: no physics. */
  held = false;
  lastHitter = -1;
  bounces = 0;
  isServe = false;
  /** A cheat-mode serve: drawn in flames. */
  fire = false;
  /** Pull on this ball; boosted shots fall faster (see computeShot). */
  gravity = GRAVITY;

  update(dt: number, events: BallEvent[]) {
    if (this.held) return;
    const prevZ = this.z;
    const rolling = this.y <= 0 && this.vy === 0;
    if (!rolling) this.vy -= this.gravity * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.z += this.vz * dt;

    const crossedNet = (prevZ - NET_Z) * (this.z - NET_Z) < 0;
    if (crossedNet && this.y < NET_HEIGHT && Math.abs(this.x) < NET_HALF_W) {
      this.z = NET_Z - Math.sign(this.vz) * 0.06;
      this.vz *= -0.15;
      this.vx *= 0.3;
      this.vy = Math.min(this.vy, 0);
      events.push('net');
    }

    if (this.y <= 0) {
      this.y = 0;
      if (this.vy < -1.2) {
        this.vy = -this.vy * BOUNCE_RESTITUTION;
        this.vx *= BOUNCE_FRICTION;
        this.vz *= BOUNCE_FRICTION;
        this.bounces++;
        events.push('bounce');
      } else {
        this.vy = 0;
        const k = Math.max(0, 1 - 3 * dt);
        this.vx *= k;
        this.vz *= k;
      }
    }
  }

  clone() {
    const b = new Ball();
    Object.assign(b, this);
    return b;
  }
}

/**
 * Velocity that takes the ball from (x, y, z) to land on (tx, tz) at roughly
 * `speed` m/s. If `netMargin` is given, the arc is raised until the ball clears
 * the net by that much.
 *
 * `boost` makes the shot that many times faster along the very same path: the
 * ball also gets `boost`² times the gravity (think huge topspin), otherwise a
 * fast ball could not dip back into the court after clearing the net.
 */
export function computeShot(
  x: number,
  y: number,
  z: number,
  tx: number,
  tz: number,
  speed: number,
  netMargin: number | null,
  boost = 1,
) {
  const gravity = GRAVITY * boost * boost;
  const dist = Math.hypot(tx - x, tz - z);
  let t = Math.max(0.35, dist / speed) / boost;
  let vx = 0;
  let vy = 0;
  let vz = 0;
  for (let i = 0; i < 25; i++) {
    vx = (tx - x) / t;
    vz = (tz - z) / t;
    vy = (-y + 0.5 * gravity * t * t) / t;
    if (netMargin === null) break;
    const tNet = (NET_Z - z) / vz;
    if (!(tNet > 0 && tNet < t)) break;
    const yNet = y + vy * tNet - 0.5 * gravity * tNet * tNet;
    if (yNet >= NET_HEIGHT + netMargin) break;
    t *= 1.08;
  }
  return { vx, vy, vz, gravity };
}
