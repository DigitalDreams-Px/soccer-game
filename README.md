[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/DigitalDreams-Px/soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/DigitalDreams-Px/soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

# Striker Showdown — Harbour City vs Riverside

A complete, original 5-a-side soccer game that runs offline in a desktop
browser from static files. No libraries, no network requests, no assets:
plain canvas 2D, a seeded match engine, and sounds synthesised live with
WebAudio.

## The match

A two-minute derby: **Harbour City** (teal) against **Riverside** (red).
Five players a side, goalkeepers included, on a marked pitch with penalty
areas, centre circle and corner arcs, in front of a crowd that bounces
when a goal goes in.

- **Move** — WASD or arrow keys. **Sprint** — hold Shift (drains stamina,
  shown bottom-left; it refills when you ease off).
- **Pass** — Space (to the best-placed team-mate) or click the pitch to
  pass toward that spot. Space also calls for the ball when a team-mate
  has it.
- **Shoot** — X. A shot rises off the turf, with a shadow that stays on
  the grass so it reads at speed.
- **Pause** — P. **Mute** — M. **Restart** — R at full time.

You control the gold-ringed player; control switches to whoever on your
team has the ball, or to your nearest player when the other team wins it.

## What is in the game

- **Possession that matters** — the ball has an owner, tackles steal it,
  passes are trapped by their own team and deflected by opponents, and a
  short shield after every trap or steal keeps play from ping-ponging.
- **Team-mates and opponents who think** — the nearest outfield player
  presses the ball, the rest hold their shape and push up in support,
  carriers pass when pressed and shoot when in range, and the keeper
  tracks the ball and dives to cut off a shot's line.
- **Feel** — shots rise and fall, the crowd erupts on a goal, a whistle
  blows at full time, and a goal banner celebrates the scorer.
- **A match that ends** — the clock runs down from 02:00 to 00:00, then
  a full-time screen shows the result and offers a rematch.

## Files

- `game/index.html` — the page; everything else is an ES module under
  `game/src/`.
- `game/src/config.js` — every tunable number (pitch, teams, speeds,
  stamina, match length).
- `game/src/random.js` — the seeded generator behind the match.
- `game/src/physics.js` — players, the ball, tackles, deflections, goals.
- `game/src/ai.js` — pressing, support runs, passing, shooting,
  goalkeeping.
- `game/src/render.js` — the pitch, the crowd, the players, the ball and
  the scoreboard with its clock.
- `game/src/audio.js` — whistle, kick, crowd roar and goal jingle,
  synthesised with WebAudio.
- `game/src/shots.js` — the staged scenes (`?shot=1..4`) the screenshots
  were taken from; each is a real render of the game's own code.
- `game/src/main.js` — the match state machine, input and fixed-step loop.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the kit's `buildDossier`.

## Play it

Serve `game/` with any static server and open `index.html`, for example:

```sh
python3 -m http.server --directory game 8000
```

then open <http://localhost:8000>. No build step, no network request.

## Screenshots

1. `1-kickoff.png` — the opening build-up, 0–0, clock running.
2. `2-shot-on-goal.png` — a shot rising toward the Riverside goal, 1–0.
3. `3-goal.png` — the crowd erupts: GOAL!, Harbour City 2–1.
4. `4-full-time.png` — full time: Harbour City win 2–1.

All four are real renders of the game in headless Chrome, taken from the
staged scenes in `game/src/shots.js` (`?shot=1..4`); two separate captures
of each scene are byte-identical.

## License

MIT — see `LICENSE`.
