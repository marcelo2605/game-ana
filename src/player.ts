import { COURT_LEN, NET_Z, PLAYER_SPEED } from './config';
import { clamp } from './util';

export type Side = 'near' | 'far';
export type CatLook = 'mochi' | 'stache';

export class Player {
  x = 0;
  z = 0;
  speed = PLAYER_SPEED;
  moving = false;
  animT = 0;

  /** Seconds since the swing started, or -1 when not swinging. */
  swingT = -1;
  /** Screen side of the racket during the swing (1 = right, -1 = left). */
  swingSide: 1 | -1 = 1;
  swingLob = false;
  swingHitDone = true;
  serveSwing = false;
  /** Cheat mode: big muscles, super fast shots. */
  buff = false;

  /** +1 when the opponent is towards +z. */
  readonly forward: 1 | -1;
  /** Screen side the racket rests on (right paw). */
  readonly idleSide: 1 | -1;

  constructor(
    readonly id: 0 | 1,
    readonly side: Side,
    readonly name: string,
    readonly look: CatLook,
  ) {
    this.forward = side === 'near' ? 1 : -1;
    // The near cat is seen from behind, the far cat from the front.
    this.idleSide = side === 'near' ? 1 : -1;
  }

  homeZ() {
    return this.side === 'near' ? -1 : COURT_LEN + 1;
  }

  clampToCourt() {
    this.x = clamp(this.x, -7, 7);
    this.z =
      this.side === 'near'
        ? clamp(this.z, -5, NET_Z - 0.8)
        : clamp(this.z, NET_Z + 0.8, COURT_LEN + 5);
  }

  resetSwing() {
    this.swingT = -1;
    this.swingHitDone = true;
    this.serveSwing = false;
  }
}
