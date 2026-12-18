import { COURT_LEN, DOUBLES_HALF_W, SCREEN_W } from './config';

// Pseudo-3D camera behind the near baseline, NES-tennis style.
// Tuned from where the baselines land on screen and how wide they look.
const NEAR_Y = 206;
const FAR_Y = 58;
const NEAR_W = 204; // doubles width in pixels at the near baseline
const FAR_W = 124; // ... and at the far baseline

const S0 = NEAR_W / (DOUBLES_HALF_W * 2);
const SL = FAR_W / (DOUBLES_HALF_W * 2);
const Z0 = (COURT_LEN * SL) / (S0 - SL);
const F = S0 * Z0;
const C = (NEAR_Y - FAR_Y) / (S0 - SL);
const H = NEAR_Y - C * S0;
const HEIGHT_FACTOR = 0.85;

export const CX = SCREEN_W / 2;

/** Pixels per meter at depth z. */
export const scaleAt = (z: number) => F / (z + Z0);

/** Screen y of the ground at depth z. */
export const groundY = (z: number) => H + C * scaleAt(z);

/** Inverse of groundY. */
export const zAtY = (y: number) => (C * F) / (y - H) - Z0;

export function project(x: number, y: number, z: number) {
  const s = scaleAt(z);
  return { x: CX + x * s, y: groundY(z) - y * s * HEIGHT_FACTOR, s };
}
