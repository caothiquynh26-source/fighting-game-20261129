// ai.js — the CPU opponent. A simple readable brain: it re-decides every few
// frames, walks into range, attacks when close, blocks when the player winds
// up, and spends meter on its special when it has some. It is deliberately
// beatable — it hesitates, it sometimes walks into a jab — so a human can learn
// the match-up and win.

/** Fresh AI state for one fighter. */
export function createAI() {
  return {
    decisionT: 0, // frames until the next decision
    plan: 'approach', // approach | attack | block | retreat | jumpin | special
    planT: 0, // frames spent on the current plan
    reactionDelay: 6, // frames of hesitation after the player starts a move
  };
}

/**
 * Decide the CPU's held inputs for this frame.
 * `me` is the CPU fighter, `foe` the human fighter. Returns an input object
 * shaped like the keyboard one: {left, right, jump, down, jab, kick, special}.
 */
export function aiInput(ai, me, foe) {
  const input = { left: false, right: false, jump: false, down: false, jab: false, kick: false, special: false };
  if (me.state === 'ko' || me.state === 'win' || me.state === 'hurt' || me.state === 'intro') return input;

  const dist = Math.abs(foe.x - me.x);
  const towardMe = foe.x > me.x ? 'right' : 'left';
  const awayFromMe = foe.x > me.x ? 'left' : 'right';
  const foeAttacking = foe.state === 'jab' || foe.state === 'kick' || foe.state === 'special';
  const foeWindingUp = foeAttacking && foe.stateT < (foe.def.moves[foe.state]?.startup ?? 99);

  ai.decisionT--;
  ai.planT++;
  if (ai.decisionT <= 0) {
    ai.decisionT = 10 + Math.floor(Math.random() * 8);
    const roll = Math.random();
    if (foeWindingUp && dist < 220 && roll < 0.45) ai.plan = 'block';
    else if (me.meter >= 50 && dist < 420 && roll < 0.3) ai.plan = 'special';
    else if (dist > 260 && roll < 0.25) ai.plan = 'jumpin';
    else if (dist > 130) ai.plan = 'approach';
    else if (roll < 0.55) ai.plan = 'attack';
    else if (roll < 0.7) ai.plan = 'retreat';
    else ai.plan = 'approach';
    ai.planT = 0;
  }

  // A plan only lasts a short while; stale plans fall back to approaching.
  if (ai.planT > 45) ai.plan = 'approach';

  switch (ai.plan) {
    case 'approach':
      input[towardMe] = true;
      if (dist < 130) ai.plan = 'attack';
      break;
    case 'jumpin':
      input[towardMe] = true;
      input.jump = true;
      if (dist < 170) { ai.plan = 'attack'; }
      break;
    case 'attack': {
      // In range: pick a move. Kick at mid range, jab up close.
      if (me.onGround && !foeAttacking) {
        if (dist > 90 && dist < 150) input.kick = true;
        else if (dist <= 90) input.jab = true;
        else input[towardMe] = true;
      }
      break;
    }
    case 'block':
      // Hold away from the opponent: that is how blocking works here.
      input[awayFromMe] = true;
      break;
    case 'retreat':
      input[awayFromMe] = true;
      break;
    case 'special':
      if (me.meter >= 50 && me.onGround) input.special = true;
      else ai.plan = 'approach';
      break;
  }
  return input;
}
