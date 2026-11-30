// audio.js — all sound is synthesised with WebAudio: no audio files, no
// network. Punch thuds, whooshes, blocks, bells and a quiet bass pulse.
// Created lazily on the first user gesture (browsers block audio before it).

let ctx = null;
let muted = false;
let musicTimer = null;

export function ensureAudio() {
  if (!ctx) {
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      ctx = null;
    }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type, vol, slideTo) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, vol, filterFreq) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFreq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(t0);
}

/** A punch landing: low thump + noise crack. */
export function playHit() {
  tone(160, 0.12, 'sine', 0.5, 55);
  noiseBurst(0.08, 0.35, 900);
}

/** A blocked hit: short metallic ping. */
export function playBlock() {
  tone(1180, 0.07, 'square', 0.12, 900);
  tone(1760, 0.05, 'square', 0.08);
}

/** An attack whiffing through air. */
export function playWhoosh() {
  noiseBurst(0.14, 0.18, 2400);
}

/** A special move firing. */
export function playSpecial() {
  tone(220, 0.3, 'sawtooth', 0.25, 880);
  noiseBurst(0.2, 0.2, 3200);
}

/** The round bell. */
export function playBell() {
  tone(880, 0.5, 'sine', 0.3);
  tone(1320, 0.4, 'sine', 0.15);
}

/** The KO boom. */
export function playKO() {
  tone(90, 0.7, 'sine', 0.6, 30);
  noiseBurst(0.5, 0.4, 500);
}

export function playClick() {
  tone(660, 0.06, 'square', 0.12);
}

/** A quiet two-note bass pulse under the fight; stops on the title screen. */
export function startMusic() {
  if (!ctx || musicTimer) return;
  let beat = 0;
  musicTimer = setInterval(() => {
    if (muted || !ctx) return;
    beat++;
    tone(beat % 2 === 0 ? 55 : 82.4, 0.22, 'triangle', 0.1);
    if (beat % 4 === 0) tone(110, 0.1, 'sine', 0.06);
  }, 300);
}

export function stopMusic() {
  if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
}
