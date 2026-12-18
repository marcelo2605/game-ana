import { audio } from './audio';
import { SCREEN_H, SCREEN_W } from './config';
import { Game } from './game';
import { Input } from './input';
import { Renderer } from './render';

const canvas = document.getElementById('screen') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;

// Integer scaling keeps every pixel the same size.
function resize() {
  const s = Math.max(1, Math.floor(Math.min(innerWidth / SCREEN_W, innerHeight / SCREEN_H)));
  canvas.style.width = `${SCREEN_W * s}px`;
  canvas.style.height = `${SCREEN_H * s}px`;
}
addEventListener('resize', resize);
resize();

addEventListener('keydown', () => audio.unlock());
addEventListener('pointerdown', () => audio.unlock());

const input = new Input(window);
const game = new Game(input);
const renderer = new Renderer();

if (import.meta.env.DEV) Object.assign(window, { game });

// Fixed 60 Hz simulation, rendering on every animation frame.
const STEP = 1 / 60;
let last = performance.now();
let acc = 0;

function frame(now: number) {
  acc += Math.min(0.25, (now - last) / 1000);
  last = now;
  while (acc >= STEP) {
    input.poll();
    game.update(STEP);
    input.endStep();
    acc -= STEP;
  }
  renderer.draw(ctx, game);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
