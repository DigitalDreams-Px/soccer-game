// shots.js — staged scenes for the entry's screenshots. ?shot=N freezes
// the match in a hand-placed moment (kick-off build-up, a shot on goal,
// a goal celebration, full time) so each screenshot is a real render of
// the game's own code, deterministic frame after frame.

import { FORMATION, GOAL_MOUTH, PITCH } from './config.js';
import { formationSpot } from './ai.js';

function place(match, team, index, fx, fy) {
  const p = match.players.find((q) => q.team === team && q.index === index);
  p.x = PITCH.x + PITCH.w * fx;
  p.y = PITCH.y + PITCH.h * fy;
  p.vx = 0;
  p.vy = 0;
  p.facing = team === 0 ? 0 : Math.PI;
  return p;
}

function scatterTeam(match, team, spots) {
  spots.forEach(([index, fx, fy], i) => {
    const p = place(match, team, index, fx, fy);
    p.facing = team === 0 ? -0.3 + i * 0.15 : Math.PI + 0.3 - i * 0.15;
  });
}

// Scene 1: opening build-up at midfield, 0–0, clock running.
function sceneKickoff(match) {
  match.state = 'play';
  match.secondsLeft = 107;
  match.score = [0, 0];
  scatterTeam(match, 0, [[0, 0.05, 0.5], [1, 0.3, 0.25], [2, 0.3, 0.75], [3, 0.55, 0.45], [4, 0.48, 0.55]]);
  scatterTeam(match, 1, [[0, 0.95, 0.5], [1, 0.7, 0.25], [2, 0.7, 0.75], [3, 0.45, 0.6], [4, 0.52, 0.42]]);
  const carrier = place(match, 0, 4, 0.48, 0.55);
  carrier.facing = 0.2;
  match.ball.x = carrier.x + 22;
  match.ball.y = carrier.y + 6;
  match.ball.z = 0;
  match.controlled = carrier;
  match.excitement = 0.12;
}

// Scene 2: a shot rising toward the Riverside goal, 1–0, late in the match.
function sceneShot(match) {
  match.state = 'play';
  match.secondsLeft = 32;
  match.score = [1, 0];
  scatterTeam(match, 0, [[0, 0.05, 0.5], [1, 0.35, 0.3], [2, 0.4, 0.7], [3, 0.68, 0.4], [4, 0.8, 0.52]]);
  scatterTeam(match, 1, [[0, 0.94, 0.46], [1, 0.86, 0.3], [2, 0.86, 0.68], [3, 0.72, 0.55], [4, 0.62, 0.35]]);
  const shooter = place(match, 0, 4, 0.8, 0.52);
  shooter.facing = -0.35;
  match.ball.x = PITCH.x + PITCH.w * 0.9;
  match.ball.y = PITCH.y + PITCH.h * 0.44;
  match.ball.z = 26; // the shot is in the air, rising toward the net
  match.ball.vx = 11;
  match.ball.vy = -2;
  match.ball.vz = 2.4;
  match.controlled = shooter;
  match.excitement = 0.45;
}

// Scene 3: the crowd erupts — a goal has just gone in, 2–1, five seconds left.
function sceneGoal(match) {
  match.state = 'goal';
  match.goalTimer = 120;
  match.secondsLeft = 5;
  match.score = [2, 1];
  match.lastGoalTeam = 0;
  scatterTeam(match, 0, [[0, 0.05, 0.5], [1, 0.4, 0.3], [2, 0.45, 0.72], [3, 0.82, 0.35], [4, 0.86, 0.55]]);
  scatterTeam(match, 1, [[0, 0.93, 0.6], [1, 0.8, 0.25], [2, 0.78, 0.75], [3, 0.6, 0.5], [4, 0.55, 0.3]]);
  const scorer = place(match, 0, 4, 0.86, 0.55);
  scorer.facing = -Math.PI / 2;
  match.ball.x = PITCH.x + PITCH.w - 8;
  match.ball.y = PITCH.y + PITCH.h / 2 - GOAL_MOUTH / 4;
  match.ball.z = 0;
  match.controlled = scorer;
  match.excitement = 1;
}

// Scene 4: full time — Harbour City take the derby 2–1.
function sceneFullTime(match) {
  match.state = 'fulltime';
  match.secondsLeft = 0;
  match.score = [2, 1];
  scatterTeam(match, 0, [[0, 0.05, 0.5], [1, 0.3, 0.25], [2, 0.3, 0.75], [3, 0.55, 0.45], [4, 0.48, 0.55]]);
  scatterTeam(match, 1, [[0, 0.95, 0.5], [1, 0.7, 0.25], [2, 0.7, 0.75], [3, 0.45, 0.6], [4, 0.52, 0.42]]);
  match.ball.x = PITCH.x + PITCH.w / 2;
  match.ball.y = PITCH.y + PITCH.h / 2;
  match.ball.z = 0;
  match.controlled = match.players[4];
  match.excitement = 0.35;
}

const SCENES = { 1: sceneKickoff, 2: sceneShot, 3: sceneGoal, 4: sceneFullTime };

// Apply a staged scene to a fresh match. Returns true when a scene was applied.
export function applyShotScene(match, n) {
  const scene = SCENES[n];
  if (!scene) return false;
  // Re-seat every player on its formation spot first, then pose the scene.
  for (const p of match.players) {
    const spot = formationSpot(p.team, p.index, 0, 0);
    p.x = spot.x;
    p.y = spot.y;
    p.vx = 0;
    p.vy = 0;
    p.stamina = 100;
  }
  scene(match);
  return true;
}
