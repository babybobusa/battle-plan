/** Short original tones. Nothing is loaded from a file. */

export function createAudio() {
  let ac = null;
  let muted = false;

  function ctx() {
    if (!ac) ac = new AudioContext();
    if (ac.state === "suspended") ac.resume();
    return ac;
  }

  function tone(freq, dur, type, gain, delay = 0) {
    if (muted) return;
    const c = ctx();
    const t0 = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    o.connect(g);
    g.connect(c.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }

  function noise(dur, freq, gain) {
    if (muted) return;
    const c = ctx();
    const n = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, n, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = freq;
    const g = c.createGain();
    g.gain.value = gain;
    src.connect(filter);
    filter.connect(g);
    g.connect(c.destination);
    src.start();
  }

  const bank = {
    ui() {
      tone(620, 0.07, "sine", 0.05);
    },
    send() {
      tone(440, 0.09, "triangle", 0.06);
      tone(660, 0.12, "sine", 0.05, 0.06);
    },
    clash() {
      noise(0.12, 900, 0.18);
    },
    mine() {
      tone(140, 0.16, "square", 0.04);
      noise(0.1, 400, 0.12);
    },
    shot() {
      tone(880, 0.05, "square", 0.03);
    },
    capture() {
      tone(523, 0.12, "sine", 0.06);
      tone(659, 0.12, "sine", 0.06, 0.08);
      tone(784, 0.18, "sine", 0.06, 0.16);
    },
    strike() {
      noise(0.35, 1800, 0.22);
      tone(220, 0.3, "sawtooth", 0.03);
    },
    win() {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.18, "sine", 0.06, i * 0.1));
    },
    lose() {
      [392, 311, 247].forEach((f, i) => tone(f, 0.2, "triangle", 0.05, i * 0.12));
    },
  };

  return {
    unlock() {
      try {
        ctx();
      } catch {
        /* autoplay gate */
      }
    },
    play(name) {
      const fn = bank[name];
      if (!fn) return;
      try {
        fn();
      } catch {
        /* ignore a closed audio device */
      }
    },
    setMuted(v) {
      muted = !!v;
    },
    get muted() {
      return muted;
    },
  };
}
