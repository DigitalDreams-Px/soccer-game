// main.js — Striker Showdown: a two-minute 5-a-side derby, Harbour City
// against Riverside. Owns the match state, the fixed-step loop, keyboard
// and mouse input, and the hand-off between play, goal, pause and full time.

import {
  FORMATION,
  GOAL_CELEBRATION_TICKS,
  MATCH_SECONDS,
  PASS_SPEED,
  PITCH,
  SHOT_LIFT,
  SHOT_SPEED,
  TEAMS,
  VIEW_H,
  VIEW_W,
} from './config.js';
import { mulberry32 } from './random.js';
import { aiWithBall, aiWithoutBall, formationSpot } from './ai.js';
import { collidePlayerBall, makeBall, makePlayer, separatePlayers, stepBall, steerPlayer } from './physics.js';
import { makeCrowd, render } from './render.js';
import { playCheer, playClick, playGoalJingle, playKick, playWhistle, toggleMute, unlockAudio } from './audio.js';
import { applyShotScene } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const shotScene = Number(params.get('shot') || 0);

function makeMatch(seed) {
  const rng = mulberry32(seed);
  const players = [];
  for (let team = 0; team < 2; team++) {
    for (let i = 0; i < FORMATION.length; i++) {
      const spot = formationSpot(team, i, 0, 0);
      players.push(makePlayer(team, i, FORMATION[i], spot.x, spot.y));
    }
  }
  return {
    rng,
    players,
    ball: makeBall(),
    score: [0, 0],
    secondsLeft: MATCH_SECONDS,
    state: 'title', // title | play | goal | paused | fulltime
    goalTimer: 0,
    lastGoalTeam: 0,
    lastTouch: 0,
    possession: 0,
    controlled: players[4], // home striker starts under your control
    excitement: 0.1,
    tick: 0,
    // Fair turn order: players act and collide interleaved by shirt
    // number (home 1, away 1, home 2, away 2, ...), so neither team
    // systematically moves or touches the ball a tick ahead of the other.
    order: interleave(players),
  };
}

// Home i then away i, for each shirt number.
function interleave(players) {
  const out = [];
  for (let i = 0; i < FORMATION.length; i++) {
    out.push(players[i]);
    out.push(players[FORMATION.length + i]);
  }
  return out;
}

let match = makeMatch(20261208);
const crowd = makeCrowd(mulberry32(77));

const keys = new Set();
let mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };

function resetKickoff(scoringTeam) {
  // After a goal the conceding team kicks off from the centre spot.
  for (const p of match.players) {
    const spot = formationSpot(p.team, p.index, 0, 0);
    p.x = spot.x;
    p.y = spot.y;
    p.vx = 0;
    p.vy = 0;
    p.stamina = 100;
  }
  match.ball = makeBall();
  match.controlled = match.players.find((p) => p.team === scoringTeam && p.index === 4) || match.players[4];
  match.state = 'play';
}

function nearestToBall(team) {
  let best = null;
  let bestD = Infinity;
  for (const p of match.players) {
    if (p.team !== team) continue;
    const d = Math.hypot(match.ball.x - p.x, match.ball.y - p.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

function doPass(from, tx, ty) {
  const d = Math.hypot(tx - from.x, ty - from.y) || 1;
  match.ball.vx = ((tx - from.x) / d) * PASS_SPEED;
  match.ball.vy = ((ty - from.y) / d) * PASS_SPEED;
  match.ball.vz = 0;
  match.ball.x = from.x + ((tx - from.x) / d) * 22;
  match.ball.y = from.y + ((ty - from.y) / d) * 22;
  match.ball.owner = null;
  match.ball.kind = 'pass';
  match.ball.forTeam = from.team;
  match.ball.ignore = from;
  match.ball.ignoreTicks = 10;
  match.lastTouch = from.team;
  playKick();
}

function doShoot(from) {
  const gx = from.team === 0 ? PITCH.x + PITCH.w : PITCH.x;
  const gy = PITCH.y + PITCH.h / 2 + (from.y > PITCH.y + PITCH.h / 2 ? -1 : 1) * 38;
  const d = Math.hypot(gx - from.x, gy - from.y) || 1;
  match.ball.vx = ((gx - from.x) / d) * SHOT_SPEED;
  match.ball.vy = ((gy - from.y) / d) * SHOT_SPEED;
  match.ball.vz = SHOT_LIFT;
  match.ball.x = from.x + ((gx - from.x) / d) * 22;
  match.ball.y = from.y + ((gy - from.y) / d) * 22;
  match.ball.owner = null;
  match.ball.kind = 'shot';
  match.ball.forTeam = null;
  match.ball.ignore = from;
  match.ball.ignoreTicks = 10;
  match.lastTouch = from.team;
  playKick();
}

// The pass goes to the teammate best placed to receive it — furthest
// upfield with space — or, on a mouse click, toward the clicked spot.
function passTarget(from) {
  if (mouse.clicked) {
    mouse.clicked = false;
    return { x: mouse.clickX, y: mouse.clickY };
  }
  let best = null;
  let bestScore = -Infinity;
  for (const q of match.players) {
    if (q.team !== from.team || q === from || q.role === 'GK') continue;
    const upfield = from.team === 0 ? q.x - from.x : from.x - q.x;
    const score = upfield + Math.hypot(q.x - from.x, q.y - from.y) * 0.15;
    if (score > bestScore) {
      bestScore = score;
      best = q;
    }
  }
  return best || { x: from.x + (from.team === 0 ? 120 : -120), y: from.y };
}

function stepMatch() {
  match.tick++;
  if (match.state !== 'play') return;
  match.secondsLeft -= 1 / 60;
  if (match.secondsLeft <= 0) {
    match.secondsLeft = 0;
    match.state = 'fulltime';
    playWhistle(true);
    playCheer();
    return;
  }
  match.excitement = Math.max(0.08, match.excitement * 0.995);

  // Possession lives on the ball itself: whoever owns it dribbles it.
  // Control switches to your carrier when your team wins it, and to your
  // nearest player when the other team takes it off you.
  const ball = match.ball;
  const carrier = ball.owner;
  if (carrier) {
    match.possession = carrier.team;
    if (carrier.team === 0) match.controlled = carrier;
    else if (match.controlled === carrier) match.controlled = nearestToBall(0);
  }

  // Human input: move the controlled player, pass, shoot, sprint.
  const c = match.controlled;
  const up = keys.has('w') || keys.has('arrowup');
  const down = keys.has('s') || keys.has('arrowdown');
  const left = keys.has('a') || keys.has('arrowleft');
  const right = keys.has('d') || keys.has('arrowright');
  let tx = c.x;
  let ty = c.y;
  if (up) ty -= 60;
  if (down) ty += 60;
  if (left) tx -= 60;
  if (right) tx += 60;
  const sprint = keys.has('shift');
  if (carrier === c) {
    steerPlayer(c, tx, ty, 3.4, sprint);
    if (keys.has(' ') || mouse.clicked) {
      const t = passTarget(c);
      doPass(c, t.x, t.y);
    } else if (keys.has('x')) {
      doShoot(c);
    }
  } else {
    steerPlayer(c, tx, ty, 3.4, sprint);
    if (keys.has(' ') && carrier && carrier.team === 0) {
      // A team-mate has it: Space calls for the pass to you.
      doPass(carrier, c.x, c.y);
    }
  }

  // Everyone else thinks for themselves, in the fair interleaved order.
  for (const p of match.order) {
    if (p === c) continue;
    if (carrier === p) aiWithBall(p, match, match.rng);
    else aiWithoutBall(p, match, match.rng);
  }

  // The ball moves, players collide with it and with each other.
  for (const p of match.order) collidePlayerBall(p, ball);
  const goal = stepBall(ball);
  for (let i = 0; i < match.players.length; i++) {
    for (let j = i + 1; j < match.players.length; j++) {
      separatePlayers(match.players[i], match.players[j]);
    }
  }

  if (goal) {
    const scoringTeam = goal === 'goal-right' ? 0 : 1;
    match.score[scoringTeam]++;
    match.lastGoalTeam = scoringTeam;
    match.state = 'goal';
    match.goalTimer = GOAL_CELEBRATION_TICKS;
    match.excitement = 1;
    playGoalJingle();
  }
}

function stepGoal() {
  match.tick++;
  match.goalTimer--;
  match.excitement = Math.max(0.4, match.excitement * 0.995);
  if (match.goalTimer <= 0) resetKickoff(1 - match.lastGoalTeam);
}

function keyName(e) {
  return e.key.toLowerCase();
}

window.addEventListener('keydown', (e) => {
  unlockAudio();
  const k = keyName(e);
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
  if (k === 'm') {
    toggleMute();
    return;
  }
  if (match.state === 'title' && (k === 'enter' || k === ' ')) {
    match.state = 'play';
    playWhistle(false);
    playClick();
    return;
  }
  if (k === 'p' && (match.state === 'play' || match.state === 'paused')) {
    match.state = match.state === 'play' ? 'paused' : 'play';
    return;
  }
  if (k === 'r' && match.state === 'fulltime') {
    match = makeMatch(20261208 + match.score[0] * 13 + match.score[1] * 7);
    return;
  }
  keys.add(k);
});

window.addEventListener('keyup', (e) => {
  keys.delete(keyName(e));
});

canvas.addEventListener('mousedown', (e) => {
  unlockAudio();
  const rect = canvas.getBoundingClientRect();
  mouse.clickX = ((e.clientX - rect.left) / rect.width) * VIEW_W;
  mouse.clickY = ((e.clientY - rect.top) / rect.height) * VIEW_H;
  mouse.clicked = true;
  if (match.state === 'title') {
    match.state = 'play';
    playWhistle(false);
  }
});

// Fixed-step loop: 60 ticks a second, render every frame.
let last = performance.now();
let acc = 0;
function frame(now) {
  acc += Math.min(100, now - last);
  last = now;
  while (acc >= 1000 / 60) {
    acc -= 1000 / 60;
    if (match.state === 'play') stepMatch();
    else if (match.state === 'goal') stepGoal();
    else match.tick++;
  }
  render(ctx, match, crowd, match.tick);
  requestAnimationFrame(frame);
}

// Staged screenshot scenes freeze the match: one deterministic frame.
if (shotScene && applyShotScene(match, shotScene)) {
  render(ctx, match, crowd, 24);
} else {
  requestAnimationFrame(frame);
}
void TEAMS;
