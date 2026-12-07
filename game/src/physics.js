// physics.js — the match's moving parts: players run, the ball rolls,
// bounces, rises on a shot and falls back down. One fixed step (1/60 s)
// advances everything, so the game plays the same on any machine.

import {
  BALL_FRICTION,
  BALL_RADIUS,
  DRIBBLE_PUSH,
  GOAL_DEPTH,
  GOAL_MOUTH,
  GRAVITY,
  PITCH,
  PLAYER_ACCEL,
  PLAYER_MAX_SPEED,
  PLAYER_RADIUS,
  SPRINT_DRAIN,
  SPRINT_MULT,
  STAMINA_MAX,
  STAMINA_REGEN,
} from './config.js';

export function makePlayer(team, index, formation, x, y) {
  return {
    team,
    index,
    number: index + 1,
    role: formation.role,
    homeX: x,
    homeY: y,
    x,
    y,
    vx: 0,
    vy: 0,
    stamina: STAMINA_MAX,
    sprinting: false,
    facing: team === 0 ? 0 : Math.PI, // home faces right, away faces left
  };
}

export function makeBall() {
  // owner: the player dribbling the ball, or null while it is loose.
  // shield: ticks after a trap, pass or steal during which the ball
  // cannot be stolen again, so possession never ping-pongs.
  // kind: 'pass' | 'shot' | null — a pass is trappable by its own team,
  // a shot deflects off anyone in its path.
  // ignore: the player who just passed or shot, skipped by collisions
  // for a few ticks so they cannot trap or deflect their own ball.
  // holdTicks: how long the current owner has held the ball.
  return { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2, z: 0, vx: 0, vy: 0, vz: 0, owner: null, shield: 0, kind: null, forTeam: null, ignore: null, ignoreTicks: 0, holdTicks: 0 };
}

function clampSpeed(p, max) {
  const s = Math.hypot(p.vx, p.vy);
  if (s > max) {
    p.vx = (p.vx / s) * max;
    p.vy = (p.vy / s) * max;
  }
}

// Steer one player toward (tx, ty) at up to `speed`, with stamina spent on sprints.
export function steerPlayer(p, tx, ty, speed, sprint) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d > 2) {
    p.vx += (dx / d) * PLAYER_ACCEL;
    p.vy += (dy / d) * PLAYER_ACCEL;
    p.facing = Math.atan2(dy, dx);
  }
  const wantSprint = sprint && p.stamina > 1 && d > 8;
  if (wantSprint) p.stamina = Math.max(0, p.stamina - SPRINT_DRAIN);
  else p.stamina = Math.min(STAMINA_MAX, p.stamina + STAMINA_REGEN);
  p.sprinting = wantSprint;
  const cap = speed * (wantSprint ? SPRINT_MULT : 1);
  clampSpeed(p, cap);
  p.vx *= 0.86;
  p.vy *= 0.86;
  p.x += p.vx;
  p.y += p.vy;
  // Players stay on the pitch (goalkeepers may step a little into the net).
  const margin = p.role === 'GK' ? GOAL_DEPTH : 0;
  p.x = Math.max(PITCH.x - margin, Math.min(PITCH.x + PITCH.w + margin, p.x));
  p.y = Math.max(PITCH.y, Math.min(PITCH.y + PITCH.h, p.y));
}

// Roll the ball, let a shot rise and fall, and keep it inside the pitch
// except through a goal mouth. Returns 'goal-left' | 'goal-right' | null.
// A ball its owner is dribbling does not roll on its own.
export function stepBall(ball) {
  if (ball.ignoreTicks > 0) ball.ignoreTicks--;
  if (ball.owner) {
    ball.shield = Math.max(0, ball.shield - 1);
    ball.holdTicks++;
    return null;
  }
  ball.x += ball.vx;
  ball.y += ball.vy;
  ball.z += ball.vz;
  if (ball.z > 0 || ball.vz !== 0) {
    ball.vz -= GRAVITY;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }
  ball.vx *= BALL_FRICTION;
  ball.vy *= BALL_FRICTION;
  if (Math.abs(ball.vx) < 0.02) ball.vx = 0;
  if (Math.abs(ball.vy) < 0.02) ball.vy = 0;

  const midY = PITCH.y + PITCH.h / 2;
  const inMouth = Math.abs(ball.y - midY) < GOAL_MOUTH / 2;
  // A ball crossing the line inside the mouth scores at any height — a
  // rising shot still lands in the net. Outside the mouth it always
  // bounces back in, however high it is, so it can never get stuck
  // beyond the pitch where no player can reach it.
  if (ball.x - BALL_RADIUS < PITCH.x) {
    if (inMouth && ball.vx < 0) return 'goal-left';
    ball.x = PITCH.x + BALL_RADIUS;
    ball.vx = Math.abs(ball.vx) * 0.62;
  }
  if (ball.x + BALL_RADIUS > PITCH.x + PITCH.w) {
    if (inMouth && ball.vx > 0) return 'goal-right';
    ball.x = PITCH.x + PITCH.w - BALL_RADIUS;
    ball.vx = -Math.abs(ball.vx) * 0.62;
  }
  if (ball.y - BALL_RADIUS < PITCH.y) {
    ball.y = PITCH.y + BALL_RADIUS;
    ball.vy = Math.abs(ball.vy) * 0.62;
  }
  if (ball.y + BALL_RADIUS > PITCH.y + PITCH.h) {
    ball.y = PITCH.y + PITCH.h - BALL_RADIUS;
    ball.vy = -Math.abs(ball.vy) * 0.62;
  }
  return null;
}

// A player touching the ball: the owner dribbles it, a close opponent
// steals it once the owner's shield has expired, a team-mate traps a
// pass, and a fast ball (a shot, or a pass to the other team) deflects.
export function collidePlayerBall(p, ball) {
  if (ball.ignore === p && ball.ignoreTicks > 0) return false;
  const dx = ball.x - p.x;
  const dy = ball.y - p.y;
  const d = Math.hypot(dx, dy);
  const touch = PLAYER_RADIUS + BALL_RADIUS;
  if (d >= touch || ball.z > 26) return false;
  const speed = Math.hypot(ball.vx, ball.vy);

  if (ball.owner) {
    if (ball.owner === p) {
      // Dribble: the ball rides just ahead of the carrier, in facing direction.
      ball.x = p.x + Math.cos(p.facing) * (PLAYER_RADIUS + 4);
      ball.y = p.y + Math.sin(p.facing) * (PLAYER_RADIUS + 4);
      ball.vx = p.vx * 0.9 + Math.cos(p.facing) * DRIBBLE_PUSH;
      ball.vy = p.vy * 0.9 + Math.sin(p.facing) * DRIBBLE_PUSH;
      ball.z = 0;
      ball.vz = 0;
      return true;
    }
    // A tackle: close in, shield expired, and the ball is on the ground.
    if (p.team !== ball.owner.team && ball.shield <= 0 && d < PLAYER_RADIUS + 6) {
      ball.owner = p;
      ball.shield = 35;
      ball.holdTicks = 0;
      ball.kind = null;
      ball.forTeam = null;
      return true;
    }
    return false;
  }

  // Loose ball. A pass is trapped by the team it was played to;
  // anything fast deflects; anything slow is trapped by whoever gets there.
  if (ball.kind === 'pass' && p.team === ball.forTeam) {
    ball.owner = p;
    ball.shield = 15;
    ball.holdTicks = 0;
    ball.kind = null;
    ball.forTeam = null;
    return true;
  }
  if (speed > 7) {
    const nx = dx / (d || 1);
    const ny = dy / (d || 1);
    ball.vx = nx * speed * 0.45 + p.vx;
    ball.vy = ny * speed * 0.45 + p.vy;
    ball.x = p.x + nx * touch;
    ball.y = p.y + ny * touch;
    ball.kind = null;
    ball.forTeam = null;
    return true;
  }
  ball.owner = p;
  ball.shield = 15;
  ball.holdTicks = 0;
  ball.kind = null;
  ball.forTeam = null;
  return true;
}

// Keep two players from standing inside each other.
export function separatePlayers(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = PLAYER_RADIUS * 2 - 4;
  if (d >= min || d === 0) return;
  const push = (min - d) / 2;
  const nx = dx / d;
  const ny = dy / d;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
}
