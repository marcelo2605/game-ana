import { Ball, type BallEvent } from './ball';
import { COURT_LEN, NET_Z, TOSS_APEX_T } from './config';
import type { Controller, Intent, Target } from './controller';
import type { Game } from './game';
import type { Player } from './player';
import { gauss, rand } from './util';

export interface Difficulty {
  name: string;
  speed: number;
  /** Seconds before reacting to a shot. */
  reaction: number;
  /** Chance of whiffing a reachable ball. */
  miss: number;
  aimErr: number;
  depthErr: number;
  /** 0..1: aims away from the opponent, lets out-balls go, lobs a net-rusher. */
  smart: number;
  /** Std. deviation (s) of the serve timing. */
  serveTiming: number;
  posErr: number;
}

export const DIFFICULTIES: Difficulty[] = [
  { name: 'KITTEN', speed: 4.8, reaction: 0.32, miss: 0.2, aimErr: 1.1, depthErr: 1.1, smart: 0.25, serveTiming: 0.2, posErr: 0.5 },
  { name: 'ALLEY CAT', speed: 5.7, reaction: 0.2, miss: 0.1, aimErr: 0.75, depthErr: 0.7, smart: 0.6, serveTiming: 0.11, posErr: 0.3 },
  { name: 'TIGER', speed: 6.6, reaction: 0.1, miss: 0.04, aimErr: 0.4, depthErr: 0.4, smart: 0.9, serveTiming: 0.05, posErr: 0.12 },
];

interface Plan {
  /** Where to meet the ball. */
  x: number;
  z: number;
  /** First bounce point, if it hasn't bounced yet. */
  bounce: { x: number; z: number } | null;
}

/** Simulate the ball forward to find a comfortable point to hit it. */
function predict(ball: Ball, me: Player): Plan | null {
  const sim = ball.clone();
  const events: BallEvent[] = [];
  let bounce: Plan['bounce'] = null;
  const dt = 1 / 120;
  for (let i = 0; i < 600; i++) {
    events.length = 0;
    sim.update(dt, events);
    if (events.includes('net')) return null;
    if (events.includes('bounce') && !bounce && ball.bounces === 0) bounce = { x: sim.x, z: sim.z };
    const pastMe = me.forward > 0 ? sim.z < -3.5 : sim.z > COURT_LEN + 3.5;
    if (sim.bounces >= 1 && ((sim.vy < 0 && sim.y < 1.0) || pastMe || sim.bounces >= 2)) {
      return { x: sim.x, z: sim.z, bounce };
    }
  }
  return null;
}

export class AIController implements Controller {
  private plannedShot = -1;
  private reactTimer = 0;
  private plan: Plan | null = null;
  private willMiss = false;
  private letsOutGo = false;
  private posOffset = 0;
  private serveDelay = 0;
  private hitTossAt = 0;

  constructor(
    private me: Player,
    private d: Difficulty,
  ) {
    me.speed = d.speed;
  }

  reset() {
    this.serveDelay = rand(0.8, 1.4);
    this.plannedShot = -1;
    this.plan = null;
  }

  update(game: Game, dt: number): Intent {
    const me = this.me;
    const ball = game.ball;
    const isServer = game.serverPlayer === me;
    let tx = 0;
    let tz = me.homeZ();
    let action = false;
    let lob = false;

    switch (game.state) {
      case 'serve':
        if (isServer) {
          this.serveDelay -= dt;
          if (this.serveDelay <= 0) {
            action = true;
            this.hitTossAt = TOSS_APEX_T + gauss() * this.d.serveTiming;
          }
        }
        return { mx: 0, mz: 0, action, lob };

      case 'toss':
        return { mx: 0, mz: 0, action: isServer && game.tossTime >= this.hitTossAt, lob };

      case 'rally': {
        const incoming = game.pointActive && ball.lastHitter !== me.id && ball.bounces < 2;
        if (!incoming) {
          tx = 0;
          break;
        }
        if (this.plannedShot !== game.shotId) {
          this.plannedShot = game.shotId;
          this.reactTimer = this.d.reaction * rand(0.7, 1.3);
          this.plan = null;
          this.willMiss = Math.random() < this.d.miss;
          this.letsOutGo = Math.random() < this.d.smart;
          this.posOffset = gauss() * this.d.posErr;
        }
        if (this.reactTimer > 0) {
          this.reactTimer -= dt;
          return { mx: 0, mz: 0, action: false, lob: false };
        }
        this.plan ??= predict(ball, me);
        const plan = this.plan;
        const goingOut = plan?.bounce ? !game.isGoodLanding(plan.bounce.x, plan.bounce.z) : false;
        const letGo = goingOut && this.letsOutGo;
        if (plan && !letGo) {
          tx = plan.x + this.posOffset;
          tz = plan.z - me.forward * 0.4;
        }
        if (!this.willMiss && !letGo && me.swingT < 0 && game.canHit(me)) {
          const look = 0.07;
          const soon = game.inReach(me, ball.x + ball.vx * look, ball.y + ball.vy * look, ball.z + ball.vz * look);
          if (soon || game.inReach(me, ball.x, ball.y, ball.z)) {
            action = true;
            lob = this.wantsLob(game);
          }
        }
        break;
      }

      default:
        tx = me.x;
        tz = me.z;
    }

    return { ...this.moveToward(tx, tz), action, lob };
  }

  private wantsLob(game: Game) {
    const opp = game.other(this.me);
    const oppAtNet = Math.abs(opp.z - NET_Z) < 5;
    return oppAtNet ? Math.random() < this.d.smart * 0.7 : Math.random() < 0.05;
  }

  private moveToward(tx: number, tz: number) {
    const dx = tx - this.me.x;
    const dz = tz - this.me.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.12) return { mx: 0, mz: 0 };
    const k = Math.min(1, dist / 0.35) / dist;
    return { mx: dx * k, mz: dz * k };
  }

  shotTarget(game: Game, lob: boolean): Target {
    const opp = game.other(this.me);
    let side: number;
    if (Math.random() < this.d.smart) {
      // Aim away from the opponent.
      side = opp.x > 0.3 ? -1 : opp.x < -0.3 ? 1 : Math.random() < 0.5 ? -1 : 1;
    } else {
      side = [-1, 0, 1][Math.floor(Math.random() * 3)];
    }
    const x = side * rand(1.9, 3.4) + gauss() * this.d.aimErr;
    const depth = (lob ? 9.6 : rand(7.4, 10.4)) + gauss() * this.d.depthErr;
    return { x, z: NET_Z + this.me.forward * depth };
  }

  serveTarget(game: Game): Target {
    const { xSign } = game.serveBox();
    return { x: xSign * rand(0.7, 3.4), z: NET_Z + this.me.forward * rand(3.8, 5.4) };
  }
}
