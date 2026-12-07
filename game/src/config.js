// config.js — every tunable number for Striker Showdown lives here:
// pitch size, teams, match length, speeds and stamina, so balancing
// the game means editing this file and nothing else.

export const VIEW_W = 960;
export const VIEW_H = 640;

// The pitch sits inside the crowd ring; the scoreboard bar lives above it.
export const PITCH = { x: 48, y: 78, w: 864, h: 492 };
export const GOAL_MOUTH = 150; // height of each goal mouth, centred on midfield
export const GOAL_DEPTH = 26; // how far the net sticks out past the line

export const MATCH_SECONDS = 120; // a two-minute match: short, tense, replayable
export const GOAL_CELEBRATION_TICKS = 150; // 2.5 s of crowd noise after a goal

export const BALL_RADIUS = 9;
export const PLAYER_RADIUS = 15;
export const BALL_FRICTION = 0.988; // per tick at 60 Hz, on the ground
export const PLAYER_ACCEL = 0.55;
export const PLAYER_MAX_SPEED = 3.4;
export const SPRINT_MULT = 1.45;
export const SPRINT_DRAIN = 0.55; // stamina points per tick while sprinting
export const STAMINA_REGEN = 0.22; // stamina points per tick while not sprinting
export const STAMINA_MAX = 100;
export const PASS_SPEED = 9.5;
export const SHOT_SPEED = 13.5;
export const SHOT_LIFT = 2.6; // upward velocity: a shot rises off the turf
export const GRAVITY = 0.22; // pulls a rising ball back down, per tick
export const DRIBBLE_PUSH = 0.35; // how firmly a carrier nudges the ball along

// Two original clubs, invented for this game — no real teams, no real players.
export const TEAMS = [
  {
    key: 'HAR',
    name: 'Harbour City',
    short: 'HAR',
    shirt: '#0fb5a6',
    trim: '#ffffff',
    shorts: '#083b36',
    attackDir: 1, // attacks the right-hand goal
    crowd: ['#0fb5a6', '#7fe3d8', '#ffffff'],
  },
  {
    key: 'RIV',
    name: 'Riverside',
    short: 'RIV',
    shirt: '#f2542d',
    trim: '#ffd166',
    shorts: '#3d130a',
    attackDir: -1, // attacks the left-hand goal
    crowd: ['#f2542d', '#ffd166', '#ffffff'],
  },
];

// 5-a-side formation spots, as fractions of the pitch (x along the attack
// direction, y across it). Index 0 is the goalkeeper.
export const FORMATION = [
  { x: 0.04, y: 0.5, role: 'GK' },
  { x: 0.28, y: 0.24, role: 'DF' },
  { x: 0.28, y: 0.76, role: 'DF' },
  { x: 0.55, y: 0.5, role: 'MF' },
  { x: 0.78, y: 0.5, role: 'FW' },
];

export const SHOT_SCENES = [1, 2, 3, 4]; // ?shot=N staged scenes for screenshots
