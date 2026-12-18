import type { Game } from './game';

/** What a player wants to do this step. Movement is in world axes, -1..1. */
export interface Intent {
  mx: number;
  mz: number;
  /** Toss, serve or swing, depending on the moment. */
  action: boolean;
  lob: boolean;
}

export interface Target {
  x: number;
  z: number;
}

export interface Controller {
  update(game: Game, dt: number): Intent;
  /** Where to aim a rally shot, decided at the moment of contact. */
  shotTarget(game: Game, lob: boolean): Target;
  /** Where to aim the serve (before timing errors are applied). */
  serveTarget(game: Game): Target;
  /** Called at the start of every serve. */
  reset(): void;
}
