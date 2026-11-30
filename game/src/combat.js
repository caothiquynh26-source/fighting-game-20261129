// combat.js — the fighting engine: movement, attacks, hit detection, meter,
// projectiles, rounds and the timer. Everything here is pure frame-stepped
// logic (60 ticks a second) so a match plays the same every time.

import { attackHitbox, bodyBox, createFighter, isAttackActive, moveTotalFrames } from './fighters.js';

export const FLOOR_Y = 620; // screen y of the arena floor
export const ARENA_LEFT = 60;
export const ARENA_RIGHT = 1220;
export const ROUND_TIME = 60; // seconds on the clock
export const GRAVITY = 0.75;

/** A fresh match between two fighter ids. mode: 'cpu' | 'versus'. */
export function createMatch(defA, defB, mode) {
  return {
    mode,
    a: createFighter(defA, 420, 1),
    b: createFighter(defB, 860, -1),
    projectiles: [], // {x, y, vx, kind, owner, damage, knockback, hitstun, w, h}
    particles: [], // {x, y, vx, vy, life, maxLife, size, color}
    phase: 'intro', // intro | fight | roundEnd | matchEnd
    phaseT: 0,
    round: 1,
    timer: ROUND_TIME * 60,
    hitstop: 0, // frozen frames after a hit lands — the "feel" of a good hit
    winner: null, // 'a' | 'b' | 'draw' once a round ends
    matchWinner: null,
    announcement: 'ROUND 1',
    timeUp: false,
  };
}

/** Put both fighters back at their marks for a new round. */
export function resetRound(m) {
  m.a.x = 420; m.a.y = 0; m.a.vx = 0; m.a.vy = 0; m.a.hp = m.a.def.hp; m.a.meter = 0;
  m.a.state = 'intro'; m.a.stateT = 0; m.a.facing = 1; m.a.onGround = true; m.a.attackHasHit = false;
  m.b.x = 860; m.b.y = 0; m.b.vx = 0; m.b.vy = 0; m.b.hp = m.b.def.hp; m.b.meter = 0;
  m.b.state = 'intro'; m.b.stateT = 0; m.b.facing = -1; m.b.onGround = true; m.b.attackHasHit = false;
  m.projectiles = [];
  m.particles = [];
  m.timer = ROUND_TIME * 60;
  m.hitstop = 0;
  m.winner = null;
  m.timeUp = false;
  m.phase = 'intro';
  m.phaseT = 0;
  m.announcement = `ROUND ${m.round}`;
}

function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/** A hit spark: a burst of small bright particles at (x, y). */
export function spawnSparks(m, x, y, color, count = 10) {
  for (let i = 0; i < count; i++) {
    const ang = Math.random() * Math.PI * 2;
    const speed = 1 + Math.random() * 5;
    m.particles.push({
      x, y,
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed - 1,
      life: 14 + Math.floor(Math.random() * 10),
      maxLife: 24,
      size: 2 + Math.random() * 4,
      color,
    });
  }
}

/** Apply a hit to `defender` from `attacker`'s move. Returns true if it landed. */
function applyHit(m, attacker, defender, move, hitX, hitY) {
  if (defender.state === 'ko') return false;
  const blocking = defender.blocking && defender.onGround &&
    ((defender.facing === 1 && attacker.x < defender.x) || (defender.facing === -1 && attacker.x > defender.x));
  if (blocking) {
    defender.hp = Math.max(1, defender.hp - 1); // chip damage, never a chip KO
    defender.vx = attacker.facing * 1.5;
    defender.meter = Math.min(100, defender.meter + 4);
    spawnSparks(m, hitX, hitY, '#9fd8ff', 6);
    m.hitstop = 2;
    return true;
  }
  defender.hp = Math.max(0, defender.hp - move.damage);
  defender.vx = attacker.facing * move.knockback;
  defender.state = 'hurt';
  defender.stateT = 0;
  defender.meter = Math.min(100, defender.meter + 6);
  attacker.meter = Math.min(100, attacker.meter + move.meter);
  spawnSparks(m, hitX, hitY, '#ffd23e', 12);
  m.hitstop = move.hitstop;
  return true;
}

/** Step one fighter for a frame, given its held inputs. */
export function stepFighter(m, f, other, input) {
  f.stateT++;
  f.animT++;
  const def = f.def;

  if (f.state === 'ko' || f.state === 'win') {
    // A downed or celebrating fighter does nothing but physics.
    f.vx *= 0.8;
    f.x += f.vx;
    f.x = Math.max(ARENA_LEFT, Math.min(ARENA_RIGHT, f.x));
    return;
  }
  if (f.state === 'hurt') {
    // Hitstun: 12–20 frames depending on the move that landed, stored in
    // hurtFrames by the hit applier; fall back to 12 so a hurt fighter can
    // never freeze if a hit ever lands without setting it.
    const stun = f.hurtFrames ?? 12;
    f.vx *= 0.86;
    f.x += f.vx;
    f.x = Math.max(ARENA_LEFT, Math.min(ARENA_RIGHT, f.x));
    if (f.stateT >= stun) { f.state = 'idle'; f.stateT = 0; }
    return;
  }

  const attacking = f.state === 'jab' || f.state === 'kick' || f.state === 'special';
  if (attacking) {
    const move = def.moves[f.state];
    // Launch the special's projectile at the end of its startup.
    if (f.state === 'special' && f.stateT === move.startup && !f.attackHasHit) {
      f.attackHasHit = true;
      launchProjectile(m, f, move);
    }
    if (f.stateT >= moveTotalFrames(move)) { f.state = 'idle'; f.stateT = 0; }
    f.vx *= 0.85;
    f.x += f.vx;
    f.x = Math.max(ARENA_LEFT, Math.min(ARENA_RIGHT, f.x));
    return;
  }

  // --- grounded, actionable ---
  const away = f.facing === 1 ? input.left : input.right;
  const toward = f.facing === 1 ? input.right : input.left;
  f.blocking = away && f.onGround && !input.down;
  if (f.blocking) {
    f.state = 'block';
    f.vx = 0;
  } else if (input.down && f.onGround) {
    f.state = 'crouch';
    f.vx = 0;
  } else if (input.jump && f.onGround) {
    f.vy = def.jumpVel;
    f.onGround = false;
    f.state = 'jump';
    f.vx = (toward ? 1 : 0) * def.walkSpeed * 0.7 - (away ? 1 : 0) * def.walkSpeed * 0.7;
  } else if (toward || away) {
    f.state = 'walk';
    f.vx = (toward ? def.walkSpeed : 0) - (away ? def.walkSpeed : 0);
  } else {
    f.state = 'idle';
    f.vx = 0;
  }

  // Attacks start only from the ground (or as an air jab — kept grounded for clarity).
  if (f.onGround) {
    if (input.special && f.meter >= 50) {
      f.meter -= 50;
      f.state = 'special'; f.stateT = 0; f.attackHasHit = false; f.vx = 0;
    } else if (input.kick) {
      f.state = 'kick'; f.stateT = 0; f.attackHasHit = false; f.vx = 0;
    } else if (input.jab) {
      f.state = 'jab'; f.stateT = 0; f.attackHasHit = false; f.vx = 0;
    }
  }

  // Gravity and floor.
  if (!f.onGround) {
    f.vy += GRAVITY;
    f.y += f.vy;
    if (f.y >= 0) { f.y = 0; f.vy = 0; f.onGround = true; f.state = 'idle'; f.stateT = 0; }
  }
  f.x += f.vx;
  f.x = Math.max(ARENA_LEFT, Math.min(ARENA_RIGHT, f.x));

  // Never pass through the opponent: push apart on body overlap.
  const myBox = bodyBox(f);
  const otherBox = bodyBox(other);
  if (boxesOverlap(myBox, otherBox)) {
    const push = (myBox.x + myBox.w / 2 < otherBox.x + otherBox.w / 2) ? -1 : 1;
    f.x += push * 1.5;
    other.x -= push * 1.5;
    f.x = Math.max(ARENA_LEFT, Math.min(ARENA_RIGHT, f.x));
    other.x = Math.max(ARENA_LEFT, Math.min(ARENA_RIGHT, other.x));
  }
}

/** Fire a special-move projectile from fighter `f`. */
function launchProjectile(m, f, move) {
  const y = move.projectile === 'quake' ? -14 : -110;
  m.projectiles.push({
    x: f.x + f.facing * (f.def.width / 2 + 10),
    y,
    vx: f.facing * (move.projectile === 'quake' ? 6.5 : 9),
    kind: move.projectile,
    owner: f,
    damage: move.damage,
    knockback: move.knockback,
    hitstun: move.hitstun,
    w: move.projectile === 'quake' ? 46 : 26,
    h: move.projectile === 'quake' ? 28 : 18,
  });
}

/** Step projectiles, check their hits, and age particles. */
function stepProjectiles(m) {
  for (const p of m.projectiles) {
    p.x += p.vx;
    const target = p.owner === m.a ? m.b : m.a;
    const box = { x: p.x - p.w / 2, y: p.y - p.h / 2, w: p.w, h: p.h };
    const tb = bodyBox(target);
    // bodyBox is in fighter-local space (feet at 0); shift to screen space.
    const screenTb = { x: tb.x, y: FLOOR_Y + target.y + tb.y, w: tb.w, h: tb.h };
    const screenBox = { x: box.x, y: FLOOR_Y + box.y, w: box.w, h: box.h };
    if (!p.spent && boxesOverlap(screenBox, screenTb) && target.state !== 'ko') {
      p.spent = true;
      const move = { damage: p.damage, knockback: p.knockback, hitstun: p.hitstun, meter: 10, hitstop: 4 };
      applyHit(m, p.owner, target, move, p.x, FLOOR_Y + p.y);
      target.hurtFrames = p.hitstun;
    }
  }
  m.projectiles = m.projectiles.filter((p) => !p.spent && p.x > ARENA_LEFT - 80 && p.x < ARENA_RIGHT + 80);
  for (const pt of m.particles) {
    pt.x += pt.vx; pt.y += pt.vy; pt.vy += 0.15; pt.life--;
  }
  m.particles = m.particles.filter((pt) => pt.life > 0);
}

/** Check melee hits between the two fighters this frame. */
function stepMelee(m) {
  for (const [attacker, defender] of [[m.a, m.b], [m.b, m.a]]) {
    if (!isAttackActive(attacker) || attacker.attackHasHit) continue;
    const hb = attackHitbox(attacker);
    if (!hb) continue;
    const db = bodyBox(defender);
    const screenHb = { x: hb.x, y: FLOOR_Y + attacker.y + hb.y, w: hb.w, h: hb.h };
    const screenDb = { x: db.x, y: FLOOR_Y + defender.y + db.y, w: db.w, h: db.h };
    if (boxesOverlap(screenHb, screenDb)) {
      attacker.attackHasHit = true;
      const move = attacker.def.moves[attacker.state];
      const hitX = attacker.facing === 1 ? screenHb.x + screenHb.w : screenHb.x;
      const hitY = FLOOR_Y + attacker.y - 110;
      if (applyHit(m, attacker, defender, move, hitX, hitY)) {
        defender.hurtFrames = move.hitstun;
      }
    }
  }
}

/** One frame of the match. `inputA` / `inputB` are held-key snapshots. */
export function stepMatch(m, inputA, inputB) {
  m.phaseT++;
  if (m.phase === 'intro') {
    if (m.phaseT === 1) m.announcement = `ROUND ${m.round}`;
    if (m.phaseT === 55) m.announcement = 'FIGHT!';
    if (m.phaseT >= 75) { m.phase = 'fight'; m.phaseT = 0; m.a.state = 'idle'; m.b.state = 'idle'; }
    return;
  }
  if (m.phase === 'roundEnd' || m.phase === 'matchEnd') {
    // Let the winner pose and the loser lie; particles still drift.
    stepProjectiles(m);
    if (m.phase === 'roundEnd' && m.phaseT >= 120) {
      if (m.matchWinner) { m.phase = 'matchEnd'; m.phaseT = 0; }
      else { m.round++; resetRound(m); }
    }
    return;
  }

  // --- fighting ---
  if (m.hitstop > 0) { m.hitstop--; return; } // hitstop freezes everything
  if (m.timer > 0) m.timer--;
  stepFighter(m, m.a, m.b, inputA);
  stepFighter(m, m.b, m.a, inputB);
  stepMelee(m);
  stepProjectiles(m);

  // Face each other while both are actionable.
  for (const [f, other] of [[m.a, m.b], [m.b, m.a]]) {
    if (f.state === 'idle' || f.state === 'walk' || f.state === 'crouch' || f.state === 'block') {
      f.facing = other.x > f.x ? 1 : -1;
    }
  }

  // Round end by KO or by the clock.
  let winner = null;
  if (m.a.hp <= 0 && m.b.hp <= 0) winner = 'draw';
  else if (m.a.hp <= 0) winner = 'b';
  else if (m.b.hp <= 0) winner = 'a';
  else if (m.timer <= 0) {
    m.timeUp = true;
    winner = m.a.hp === m.b.hp ? 'draw' : (m.a.hp > m.b.hp ? 'a' : 'b');
  }
  if (winner) endRound(m, winner);
}

function endRound(m, winner) {
  m.winner = winner;
  m.phase = 'roundEnd';
  m.phaseT = 0;
  m.announcement = m.timeUp ? 'TIME UP!' : 'K.O.!';
  if (winner === 'a' || winner === 'b') {
    const w = winner === 'a' ? m.a : m.b;
    const l = winner === 'a' ? m.b : m.a;
    w.roundsWon++;
    w.state = 'win'; w.stateT = 0;
    l.state = 'ko'; l.stateT = 0;
    if (w.roundsWon >= 2) {
      m.matchWinner = winner;
      m.announcement = `${w.def.name} WINS!`;
    }
  } else {
    m.a.state = 'idle'; m.b.state = 'idle';
  }
}
