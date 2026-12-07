// ai.js — the brains of the nine players you do not control: shape,
// pressing, support runs, goalkeeping and the decision to pass or shoot.
// Every choice reads the same state the human sees, and the seeded
// generator keeps its wobble deterministic.

import { FORMATION, GOAL_MOUTH, PASS_SPEED, PITCH, SHOT_LIFT, SHOT_SPEED } from './config.js';
import { steerPlayer } from './physics.js';

// Where a formation spot sits on the pitch for a team attacking `dir`.
export function formationSpot(team, index, shiftX, shiftY) {
  const f = FORMATION[index];
  const cx = PITCH.x + PITCH.w * (team === 0 ? f.x : 1 - f.x);
  const cy = PITCH.y + PITCH.h * f.y;
  return { x: cx + (shiftX || 0), y: cy + (shiftY || 0) };
}

function distToGoal(p, team) {
  const gx = team === 0 ? PITCH.x + PITCH.w : PITCH.x;
  const gy = PITCH.y + PITCH.h / 2;
  return Math.hypot(gx - p.x, gy - p.y);
}

// An AI player with the ball: shoot when close, pass when pressed,
// otherwise dribble toward the goal it attacks.
export function aiWithBall(p, match, rng) {
  const { ball, players } = match;
  const gx = p.team === 0 ? PITCH.x + PITCH.w : PITCH.x;
  const gy = PITCH.y + PITCH.h / 2;
  const dGoal = distToGoal(p, p.team);
  const nearestFoe = closestOpponent(p, players);
  const pressed = nearestFoe && Math.hypot(nearestFoe.x - p.x, nearestFoe.y - p.y) < 46;

  if (dGoal < 240 && Math.abs(p.y - gy) < 170) {
    // Shoot: aim for the far corner, lift the ball off the turf.
    const aimY = gy + (p.y > gy ? -1 : 1) * (GOAL_MOUTH / 2 - 22) + (rng() - 0.5) * 24;
    const d = Math.hypot(gx - p.x, aimY - p.y) || 1;
    ball.vx = ((gx - p.x) / d) * SHOT_SPEED;
    ball.vy = ((aimY - p.y) / d) * SHOT_SPEED;
    ball.vz = SHOT_LIFT;
    ball.x += ((gx - p.x) / d) * 20;
    ball.y += ((aimY - p.y) / d) * 20;
    ball.owner = null;
    ball.kind = 'shot';
    ball.forTeam = null;
    ball.ignore = p;
    ball.ignoreTicks = 10;
    match.lastTouch = p.team;
    return 'shoot';
  }
  if (pressed && ball.holdTicks > 12) {
    // Pass to the teammate furthest upfield who is not marked — but only
    // once the carrier has held the ball a beat, so play has a rhythm.
    const mate = bestPassTarget(p, players);
    if (mate) {
      const d = Math.hypot(mate.x - p.x, mate.y - p.y) || 1;
      ball.vx = ((mate.x - p.x) / d) * PASS_SPEED;
      ball.vy = ((mate.y - p.y) / d) * PASS_SPEED;
      ball.vz = 0;
      ball.owner = null;
      ball.kind = 'pass';
      ball.forTeam = p.team;
      ball.ignore = p;
      ball.ignoreTicks = 10;
      match.lastTouch = p.team;
      return 'pass';
    }
  }
  // Dribble upfield, drifting away from the nearest opponent.
  const away = nearestFoe ? Math.atan2(p.y - nearestFoe.y, p.x - nearestFoe.x) : 0;
  const dir = p.team === 0 ? 0 : Math.PI;
  const tx = p.x + Math.cos(dir) * 60 + Math.cos(away) * 18;
  const ty = p.y + Math.sin(dir) * 10 + Math.sin(away) * 18;
  steerPlayer(p, tx, ty, 3.0, false);
  return 'dribble';
}

function closestOpponent(p, players) {
  let best = null;
  let bestD = Infinity;
  for (const q of players) {
    if (q.team === p.team) continue;
    const d = Math.hypot(q.x - p.x, q.y - p.y);
    if (d < bestD) {
      bestD = d;
      best = q;
    }
  }
  return best;
}

function bestPassTarget(p, players) {
  let best = null;
  let bestScore = -Infinity;
  for (const q of players) {
    if (q.team !== p.team || q === p || q.role === 'GK') continue;
    const upfield = p.team === 0 ? q.x - p.x : p.x - q.x;
    const foe = closestOpponent(q, players);
    const space = foe ? Math.hypot(foe.x - q.x, foe.y - q.y) : 120;
    const score = upfield * 0.6 + space;
    if (score > bestScore) {
      bestScore = score;
      best = q;
    }
  }
  return best;
}

// One AI tick for a player without the ball.
export function aiWithoutBall(p, match, rng) {
  const { ball, players } = match;
  const myTeamHasIt = match.possession === p.team;
  const ballD = Math.hypot(ball.x - p.x, ball.y - p.y);

  if (p.role === 'GK') {
    // The keeper shuffles along the goal line, tracking the ball — and
    // when a shot is coming at the goal, dives to cut off its line.
    const gx = p.team === 0 ? PITCH.x + 14 : PITCH.x + PITCH.w - 14;
    const goalX = p.team === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const comingAtGoal = p.team === 0 ? ball.vx < -2 : ball.vx > 2;
    const nearGoal = Math.abs(ball.x - goalX) < 320 && ball.z < 40;
    if (comingAtGoal && nearGoal) {
      // Predict where the ball crosses the goal line and get there first.
      const t = (goalX - ball.x) / (ball.vx || 1);
      const crossY = ball.y + ball.vy * t;
      const clampY = Math.max(PITCH.y + PITCH.h / 2 - GOAL_MOUTH / 2 - 14,
        Math.min(PITCH.y + PITCH.h / 2 + GOAL_MOUTH / 2 + 14, crossY));
      steerPlayer(p, goalX + (p.team === 0 ? 12 : -12), clampY, 4.4, false);
      return;
    }
    const gy = PITCH.y + PITCH.h / 2 + (ball.y - (PITCH.y + PITCH.h / 2)) * 0.42;
    const clampY = Math.max(PITCH.y + PITCH.h / 2 - GOAL_MOUTH / 2 - 10,
      Math.min(PITCH.y + PITCH.h / 2 + GOAL_MOUTH / 2 + 10, gy));
    const rush = ballD < 70 && Math.hypot(ball.vx, ball.vy) < 4;
    steerPlayer(p, rush ? ball.x : gx, rush ? ball.y : clampY, rush ? 3.6 : 2.6, false);
    return;
  }

  // The closest outfield player presses the ball when defending — and
  // when the ball is loose, runs to where it will be, not where it is,
  // so second balls get won instead of chased forever.
  const chaser = nearestChaser(p.team, players, ball);
  if (!myTeamHasIt && chaser === p) {
    const loose = !ball.owner;
    const lead = loose ? 14 : 0;
    const tx = Math.max(PITCH.x, Math.min(PITCH.x + PITCH.w, ball.x + ball.vx * lead));
    const ty = Math.max(PITCH.y, Math.min(PITCH.y + PITCH.h, ball.y + ball.vy * lead));
    steerPlayer(p, tx, ty, 3.55, ballD > 120);
    return;
  }
  // Everyone else holds team shape, shifted toward the ball.
  const shiftX = (ball.x - (PITCH.x + PITCH.w / 2)) * 0.22 * (p.team === 0 ? 1 : 1);
  const shiftY = (ball.y - (PITCH.y + PITCH.h / 2)) * 0.3;
  const spot = formationSpot(p.team, p.index, shiftX, shiftY);
  if (myTeamHasIt) {
    // Support run: push upfield when our team has the ball.
    const push = p.team === 0 ? 46 : -46;
    steerPlayer(p, spot.x + push, spot.y, 2.7, false);
  } else {
    steerPlayer(p, spot.x, spot.y, 2.7, false);
  }
}

function nearestChaser(team, players, ball) {
  let best = null;
  let bestD = Infinity;
  for (const q of players) {
    if (q.team !== team || q.role === 'GK') continue;
    const d = Math.hypot(ball.x - q.x, ball.y - q.y);
    if (d < bestD) {
      bestD = d;
      best = q;
    }
  }
  return best;
}
