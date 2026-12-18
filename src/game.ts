import { AIController, DIFFICULTIES, type Difficulty } from './ai';
import { audio, sfx } from './audio';
import { Ball, computeShot, type BallEvent } from './ball';
import { CheatModal } from './cheat';
import {
  CHEAT_LOB_BOOST,
  CHEAT_SERVE_BOOST,
  CHEAT_SHOT_BOOST,
  COURT_LEN,
  LINE_TOLERANCE,
  LOB_SPEED,
  NET_Z,
  PLAYER_SPEED,
  REACH_BACK,
  REACH_FRONT,
  REACH_X,
  REACH_Y,
  SERVE_SPEED,
  SERVICE_DIST,
  SHOT_SPEED,
  SINGLES_HALF_W,
  SWING_ACTIVE,
  SWING_DURATION,
  TOSS_APEX_T,
  TOSS_START_Y,
  TOSS_VY,
  GRAVITY,
} from './config';
import type { Controller } from './controller';
import { HumanController } from './human';
import type { Input } from './input';
import { Match } from './match';
import { Player } from './player';
import { clamp, rand } from './util';

export type MatchState = 'serve' | 'toss' | 'rally' | 'pointOver' | 'matchOver';
export type Screen = 'title' | 'playing';

export const MATCH_LENGTHS = [3, 6];
/** Title menu rows: level, match length, cheats, play. */
export const MENU_ROWS = 4;
const CHEAT_ROW = 2;
const PLAY_ROW = 3;

export class Game {
  screen: Screen = 'title';
  state: MatchState = 'serve';
  paused = false;

  readonly ball = new Ball();
  readonly players: [Player, Player] = [
    new Player(0, 'near', 'MOCHI', 'mochi'),
    new Player(1, 'far', 'STACHE', 'stache'),
  ];
  controllers!: [Controller, Controller];
  match!: Match;
  difficulty: Difficulty = DIFFICULTIES[1];

  pointActive = false;
  faults = 0;
  tossTime = 0;
  /** Increments on every shot, so the AI knows when to re-plan. */
  shotId = 0;
  serveSign: 1 | -1 = 1;
  messages: string[] = [];
  private timer = 0;
  private afterTimer: 'serve' | 'point' | 'end' = 'point';
  private events: BallEvent[] = [];

  menuRow = 0;
  menuDifficulty = 1;
  menuLength = 0;

  readonly cheat = new CheatModal();
  cheatUnlocked = false;
  /** Cheat mode for the human cat in the next match. */
  cheatOn = false;

  constructor(private input: Input) {
    this.startDemo();
  }

  get serverPlayer() {
    return this.players[this.match.server];
  }

  get human() {
    return this.players[0];
  }

  other(p: Player) {
    return this.players[1 - p.id];
  }

  /** A point (not just a fault) was decided: the crowd cheers. */
  get celebrating() {
    return (this.state === 'pointOver' && this.afterTimer !== 'serve') || this.state === 'matchOver';
  }

  // ---------------------------------------------------------------- screens

  private startDemo() {
    this.screen = 'title';
    audio.suppressed = true;
    this.difficulty = DIFFICULTIES[1];
    for (const p of this.players) p.buff = false;
    this.controllers = [
      new AIController(this.players[0], this.difficulty),
      new AIController(this.players[1], this.difficulty),
    ];
    this.match = new Match(6, this.names(), Math.random() < 0.5 ? 0 : 1);
    this.setupPoint();
  }

  private startMatch() {
    this.screen = 'playing';
    this.paused = false;
    audio.suppressed = false;
    this.difficulty = DIFFICULTIES[this.menuDifficulty];
    this.players[0].speed = PLAYER_SPEED;
    this.players[0].buff = this.cheatOn;
    this.players[1].buff = false;
    this.controllers = [
      new HumanController(this.input, this.players[0]),
      new AIController(this.players[1], this.difficulty),
    ];
    // In cheat mode the human cat always serves first, to open with the fire serve.
    const firstServer = this.cheatOn ? 0 : Math.random() < 0.5 ? 0 : 1;
    this.match = new Match(MATCH_LENGTHS[this.menuLength], this.names(), firstServer);
    this.setupPoint();
  }

  private names(): [string, string] {
    return [this.players[0].name, this.players[1].name];
  }

  // ---------------------------------------------------------------- update

  update(dt: number) {
    const input = this.input;
    if (this.cheat.open) {
      // Typing goes to the code prompt only; the demo keeps playing behind it.
      if (this.cheat.update(input, dt)) this.cheatUnlocked = this.cheatOn = true;
      this.step(dt);
      return;
    }
    if (input.pressed('mute')) audio.muted = !audio.muted;

    if (this.screen === 'title') {
      if (this.updateMenu()) return;
    } else {
      if (input.pressed('pause') && this.state !== 'matchOver') this.paused = !this.paused;
      if (this.paused) return;
      if (this.state === 'matchOver' && (input.pressed('start') || input.pressed('hit'))) {
        this.startDemo();
        return;
      }
    }
    this.step(dt);
  }

  /** Returns true when a match was started this step. */
  private updateMenu(): boolean {
    const input = this.input;
    if (input.pressed('up')) {
      this.menuRow = (this.menuRow + MENU_ROWS - 1) % MENU_ROWS;
      sfx.select();
    }
    if (input.pressed('down')) {
      this.menuRow = (this.menuRow + 1) % MENU_ROWS;
      sfx.select();
    }
    const dir = Number(input.pressed('right')) - Number(input.pressed('left'));
    if (this.menuRow === CHEAT_ROW) {
      // Locked: Enter or Z asks for the code. Unlocked: arrows or Z switch it,
      // and Enter starts the match like on any other row.
      if (!this.cheatUnlocked && (input.pressed('start') || input.pressed('hit'))) {
        this.cheat.show(input);
        sfx.select();
        return false;
      }
      if (this.cheatUnlocked && (dir !== 0 || input.pressed('hit'))) {
        this.cheatOn = !this.cheatOn;
        sfx.select();
      }
    }
    if (dir !== 0 && this.menuRow < CHEAT_ROW) {
      if (this.menuRow === 0) this.menuDifficulty = clamp(this.menuDifficulty + dir, 0, DIFFICULTIES.length - 1);
      if (this.menuRow === 1) this.menuLength = clamp(this.menuLength + dir, 0, MATCH_LENGTHS.length - 1);
      sfx.select();
    }
    if (input.pressed('start') || (this.menuRow === PLAY_ROW && input.pressed('hit'))) {
      this.startMatch();
      sfx.select();
      return true;
    }
    return false;
  }

  private step(dt: number) {
    for (const p of this.players) {
      const intent = this.controllers[p.id].update(this, dt);
      this.movePlayer(p, intent.mx, intent.mz, dt);
      if (intent.action) this.action(p, intent.lob);
    }

    switch (this.state) {
      case 'serve':
        this.holdBall();
        break;
      case 'toss':
        this.tossTime += dt;
        this.ball.vy -= GRAVITY * dt;
        this.ball.y += this.ball.vy * dt;
        if (this.ball.vy < 0 && this.ball.y < TOSS_START_Y - 0.1) this.state = 'serve'; // caught, try again
        break;
      default:
        this.events.length = 0;
        this.ball.update(dt, this.events);
        if (this.pointActive) this.handleBallEvents(this.events);
        else if (this.events.includes('bounce') && this.ball.vy > 2) sfx.bounce();
    }

    for (const p of this.players) this.updateSwing(p, dt);

    if (this.state === 'pointOver') {
      this.timer -= dt;
      if (this.timer <= 0) this.afterPointPause();
    } else if (this.state === 'matchOver' && this.screen === 'title') {
      this.timer -= dt;
      if (this.timer <= 0) this.startDemo();
    }
  }

  private movePlayer(p: Player, mx: number, mz: number, dt: number) {
    const isServer = this.serverPlayer === p;
    if (isServer && this.state === 'toss') {
      mx = 0;
      mz = 0;
    }
    if (isServer && this.state === 'serve') mz = 0;
    const len = Math.hypot(mx, mz);
    if (len > 1) {
      mx /= len;
      mz /= len;
    }
    p.x += mx * p.speed * dt;
    p.z += mz * p.speed * dt;
    p.clampToCourt();
    if (isServer && this.state === 'serve') {
      // The server may slide along the baseline, on the correct half only.
      const half = p.side === 'near' ? this.serveSign : -this.serveSign;
      p.x = half > 0 ? clamp(p.x, 0.3, 3.8) : clamp(p.x, -3.8, -0.3);
    }
    p.moving = len > 0.1;
    if (p.moving) p.animT += dt;
  }

  private action(p: Player, lob: boolean) {
    const isServer = this.serverPlayer === p;
    if (this.state === 'serve' && isServer) {
      this.state = 'toss';
      this.tossTime = 0;
      this.ball.held = false;
      this.ball.vx = this.ball.vz = 0;
      this.ball.vy = TOSS_VY;
      this.ball.x = p.x + p.idleSide * 0.25;
      this.ball.y = TOSS_START_Y;
      this.ball.z = p.z + p.forward * 0.3;
      sfx.toss();
    } else if (this.state === 'toss' && isServer && this.ball.y > TOSS_START_Y + 0.2) {
      this.serve(p);
    } else if (this.state === 'rally' && p.swingT < 0) {
      p.swingT = 0;
      p.swingHitDone = false;
      p.serveSwing = false;
      p.swingLob = lob;
      p.swingSide = this.ball.x >= p.x ? 1 : -1;
    }
  }

  private serve(p: Player) {
    // Timing quality: 1 when hit at the top of the toss.
    const q = clamp(1 - Math.abs(this.tossTime - TOSS_APEX_T) / 0.42, 0, 1);
    const aim = this.controllers[p.id].serveTarget(this);
    const err = (1 - q) * 2;
    const a = Math.random() * Math.PI * 2;
    const b = this.ball;
    const v = computeShot(
      b.x,
      b.y,
      b.z,
      aim.x + Math.cos(a) * err,
      aim.z + Math.sin(a) * err,
      SERVE_SPEED * (0.7 + 0.3 * q),
      q < 0.3 ? null : 0.12, // a badly timed serve may find the net
      p.buff ? CHEAT_SERVE_BOOST : 1,
    );
    Object.assign(b, v);
    b.isServe = true;
    b.fire = p.buff;
    b.lastHitter = p.id;
    b.bounces = 0;
    this.shotId++;
    this.state = 'rally';
    p.swingT = 0;
    p.swingSide = p.idleSide;
    p.swingHitDone = true;
    p.serveSwing = true;
    if (b.fire) sfx.fireServe();
    else sfx.serve();
  }

  private updateSwing(p: Player, dt: number) {
    if (p.swingT < 0) return;
    p.swingT += dt;
    if (!p.swingHitDone && p.swingT <= SWING_ACTIVE) this.tryHit(p);
    if (p.swingT >= SWING_DURATION) p.resetSwing();
  }

  canHit(p: Player) {
    const b = this.ball;
    return (
      this.state === 'rally' &&
      this.pointActive &&
      b.lastHitter !== p.id &&
      b.bounces < 2 &&
      !(b.isServe && b.bounces === 0) // the serve must bounce
    );
  }

  inReach(p: Player, x: number, y: number, z: number) {
    const ahead = (z - p.z) * p.forward;
    return Math.abs(x - p.x) <= REACH_X && ahead >= -REACH_BACK && ahead <= REACH_FRONT && y <= REACH_Y;
  }

  private tryHit(p: Player) {
    const b = this.ball;
    if (!this.canHit(p) || !this.inReach(p, b.x, b.y, b.z)) return;
    const target = this.controllers[p.id].shotTarget(this, p.swingLob);
    const speed = p.swingLob ? LOB_SPEED : SHOT_SPEED;
    const boost = p.buff ? (p.swingLob ? CHEAT_LOB_BOOST : CHEAT_SHOT_BOOST) : 1;
    Object.assign(b, computeShot(b.x, Math.max(b.y, 0.3), b.z, target.x, target.z, speed, 0.25, boost));
    b.lastHitter = p.id;
    b.bounces = 0;
    b.isServe = false;
    b.fire = false;
    p.swingHitDone = true;
    this.shotId++;
    if (p.buff) sfx.smash();
    else sfx.hit();
  }

  // ---------------------------------------------------------------- rules

  /** Service box the current serve must land in. */
  serveBox() {
    const s = this.serverPlayer;
    return { xSign: s.side === 'near' ? -this.serveSign : this.serveSign };
  }

  isInServiceBox(x: number, z: number) {
    const tol = LINE_TOLERANCE;
    if (Math.abs(x) > SINGLES_HALF_W + tol || x * this.serveBox().xSign < -tol) return false;
    return this.serverPlayer.side === 'near'
      ? z > NET_Z && z <= NET_Z + SERVICE_DIST + tol
      : z < NET_Z && z >= NET_Z - SERVICE_DIST - tol;
  }

  isInCourtFor(hitter: Player, x: number, z: number) {
    const tol = LINE_TOLERANCE;
    if (Math.abs(x) > SINGLES_HALF_W + tol) return false;
    return hitter.side === 'near' ? z > NET_Z && z <= COURT_LEN + tol : z < NET_Z && z >= -tol;
  }

  /** Would the ball in play be good if it first bounced at (x, z)? */
  isGoodLanding(x: number, z: number) {
    const hitter = this.players[this.ball.lastHitter];
    if (!hitter) return true;
    return this.ball.isServe ? this.isInServiceBox(x, z) : this.isInCourtFor(hitter, x, z);
  }

  private handleBallEvents(events: BallEvent[]) {
    const b = this.ball;
    const hitter = this.players[b.lastHitter];
    if (!hitter) return;
    for (const e of events) {
      if (e === 'net') {
        sfx.net();
        if (b.isServe) this.fault('NET');
        else this.pointTo(this.other(hitter), 'NET');
        return;
      }
      sfx.bounce();
      if (b.bounces === 1 && !this.isGoodLanding(b.x, b.z)) {
        if (b.isServe) this.fault('OUT');
        else this.pointTo(this.other(hitter), 'OUT');
        return;
      }
      if (b.bounces >= 2) {
        this.pointTo(hitter, b.isServe ? 'ACE!' : '');
        return;
      }
    }
  }

  private fault(reason: string) {
    this.pointActive = false;
    if (this.faults === 0) {
      this.faults = 1;
      sfx.fault();
      this.messages = [reason, 'FAULT'];
      this.state = 'pointOver';
      this.timer = 1.4;
      this.afterTimer = 'serve';
    } else {
      this.pointTo(this.other(this.serverPlayer), 'DOUBLE FAULT');
    }
  }

  private pointTo(winner: Player, reason: string) {
    this.pointActive = false;
    const m = this.match;
    const r = m.pointWon(winner.id);
    const lines = reason ? [reason] : [];
    if (r.matchWon) {
      lines.push(`GAME ${winner.name}`);
    } else if (r.gameWon) {
      lines.push(`GAME ${winner.name}`, `${m.games[0]}-${m.games[1]}`);
      if (r.tiebreakStarted) lines.push('TIE-BREAK');
    } else {
      lines.push(m.call());
    }
    this.messages = lines;
    this.state = 'pointOver';
    this.timer = r.gameWon ? 2.4 : 1.8;
    this.afterTimer = r.matchWon ? 'end' : 'point';
    if (winner === this.human) sfx.pointWon();
    else sfx.pointLost();
  }

  private afterPointPause() {
    if (this.afterTimer === 'serve') {
      this.setupServe();
    } else if (this.afterTimer === 'point') {
      this.setupPoint();
    } else {
      const m = this.match;
      const w = this.players[m.winner];
      this.state = 'matchOver';
      this.messages = ['WINNER', w.name, `${m.games[0]}-${m.games[1]}`];
      this.timer = 4;
      if (w === this.human) sfx.matchWon();
    }
  }

  private setupPoint() {
    this.faults = 0;
    this.setupServe();
  }

  private setupServe() {
    const m = this.match;
    this.serveSign = m.isDeuceSide() ? 1 : -1;
    const server = this.serverPlayer;
    const receiver = this.other(server);
    server.x = (server.side === 'near' ? this.serveSign : -this.serveSign) * 1.0;
    server.z = server.side === 'near' ? -0.5 : COURT_LEN + 0.5;
    receiver.x = this.serveBox().xSign * 2.6 + rand(-0.3, 0.3);
    receiver.z = receiver.side === 'near' ? -0.9 : COURT_LEN + 0.9;
    for (const p of this.players) {
      p.resetSwing();
      p.moving = false;
    }
    const b = this.ball;
    b.held = true;
    b.lastHitter = -1;
    b.bounces = 0;
    b.isServe = false;
    b.fire = false;
    b.gravity = GRAVITY;
    b.vx = b.vy = b.vz = 0;
    this.holdBall();
    this.state = 'serve';
    this.pointActive = true;
    this.messages = [];
    this.controllers.forEach((c) => c.reset());
  }

  private holdBall() {
    const s = this.serverPlayer;
    const b = this.ball;
    b.held = true;
    b.x = s.x + s.idleSide * 0.25;
    b.y = TOSS_START_Y - 0.1;
    b.z = s.z + s.forward * 0.3;
  }
}
