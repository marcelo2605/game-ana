// The stadium: court surface, stands, ad boards, net and the crowd of cats.

import { AD_BOARDS, FAN, FAN_FURS, FAN_SHIRTS, NES } from './art';
import {
  COURT_LEN,
  DOUBLES_HALF_W,
  HUD_H,
  NET_HALF_W,
  NET_HEIGHT,
  NET_Z,
  SCREEN_H,
  SCREEN_W,
  SERVICE_DIST,
  SINGLES_HALF_W,
} from './config';
import { drawText, textWidth } from './font';
import { CX, groundY, project, scaleAt, zAtY } from './projection';
import { createCanvas, makeSprite, type Sprite } from './sprites';
import { clamp } from './util';

const COLORS = {
  stand: NES.midnight,
  seat: NES.navy,
  runoff: NES.teal,
  runoffGrain: NES.midGreen,
  runoffWear: NES.green,
  court: NES.blue,
  courtGrain: NES.lightBlue,
  courtWear: NES.lightBlue,
  line: NES.white,
  wall: NES.darkGreen,
  wallTop: NES.lightGreen,
};

export const SIDE_EDGE = DOUBLES_HALF_W + 2.6;
export const BACK_EDGE = COURT_LEN + 5.5;
const WALL_HEIGHT = 0.95;

/** Deterministic random numbers, so the stadium looks the same every time. */
function seeded(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

/** Cheap per-pixel hash in 0..1, for surface grain. */
function hash(x: number, y: number) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export const wallBottom = () => Math.floor(groundY(BACK_EDGE));

// ------------------------------------------------------------------ court

export function renderCourt(): Sprite {
  const c = createCanvas(SCREEN_W, SCREEN_H);
  const g = c.getContext('2d')!;
  const px = (x: number, y: number, color: string) => {
    g.fillStyle = color;
    g.fillRect(x, y, 1, 1);
  };

  g.fillStyle = COLORS.stand;
  g.fillRect(0, 0, SCREEN_W, SCREEN_H);

  const wb = wallBottom();
  drawSideStands(g, wb);
  drawBackStand(g, wb);

  // Ground, pixel by pixel: grain everywhere, worn patches behind the baselines.
  for (let y = wb; y < SCREEN_H; y++) {
    const z = zAtY(y + 0.5);
    if (z > BACK_EDGE) continue;
    const s = scaleAt(z);
    const a = Math.max(0, Math.round(CX - SIDE_EDGE * s));
    const b = Math.min(SCREEN_W, Math.round(CX + SIDE_EDGE * s));
    for (let x = a; x < b; x++) {
      const wx = (x + 0.5 - CX) / s;
      const inCourt = z >= 0 && z <= COURT_LEN && Math.abs(wx) <= DOUBLES_HALF_W;
      const baseDist = Math.min(Math.abs(z), Math.abs(z - COURT_LEN));
      const wear = Math.max(0, 1 - baseDist / 1.8) * Math.max(0, 1 - Math.abs(wx) / 2.6);
      const r = hash(x, y);
      let color = inCourt ? COLORS.court : COLORS.runoff;
      if (r < wear * 0.22) color = inCourt ? COLORS.courtWear : COLORS.runoffWear;
      else if (r > 0.97) color = inCourt ? COLORS.courtGrain : COLORS.runoffGrain;
      px(x, y, color);
    }
  }

  // Lines
  g.fillStyle = COLORS.line;
  const hLine = (z: number, halfW: number) => {
    const y = Math.floor(groundY(z));
    const s = scaleAt(z);
    g.fillRect(Math.round(CX - halfW * s), y, Math.round(halfW * s) * 2 + 1, 1);
  };
  const vLine = (x: number, z0: number, z1: number) => {
    const yTop = Math.floor(groundY(z1));
    const yBot = Math.floor(groundY(z0));
    for (let y = yTop; y <= yBot; y++) {
      const z = clamp(zAtY(y + 0.5), z0, z1);
      g.fillRect(Math.round(CX + x * scaleAt(z) - 0.5), y, 1, 1);
    }
  };
  hLine(0, DOUBLES_HALF_W);
  hLine(COURT_LEN, DOUBLES_HALF_W);
  hLine(NET_Z - SERVICE_DIST, SINGLES_HALF_W);
  hLine(NET_Z + SERVICE_DIST, SINGLES_HALF_W);
  for (const x of [-DOUBLES_HALF_W, -SINGLES_HALF_W, SINGLES_HALF_W, DOUBLES_HALF_W]) vLine(x, 0, COURT_LEN);
  vLine(0, NET_Z - SERVICE_DIST, NET_Z + SERVICE_DIST);
  vLine(0, 0, 0.3);
  vLine(0, COURT_LEN - 0.3, COURT_LEN);
  // The near baseline is close enough to the camera to be two pixels thick.
  hLine(0.04, DOUBLES_HALF_W);

  // Shadow of the net, cast towards the camera, dithered.
  const yNet = Math.floor(groundY(NET_Z));
  const yShadow = Math.floor(groundY(NET_Z - 0.7));
  g.fillStyle = 'rgba(0,0,0,0.4)';
  for (let y = yNet + 1; y <= yShadow; y++) {
    const half = NET_HALF_W * scaleAt(zAtY(y + 0.5));
    for (let x = Math.round(CX - half); x <= Math.round(CX + half); x++) {
      if ((x + y) % 2 === 0) g.fillRect(x, y, 1, 1);
    }
  }
  return c;
}

/** Ad boards and the empty seats of the stand behind the far baseline. */
function drawBackStand(g: CanvasRenderingContext2D, wb: number) {
  for (let y = HUD_H + 5; y < wb - 9; y += 6) {
    g.fillStyle = COLORS.seat;
    g.fillRect(0, y, SCREEN_W, 2);
  }
  // Boards: one row of panels, each with a made-up sponsor.
  const top = wb - 9;
  let x = -5;
  let i = 0;
  while (x < SCREEN_W) {
    const ad = AD_BOARDS[i % AD_BOARDS.length];
    const w = textWidth(ad.text) + 10;
    g.fillStyle = ad.bg;
    g.fillRect(x, top, w, 8);
    drawText(g, ad.text, x + 5, top + 2, ad.fg);
    g.fillStyle = NES.black;
    g.fillRect(x + w, top, 1, 9);
    x += w + 1;
    i++;
  }
  g.fillStyle = NES.black;
  g.fillRect(0, top + 8, SCREEN_W, 1);
}

/** Low walls along the side of the runoff and the seats beyond them. */
function drawSideStands(g: CanvasRenderingContext2D, wb: number) {
  for (const side of [-1, 1]) {
    // Seat rows, only below the back wall: the back stand owns the space above.
    for (let k = 0; k < SIDE_TIERS; k++) {
      const { x, y } = tierAt(k);
      g.fillStyle = COLORS.seat;
      for (let z = -4; z <= BACK_EDGE; z += 0.02) {
        const p = project(side * x, y, z);
        if (p.y >= wb) g.fillRect(Math.round(p.x), Math.round(p.y), 1, 2);
      }
    }
    // Wall: columns from the ground up to WALL_HEIGHT.
    for (let z = -6; z <= BACK_EDGE; z += 0.02) {
      const b = project(side * SIDE_EDGE, 0, z);
      const t = project(side * SIDE_EDGE, WALL_HEIGHT, z);
      const x = Math.round(b.x);
      const yt = Math.round(t.y);
      g.fillStyle = COLORS.wall;
      g.fillRect(x, yt, 1, Math.round(b.y) - yt);
      g.fillStyle = COLORS.wallTop;
      g.fillRect(x, yt, 1, 1);
    }
  }
}

const SIDE_TIERS = 8;
const tierAt = (k: number) => ({ x: SIDE_EDGE + 0.8 + 0.75 * k, y: 1.2 + 0.45 * k });

// ------------------------------------------------------------------ net

export function renderNet(): Sprite {
  const c = createCanvas(SCREEN_W, SCREEN_H);
  const g = c.getContext('2d')!;
  const s = scaleAt(NET_Z);
  const bottom = Math.floor(groundY(NET_Z));
  const top = bottom - Math.round(NET_HEIGHT * s * 0.85);
  const x0 = Math.round(CX - NET_HALF_W * s);
  const x1 = Math.round(CX + NET_HALF_W * s);
  // The cord sags in the middle: it is a little higher at the posts.
  const topAt = (x: number) => top - Math.round(2 * ((x - CX) / (x1 - CX)) ** 2);

  for (let x = x0; x <= x1; x++) {
    const t = topAt(x);
    // See-through dark mesh
    g.fillStyle = NES.charcoal;
    for (let y = t + 3; y < bottom; y++) if ((x + y) % 2 === 0) g.fillRect(x, y, 1, 1);
    // White band with its shadow underneath
    g.fillStyle = NES.white;
    g.fillRect(x, t, 1, 2);
    g.fillStyle = NES.lightGray;
    g.fillRect(x, t + 2, 1, 1);
  }
  // Center strap
  g.fillStyle = NES.white;
  g.fillRect(CX, top + 2, 1, bottom - top - 2);
  g.fillStyle = NES.lightGray;
  g.fillRect(CX - 1, bottom - 1, 3, 1);

  // Posts with caps
  for (const px of [x0 - 3, x1 + 1]) {
    const pTop = topAt(px) - 2;
    g.fillStyle = NES.forest;
    g.fillRect(px, pTop, 3, bottom - pTop + 1);
    g.fillStyle = NES.lightGreen;
    g.fillRect(px, pTop + 1, 1, bottom - pTop - 1);
    g.fillStyle = NES.lightGray;
    g.fillRect(px - 1, pTop - 1, 5, 2);
    g.fillStyle = NES.black;
    g.fillRect(px - 1, bottom + 1, 5, 1);
  }
  return c;
}

// ------------------------------------------------------------------ crowd

interface Fan {
  sprite: Sprite;
  x: number;
  y: number;
  phase: number;
}

export class Crowd {
  private fans: Fan[] = [];

  constructor() {
    const rnd = seeded(11);
    const cache = new Map<string, Sprite>();
    const sprite = () => {
      const fur = Math.floor(rnd() * FAN_FURS.length);
      const shirt = Math.floor(rnd() * FAN_SHIRTS.length);
      const key = `${fur}/${shirt}`;
      let s = cache.get(key);
      if (!s) {
        s = makeSprite(FAN, { ...FAN_FURS[fur], s: FAN_SHIRTS[shirt] });
        cache.set(key, s);
      }
      return s;
    };
    const add = (x: number, y: number) => {
      if (rnd() < 0.12) return; // empty seat
      this.fans.push({ sprite: sprite(), x, y, phase: Math.floor(rnd() * 64) });
    };

    // Behind the far baseline: rows of fans above the ad boards.
    const wb = wallBottom();
    const rows = Math.floor((wb - 9 - HUD_H) / 6);
    for (let r = 0; r < rows; r++) {
      const bottomY = wb - 9 - (rows - 1 - r) * 6;
      for (let x = 1 + (r % 2) * 4; x < SCREEN_W; x += 8) add(x, bottomY - FAN.length);
    }

    // Side stands: one row per tier, outermost (highest) first.
    for (let k = SIDE_TIERS - 1; k >= 0; k--) {
      const t = tierAt(k);
      for (const side of [-1, 1]) {
        let lastY = Infinity;
        for (let z = BACK_EDGE - 1.2; z > -6; z -= 0.05) {
          const p = project(side * t.x, t.y, z);
          // Stay below the ad boards, where the back stand takes over.
          if (p.y < wb + FAN.length + 1 || p.y > SCREEN_H + 4 || p.x < -8 || p.x > SCREEN_W + 8) continue;
          if (lastY !== Infinity && p.y - lastY < 4) continue;
          lastY = p.y;
          add(Math.round(p.x - 3), Math.round(p.y - FAN.length + 1));
        }
      }
    }
    // Far (higher on screen) fans first, so nearer ones overlap them.
    this.fans.sort((a, b) => a.y - b.y);
  }

  /** `cheer` makes everybody hop; otherwise a fan bobs now and then. */
  draw(ctx: CanvasRenderingContext2D, frame: number, cheer: boolean) {
    for (const f of this.fans) {
      let dy = 0;
      if (cheer) dy = ((frame + f.phase) >> 3) % 2 ? -2 : 0;
      else if ((frame + f.phase * 53) % 400 < 12) dy = -1;
      ctx.drawImage(f.sprite, f.x, f.y + dy);
    }
  }
}
