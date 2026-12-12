// WebAudio synth: every sound is generated, no audio files. A low drone hums under the
// labyrinth, footsteps tick, keys chime, wardens growl when the hunt begins.

export function makeAudioSynth() {
  let ctx = null, drone = null, muted = false;
  function ensureContext() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
    return ctx;
  }
  function tone(freq, seconds, type, gain, slideTo) {
    if (muted || !ensureContext()) return;
    const osc = ctx.createOscillator(), amp = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + seconds);
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
    osc.connect(amp).connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + seconds);
  }
  return {
    unlock() { ensureContext(); },
    toggleMute() { muted = !muted; return muted; },
    isMuted() { return muted; },
    startDrone() {
      if (muted || drone || !ensureContext()) return;
      drone = ctx.createOscillator();
      const amp = ctx.createGain();
      drone.type = 'sine'; drone.frequency.value = 55;
      amp.gain.value = 0.018;
      drone.connect(amp).connect(ctx.destination);
      drone.start();
    },
    step() { tone(180 + Math.random() * 40, 0.05, 'triangle', 0.012); },
    shard(combo) { tone(660 + combo * 60, 0.14, 'sine', 0.05, 990 + combo * 60); },
    key() { tone(880, 0.18, 'sine', 0.06); setTimeout(() => tone(1320, 0.24, 'sine', 0.06), 110); },
    doorOpen() { tone(196, 0.5, 'sawtooth', 0.04, 392); },
    trap() { tone(140, 0.2, 'square', 0.05, 70); },
    hunt() { tone(98, 0.45, 'sawtooth', 0.05, 65); },
    caught() { tone(320, 0.6, 'sawtooth', 0.07, 55); },
    flare() { tone(1200, 0.3, 'sine', 0.05, 2400); },
    levelClear() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.28, 'sine', 0.055), i * 130)); },
    gameOver() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.06), i * 220)); },
  };
}
