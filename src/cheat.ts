// Secret code prompt that unlocks cheat mode.
//
// Only a hash of the answer is kept (after lower-casing it, dropping accents
// and collapsing spaces), so it can't be read from the code. To change the
// answer, put the hash of the new one in ANSWER_HASH.

import { sfx } from './audio';
import type { Input } from './input';

export const CHEAT_QUESTION = "WHICH BEACH WILL YOU SPEND NEW YEAR'S AT?";
const ANSWER_HASH = 0x438c8648;
export const CHEAT_MAX_LEN = 24;

const RIGHT_SECONDS = 1.6;
const WRONG_SECONDS = 1.2;

/** Lower case, no accents, single spaces. */
const normalize = (s: string) =>
  s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();

/** 32-bit FNV-1a. */
function hash(s: string) {
  let h = 0x811c9dc5;
  for (const c of s) {
    h ^= c.charCodeAt(0);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export const isCheatCode = (s: string) => hash(normalize(s)) === ANSWER_HASH;

export class CheatModal {
  open = false;
  text = '';
  /** 'wrong' shakes the box for a moment; 'right' celebrates, then closes. */
  feedback: 'none' | 'wrong' | 'right' = 'none';
  feedbackT = 0;

  show(input: Input) {
    this.open = true;
    this.text = '';
    this.feedback = 'none';
    input.textMode = true;
    input.takeTyped();
  }

  private close(input: Input) {
    this.open = false;
    input.textMode = false;
  }

  /** Returns true on the step the right code is entered. */
  update(input: Input, dt: number): boolean {
    const keys = input.takeTyped();
    if (this.feedback !== 'none') {
      this.feedbackT -= dt;
      if (this.feedbackT <= 0) {
        if (this.feedback === 'right') {
          this.close(input);
          return false;
        }
        this.feedback = 'none';
      }
    }
    if (this.feedback === 'right') return false;

    for (const k of keys) {
      if (k === 'Escape') {
        this.close(input);
        return false;
      }
      if (k === 'Enter') {
        if (isCheatCode(this.text)) {
          this.feedback = 'right';
          this.feedbackT = RIGHT_SECONDS;
          sfx.cheatOn();
          return true;
        }
        this.feedback = 'wrong';
        this.feedbackT = WRONG_SECONDS;
        sfx.wrong();
      } else if (k === 'Backspace') {
        this.text = this.text.slice(0, -1);
      } else if (k.length === 1) {
        const ch = normalize(k).toUpperCase() || (k === ' ' ? ' ' : '');
        const extraSpace = ch === ' ' && (this.text === '' || this.text.endsWith(' '));
        if (/^[A-Z0-9 ]$/.test(ch) && !extraSpace && this.text.length < CHEAT_MAX_LEN) {
          this.text += ch;
          sfx.type();
        }
      }
    }
    return false;
  }
}
