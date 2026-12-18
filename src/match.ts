const POINT_NAMES = ['0', '15', '30', '40'];

export interface PointResult {
  gameWon: boolean;
  matchWon: boolean;
  tiebreakStarted: boolean;
}

/** One set, `gamesToWin` games with a two-game lead, tiebreak at N-N. */
export class Match {
  points = [0, 0];
  games = [0, 0];
  tiebreak = false;
  winner = -1;

  constructor(
    readonly gamesToWin: number,
    readonly names: [string, string],
    public server: 0 | 1,
  ) {}

  get receiver(): 0 | 1 {
    return this.server === 0 ? 1 : 0;
  }

  /** Even point count: serve from the right (deuce court). */
  isDeuceSide() {
    return (this.points[0] + this.points[1]) % 2 === 0;
  }

  pointWon(w: 0 | 1): PointResult {
    const l = 1 - w;
    const result: PointResult = { gameWon: false, matchWon: false, tiebreakStarted: false };
    this.points[w]++;

    if (this.tiebreak) {
      if (this.points[w] >= 7 && this.points[w] - this.points[l] >= 2) {
        this.games[w]++;
        this.winner = w;
        result.gameWon = result.matchWon = true;
      } else if ((this.points[0] + this.points[1]) % 2 === 1) {
        // Tiebreak: serve changes after the first point, then every two.
        this.server = this.receiver;
      }
      return result;
    }

    if (this.points[w] >= 4 && this.points[w] - this.points[l] >= 2) {
      result.gameWon = true;
      this.games[w]++;
      this.points = [0, 0];
      this.server = this.receiver;
      const n = this.gamesToWin;
      if (this.games[w] >= n && this.games[w] - this.games[l] >= 2) {
        this.winner = w;
        result.matchWon = true;
      } else if (this.games[0] === n && this.games[1] === n) {
        this.tiebreak = true;
        result.tiebreakStarted = true;
      }
    }
    return result;
  }

  /** Score call, server first. */
  call(): string {
    const s = this.points[this.server];
    const r = this.points[this.receiver];
    if (this.tiebreak) return `${s}-${r}`;
    if (s >= 3 && r >= 3) {
      if (s === r) return 'DEUCE';
      return `ADVANTAGE ${this.names[s > r ? this.server : this.receiver]}`;
    }
    return `${POINT_NAMES[s]}-${POINT_NAMES[r]}`;
  }

  /** Points shown next to a player's name on the scoreboard. */
  pointLabel(i: 0 | 1): string {
    const me = this.points[i];
    const them = this.points[1 - i];
    if (this.tiebreak) return String(me);
    if (me >= 3 && them >= 3) return me > them ? 'AD' : '40';
    return POINT_NAMES[me];
  }
}
