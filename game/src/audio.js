// Sound, synthesized live with WebAudio — no audio files. Everything is guarded: in a
// tab with no user gesture yet the context stays suspended, and a shot scene (which
// never gestures) simply stays silent.

let context = null;

function audio() {
  if (context) return context;
  try {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    context = new Ctor();
  } catch {
    return null;
  }
  return context;
}

function tone(freq, seconds, type, gainValue, when) {
  const ctx = audio();
  if (!ctx || ctx.state !== 'running') return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(gainValue, ctx.currentTime + when);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + when + seconds);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime + when);
    osc.stop(ctx.currentTime + when + seconds);
  } catch {
    // Sound is garnish: never let it break the game.
  }
}

/** Unlock audio on the first gesture; call from a key or pointer handler. */
export function unlockAudio() {
  const ctx = audio();
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

/** The scan's answer: a rising two-note chime. */
export function playDiscovery() {
  tone(523.25, 0.22, 'sine', 0.12, 0);
  tone(783.99, 0.34, 'sine', 0.12, 0.12);
}

/** A short blip when a scan starts. */
export function playScanStart() {
  tone(880, 0.12, 'triangle', 0.08, 0);
}

/** A dull thud on an asteroid hit. */
export function playHit() {
  tone(110, 0.18, 'sawtooth', 0.1, 0);
}

/** The mission-end chord: major for a completed survey, minor for a loss. */
export function playEnd(won) {
  const notes = won ? [523.25, 659.25, 783.99] : [392, 311.13, 233.08];
  notes.forEach((freq, i) => tone(freq, 0.4, 'sine', 0.1, i * 0.14));
}
