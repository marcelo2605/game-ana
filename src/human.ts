import { NET_Z, SERVICE_DIST } from './config';
import type { Controller, Intent, Target } from './controller';
import type { Game } from './game';
import type { Input } from './input';
import type { Player } from './player';
import { rand } from './util';

/**
 * Keyboard/gamepad player. Arrows move the cat; the arrows held at the moment
 * of contact aim the shot (left/right = direction, up/down = deep/short).
 */
export class HumanController implements Controller {
  constructor(
    private input: Input,
    private me: Player,
  ) {}

  private get lr() {
    return Number(this.input.held('right')) - Number(this.input.held('left'));
  }

  private get ud() {
    return Number(this.input.held('up')) - Number(this.input.held('down'));
  }

  update(): Intent {
    const hit = this.input.pressed('hit');
    const lob = this.input.pressed('lob');
    // "Up" always means towards the net, whichever side the cat is on.
    return { mx: this.lr, mz: this.ud * this.me.forward, action: hit || lob, lob: lob && !hit };
  }

  shotTarget(_game: Game, lob: boolean): Target {
    const lr = this.lr;
    const x = lr !== 0 ? lr * 3.1 + rand(-0.4, 0.4) : rand(-1.6, 1.6);
    const depth = lob ? 9.6 : 8.6 + this.ud * 2;
    return { x, z: NET_Z + this.me.forward * (depth + rand(-0.3, 0.3)) };
  }

  serveTarget(game: Game): Target {
    const { xSign } = game.serveBox();
    return {
      x: xSign * 2.1 + this.lr * 1.3,
      z: NET_Z + this.me.forward * (SERVICE_DIST - 1.3),
    };
  }

  reset() {}
}
