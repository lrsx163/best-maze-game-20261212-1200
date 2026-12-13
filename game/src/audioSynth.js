// Every sound is synthesised with WebAudio: no audio files, no network.

export function makeAudioSynth() {
  let context = null;
  let muted = false;

  function ensureContext() {
    if (!context) {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (AudioCtor) context = new AudioCtor();
    }
    if (context && context.state === 'suspended') context.resume();
    return context;
  }

  function tone(freq, seconds, type = 'sine', gain = 0.08, slideTo = null, delay = 0) {
    if (muted) return;
    const ctx = ensureContext();
    if (!ctx) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
    amp.gain.setValueAtTime(gain, start);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(amp).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  }

  return {
    unlock: ensureContext,
    toggleMute() { muted = !muted; return muted; },
    isMuted: () => muted,
    step: () => tone(180, 0.05, 'triangle', 0.015),
    shard: () => { tone(880, 0.12, 'sine', 0.07); tone(1320, 0.16, 'sine', 0.06, null, 0.06); },
    key: () => [660, 880, 1100].forEach((f, i) => tone(f, 0.18, 'triangle', 0.09, null, i * 0.09)),
    alarm: () => tone(520, 0.35, 'sawtooth', 0.05, 760),
    flare: () => tone(300, 0.4, 'sine', 0.1, 1400),
    portal: () => tone(900, 0.45, 'sine', 0.08, 240),
    bell: () => [1568, 2093, 1568].forEach((f, i) => tone(f, 0.5, 'sine', 0.07, null, i * 0.22)),
    hurt: () => tone(220, 0.4, 'sawtooth', 0.09, 90),
    locked: () => tone(160, 0.18, 'square', 0.05),
    open: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.3, 'triangle', 0.09, null, i * 0.11)),
    win: () => [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.45, 'triangle', 0.1, null, i * 0.14)),
    lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.09, null, i * 0.16)),
  };
}
