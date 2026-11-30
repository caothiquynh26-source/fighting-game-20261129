// main.js — Ember Clash boot and game loop. Screens: title → fighter select →
// fight → rematch. The loop steps the match at a fixed 60 Hz, wires sounds to
// match events, and supports ?shot=1..4: staged scenes the maker screenshots
// (mid-fight, special, K.O., select) rendered by the game's own code.

import { createMatch, resetRound, stepMatch, FLOOR_Y } from './combat.js';
import { createAI, aiInput } from './ai.js';
import {
  attachInput, consumePresses, createInput, endFrame, heldInput,
  wasPressed, P1_KEYS, P2_KEYS,
} from './input.js';
import {
  drawAnnouncement, drawFighter, drawHUD, drawParticles, drawProjectiles,
  drawSelect, drawStage, drawTitle,
} from './render.js';
import {
  ensureAudio, playBell, playBlock, playClick, playHit, playKO, playSpecial,
  playWhoosh, startMusic, stopMusic, toggleMute,
} from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

// Playtest hook: the maker reads this to confirm the game runs clean.
// window.__emberTest = { frames, errors, resources } — errors stay empty and
// resources list only files under game/ when the page is opened offline.
window.__emberTest = { frames: 0, errors: [], resources: [] };
window.addEventListener('error', (e) => window.__emberTest.errors.push(String(e.message)));

const input = createInput();
attachInput(input, canvas);

let screen = 'title'; // title | select | fight
let mode = 'cpu';
let match = null;
let ai = null;
let aiB = null;
let hoveredFighter = null;
let frame = 0;
let last = 0;
let acc = 0;
let prevHpA = 100;
let prevHpB = 100;
let prevProjCount = 0;
let prevHitstop = 0;
let frozen = false; // staged screenshot scenes stop stepping
let frozenFrame = 0;

const params = new URLSearchParams(location.search);
const shot = params.get('shot');

function startMatch(p1Def, p2Def, m) {
  mode = m;
  match = createMatch(p1Def, p2Def, m);
  ai = createAI();
  aiB = createAI();
  screen = 'fight';
  prevHpA = 100; prevHpB = 100; prevProjCount = 0; prevHitstop = 0;
  ensureAudio();
  startMusic();
  playBell();
}

/** Stage a deterministic scene for a screenshot, then freeze the simulation. */
function stageShot(n) {
  frozen = true;
  frozenFrame = 40;
  if (n === '4') { screen = 'select'; hoveredFighter = 'boulder'; return; }
  const m = createMatch('kestrel', 'boulder', 'cpu');
  match = m; ai = createAI(); aiB = createAI();
  screen = 'fight';
  if (n === '1') {
    // Mid-fight: Kestrel mid-kick, Boulder blocking, health already dented.
    m.phase = 'fight'; m.phaseT = 200;
    m.a.state = 'kick'; m.a.stateT = 8; m.a.x = 560; m.a.hp = 72;
    m.b.state = 'block'; m.b.stateT = 12; m.b.x = 700; m.b.hp = 58;
    m.b.blocking = true;
    m.timer = 42 * 60;
  } else if (n === '2') {
    // Special: Kestrel's feather dart mid-flight, Boulder jumping clear.
    m.phase = 'fight'; m.phaseT = 300;
    m.a.state = 'special'; m.a.stateT = 12; m.a.x = 420; m.a.hp = 85; m.a.meter = 50;
    m.b.state = 'jump'; m.b.stateT = 6; m.b.x = 820; m.b.y = -90; m.b.onGround = false; m.b.hp = 64;
    m.projectiles.push({ x: 640, y: -110, vx: 9, kind: 'dart', owner: m.a, damage: 8, knockback: 4, hitstun: 15, w: 26, h: 18 });
    m.timer = 35 * 60;
  } else if (n === '3') {
    // K.O.: Boulder down, Kestrel celebrating, round pips 1–0.
    m.phase = 'roundEnd'; m.phaseT = 40;
    m.a.state = 'win'; m.a.stateT = 30; m.a.x = 620; m.a.hp = 41; m.a.roundsWon = 1;
    m.b.state = 'ko'; m.b.stateT = 30; m.b.x = 830; m.b.hp = 0;
    m.announcement = 'K.O.!';
    m.timer = 18 * 60;
  }
  prevHpA = m.a.hp; prevHpB = m.b.hp;
}

function buildPlayerInput(keyMap) {
  const held = heldInput(input, keyMap);
  const presses = consumePresses(input, keyMap);
  // Attacks and jumps fire once per press; movement stays held.
  return {
    left: held.left, right: held.right, down: held.down,
    jump: presses.jump, jab: presses.jab, kick: presses.kick, special: presses.special,
  };
}

function soundEvents(m) {
  // Hit or block: health dropped or hitstop engaged this frame.
  if (m.a.hp < prevHpA || m.b.hp < prevHpB) {
    if (m.hitstop > prevHitstop) playHit();
    else playBlock();
  }
  if (m.projectiles.length > prevProjCount) playSpecial();
  prevHpA = m.a.hp; prevHpB = m.b.hp;
  prevProjCount = m.projectiles.length;
  prevHitstop = m.hitstop;
  if (m.phase === 'intro' && m.phaseT === 55) playBell();
  if (m.phase === 'roundEnd' && m.phaseT === 1 && m.announcement === 'K.O.!') playKO();
}

function stepTitle() {
  const mx = input.mouse.x, my = input.mouse.y;
  const overCpu = mx >= 390 && mx <= 610 && my >= 330 && my <= 394;
  const overVersus = mx >= 670 && mx <= 890 && my >= 330 && my <= 394;
  if ((input.mouse.clicked && overCpu) || wasPressed(input, ['Digit1'])) {
    ensureAudio(); playClick();
    screen = 'select'; mode = 'cpu';
  } else if ((input.mouse.clicked && overVersus) || wasPressed(input, ['Digit2'])) {
    ensureAudio(); playClick();
    screen = 'select'; mode = 'versus';
  }
}

function stepSelect() {
  const mx = input.mouse.x, my = input.mouse.y;
  hoveredFighter = null;
  if (mx >= 300 && mx <= 520 && my >= 150 && my <= 570) hoveredFighter = 'kestrel';
  else if (mx >= 760 && mx <= 980 && my >= 150 && my <= 570) hoveredFighter = 'boulder';
  let pick = null;
  if (input.mouse.clicked && hoveredFighter) pick = hoveredFighter;
  else if (wasPressed(input, ['Digit1'])) pick = 'kestrel';
  else if (wasPressed(input, ['Digit2'])) pick = 'boulder';
  if (pick) {
    playClick();
    const other = pick === 'kestrel' ? 'boulder' : 'kestrel';
    startMatch(pick, other, mode);
  }
  if (wasPressed(input, ['Escape'])) screen = 'title';
}

function stepFight() {
  const p1 = buildPlayerInput(P1_KEYS);
  let p2;
  if (match.mode === 'cpu') p2 = aiInput(ai, match.b, match.a);
  else p2 = buildPlayerInput(P2_KEYS);

  // A whoosh when either fighter starts an attack.
  for (const [f, inp] of [[match.a, p1], [match.b, p2]]) {
    if ((inp.jab || inp.kick || inp.special) && f.onGround && f.state !== 'hurt' && f.state !== 'ko') playWhoosh();
  }

  stepMatch(match, p1, p2);
  soundEvents(match);

  if (match.phase === 'matchEnd') {
    stopMusic();
    if (wasPressed(input, ['KeyR'])) {
      match.a.roundsWon = 0; match.b.roundsWon = 0;
      match.round = 1;
      resetRound(match);
      startMusic();
    } else if (wasPressed(input, ['Escape'])) {
      screen = 'title';
      stopMusic();
    }
  }
  if (wasPressed(input, ['Escape']) && match.phase !== 'matchEnd') screen = 'title';
}

function draw() {
  ctx.clearRect(0, 0, 1280, 720);
  const f = frozen ? frozenFrame : frame;
  if (screen === 'title') { drawTitle(ctx, f); return; }
  if (screen === 'select') { drawSelect(ctx, f, hoveredFighter); return; }
  if (!match) return;
  drawStage(ctx, f);
  drawProjectiles(ctx, match.projectiles);
  // Draw the farther-back fighter first so the front one overlaps.
  const order = match.a.x < match.b.x ? [match.a, match.b] : [match.b, match.a];
  for (const fighter of order) drawFighter(ctx, fighter);
  drawParticles(ctx, match.particles);
  drawHUD(ctx, match);
  if (match.phase === 'intro') drawAnnouncement(ctx, match.announcement, match.phaseT);
  else if (match.phase === 'roundEnd' || match.phase === 'matchEnd') {
    drawAnnouncement(ctx, match.announcement, match.phaseT);
    if (match.phase === 'matchEnd') {
      ctx.textAlign = 'center';
      ctx.font = 'bold 24px system-ui, sans-serif';
      ctx.fillStyle = '#f5e6c8';
      ctx.fillText('Press R to rematch — Esc for title', 640, 420);
      ctx.textAlign = 'left';
    }
  }
}

function loop(t) {
  requestAnimationFrame(loop);
  const dt = Math.min(100, t - last);
  last = t;
  if (!frozen) {
    acc += dt;
    let steps = 0;
    while (acc >= 1000 / 60 && steps < 5) {
      acc -= 1000 / 60;
      steps++;
      frame++;
      if (screen === 'title') stepTitle();
      else if (screen === 'select') stepSelect();
      else if (screen === 'fight') stepFight();
      if (wasPressed(input, ['KeyM'])) { ensureAudio(); toggleMute(); }
      endFrame(input);
    }
  }
  draw();
  window.__emberTest.frames = frame;
  window.__emberTest.resources = performance.getEntriesByType('resource').map((r) => r.name);
}

// Boot.
if (shot) stageShot(shot);
requestAnimationFrame((t) => { last = t; requestAnimationFrame(loop); });
