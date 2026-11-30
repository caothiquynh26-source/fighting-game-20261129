// fighters.js — the two fighters of Ember Clash: their looks, stats and moves.
// Kestrel is a quick crimson bird-warrior; Boulder is a slow, heavy stone golem.
// Every number here is a design choice: reach, damage, startup and recovery are
// what make the match-up learnable — Kestrel wins up close with speed, Boulder
// wins at mid range with reach and raw damage.

export const FIGHTER_DEFS = {
  kestrel: {
    id: 'kestrel',
    name: 'KESTREL',
    title: 'The Crimson Gale',
    color: '#e8442e', // crimson body
    accent: '#ffb347', // amber crest and wing tips
    dark: '#7a1d12',
    walkSpeed: 4.4,
    jumpVel: -13.5,
    width: 74,
    height: 168,
    hp: 100,
    moves: {
      // jab: fast, short, safe. Startup 4f, active 3f, recovery 6f.
      jab: { startup: 4, active: 3, recovery: 6, range: 78, damage: 5, knockback: 2.5, hitstun: 12, meter: 8, hitstop: 3 },
      // kick: longer reach, more damage, slower to recover.
      kick: { startup: 8, active: 4, recovery: 13, range: 118, damage: 9, knockback: 5, hitstun: 17, meter: 12, hitstop: 4 },
      // special: Feather Dart — a fast projectile. Costs 50 meter.
      special: { startup: 10, active: 2, recovery: 16, range: 0, damage: 8, knockback: 4, hitstun: 15, meter: 0, cost: 50, hitstop: 4, projectile: 'dart' },
    },
  },
  boulder: {
    id: 'boulder',
    name: 'BOULDER',
    title: 'The Living Mountain',
    color: '#8a7f72', // stone grey-brown
    accent: '#ff7a1a', // lava cracks
    dark: '#3d3630',
    walkSpeed: 3.0,
    jumpVel: -12.0,
    width: 96,
    height: 182,
    hp: 100,
    moves: {
      jab: { startup: 6, active: 3, recovery: 9, range: 88, damage: 6, knockback: 3.5, hitstun: 13, meter: 8, hitstop: 3 },
      kick: { startup: 10, active: 5, recovery: 16, range: 138, damage: 11, knockback: 7, hitstun: 19, meter: 12, hitstop: 5 },
      // special: Quake Slam — a shockwave that runs along the ground. Costs 50 meter.
      special: { startup: 14, active: 2, recovery: 20, range: 0, damage: 12, knockback: 8, hitstun: 20, meter: 0, cost: 50, hitstop: 5, projectile: 'quake' },
    },
  },
};

/** A fresh fighter instance: position, health, meter, current move state. */
export function createFighter(defId, x, facing) {
  const def = FIGHTER_DEFS[defId];
  return {
    def,
    x,
    y: 0, // feet offset above the floor (0 = standing on it)
    vx: 0,
    vy: 0,
    facing, // 1 = faces right, -1 = faces left
    hp: def.hp,
    meter: 0,
    roundsWon: 0,
    state: 'idle', // idle | walk | jump | crouch | block | jab | kick | special | hurt | ko | win | intro
    stateT: 0, // frames spent in the current state
    attackHasHit: false,
    blocking: false,
    onGround: true,
    animT: 0, // free-running animation clock (walk bob, idle sway)
  };
}

/** Total frames a move lasts: startup + active + recovery. */
export function moveTotalFrames(move) {
  return move.startup + move.active + move.recovery;
}

/** Is the fighter in the active (hitting) part of an attack right now? */
export function isAttackActive(f) {
  if (f.state !== 'jab' && f.state !== 'kick' && f.state !== 'special') return false;
  const move = f.def.moves[f.state];
  const t = f.stateT;
  return t >= move.startup && t < move.startup + move.active;
}

/** The attack hitbox in world space while the move is active, or null. */
export function attackHitbox(f) {
  if (!isAttackActive(f)) return null;
  const move = f.def.moves[f.state];
  if (move.projectile) return null; // projectiles carry their own hitboxes
  const reach = move.range;
  const front = f.x + f.facing * (f.def.width / 2);
  const x0 = f.facing === 1 ? front : front - reach;
  // y is measured up from the feet (negative): the strike covers the torso.
  const top = f.state === 'kick' ? -152 : -142;
  return { x: x0, y: top, w: reach, h: 84 };
}

/** Body hurtbox in world space (feet at y=0, up is negative in screen space). */
export function bodyBox(f) {
  const crouch = f.state === 'crouch' || f.state === 'block';
  const h = crouch ? f.def.height * 0.72 : f.def.height;
  return { x: f.x - f.def.width / 2, y: -h, w: f.def.width, h };
}
