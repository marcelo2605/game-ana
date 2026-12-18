import { DIFFICULTIES } from './ai';
import {
  BALL_BIG,
  BALL_FIRE_PALETTE,
  BALL_PALETTE,
  BALL_SMALL,
  BENCH,
  BENCH_PALETTE,
  BUFF_FRAMES,
  CAT_FRAMES,
  CAT_PALETTES,
  CAT_PAW_Y,
  DUST_FRAMES,
  NES,
  PAW_REACH,
  RACKET,
  RACKET_PALETTE,
  RACKET_PIVOT,
  SHADOW_BALL,
  SHADOW_PALETTE,
  SHADOW_PLAYER,
  SPARK_FRAMES,
  SPARK_PALETTE,
  TAIL_COLORS,
  UMPIRE_FRAMES,
  UMPIRE_PALETTE,
} from './art';
import { HUD_H, NET_Z, SCREEN_H, SCREEN_W, SWING_DURATION } from './config';
import { CHEAT_QUESTION, type CheatModal } from './cheat';
import { FireTrail } from './fire';
import { drawText, drawTextShadow, textWidth, wrapText } from './font';
import { MATCH_LENGTHS, type Game } from './game';
import type { CatLook, Player } from './player';
import { CX, project } from './projection';
import { Crowd, renderCourt, renderNet, SIDE_EDGE } from './scenery';
import { createCanvas, makeSprite, outlined, rotateSprite, type RotatedSprite, type Sprite } from './sprites';
import { clamp, easeOutQuad } from './util';

const RACKET_STEPS = 32;
const TAIL_SWAYS = [0, 1, 2, 1];
/** Frames the screen shakes after a flaming serve. */
const SHAKE_FRAMES = 14;

/** Frames each effect sprite stays on screen. */
const FX_FRAME_LEN = 3;

interface CatSprites {
  idle: Sprite;
  runA: Sprite;
  runB: Sprite;
}

interface Effect {
  frames: Sprite[];
  x: number;
  y: number;
  born: number;
  alpha: number;
}

/**
 * Tail seen from behind: it leaves the lower back, swings out past the left
 * side of the body and curls up. `sway` moves the tip.
 */
function makeTail(look: CatLook, sway: number): Sprite {
  const { fur, ring, ringEvery } = TAIL_COLORS[look];
  const c = createCanvas(14, 15);
  const g = c.getContext('2d')!;
  const p0 = TAIL_BASE;
  const p1 = { x: 0, y: 11 };
  const p2 = { x: 2 + sway, y: 1 };
  const N = 40;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const u = 1 - t;
    const x = u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x;
    const y = u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y;
    const band = Math.floor(t * 10);
    const isRing = ringEvery ? t > 0.3 && band % ringEvery === ringEvery - 1 : t > 0.8;
    g.fillStyle = isRing ? ring : fur;
    g.fillRect(Math.round(x), Math.round(y), 2, 2);
  }
  return outlined(c, NES.black);
}

/** Where the base of the tail is inside the tail sprite. */
const TAIL_BASE = { x: 10, y: 10 };

export class Renderer {
  private court = renderCourt();
  private net = renderNet();
  private crowd = new Crowd();
  private cats: Record<CatLook, { front: CatSprites; back: CatSprites; tails: Sprite[] }>;
  /** Cheat-mode versions of the cats. */
  private buffCats: Record<CatLook, { front: CatSprites; back: CatSprites }>;
  private rackets: RotatedSprite[] = [];
  private ballBig = makeSprite(BALL_BIG, BALL_PALETTE);
  private ballSmall = makeSprite(BALL_SMALL, BALL_PALETTE);
  private fireBig = makeSprite(BALL_BIG, BALL_FIRE_PALETTE);
  private fireSmall = makeSprite(BALL_SMALL, BALL_FIRE_PALETTE);
  private fire = new FireTrail();
  private shakeUntil = 0;
  private shadowPlayer = makeSprite(SHADOW_PLAYER, SHADOW_PALETTE);
  private shadowBall = makeSprite(SHADOW_BALL, SHADOW_PALETTE);
  private umpire = {
    far: makeSprite(UMPIRE_FRAMES.far, UMPIRE_PALETTE),
    near: makeSprite(UMPIRE_FRAMES.near, UMPIRE_PALETTE),
  };
  private bench = makeSprite(BENCH, BENCH_PALETTE);
  private sparkFrames = SPARK_FRAMES.map((f) => makeSprite(f, SPARK_PALETTE));
  private dustFrames = DUST_FRAMES.map((f) => makeSprite(f, { d: NES.white }));
  private effects: Effect[] = [];
  private lastShotId = 0;
  private lastBounces = 0;
  private frame = 0;

  constructor() {
    const build = (look: CatLook) => {
      const pal = CAT_PALETTES[look];
      const set = (f: typeof CAT_FRAMES.front): CatSprites => ({
        idle: makeSprite(f.idle, pal),
        runA: makeSprite(f.runA, pal),
        runB: makeSprite(f.runB, pal),
      });
      return {
        front: set(CAT_FRAMES.front),
        back: set(CAT_FRAMES.back),
        tails: TAIL_SWAYS.map((s) => makeTail(look, s)),
      };
    };
    this.cats = { mochi: build('mochi'), stache: build('stache') };
    const buildBuff = (look: CatLook) => {
      const pal = CAT_PALETTES[look];
      const set = (f: typeof BUFF_FRAMES.front): CatSprites => ({
        idle: makeSprite(f.idle, pal),
        runA: makeSprite(f.runA, pal),
        runB: makeSprite(f.runB, pal),
      });
      return { front: set(BUFF_FRAMES.front), back: set(BUFF_FRAMES.back) };
    };
    this.buffCats = { mochi: buildBuff('mochi'), stache: buildBuff('stache') };

    const racket = makeSprite(RACKET, RACKET_PALETTE);
    for (let i = 0; i < RACKET_STEPS; i++) {
      this.rackets.push(rotateSprite(racket, RACKET_PIVOT.x, RACKET_PIVOT.y, (i / RACKET_STEPS) * Math.PI * 2));
    }
  }

  draw(ctx: CanvasRenderingContext2D, game: Game) {
    // Animations run on a 60 Hz clock whatever the monitor's refresh rate.
    this.frame = Math.floor(performance.now() / (1000 / 60));
    ctx.imageSmoothingEnabled = false;
    this.spawnEffects(game);
    const b = game.ball;
    const burning = b.fire && !b.held;
    this.fire.update(this.frame, burning ? project(b.x, b.y, b.z) : null);

    const shaking = this.frame < this.shakeUntil;
    if (shaking) {
      ctx.fillStyle = NES.black;
      ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
      ctx.save();
      ctx.translate(Math.round(Math.random() * 4 - 2), Math.round(Math.random() * 2 - 1));
    }
    ctx.drawImage(this.court, 0, 0);
    this.crowd.draw(ctx, this.frame, game.celebrating);

    // Shadows first: they lie on the ground under everything.
    ctx.globalAlpha = 0.4;
    for (const p of game.players) {
      const s = project(p.x, 0, p.z);
      ctx.drawImage(this.shadowPlayer, Math.round(s.x - 7), Math.round(s.y - 3));
    }
    const bs = project(b.x, 0, b.z);
    ctx.drawImage(this.shadowBall, Math.round(bs.x - 2), Math.round(bs.y - 1));
    ctx.globalAlpha = 1;

    // Painter's algorithm: far things first.
    const umpireAt = project(-(SIDE_EDGE - 0.9), 0, NET_Z);
    const items: { z: number; draw: () => void }[] = [
      { z: NET_Z, draw: () => ctx.drawImage(this.net, 0, 0) },
      { z: NET_Z, draw: () => this.drawProp(ctx, b.z > NET_Z ? this.umpire.far : this.umpire.near, umpireAt) },
      { z: b.z, draw: () => this.drawBall(ctx, game) },
      ...[NET_Z + 2.6, NET_Z - 2.6].map((z) => ({
        z,
        draw: () => this.drawProp(ctx, this.bench, project(SIDE_EDGE - 0.9, 0, z)),
      })),
      ...game.players.map((p) => ({ z: p.z, draw: () => this.drawPlayer(ctx, game, p) })),
    ];
    items.sort((a, c) => c.z - a.z);
    for (const it of items) it.draw();
    this.drawEffects(ctx);
    if (shaking) ctx.restore();

    if (game.screen === 'title') {
      this.drawTitle(ctx, game);
      if (game.cheat.open) this.drawCheatModal(ctx, game.cheat);
      return;
    }
    this.drawHud(ctx, game);
    this.drawHints(ctx, game);
    if (game.messages.length && (game.state === 'pointOver' || game.state === 'matchOver')) {
      const lines = game.state === 'matchOver' ? [...game.messages, ''] : game.messages;
      this.drawBanner(ctx, lines);
      if (game.state === 'matchOver' && this.frame % 60 < 40) {
        drawText(ctx, 'ENTER: MENU', CX, 140, NES.yellow, 1, 'center');
      }
    }
    if (game.paused) this.drawBanner(ctx, ['PAUSED']);
  }

  // ------------------------------------------------------------ entities

  /** Draws a sprite standing on the ground at a projected point. */
  private drawProp(ctx: CanvasRenderingContext2D, s: Sprite, at: { x: number; y: number }) {
    ctx.drawImage(s, Math.round(at.x - s.width / 2), Math.round(at.y) - s.height + 1);
  }

  private drawPlayer(ctx: CanvasRenderingContext2D, game: Game, p: Player) {
    const pos = project(p.x, 0, p.z);
    const sx = Math.round(pos.x);
    const sy = Math.round(pos.y);
    const fromBehind = p.side === 'near';
    const cat = this.cats[p.look];
    const looks = p.buff ? this.buffCats[p.look] : cat;
    const set = fromBehind ? looks.back : looks.front;

    let frame = set.idle;
    let bob = 0;
    let step = Math.floor(this.frame / 14) % 4;
    if (p.moving) {
      step = Math.floor(p.animT * 12) % 4;
      frame = [set.runA, set.idle, set.runB, set.idle][step];
      bob = step % 2 ? -1 : 0;
    }
    const left = sx - frame.width / 2;
    ctx.drawImage(frame, left, sy - frame.height + bob);
    if (fromBehind) {
      const tail = cat.tails[step];
      ctx.drawImage(tail, sx - 4 - TAIL_BASE.x, sy - 6 + bob - TAIL_BASE.y);
    }

    // Racket, held in the paw on the swing side.
    const isServer = game.serverPlayer === p;
    let side: number = p.idleSide;
    let angle: number;
    let hy = sy - CAT_PAW_Y + bob;
    if (p.swingT >= 0) {
      side = p.swingSide;
      const t = easeOutQuad(clamp(p.swingT / SWING_DURATION, 0, 1));
      if (p.serveSwing) {
        hy = sy - 17;
        angle = side * (0.2 - 2.6 * t);
      } else {
        angle = side * (2.0 - 3.6 * t);
      }
    } else if (isServer && game.state === 'toss') {
      hy = sy - 17;
      angle = side * 0.25; // racket raised behind the head
    } else if (isServer && game.state === 'serve') {
      angle = side * 2.7; // racket hanging down
    } else {
      angle = side * 0.4;
    }
    const hx = sx + side * (p.buff ? PAW_REACH.buff : PAW_REACH.normal);
    const idx = (((Math.round((angle / (Math.PI * 2)) * RACKET_STEPS) % RACKET_STEPS) + RACKET_STEPS) % RACKET_STEPS);
    const r = this.rackets[idx];
    ctx.drawImage(r.canvas, hx - r.px, hy - r.py);
  }

  private drawBall(ctx: CanvasRenderingContext2D, game: Game) {
    const b = game.ball;
    const p = project(b.x, b.y, b.z);
    const big = p.s > 14.5;
    if (b.fire && !b.held) {
      this.fire.draw(ctx);
      this.fire.drawGlow(ctx, p.x, p.y - 1, this.frame);
    }
    const spr = b.fire ? (big ? this.fireBig : this.fireSmall) : big ? this.ballBig : this.ballSmall;
    ctx.drawImage(spr, Math.round(p.x - spr.width / 2), Math.round(p.y - spr.height / 2 - 1));
  }

  // ------------------------------------------------------------ effects

  /** Watches the ball for hits and bounces and starts the matching effect. */
  private spawnEffects(game: Game) {
    const b = game.ball;
    if (game.shotId !== this.lastShotId) {
      this.lastShotId = game.shotId;
      if (b.fire) this.shakeUntil = this.frame + SHAKE_FRAMES;
      const p = project(b.x, b.y, b.z);
      this.effects.push({ frames: this.sparkFrames, x: p.x, y: p.y - 1, born: this.frame, alpha: 1 });
    } else if (b.bounces > this.lastBounces && b.y <= 0.05) {
      const p = project(b.x, 0, b.z);
      this.effects.push({ frames: this.dustFrames, x: p.x, y: p.y - 1, born: this.frame, alpha: 0.7 });
    }
    this.lastBounces = b.bounces;
  }

  private drawEffects(ctx: CanvasRenderingContext2D) {
    this.effects = this.effects.filter((e) => this.frame - e.born < e.frames.length * FX_FRAME_LEN);
    for (const e of this.effects) {
      const f = e.frames[Math.floor((this.frame - e.born) / FX_FRAME_LEN)];
      ctx.globalAlpha = e.alpha;
      ctx.drawImage(f, Math.round(e.x - f.width / 2), Math.round(e.y - f.height / 2));
    }
    ctx.globalAlpha = 1;
  }

  // ------------------------------------------------------------ UI

  private drawHud(ctx: CanvasRenderingContext2D, game: Game) {
    const m = game.match;
    ctx.fillStyle = NES.black;
    ctx.fillRect(0, 0, SCREEN_W, HUD_H);
    ctx.fillStyle = NES.darkGray;
    ctx.fillRect(0, HUD_H - 1, SCREEN_W, 1);
    for (const p of game.players) {
      const y = 3 + p.id * 7;
      if (m.server === p.id) ctx.drawImage(this.ballSmall, 2, y + 1);
      // Team color: the cat's shirt
      ctx.fillStyle = CAT_PALETTES[p.look].s;
      ctx.fillRect(7, y, 2, 5);
      drawText(ctx, p.name, 11, y, NES.white);
      ctx.fillStyle = NES.navy;
      ctx.fillRect(42, y - 1, 9, 7);
      drawText(ctx, String(m.games[p.id]), 47, y, NES.yellow, 1, 'center');
      ctx.fillStyle = NES.charcoal;
      ctx.fillRect(53, y - 1, 17, 7);
      drawText(ctx, m.pointLabel(p.id), 68, y, NES.white, 1, 'right');
    }
    if (game.human.buff) this.drawFlameText(ctx, 'CHEAT MODE', CX + 16, 7, 1);
    drawText(ctx, game.difficulty.name, 252, 3, NES.lightGray, 1, 'right');
    if (m.tiebreak) drawText(ctx, 'TIE-BREAK', 252, 10, NES.yellow, 1, 'right');
    else drawText(ctx, `${m.gamesToWin}-GAME SET`, 252, 10, NES.gray, 1, 'right');
  }

  /** Centered text whose letters flicker through fire colors. */
  private drawFlameText(ctx: CanvasRenderingContext2D, text: string, cx: number, y: number, scale: number) {
    const colors = [NES.red, NES.darkOrange, NES.orange, NES.yellow];
    let x = Math.round(cx - textWidth(text, scale) / 2);
    [...text].forEach((ch, i) => {
      const color = colors[(i + Math.floor(this.frame / 5)) % colors.length];
      drawText(ctx, ch, x, y, color, scale);
      x += textWidth(ch, scale) + scale;
    });
  }

  private drawHints(ctx: CanvasRenderingContext2D, game: Game) {
    if (game.serverPlayer !== game.human || game.paused) return;
    let hint = '';
    if (game.state === 'serve') hint = 'Z: TOSS THE BALL UP';
    else if (game.state === 'toss') hint = `Z: ${game.human.buff ? 'FIRE ' : ''}SERVE! (HIT IT AT THE TOP)`;
    if (hint) drawTextShadow(ctx, hint, CX, 230, NES.yellow, 1, 'center');
  }

  private drawBanner(ctx: CanvasRenderingContext2D, lines: string[]) {
    const scale = 2;
    const lineH = 14;
    const w = Math.max(...lines.map((l) => textWidth(l, scale))) + 16;
    const h = lines.length * lineH + 10;
    const x = Math.round(CX - w / 2);
    const y = 96 - Math.round(h / 2) + 10;
    ctx.fillStyle = NES.black;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = NES.white;
    ctx.fillRect(x + 1, y + 1, w - 2, 1);
    ctx.fillRect(x + 1, y + h - 2, w - 2, 1);
    ctx.fillRect(x + 1, y + 1, 1, h - 2);
    ctx.fillRect(x + w - 2, y + 1, 1, h - 2);
    lines.forEach((l, i) => drawText(ctx, l, CX, y + 6 + i * lineH, i === 0 ? NES.yellow : NES.white, scale, 'center'));
  }

  private drawTitle(ctx: CanvasRenderingContext2D, game: Game) {
    ctx.fillStyle = 'rgba(0,0,0,0.78)';
    ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);

    drawTextShadow(ctx, 'MEOWTCH', CX, 22, NES.yellow, 4, 'center');
    drawTextShadow(ctx, 'POINT', CX, 46, NES.white, 4, 'center');

    // Big portraits of both cats. Mochi shows off when cheat mode is on.
    const m = (game.cheatOn ? this.buffCats : this.cats).mochi.front.idle;
    const s = this.cats.stache.front.idle;
    ctx.drawImage(m, 32 - m.width, 26, m.width * 2, m.height * 2);
    ctx.drawImage(s, SCREEN_W - 32 - s.width, 26, s.width * 2, s.height * 2);
    if (game.cheatOn) this.drawFlameText(ctx, 'BUFF MOCHI', 32, 78, 1);
    else drawText(ctx, 'MOCHI', 32, 78, NES.white, 1, 'center');
    drawText(ctx, 'STACHE', SCREEN_W - 32, 78, NES.lightGray, 1, 'center');

    const cheatValue = !game.cheatUnlocked ? 'SECRET CODE' : game.cheatOn ? '< ON >' : '< OFF >';
    const rows: [string, string][] = [
      ['LEVEL', `< ${DIFFICULTIES[game.menuDifficulty].name} >`],
      ['MATCH', `< ${MATCH_LENGTHS[game.menuLength]} GAMES >`],
      ['CHEATS', cheatValue],
      ['', 'PLAY'],
    ];
    const blink = this.frame % 40 < 28;
    rows.forEach(([label, value], i) => {
      const y = 92 + i * 12;
      const selected = game.menuRow === i;
      const color = selected ? NES.yellow : NES.white;
      if (label) {
        drawText(ctx, label, 60, y, color, 1);
        drawText(ctx, value, 196, y, color, 1, 'right');
      } else {
        drawText(ctx, value, CX, y - 1, color, 2, 'center');
      }
      if (selected && blink) drawText(ctx, '>', 48, y, NES.yellow);
    });

    if (blink) drawText(ctx, 'PRESS ENTER', CX, 150, NES.white, 1, 'center');

    const help = [
      'ARROWS: MOVE AND AIM',
      'Z: SERVE AND HIT   X: LOB',
      'P: PAUSE   M: SOUND',
    ];
    help.forEach((h, i) => drawText(ctx, h, CX, 178 + i * 9, NES.lightGray, 1, 'center'));
  }

  private drawCheatModal(ctx: CanvasRenderingContext2D, m: CheatModal) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);

    const w = 232;
    const h = 106;
    // A wrong answer shakes the box, less and less.
    const shake = m.feedback === 'wrong' ? Math.sin(m.feedbackT * 70) * 3 * Math.min(1, m.feedbackT * 2) : 0;
    const x = Math.round((SCREEN_W - w) / 2 + shake);
    const y = 66;
    const cx = x + w / 2;
    ctx.fillStyle = NES.black;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = NES.white;
    ctx.fillRect(x + 1, y + 1, w - 2, 1);
    ctx.fillRect(x + 1, y + h - 2, w - 2, 1);
    ctx.fillRect(x + 1, y + 1, 1, h - 2);
    ctx.fillRect(x + w - 2, y + 1, 1, h - 2);

    drawText(ctx, 'SECRET CODE', cx, y + 8, NES.yellow, 2, 'center');
    wrapText(CHEAT_QUESTION, w - 20).forEach((line, i) => drawText(ctx, line, cx, y + 26 + i * 8, NES.white, 1, 'center'));

    // Text field with a blinking cursor
    const fx = x + 12;
    const fy = y + 46;
    const fw = w - 24;
    ctx.fillStyle = NES.lightGray;
    ctx.fillRect(fx, fy, fw, 16);
    ctx.fillStyle = NES.midnight;
    ctx.fillRect(fx + 1, fy + 1, fw - 2, 14);
    drawText(ctx, m.text, fx + 4, fy + 3, NES.white, 2);
    if (m.feedback !== 'right' && this.frame % 40 < 22) {
      ctx.fillStyle = NES.yellow;
      ctx.fillRect(fx + 4 + textWidth(m.text, 2) + (m.text ? 2 : 0), fy + 3, 2, 10);
    }

    if (m.feedback === 'wrong') drawText(ctx, 'NOPE! TRY AGAIN', cx, y + 70, NES.rose, 1, 'center');
    else if (m.feedback === 'right') this.drawFlameText(ctx, 'CHEAT MODE UNLOCKED!', cx, y + 70, 1);
    else drawText(ctx, 'TYPE YOUR ANSWER', cx, y + 70, NES.gray, 1, 'center');
    drawText(ctx, 'ENTER: OK   ESC: CANCEL', cx, y + 90, NES.lightGray, 1, 'center');
  }
}
