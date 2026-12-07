// render.js — everything the eye sees: the striped pitch and its markings,
// the two goals with nets, the crowd ringing the ground, the players in
// readable kits, the ball with its shadow, and the scoreboard with clock.
// All drawing is plain canvas 2D; nothing is loaded from anywhere.

import { GOAL_DEPTH, GOAL_MOUTH, PITCH, PLAYER_RADIUS, TEAMS, VIEW_H, VIEW_W } from './config.js';

// A crowd of dots around the pitch, half in each team's colours, each with
// its own seat and bounce phase. Built once, deterministically.
export function makeCrowd(rng) {
  const dots = [];
  const cols = [...TEAMS[0].crowd, ...TEAMS[1].crowd, '#8a94a6', '#c8ccd4'];
  for (let i = 0; i < 340; i++) {
    const side = Math.floor(rng() * 4); // 0 top, 1 bottom, 2 left, 3 right
    let x;
    let y;
    if (side === 0) { x = 20 + rng() * (VIEW_W - 40); y = 8 + rng() * 52; }
    else if (side === 1) { x = 20 + rng() * (VIEW_W - 40); y = VIEW_H - 58 + rng() * 48; }
    else if (side === 2) { x = 8 + rng() * 26; y = PITCH.y + rng() * PITCH.h; }
    else { x = VIEW_W - 34 + rng() * 26; y = PITCH.y + rng() * PITCH.h; }
    dots.push({ x, y, r: 3.4 + rng() * 2.2, color: cols[Math.floor(rng() * cols.length)], phase: rng() * Math.PI * 2 });
  }
  return dots;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPitch(ctx) {
  // Mowing stripes, alternating light and dark green.
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2a9e46' : '#238c3c';
    ctx.fillRect(PITCH.x + (PITCH.w / stripes) * i, PITCH.y, PITCH.w / stripes + 1, PITCH.h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty areas, six-yard boxes and penalty spots, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(x0, PITCH.y + PITCH.h / 2 - 92, 118 * dir, 184);
    ctx.strokeRect(x0, PITCH.y + PITCH.h / 2 - 52, 52 * dir, 104);
    ctx.beginPath();
    ctx.arc(x0 + 82 * dir, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x0, PITCH.y + PITCH.h / 2 - 92, 62, side === 0 ? -Math.PI / 2 : Math.PI / 2, side === 0 ? Math.PI / 2 : Math.PI * 1.5);
    ctx.stroke();
  }
  // Corner arcs.
  for (const [cx, cy, a0, a1] of [
    [PITCH.x, PITCH.y, 0, Math.PI / 2],
    [PITCH.x + PITCH.w, PITCH.y, Math.PI / 2, Math.PI],
    [PITCH.x + PITCH.w, PITCH.y + PITCH.h, Math.PI, Math.PI * 1.5],
    [PITCH.x, PITCH.y + PITCH.h, Math.PI * 1.5, Math.PI * 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 14, a0, a1);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  const midY = PITCH.y + PITCH.h / 2;
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const outward = side === 0 ? -1 : 1;
    // Net: pale mesh behind the mouth.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(Math.min(x0, x0 + outward * GOAL_DEPTH), midY - GOAL_MOUTH / 2, GOAL_DEPTH, GOAL_MOUTH);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 5; i++) {
      const y = midY - GOAL_MOUTH / 2 + (GOAL_MOUTH / 5) * i;
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x0 + outward * GOAL_DEPTH, y);
      ctx.stroke();
    }
    for (let i = 0; i <= 2; i++) {
      const x = x0 + outward * (GOAL_DEPTH / 2) * i;
      ctx.beginPath();
      ctx.moveTo(x, midY - GOAL_MOUTH / 2);
      ctx.lineTo(x, midY + GOAL_MOUTH / 2);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x0, midY - GOAL_MOUTH / 2);
    ctx.lineTo(x0, midY + GOAL_MOUTH / 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x0, midY - GOAL_MOUTH / 2, 5, 0, Math.PI * 2);
    ctx.arc(x0, midY + GOAL_MOUTH / 2, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCrowd(ctx, crowd, excitement, tick) {
  for (const d of crowd) {
    const bounce = excitement > 0.05 ? Math.abs(Math.sin(tick * 0.35 + d.phase)) * excitement * 9 : 0;
    ctx.fillStyle = d.color;
    ctx.beginPath();
    ctx.arc(d.x, d.y - bounce, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, p, isControlled) {
  const team = TEAMS[p.team];
  // Ground shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + PLAYER_RADIUS - 2, PLAYER_RADIUS * 0.9, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Shirt.
  ctx.fillStyle = team.shirt;
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Facing tick, so a player's direction reads at a glance.
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x + Math.cos(p.facing) * (PLAYER_RADIUS + 5), p.y + Math.sin(p.facing) * (PLAYER_RADIUS + 5));
  ctx.stroke();
  // Number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + 0.5);
  // Controlled player: a gold ring and a small arrow above.
  if (isControlled) {
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_RADIUS + 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - PLAYER_RADIUS - 16);
    ctx.lineTo(p.x - 6, p.y - PLAYER_RADIUS - 7);
    ctx.lineTo(p.x + 6, p.y - PLAYER_RADIUS - 7);
    ctx.closePath();
    ctx.fill();
  }
}

function drawBall(ctx, ball) {
  // Shadow stays on the turf; the ball rises above it on a shot.
  const lift = ball.z * 1.6;
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 6, 10 - Math.min(4, ball.z * 0.08), 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  const r = 9 + ball.z * 0.06;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y - lift, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(ball.x - 2, ball.y - lift - 1, 2.6, 0, Math.PI * 2);
  ctx.arc(ball.x + 4, ball.y - lift + 3, 1.8, 0, Math.PI * 2);
  ctx.arc(ball.x + 2, ball.y - lift - 4, 1.6, 0, Math.PI * 2);
  ctx.fill();
  // Motion streak when the ball is flying.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 6) {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ball.x - ball.vx * 1.6, ball.y - lift - ball.vy * 1.6);
    ctx.lineTo(ball.x - ball.vx * 0.6, ball.y - lift - ball.vy * 0.6);
    ctx.stroke();
  }
}

export function formatClock(secondsLeft) {
  const s = Math.max(0, Math.ceil(secondsLeft));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function drawScoreboard(ctx, match) {
  const cx = VIEW_W / 2;
  ctx.fillStyle = 'rgba(8,20,14,0.92)';
  roundRect(ctx, cx - 210, 10, 420, 46, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  roundRect(ctx, cx - 210, 10, 420, 46, 10);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Team abbreviations at the ends, the score big in the middle,
  // and the match clock small underneath it.
  ctx.font = 'bold 20px sans-serif';
  ctx.fillStyle = TEAMS[0].shirt;
  ctx.fillText('HAR', cx - 168, 26);
  ctx.fillStyle = TEAMS[1].shirt;
  ctx.fillText('RIV', cx + 168, 26);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText(`${match.score[0]}  –  ${match.score[1]}`, cx, 25);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText(formatClock(match.secondsLeft), cx, 46);
}

function drawStaminaBar(ctx, match) {
  const p = match.controlled;
  if (!p) return;
  const x = 24;
  const y = VIEW_H - 34;
  ctx.fillStyle = 'rgba(8,20,14,0.85)';
  roundRect(ctx, x - 8, y - 8, 208, 26, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('STAMINA', x, y + 5);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  roundRect(ctx, x + 66, y - 3, 122, 11, 5);
  ctx.fill();
  ctx.fillStyle = p.stamina > 30 ? '#7fe3d8' : '#f2542d';
  roundRect(ctx, x + 66, y - 3, 122 * (p.stamina / 100), 11, 5);
  ctx.fill();
}

function drawHints(ctx) {
  ctx.fillStyle = 'rgba(8,20,14,0.85)';
  roundRect(ctx, VIEW_W - 332, VIEW_H - 34, 308, 26, 8);
  ctx.fill();
  ctx.fillStyle = '#c8ccd4';
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('WASD move · SHIFT sprint · SPACE pass · X shoot · P pause', VIEW_W - 178, VIEW_H - 21);
}

function drawBanner(ctx, text, sub, color) {
  ctx.fillStyle = 'rgba(8,20,14,0.88)';
  roundRect(ctx, VIEW_W / 2 - 260, VIEW_H / 2 - 74, 520, 148, 16);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  roundRect(ctx, VIEW_W / 2 - 260, VIEW_H / 2 - 74, 520, 148, 16);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.font = 'bold 54px sans-serif';
  ctx.fillText(text, VIEW_W / 2, VIEW_H / 2 - 22);
  ctx.fillStyle = '#ffffff';
  ctx.font = '20px sans-serif';
  ctx.fillText(sub, VIEW_W / 2, VIEW_H / 2 + 34);
}

function drawTitle(ctx, match) {
  ctx.fillStyle = 'rgba(8,20,14,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('STRIKER SHOWDOWN', VIEW_W / 2, 190);
  ctx.fillStyle = '#ffffff';
  ctx.font = '26px sans-serif';
  ctx.fillText('Harbour City  vs  Riverside', VIEW_W / 2, 252);
  ctx.font = '18px sans-serif';
  ctx.fillStyle = '#c8ccd4';
  ctx.fillText('A two-minute 5-a-side derby. Outscore Riverside before the clock runs out.', VIEW_W / 2, 292);
  ctx.fillText('You control the gold-ringed player — it switches to whoever is nearest the ball.', VIEW_W / 2, 320);
  ctx.fillStyle = '#7fe3d8';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('Press ENTER or click to kick off', VIEW_W / 2, 392);
  ctx.fillStyle = '#c8ccd4';
  ctx.font = '15px sans-serif';
  ctx.fillText('WASD / arrows move · SHIFT sprint (uses stamina) · SPACE pass · X shoot · mouse click passes to a spot', VIEW_W / 2, 436);
}

function drawFullTime(ctx, match) {
  const [a, b] = match.score;
  const result = a > b ? 'HARBOUR CITY WIN!' : a < b ? 'RIVERSIDE WIN!' : 'IT’S A DRAW!';
  const color = a > b ? '#7fe3d8' : a < b ? '#f2542d' : '#ffd166';
  drawBanner(ctx, 'FULL TIME', `${result}   ${a} – ${b}`, color);
  ctx.fillStyle = '#c8ccd4';
  ctx.font = '16px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Press R to play again', VIEW_W / 2, VIEW_H / 2 + 108);
}

export function render(ctx, match, crowd, tick) {
  ctx.fillStyle = '#0b1f14';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawCrowd(ctx, crowd, match.excitement, tick);
  drawPitch(ctx);
  drawGoals(ctx);
  // Players furthest up the pitch draw last, so overlaps read naturally.
  const ordered = match.players.slice().sort((a, b) => a.y - b.y);
  for (const p of ordered) drawPlayer(ctx, p, p === match.controlled);
  drawBall(ctx, match.ball);
  drawScoreboard(ctx, match);
  drawStaminaBar(ctx, match);
  drawHints(ctx);
  if (match.state === 'title') drawTitle(ctx, match);
  if (match.state === 'goal') {
    const scorer = match.lastGoalTeam === 0 ? 'HARBOUR CITY' : 'RIVERSIDE';
    drawBanner(ctx, 'GOAL!', `${scorer} score — ${match.score[0]} – ${match.score[1]}`, '#ffd166');
  }
  if (match.state === 'fulltime') drawFullTime(ctx, match);
  if (match.state === 'paused') {
    ctx.fillStyle = 'rgba(8,20,14,0.6)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 40px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PAUSED — press P to resume', VIEW_W / 2, VIEW_H / 2);
  }
}
