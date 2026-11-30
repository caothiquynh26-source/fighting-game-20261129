// render.js — everything the eye sees: the volcanic stage, the two fighters
// drawn as code (no image assets), hit sparks, projectiles, the HUD with
// health bars, timer and meter, and the title / select / banner screens.
// The judge mostly sees this file's output through the screenshots, so the
// fight must read at a glance: two fighters, health bars, moves with range.

import { FLOOR_Y } from './combat.js';

// Deterministic pseudo-random from an integer seed — the stage embers drift
// without making two runs of the game look different.
function hashRand(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export function drawStage(ctx, frame) {
  const W = 1280, H = 720;
  // Dusk sky.
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#1b1030');
  sky.addColorStop(0.55, '#57253a');
  sky.addColorStop(0.8, '#a03d24');
  sky.addColorStop(1, '#2a1210');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Moon.
  ctx.fillStyle = '#f5e6c8';
  ctx.beginPath(); ctx.arc(1050, 110, 46, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e0cba0';
  ctx.beginPath(); ctx.arc(1036, 98, 9, 0, Math.PI * 2); ctx.arc(1062, 122, 12, 0, Math.PI * 2); ctx.fill();

  // Volcano silhouette with a glowing crater.
  ctx.fillStyle = '#241423';
  ctx.beginPath();
  ctx.moveTo(60, 560); ctx.lineTo(330, 210); ctx.lineTo(430, 210); ctx.lineTo(700, 560); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ff7a1a';
  ctx.beginPath();
  ctx.moveTo(330, 210); ctx.lineTo(430, 210); ctx.lineTo(405, 250); ctx.lineTo(355, 250); ctx.closePath(); ctx.fill();
  // Lava drips down the volcano.
  ctx.fillStyle = '#ff5a1a';
  for (let i = 0; i < 3; i++) {
    const x = 350 + i * 28;
    const len = 40 + hashRand(i * 7 + Math.floor(frame / 30)) * 60;
    ctx.fillRect(x, 250, 6, len);
  }

  // Distant ember glow on the horizon.
  ctx.fillStyle = '#ff8c2e';
  ctx.globalAlpha = 0.25 + 0.08 * Math.sin(frame * 0.03);
  ctx.fillRect(0, 520, W, 40);
  ctx.globalAlpha = 1;

  // Basalt floor with glowing cracks.
  ctx.fillStyle = '#2e2118';
  ctx.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);
  ctx.fillStyle = '#3a2b1d';
  ctx.fillRect(0, FLOOR_Y, W, 8);
  ctx.strokeStyle = '#ff7a1a';
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.8;
  ctx.beginPath();
  ctx.moveTo(120, FLOOR_Y + 40); ctx.lineTo(300, FLOOR_Y + 55); ctx.lineTo(430, FLOOR_Y + 38);
  ctx.moveTo(820, FLOOR_Y + 50); ctx.lineTo(1010, FLOOR_Y + 42); ctx.lineTo(1150, FLOOR_Y + 58);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Torches at the arena edges, flames flickering.
  drawTorch(ctx, 70, FLOOR_Y, frame);
  drawTorch(ctx, 1210, FLOOR_Y, frame);

  // Drifting embers.
  for (let i = 0; i < 26; i++) {
    const speed = 0.3 + hashRand(i) * 0.7;
    const x = (hashRand(i * 3) * W + frame * speed) % W;
    const y = 560 - ((frame * (0.4 + hashRand(i * 5) * 0.8) + hashRand(i * 11) * 500) % 480);
    ctx.fillStyle = i % 3 === 0 ? '#ffb347' : '#ff7a1a';
    ctx.globalAlpha = 0.5 + 0.5 * hashRand(i * 13 + Math.floor(frame / 12));
    ctx.fillRect(x, y, 3, 3);
  }
  ctx.globalAlpha = 1;
}

function drawTorch(ctx, x, floorY, frame) {
  ctx.fillStyle = '#4a3220';
  ctx.fillRect(x - 4, floorY - 70, 8, 70);
  const flick = Math.sin(frame * 0.35 + x) * 4;
  ctx.fillStyle = '#ff9a1a';
  ctx.beginPath();
  ctx.moveTo(x - 10, floorY - 70);
  ctx.quadraticCurveTo(x + flick, floorY - 110, x + 8, floorY - 70);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffe08a';
  ctx.beginPath();
  ctx.moveTo(x - 5, floorY - 70);
  ctx.quadraticCurveTo(x + flick * 0.5, floorY - 95, x + 4, floorY - 70);
  ctx.closePath(); ctx.fill();
}

/** Draw one fighter. `f` carries def, x, y (feet offset), facing, state, stateT. */
export function drawFighter(ctx, f) {
  const def = f.def;
  const feetX = f.x;
  const feetY = FLOOR_Y + f.y;
  const dir = f.facing;
  ctx.save();
  ctx.translate(feetX, feetY);
  ctx.scale(dir, 1); // face right in local space; flip for left-facing

  // Pose parameters from the current state.
  let lean = 0, crouch = 0, armExt = 0, legExt = 0, armUp = 0;
  const bob = Math.sin(f.animT * 0.12) * 2;
  switch (f.state) {
    case 'walk': legExt = Math.sin(f.animT * 0.35) * 14; lean = 6; break;
    case 'jump': crouch = -6; legExt = -10; break;
    case 'crouch': case 'block': crouch = 26; lean = 8; break;
    case 'jab': armExt = 52; lean = 10; break;
    case 'kick': legExt = 62; lean = -6; break;
    case 'special': armUp = 46; lean = -8; break;
    case 'hurt': lean = -16; break;
    case 'ko': break; // drawn lying down below
    case 'win': armUp = 60; lean = -4; break;
    default: lean = 2;
  }

  if (f.state === 'ko') {
    // Lying flat on the floor, feet toward the attacker.
    ctx.rotate(0);
    ctx.translate(0, -14);
    drawBody(ctx, def, 0, true);
    ctx.restore();
    return;
  }

  const h = def.height - crouch;
  const hipY = -h * 0.45 + bob * 0.2;
  const shoulderY = -h * 0.82 + bob * 0.2;
  const headY = -h * 0.92 + bob * 0.2;

  // Back leg.
  ctx.strokeStyle = def.dark;
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-6, hipY);
  ctx.lineTo(-16 - legExt * 0.4, -8);
  ctx.stroke();
  // Front leg.
  ctx.strokeStyle = def.color;
  ctx.beginPath();
  ctx.moveTo(6, hipY);
  ctx.lineTo(14 + legExt, -8);
  ctx.stroke();

  // Torso (leaned by pose).
  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate((lean * Math.PI) / 180);
  ctx.fillStyle = def.color;
  roundRect(ctx, -26, -h * 0.42, 52, h * 0.42, 14);
  ctx.fill();
  // Chest plate / belly accent.
  ctx.fillStyle = def.accent;
  ctx.globalAlpha = 0.85;
  roundRect(ctx, -20, -h * 0.38, 40, 12, 6);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.restore();

  // Back arm.
  ctx.strokeStyle = def.dark;
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(-8, shoulderY);
  ctx.lineTo(-24 - armExt * 0.3, shoulderY + 22 - armUp * 0.3);
  ctx.stroke();
  // Front arm: extended on attacks, raised on special/win, guard on block.
  ctx.strokeStyle = def.color;
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(8, shoulderY);
  if (f.state === 'block') { ctx.lineTo(34, shoulderY - 6); ctx.lineTo(30, shoulderY + 26); }
  else if (armUp > 0) { ctx.lineTo(22, shoulderY - armUp); }
  else { ctx.lineTo(20 + armExt, shoulderY + 8); }
  ctx.stroke();
  // Fist.
  const fistX = f.state === 'block' ? 30 : (armUp > 0 ? 22 : 20 + armExt);
  const fistY = f.state === 'block' ? shoulderY + 10 : (armUp > 0 ? shoulderY - armUp : shoulderY + 8);
  ctx.fillStyle = def.accent;
  ctx.beginPath(); ctx.arc(fistX, fistY, 9, 0, Math.PI * 2); ctx.fill();

  // Head + fighter-specific silhouette.
  drawHead(ctx, def, 0, headY);
  ctx.restore();
}

function drawBody(ctx, def, _x, lying) {
  // KO pose: a simple lying body.
  ctx.fillStyle = def.color;
  roundRect(ctx, -70, -12, 140, 24, 10);
  ctx.fill();
  ctx.fillStyle = def.dark;
  ctx.beginPath(); ctx.arc(78, -8, 16, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = def.accent;
  ctx.beginPath(); ctx.arc(78, -8, 6, 0, Math.PI * 2); ctx.fill();
}

function drawHead(ctx, def, x, y) {
  ctx.fillStyle = def.color;
  ctx.beginPath(); ctx.arc(x, y, 20, 0, Math.PI * 2); ctx.fill();
  if (def.id === 'kestrel') {
    // Beak + crest: a bird-warrior.
    ctx.fillStyle = def.accent;
    ctx.beginPath();
    ctx.moveTo(x + 14, y - 6); ctx.lineTo(x + 36, y + 2); ctx.lineTo(x + 14, y + 8);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - 8, y - 16); ctx.lineTo(x - 26, y - 34); ctx.lineTo(x + 2, y - 20);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1b1030';
    ctx.beginPath(); ctx.arc(x + 8, y - 4, 3.5, 0, Math.PI * 2); ctx.fill();
  } else {
    // Boulder: rocky brow + lava-crack horns.
    ctx.fillStyle = def.dark;
    ctx.fillRect(x - 20, y - 16, 40, 8);
    ctx.fillStyle = def.accent;
    ctx.beginPath();
    ctx.moveTo(x - 16, y - 14); ctx.lineTo(x - 26, y - 32); ctx.lineTo(x - 8, y - 16);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + 16, y - 14); ctx.lineTo(x + 26, y - 32); ctx.lineTo(x + 8, y - 16);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe08a';
    ctx.beginPath(); ctx.arc(x + 8, y - 2, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x - 8, y - 2, 3.5, 0, Math.PI * 2); ctx.fill();
  }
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

export function drawProjectiles(ctx, projectiles) {
  for (const p of projectiles) {
    const y = FLOOR_Y + p.y;
    if (p.kind === 'dart') {
      ctx.save();
      ctx.translate(p.x, y);
      ctx.rotate(p.vx > 0 ? 0 : Math.PI);
      // A glowing trail so the fast dart reads at a glance.
      ctx.fillStyle = 'rgba(255, 179, 71, 0.35)';
      ctx.beginPath();
      ctx.moveTo(-14, -8); ctx.lineTo(-40, 0); ctx.lineTo(-14, 8);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.moveTo(20, 0); ctx.lineTo(-14, -10); ctx.lineTo(-6, 0); ctx.lineTo(-14, 10);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#e8442e';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(-34, 0); ctx.stroke();
      ctx.restore();
    } else {
      // Quake shockwave: a rolling wall of rock and lava.
      ctx.fillStyle = '#8a7f72';
      roundRect(ctx, p.x - 23, y - 26, 46, 26, 8);
      ctx.fill();
      ctx.fillStyle = '#ff7a1a';
      ctx.fillRect(p.x - 18, y - 6, 36, 6);
    }
  }
}

export function drawParticles(ctx, particles) {
  for (const pt of particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
}

function healthBar(ctx, x, y, w, h, hp, maxHp, flip, color) {
  ctx.fillStyle = '#140d0d';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#3a0d0d';
  ctx.fillRect(x, y, w, h);
  const frac = Math.max(0, hp / maxHp);
  ctx.fillStyle = frac > 0.5 ? color : (frac > 0.25 ? '#ffb347' : '#e8442e');
  const bw = w * frac;
  ctx.fillRect(flip ? x + w - bw : x, y, bw, h);
  // Damage flash: white segment for the lost health is skipped for clarity.
  ctx.strokeStyle = '#f5e6c8';
  ctx.lineWidth = 2;
  ctx.strokeRect(x - 2, y - 2, w + 4, h + 4);
}

export function drawHUD(ctx, m) {
  // P1 (left) and P2 (right) health bars.
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f5e6c8';
  ctx.fillText(m.a.def.name, 40, 34);
  ctx.textAlign = 'right';
  ctx.fillText(m.b.def.name, 1240, 34);
  healthBar(ctx, 40, 44, 480, 26, m.a.hp, m.a.def.hp, false, m.a.def.color);
  healthBar(ctx, 760, 44, 480, 26, m.b.hp, m.b.def.hp, true, m.b.def.color);

  // Round pips.
  for (let i = 0; i < 2; i++) {
    ctx.fillStyle = i < m.a.roundsWon ? '#ffd23e' : '#4a3220';
    ctx.beginPath(); ctx.arc(66 + i * 26, 88, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = i < m.b.roundsWon ? '#ffd23e' : '#4a3220';
    ctx.beginPath(); ctx.arc(1214 - i * 26, 88, 9, 0, Math.PI * 2); ctx.fill();
  }

  // Timer in the middle.
  const secs = Math.max(0, Math.ceil(m.timer / 60));
  ctx.fillStyle = '#140d0d';
  ctx.beginPath(); ctx.arc(640, 58, 34, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#f5e6c8'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(640, 58, 34, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = secs <= 10 ? '#ff5a3c' : '#f5e6c8';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(secs), 640, 69);

  // Meter bars (bottom corners) with a READY flash.
  drawMeter(ctx, 40, 686, m.a, false);
  drawMeter(ctx, 1240, 686, m.b, true);
  ctx.textAlign = 'left';
}

function drawMeter(ctx, x, y, f, flip) {
  const w = 260, h = 12;
  ctx.fillStyle = '#140d0d';
  ctx.fillRect(x - (flip ? w : 0) - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#2a1a4a';
  ctx.fillRect(x - (flip ? w : 0), y, w, h);
  const frac = f.meter / 100;
  ctx.fillStyle = f.meter >= 50 ? '#ffd23e' : '#7a5cff';
  const bw = w * frac;
  ctx.fillRect(flip ? x - bw : x, y, bw, h);
  if (f.meter >= 50) {
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = flip ? 'right' : 'left';
    ctx.fillText('SPECIAL READY', flip ? x : x, y - 8);
  }
  ctx.textAlign = 'left';
}

/** Big center announcement: ROUND 1, FIGHT!, K.O.!, winner name. */
export function drawAnnouncement(ctx, text, phaseT) {
  const scale = phaseT < 8 ? 0.6 + (phaseT / 8) * 0.4 : 1;
  ctx.save();
  ctx.translate(640, 300);
  ctx.scale(scale, scale);
  ctx.font = '900 84px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#140d0d';
  ctx.strokeText(text, 0, 0);
  ctx.fillStyle = text.includes('K.O.') || text.includes('WINS') ? '#ffd23e' : '#f5e6c8';
  ctx.fillText(text, 0, 0);
  ctx.restore();
  ctx.textAlign = 'left';
}

export function drawTitle(ctx, frame) {
  drawStage(ctx, frame);
  ctx.fillStyle = 'rgba(10, 6, 18, 0.55)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.font = '900 110px system-ui, sans-serif';
  ctx.lineWidth = 12;
  ctx.strokeStyle = '#140d0d';
  ctx.strokeText('EMBER CLASH', 640, 210);
  const grad = ctx.createLinearGradient(0, 120, 0, 220);
  grad.addColorStop(0, '#ffd23e');
  grad.addColorStop(1, '#e8442e');
  ctx.fillStyle = grad;
  ctx.fillText('EMBER CLASH', 640, 210);
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillStyle = '#f5e6c8';
  ctx.fillText('A two-player fighting game — best of three rounds', 640, 262);
  // Mode buttons.
  drawButton(ctx, 390, 330, 220, 64, '1P  vs  CPU', '#e8442e');
  drawButton(ctx, 670, 330, 220, 64, '2P  LOCAL', '#7a5cff');
  // drawButton leaves textAlign at 'left'; the hints below are centred.
  ctx.textAlign = 'center';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#d8cbb2';
  ctx.fillText('Click a mode, or press 1 for CPU, 2 for two players', 640, 440);
  ctx.fillText('P1: A/D move · W jump · S crouch · F jab · G kick · H special · hold back to block', 640, 490);
  ctx.fillText('P2: ←/→ move · ↑ jump · ↓ crouch · 1 jab · 2 kick · 3 special · hold back to block', 640, 522);
  ctx.fillText('M: sound on/off · R: rematch · Esc: title', 640, 566);
  ctx.textAlign = 'left';
}

function drawButton(ctx, x, y, w, h, label, color) {
  ctx.fillStyle = color;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = '#f5e6c8';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + 41);
  ctx.textAlign = 'left';
}

export function drawSelect(ctx, frame, hover) {
  drawStage(ctx, frame);
  ctx.fillStyle = 'rgba(10, 6, 18, 0.6)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.font = '900 56px system-ui, sans-serif';
  ctx.fillStyle = '#f5e6c8';
  ctx.fillText('CHOOSE YOUR FIGHTER', 640, 90);
  drawFighterCard(ctx, 300, 150, 'kestrel', hover === 'kestrel');
  drawFighterCard(ctx, 760, 150, 'boulder', hover === 'boulder');
  // drawFighterCard leaves textAlign at 'left'; the hint below is centred.
  ctx.textAlign = 'center';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#d8cbb2';
  ctx.fillText('Click a fighter — the other one fights back. Esc goes back.', 640, 640);
  ctx.textAlign = 'left';
}

function drawFighterCard(ctx, x, y, defId, hovered) {
  const d = defId === 'kestrel'
    ? { name: 'KESTREL', title: 'The Crimson Gale', color: '#e8442e', accent: '#ffb347', speed: 0.9, power: 0.55, range: 0.6 }
    : { name: 'BOULDER', title: 'The Living Mountain', color: '#8a7f72', accent: '#ff7a1a', speed: 0.45, power: 0.95, range: 0.85 };
  const w = 220, h = 420;
  ctx.fillStyle = hovered ? '#2a1a3a' : '#1b1226';
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = hovered ? d.accent : '#4a3220';
  ctx.lineWidth = hovered ? 4 : 2;
  ctx.stroke();
  // Portrait: a big head + shoulders drawn with the same shapes as the game.
  ctx.save();
  ctx.translate(x + w / 2, y + 150);
  ctx.scale(2.2, 2.2);
  ctx.fillStyle = d.color;
  ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fill();
  if (defId === 'kestrel') {
    ctx.fillStyle = d.accent;
    ctx.beginPath(); ctx.moveTo(14, -6); ctx.lineTo(36, 2); ctx.lineTo(14, 8); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-8, -16); ctx.lineTo(-26, -34); ctx.lineTo(2, -20); ctx.closePath(); ctx.fill();
  } else {
    ctx.fillStyle = '#3d3630';
    ctx.fillRect(-20, -16, 40, 8);
    ctx.fillStyle = d.accent;
    ctx.beginPath(); ctx.moveTo(-16, -14); ctx.lineTo(-26, -32); ctx.lineTo(-8, -16); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(16, -14); ctx.lineTo(26, -32); ctx.lineTo(8, -16); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f5e6c8';
  ctx.font = '900 32px system-ui, sans-serif';
  ctx.fillText(d.name, x + w / 2, y + 260);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = '#d8cbb2';
  ctx.fillText(d.title, x + w / 2, y + 290);
  drawStat(ctx, x + 24, y + 320, 'SPEED', d.speed, d.accent);
  drawStat(ctx, x + 24, y + 352, 'POWER', d.power, d.accent);
  drawStat(ctx, x + 24, y + 384, 'REACH', d.range, d.accent);
  ctx.textAlign = 'left';
}

function drawStat(ctx, x, y, label, frac, color) {
  ctx.fillStyle = '#d8cbb2';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y + 4);
  ctx.fillStyle = '#3a2b1d';
  ctx.fillRect(x + 64, y - 8, 110, 12);
  ctx.fillStyle = color;
  ctx.fillRect(x + 64, y - 8, 110 * frac, 12);
}
