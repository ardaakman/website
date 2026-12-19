// Sounds, made in the browser with Web Audio: no sound files to load.
// Browsers start audio only after the visitor presses a key or clicks, so nothing plays before that.
// Ambience: waves near water, birdsong in the garden. Effects: steps on grass, leaves, wood and
// sand; jumps, landings, strikes; a sound for each passage; pages, pops, plops and chimes.

// How loud the waves are, 0..1. On the island the sea is everywhere; in the hub the pond gets
// louder as you walk toward it; the other rooms have no water.
export function waveLevel(room, x, pondX) {
  if (room === 'island') return 1;
  if (room !== 'hub') return 0;
  return Math.max(0, Math.min(1, 1 - (pondX - x) / 220));
}

// Each passage has its own sound, played when you go in and again when you come out.
const PASSAGE = { door: 'creak', gate: 'gate', lift: 'clank', moth: 'flap', boat: 'bell', hole: 'dig' };
export function passageSound(kind) {
  return PASSAGE[kind] ?? 'whoosh';
}

// What a step sounds like here: wood on the jetty and the boats, sand on the island shore, grass
// everywhere else. (In the bush the leaves rustle instead; the game plays that itself.)
export function stepSound(room, x, { pondX, shoreX }) {
  if (room === 'hub' && x >= pondX) return 'wood';
  if (room === 'island') return x < shoreX ? 'wood' : 'sand';
  return 'step';
}

// The creatures you talk to each have a voice.
const VOICE = { owl: 'hoot', frog: 'ribbit', snail: 'squeak', hedgehog: 'sniff' };
export function voiceFor(creature) {
  return VOICE[creature] ?? 'talk';
}

export function createAudio({ muted = false } = {}) {
  let ctx = null;
  let master = null;
  let waveGain = null;
  let noise = null;
  let on = !muted;
  let waves = 0;
  let birds = 0;
  let birdTimer = null;
  const played = []; // the last sounds asked for, newest last

  // Brown noise: the low roar under the waves and the hiss of a splash.
  function noiseBuffer() {
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      d[i] = last * 3.5;
    }
    return buf;
  }

  function start() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = on ? 0.5 : 0;
    master.connect(ctx.destination);
    noise = noiseBuffer();

    // Waves: looping noise through a low filter, its volume swelling in and out like surf.
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 520;
    waveGain = ctx.createGain();
    waveGain.gain.value = 0;
    src.connect(lp).connect(waveGain).connect(master);
    src.start();
    swell();
    chirpLater();
  }

  // One wave every 5-7 s: a rise, then a long fall.
  function swell() {
    if (!ctx) return;
    const t = ctx.currentTime;
    const peak = 0.05 + 0.7 * waves;
    const len = 5 + Math.random() * 2;
    waveGain.gain.cancelScheduledValues(t);
    waveGain.gain.setValueAtTime(waveGain.gain.value, t);
    waveGain.gain.linearRampToValueAtTime(peak * 0.25 + 0.0001, t + 0.1);
    waveGain.gain.linearRampToValueAtTime(peak, t + len * 0.35);
    waveGain.gain.linearRampToValueAtTime(peak * 0.25 + 0.0001, t + len);
    // On the beach each wave breaks: a crash of surf at its top.
    if (waves > 0.5) setTimeout(() => play('surf'), len * 350);
    setTimeout(swell, len * 1000);
  }

  // Now and then a bird sings two or three quick notes, in the garden rooms.
  function chirpLater() {
    clearTimeout(birdTimer);
    birdTimer = setTimeout(() => {
      if (birds > 0) {
        const base = 2200 + Math.random() * 1400;
        const n = 2 + Math.floor(Math.random() * 2);
        for (let i = 0; i < n; i++) tone({ f0: base, f1: base * 1.35, dur: 0.07, at: i * 0.11, vol: 0.05 * birds, type: 'sine' });
      }
      chirpLater();
    }, 2500 + Math.random() * 5000);
  }

  function tone({ f0, f1 = f0, dur, at = 0, vol = 0.2, type = 'square' }) {
    if (!ctx || !on || vol <= 0) return;
    const t = ctx.currentTime + at;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function hiss({ dur, freq, type = 'lowpass', vol = 0.3, sweep = null, at = 0 }) {
    if (!ctx || !on || vol <= 0) return;
    const t = ctx.currentTime + at;
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(master);
    src.start(t, Math.random());
    src.stop(t + dur + 0.02);
  }

  const SOUNDS = {
    step: () => hiss({ dur: 0.05, freq: 900, type: 'bandpass', vol: 0.12 }),
    jump: () => tone({ f0: 330, f1: 660, dur: 0.12, vol: 0.06 }),
    land: () => hiss({ dur: 0.09, freq: 300, vol: 0.35 }),
    strike: () => hiss({ dur: 0.12, freq: 2500, type: 'highpass', vol: 0.35, sweep: 700 }),
    hit: () => tone({ f0: 520, f1: 180, dur: 0.1, vol: 0.08 }),
    splash: () => {
      hiss({ dur: 0.5, freq: 1800, vol: 0.6, sweep: 300 });
      for (let i = 0; i < 4; i++) tone({ f0: 500 + Math.random() * 400, f1: 900 + Math.random() * 500, dur: 0.06, at: 0.15 + i * 0.08, vol: 0.05, type: 'sine' });
    },
    chime: () => {
      tone({ f0: 880, dur: 0.5, vol: 0.12, type: 'sine' });
      tone({ f0: 1320, dur: 0.6, at: 0.09, vol: 0.1, type: 'sine' });
    },
    whoosh: () => hiss({ dur: 0.45, freq: 300, type: 'bandpass', vol: 0.4, sweep: 1500 }),
    bell: () => {
      tone({ f0: 1046, dur: 0.9, vol: 0.12, type: 'sine' });
      tone({ f0: 2093, dur: 0.5, vol: 0.04, type: 'sine' });
    },
    // Steps on other ground.
    rustle: () => {
      hiss({ dur: 0.2, freq: 3200, type: 'bandpass', vol: 0.5 });
      hiss({ dur: 0.1, freq: 5200, type: 'highpass', vol: 0.12, at: 0.05 });
    },
    wood: () => {
      tone({ f0: 190, f1: 120, dur: 0.06, vol: 0.12, type: 'triangle' });
      hiss({ dur: 0.04, freq: 1200, type: 'bandpass', vol: 0.08 });
    },
    sand: () => hiss({ dur: 0.08, freq: 2400, type: 'highpass', vol: 0.09 }),
    // Passages.
    creak: () => {
      tone({ f0: 160, f1: 260, dur: 0.35, vol: 0.05, type: 'sawtooth' });
      tone({ f0: 240, f1: 200, dur: 0.2, at: 0.3, vol: 0.04, type: 'sawtooth' });
    },
    gate: () => {
      hiss({ dur: 0.6, freq: 160, vol: 0.5 });
      tone({ f0: 330, f1: 300, dur: 0.25, vol: 0.06, type: 'triangle' });
      tone({ f0: 660, f1: 640, dur: 0.15, at: 0.45, vol: 0.05, type: 'triangle' });
    },
    clank: () => {
      tone({ f0: 1400, f1: 900, dur: 0.12, vol: 0.06, type: 'square' });
      tone({ f0: 90, f1: 70, dur: 0.6, at: 0.05, vol: 0.12, type: 'triangle' });
      tone({ f0: 1300, f1: 800, dur: 0.12, at: 0.55, vol: 0.05, type: 'square' });
    },
    flap: () => {
      for (let i = 0; i < 4; i++) hiss({ dur: 0.12, freq: 420, vol: 0.4, at: i * 0.16 });
    },
    thud: () => {
      tone({ f0: 120, f1: 60, dur: 0.18, vol: 0.2, type: 'sine' });
      hiss({ dur: 0.12, freq: 250, vol: 0.3 });
    },
    // Things you meet.
    pop: () => {
      tone({ f0: 300, f1: 1200, dur: 0.08, vol: 0.12, type: 'sine' });
      for (let i = 0; i < 3; i++) tone({ f0: 1600 + i * 400, dur: 0.12, at: 0.06 + i * 0.05, vol: 0.04, type: 'sine' });
    },
    sprout: () => tone({ f0: 600, f1: 1100, dur: 0.12, vol: 0.04, type: 'sine' }),
    page: () => hiss({ dur: 0.16, freq: 1800, type: 'highpass', vol: 0.18, sweep: 4000 }),
    sit: () => {
      hiss({ dur: 0.1, freq: 400, vol: 0.25 });
      tone({ f0: 210, f1: 180, dur: 0.25, at: 0.08, vol: 0.03, type: 'sawtooth' });
    },
    plop: () => {
      tone({ f0: 300, f1: 900, dur: 0.07, vol: 0.06 * waves, type: 'sine' });
      hiss({ dur: 0.2, freq: 1200, vol: 0.15 * waves, sweep: 400 });
    },
    blip: () => tone({ f0: 660, f1: 990, dur: 0.1, vol: 0.08, type: 'sine' }),
    dig: () => {
      for (let i = 0; i < 3; i++) hiss({ dur: 0.1, freq: 1800, type: 'bandpass', vol: 0.3, at: i * 0.12 });
    },
    // Creature voices.
    talk: () => {
      for (let i = 0; i < 3; i++) tone({ f0: 500 + Math.random() * 300, dur: 0.06, at: i * 0.08, vol: 0.06, type: 'triangle' });
    },
    hoot: () => {
      tone({ f0: 420, f1: 380, dur: 0.22, vol: 0.12, type: 'sine' });
      tone({ f0: 400, f1: 340, dur: 0.32, at: 0.3, vol: 0.12, type: 'sine' });
    },
    ribbit: () => {
      tone({ f0: 160, f1: 220, dur: 0.07, vol: 0.08, type: 'square' });
      tone({ f0: 180, f1: 260, dur: 0.1, at: 0.1, vol: 0.08, type: 'square' });
    },
    squeak: () => {
      tone({ f0: 1400, f1: 1900, dur: 0.08, vol: 0.05, type: 'sine' });
      tone({ f0: 1700, f1: 2200, dur: 0.06, at: 0.11, vol: 0.04, type: 'sine' });
    },
    // A wolf's bark: a short rough drop in pitch.
    woof: () => {
      tone({ f0: 360, f1: 190, dur: 0.14, vol: 0.12, type: 'sawtooth' });
      hiss({ dur: 0.08, freq: 900, type: 'bandpass', vol: 0.2 });
    },
    // A wave breaking on the sand: a bright crash, then the long wash of foam.
    surf: () => {
      hiss({ dur: 0.9, freq: 2400, type: 'bandpass', vol: 0.3 * waves, sweep: 900 });
      hiss({ dur: 2.4, freq: 1400, type: 'lowpass', vol: 0.35 * waves, sweep: 300, at: 0.15 });
    },
    sniff: () => {
      for (let i = 0; i < 3; i++) hiss({ dur: 0.05, freq: 2600, type: 'bandpass', vol: 0.25, at: i * 0.09 });
      tone({ f0: 900, f1: 1300, dur: 0.06, at: 0.3, vol: 0.04, type: 'sine' });
    },
  };

  function play(name) {
    played.push(name);
    if (played.length > 40) played.shift();
    SOUNDS[name]?.();
  }

  return {
    start,
    play,
    names: Object.keys(SOUNDS),
    played,
    // Called every frame: how loud the waves and the birds should be here.
    ambience({ waves: w, birds: b }) { waves = w; birds = b; },
    setOn(v) {
      on = v;
      if (master) master.gain.setTargetAtTime(on ? 0.5 : 0, ctx.currentTime, 0.05);
    },
    get on() { return on; },
    get running() { return !!ctx && ctx.state === 'running'; },
    get waves() { return waves; },
  };
}
