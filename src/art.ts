// Pixel art defined as character maps. '.' is transparent; every other
// character is looked up in a palette. Colors come from the NES palette, plus
// a couple of darker shades for fur and cloth.

import type { CatLook } from './player';

export const NES = {
  black: '#000000',
  white: '#FCFCFC',
  gray: '#7C7C7C',
  lightGray: '#BCBCBC',
  darkGray: '#545454',
  charcoal: '#383838',
  cream: '#F0D0B0',
  sand: '#FCE0A8',
  pink: '#F8A4C0',
  rose: '#F85898',
  red: '#F83800',
  darkRed: '#A81000',
  orange: '#FCA044',
  darkOrange: '#E45C10',
  yellow: '#F8B800',
  paleYellow: '#F8D878',
  ballYellow: '#D8F878',
  ballShade: '#B8F818',
  tan: '#AC7C00',
  brown: '#503000',
  green: '#00B800',
  midGreen: '#00A800',
  lightGreen: '#58D854',
  mint: '#B8F8B8',
  teal: '#00A844',
  forest: '#007800',
  darkGreen: '#005800',
  deepGreen: '#004000',
  sky: '#3CBCFC',
  paleBlue: '#A4E4FC',
  lightBlue: '#0078F8',
  blue: '#0058F8',
  royal: '#0000FC',
  navy: '#0000BC',
  midnight: '#000080',
  periwinkle: '#6888FC',
  purple: '#4428BC',
  magenta: '#E40058',
};

// ------------------------------------------------------------------ players
// Palette keys: k outline, f fur, F fur shade, d markings, p pink, e iris,
// D patch, w muzzle/paws, W whiskers, c collar, s shirt, S shirt shade, h shorts,
// H shorts shade, x socks, n shoes.

// Cat facing the camera (the far player). Light comes from the top left.
const CAT_FRONT_TOP = [
  '..kk........kk..',
  '.kppk......kppk.',
  '.kppfkkkkkkfppk.',
  '.kDDfdfddfdffFk.',
  '.kDfffffffffFFk.',
  '.kfweffffffweFk.',
  '.kfekffffffekFk.',
  'WWfffffppffffFWW',
  '.kWffwwkkwwffWk.',
  '..kffwkwwkwfFk..',
  '...kkFwwwwFkk...',
  '.....kkkkkk.....',
  '..ksssccccsssk..',
  '.ksssssccssssSk.',
  '.kfksssssssSkFk.',
  '.kfksssssssSkFk.',
  '.kwkSSSSSSSSkwk.',
];

// Cat seen from behind (the near player). Its tail is drawn separately.
const CAT_BACK_TOP = [
  '..kk........kk..',
  '.kffk......kfFk.',
  '.kfffkkkkkkfFFk.',
  '.kDDfdfddfdffFk.',
  '.kDDffdffdffFFk.',
  '.kDffffddfffFFk.',
  '.kffffdffdfffFk.',
  'WWffffffffffFFWW',
  '.kffffffffffFFk.',
  '..kfffffffffFk..',
  '...kkffffffkk...',
  '.....kkkkkk.....',
  '..ksssccccsssk..',
  '.kssssssssssSSk.',
  '.kfksssssssSkFk.',
  '.kfksssssssSkFk.',
  '.kwkSSSSSSSSkwk.',
];

const LEGS_IDLE = [
  '..k.khhhhhhk.k..',
  '....khhkkhHk....',
  '....kffkkfFk....',
  '....kxxkkxxk....',
  '...knnnkknnnk...',
  '...kkkk..kkkk...',
];

const LEGS_RUN_A = [
  '..k.khhhhhhk.k..',
  '....khhkkhHk....',
  '...knnnkkfFk....',
  '...kkkkkkxxk....',
  '........knnnk...',
  '........kkkk....',
];

const LEGS_RUN_B = [
  '..k.khhhhhhk.k..',
  '....khhkkhHk....',
  '....kffkknnnk...',
  '....kxxkkkkkk...',
  '...knnnk........',
  '...kkkk.........',
];

const catFrames = (top: string[]) => ({
  idle: [...top, ...LEGS_IDLE],
  runA: [...top, ...LEGS_RUN_A],
  runB: [...top, ...LEGS_RUN_B],
});

export const CAT_FRAMES = {
  front: catFrames(CAT_FRONT_TOP),
  back: catFrames(CAT_BACK_TOP),
};

// Cheat mode: the same cat, two pixels wider on each side, with a sweatband
// (key b), a frown, a tank top and huge arms.
const pad = (r: string) => `..${r}..`;

// Traps rising from the neck, wide shoulders, a biceps crease and fists, around
// a tank top that narrows into a V. Each row: left arm | torso | right arm.
const BUFF_BODY = [
  ['.kkkkk.', 'kkkkkk', '.kkkkk.'],
  ['kffffFk', 'sccccs', 'kfFFFFk'],
  ['kfFFffk', 'ssssss', 'kFFfFFk'],
  ['kfffFFk', 'ssssSS', 'kfFFFFk'],
  ['.kffFkk', 'SSSSSS', 'kkfFFk.'],
  ['.kwwwkk', 'hhhhhh', 'kkwwwk.'],
  ['.kkkkkk', 'hhhhhh', 'kkkkkk.'],
].map((parts) => parts.join(''));

const buffTop = (top: string[], brows: string | null) =>
  top.slice(0, 11).map((r, i) => (i === 3 ? '.kbbbbbbbbbbbbk.' : i === 4 && brows ? brows : r)).map(pad);

const buffFrames = (top: string[], brows: string | null) => {
  const head = buffTop(top, brows);
  const legs = (l: string[]) => [...head, ...BUFF_BODY, ...l.slice(1).map(pad)];
  return { idle: legs(LEGS_IDLE), runA: legs(LEGS_RUN_A), runB: legs(LEGS_RUN_B) };
};

export const BUFF_FRAMES = {
  front: buffFrames(CAT_FRONT_TOP, '.kfkkffffffkkFk.'),
  back: buffFrames(CAT_BACK_TOP, null),
};

/** Horizontal distance from the sprite's center to the racket paw. */
export const PAW_REACH = { normal: 6, buff: 7 };

/** Screen y (from the feet) of the paw that holds the racket. */
export const CAT_PAW_Y = 7;

const catPalette = (p: Record<string, string>) => ({ k: NES.black, ...p });

export const CAT_PALETTES: Record<CatLook, Record<string, string>> = {
  // White cat with a cream patch, red shirt
  mochi: catPalette({
    f: NES.white,
    F: NES.lightGray,
    d: NES.white,
    D: NES.sand,
    p: NES.pink,
    e: NES.sky,
    w: NES.white,
    W: NES.lightGray,
    c: NES.white,
    s: NES.red,
    S: NES.darkRed,
    h: NES.navy,
    H: NES.navy,
    x: NES.white,
    n: NES.white,
    b: NES.red,
  }),
  // Gray tabby with a white mustache, green shirt
  stache: catPalette({
    f: NES.gray,
    F: NES.darkGray,
    d: NES.charcoal,
    D: NES.gray,
    p: NES.pink,
    e: NES.lightGreen,
    w: NES.white,
    W: NES.white,
    c: NES.white,
    s: NES.midGreen,
    S: NES.forest,
    h: NES.white,
    H: NES.lightGray,
    x: NES.white,
    n: NES.white,
    b: NES.yellow,
  }),
};

/** Tail colors: base fur and the rings/tip. */
export const TAIL_COLORS: Record<CatLook, { fur: string; ring: string; ringEvery: number }> = {
  mochi: { fur: NES.white, ring: NES.sand, ringEvery: 0 },
  stache: { fur: NES.gray, ring: NES.charcoal, ringEvery: 3 },
};

/** Racket pointing up; the pivot (paw) is at the bottom of the handle. */
export const RACKET = [
  '..rrr..',
  '.rnmnr.',
  'rnmnmnr',
  'rmnmnmr',
  'rnmnmnr',
  'rmnmnmr',
  '.rnmnr.',
  '..rRr..',
  '...r...',
  '...b...',
  '...g...',
  '...g...',
];
export const RACKET_PIVOT = { x: 3.5, y: 11.5 };
export const RACKET_PALETTE = { r: NES.magenta, R: NES.rose, n: NES.lightGray, m: NES.white, b: NES.brown, g: NES.white };

export const BALL_BIG = ['.yy.', 'ywyY', 'yyYY', '.YY.'];
export const BALL_SMALL = ['.y.', 'ywY', '.Y.'];
export const BALL_PALETTE = { y: NES.ballYellow, Y: NES.ballShade, w: NES.white };
/** The flaming serve: the same ball shapes, white-hot. */
export const BALL_FIRE_PALETTE = { y: NES.paleYellow, Y: NES.orange, w: NES.white };

export const SHADOW_PLAYER = ['...kkkkkkkk...', '.kkkkkkkkkkkk.', 'kkkkkkkkkkkkkk', '.kkkkkkkkkkkk.', '...kkkkkkkk...'];
export const SHADOW_BALL = ['.kk.', 'kkkk', '.kk.'];
export const SHADOW_PALETTE = { k: NES.black };

// ------------------------------------------------------------------ effects

/** Racket contact flash, frame by frame. */
export const SPARK_FRAMES = [
  ['..w..', '..y..', 'wy.yw', '..y..', '..w..'],
  ['w...w', '.y.y.', '.....', '.y.y.', 'w...w'],
  ['.....', '.w.w.', '.....', '.w.w.', '.....'],
];
export const SPARK_PALETTE = { w: NES.white, y: NES.paleYellow };

/** Puff of dust where the ball bounces. */
export const DUST_FRAMES = [
  ['..d..', '.ddd.'],
  ['.d.d.', 'd...d'],
  ['d...d', '.....'],
];

// ------------------------------------------------------------------ crowd

/** Spectator cat: head and shoulders. */
export const FAN = [
  '.a...a.',
  '.fffff.',
  '.fefef.',
  '..fmf..',
  '.sssss.',
  'sssssss',
];

export const FAN_FURS: { f: string; a: string; e: string; m: string }[] = [
  { f: NES.orange, a: NES.darkOrange, e: NES.black, m: NES.sand },
  { f: NES.white, a: NES.white, e: NES.black, m: NES.pink },
  { f: NES.lightGray, a: NES.gray, e: NES.black, m: NES.white },
  { f: NES.charcoal, a: NES.black, e: NES.yellow, m: NES.charcoal },
  { f: NES.cream, a: NES.brown, e: NES.sky, m: NES.cream },
  { f: NES.tan, a: NES.brown, e: NES.black, m: NES.sand },
  { f: NES.gray, a: NES.darkGray, e: NES.lightGreen, m: NES.white },
];

export const FAN_SHIRTS = [
  NES.red, NES.yellow, NES.white, NES.pink, NES.sky, NES.lightGreen, NES.orange, NES.magenta, NES.periwinkle,
];

/** Made-up sponsors for the boards around the court. */
export const AD_BOARDS: { text: string; bg: string; fg: string }[] = [
  { text: 'MEOW', bg: NES.white, fg: NES.red },
  { text: 'PURR', bg: NES.red, fg: NES.white },
  { text: 'FRESH FISH', bg: NES.yellow, fg: NES.navy },
  { text: 'KIBBLE', bg: NES.forest, fg: NES.white },
  { text: 'MEOWTCH POINT', bg: NES.white, fg: NES.blue },
  { text: 'YARN', bg: NES.magenta, fg: NES.white },
  { text: 'NAP TIME', bg: NES.sky, fg: NES.navy },
];

// ------------------------------------------------------------------ props

/** Umpire on a tall chair, at the side of the net, facing the court. */
const UMPIRE_HEAD = [
  '..kk......kk..',
  '.kook....kook.',
  '.kookkkkkkook.',
  '.koooooooooOk.',
  '.koEUooooEUOk.',
  '.kowDoooowDOk.',
  '.kooooppoooOk.',
  '..kowwkkwwok..',
  '...kkkkkkkk...',
];

const UMPIRE_BODY = [
  '..kBBcrcBBk...',
  '.kBBBcrcBBBk..',
  '.kBkBBrBBkBk..',
  '.kokBBBBBkok..',
  'kbbbbbbbbbbbbk',
  'kLLLLLLLLLLLLk',
  '.kL........Lk.',
  '.kL........Lk.',
  '.kLllllllllLk.',
  '.kL........Lk.',
  '.kL........Lk.',
  '.kL........Lk.',
  '.kLllllllllLk.',
  '.kL........Lk.',
  '.kL........Lk.',
  '.kL........Lk.',
  '.kLllllllllLk.',
  '.kL........Lk.',
  '.kL........Lk.',
  '.kL........Lk.',
  '.kk........kk.',
];

/** Eyes looking towards the far end (up) or the near end (down) of the court. */
const umpireEyes = (far: boolean) => (r: string) =>
  r.replaceAll('E', 'w').replaceAll('U', far ? 'k' : 'w').replaceAll('D', far ? 'w' : 'k');
export const UMPIRE_FRAMES = {
  far: [...UMPIRE_HEAD.map(umpireEyes(true)), ...UMPIRE_BODY],
  near: [...UMPIRE_HEAD.map(umpireEyes(false)), ...UMPIRE_BODY],
};
export const UMPIRE_PALETTE = {
  k: NES.black,
  o: NES.orange,
  O: NES.darkOrange,
  p: NES.pink,
  w: NES.white,
  B: NES.navy,
  c: NES.white,
  r: NES.red,
  b: NES.brown,
  L: NES.forest,
  l: NES.darkGreen,
};

/** Players' bench with a towel and a water bottle. */
export const BENCH = [
  '...........kk.....',
  '..........kwwk....',
  '..........kBBk....',
  '.kkkkk....kBbk....',
  'kttttTk...kBbk....',
  'kttttTkkkkkkkkkkkk',
  'kttttTwwwwwwwwwwwk',
  'kttttTWWWWWWWWWWWk',
  'kkkkkkkkkkkkkkkkkk',
  '.kWk..........kWk.',
  '.kWk..........kWk.',
  '.kkk..........kkk.',
];
export const BENCH_PALETTE = {
  k: NES.black,
  w: NES.tan,
  W: NES.brown,
  B: NES.sky,
  b: NES.paleBlue,
  t: NES.pink,
  T: NES.rose,
};
