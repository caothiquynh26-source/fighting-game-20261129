# Ember Clash — Two-Player Fighting Game

[![make.fun competition](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![make.fun rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/caothiquynh26-source/fighting-game-20261129/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![make.fun reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/caothiquynh26-source/fighting-game-20261129/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)

An original 2D fighting game for the
[make.fun "Make the best two-player fighting game" bounty](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200).
Two fighters — Kestrel, the quick crimson bird-warrior, and Boulder, the slow
stone golem — battle best-of-three rounds in a volcanic arena. Every move has
its own reach, damage, startup and recovery, so the match-up can be learned:
Kestrel wins up close with speed, Boulder wins at mid range with reach.

## How to play

Open `game/index.html` in a desktop browser (no build step, no network).
Click a mode on the title screen, pick a fighter, and fight.

- **1P vs CPU** — you play Kestrel or Boulder against the computer.
- **2P local** — two players on one keyboard.

| | P1 | P2 |
|---|---|---|
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Crouch | S | ↓ |
| Jab (fast, short) | F | Numpad 1 / K |
| Kick (longer reach) | G | Numpad 2 / L |
| Special (costs 50 meter) | H | Numpad 3 / ; |
| Block | hold away from foe | hold away from foe |

Meter builds as you deal and take hits. At 50 or more, your special is ready:
Kestrel fires a Feather Dart, Boulder slams a Quake shockwave along the floor.
First to two rounds wins the match. `M` toggles sound, `R` rematches,
`Esc` goes back to the title screen.

## Structure

- `game/src/fighters.js` — the two fighters: looks, stats, move data
- `game/src/combat.js` — the fighting engine: hits, meter, rounds, timer
- `game/src/ai.js` — the CPU opponent's brain
- `game/src/render.js` — stage, fighters, HUD and screens, all drawn in code
- `game/src/audio.js` — synthesised WebAudio sounds (no audio files)
- `game/src/input.js` — keyboard and mouse
- `game/src/main.js` — boot, game loop, screens, screenshot scenes
- `main.ts` — copies `game/` and `screenshots/` to `/output` and writes the dossier
