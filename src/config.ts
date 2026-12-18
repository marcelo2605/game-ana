// Screen (NES resolution)
export const SCREEN_W = 256;
export const SCREEN_H = 240;
export const HUD_H = 18;

// Court dimensions in meters. World axes: x = sideways, z = depth
// (0 = near baseline, COURT_LEN = far baseline), y = height.
export const COURT_LEN = 23.77;
export const NET_Z = COURT_LEN / 2;
export const SINGLES_HALF_W = 4.115;
export const DOUBLES_HALF_W = 5.485;
export const SERVICE_DIST = 6.4; // service line distance from the net
export const NET_HEIGHT = 0.95;
export const NET_HALF_W = DOUBLES_HALF_W + 0.9;
export const LINE_TOLERANCE = 0.06; // a ball touching the line is in

// Ball physics (arcade-tuned, not realistic)
export const GRAVITY = 14;
export const BOUNCE_RESTITUTION = 0.62;
export const BOUNCE_FRICTION = 0.85;

// Shots
export const SHOT_SPEED = 19;
export const LOB_SPEED = 11;
export const SERVE_SPEED = 24;
export const TOSS_VY = 6;
export const TOSS_START_Y = 1.0;
export const TOSS_APEX_T = TOSS_VY / GRAVITY;

// Players
export const PLAYER_SPEED = 6.5;
export const SWING_DURATION = 0.3;
export const SWING_ACTIVE = 0.2; // the racket can only connect during this window
export const REACH_X = 1.7;
export const REACH_BACK = 1.0;
export const REACH_FRONT = 1.6;
export const REACH_Y = 2.6;

// Cheat mode: how much faster the human cat's shots are.
export const CHEAT_SERVE_BOOST = 2;
export const CHEAT_SHOT_BOOST = 2;
export const CHEAT_LOB_BOOST = 1.3;
