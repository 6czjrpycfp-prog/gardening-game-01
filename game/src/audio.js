// Synthesized sounds, no audio files: a tiny WebAudio kit. Created on the first user gesture
// (browsers block audio before one); every call before that is a no-op.
export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx !== null) return ctx;
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  /** A short oscillator blip that slides from `from` Hz to `to` Hz. */
  function tone(from, to, seconds, type, volume, delay = 0) {
    const ac = ensure();
    if (ac === null || muted) return;
    const t0 = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + seconds);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    osc.connect(gain).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  /** Filtered noise burst (water splash, weed rustle). */
  function noise(seconds, volume, frequency, delay = 0) {
    const ac = ensure();
    if (ac === null || muted) return;
    const t0 = ac.currentTime + delay;
    const length = Math.max(1, Math.floor(ac.sampleRate * seconds));
    const buffer = ac.createBuffer(1, length, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ac.createBufferSource();
    source.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    source.connect(filter).connect(gain).connect(ac.destination);
    source.start(t0);
  }

  return {
    /** Call from any click/key handler so audio is allowed from then on. */
    unlock() { ensure(); },
    get muted() { return muted; },
    toggleMute() { muted = !muted; return muted; },
    plant() { tone(520, 780, 0.09, 'sine', 0.16); tone(780, 1040, 0.08, 'sine', 0.1, 0.05); },
    water() { noise(0.28, 0.22, 1400); tone(300, 180, 0.2, 'sine', 0.05); },
    harvest(combo) {
      const base = 660 + Math.min(combo, 5) * 60;
      tone(base, base, 0.09, 'triangle', 0.18);
      tone(base * 1.25, base * 1.25, 0.09, 'triangle', 0.16, 0.07);
      tone(base * 1.5, base * 1.5, 0.14, 'triangle', 0.16, 0.14);
    },
    shoo() { tone(900, 300, 0.16, 'square', 0.1); },
    weed() { noise(0.18, 0.16, 700); },
    buy() { tone(880, 880, 0.06, 'sine', 0.14); tone(1320, 1320, 0.08, 'sine', 0.12, 0.06); },
    error() { tone(180, 120, 0.16, 'square', 0.1); },
    click() { tone(700, 700, 0.04, 'sine', 0.08); },
    pest() { tone(1200, 500, 0.25, 'sawtooth', 0.06); },
    sprout() { tone(440, 880, 0.18, 'sine', 0.1); },
    dayEnd(good) {
      if (good) { [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.16, 'triangle', 0.16, i * 0.1)); }
      else { [392, 330, 262].forEach((f, i) => tone(f, f, 0.2, 'triangle', 0.14, i * 0.12)); }
    },
    win() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, f, 0.22, 'triangle', 0.16, i * 0.11)); },
  };
}
