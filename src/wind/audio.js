// 风屿组曲 — 4/4, G major. Each row gives bass, inner voices and colour notes.
// A phrase is eight measures. Lead parts use [beat, MIDI key, ...] pairs.
const chords = {
  G: [43,50,55,59,62,69], F: [42,50,57,62,66,69],
  E: [40,47,55,59,62,66], B: [35,47,54,57,62,66],
  C: [36,48,55,59,62,64], H: [35,50,55,59,62,67],
  A: [33,48,55,57,60,64], D: [38,45,54,57,62,66],
  S: [38,45,55,57,62,64], O: [36,50,54,57,62,66],
  L: [38,47,55,59,62,64], T: [43,50,55,59,62,64]
};
const phrases = [
  // A small ascending call, then the answer across the water
  ['GECD BECS', 76,
    [0,71,1.5,74,2,76,3.5,74], [0,71,2.5,69,3,67],
    [0,64,1.5,67,2,71,3,69], [0,66,2.5,62,3,64,3.5,66],
    [0,69,1.5,71,2,74], [.5,71,1,67,2.5,64],
    [0,62,1,64,1.5,67,3,69], [0,67,1.5,66,3,62]],
  ['GFEB CHAD', 78,
    [0,71,1.5,74,2,76,3,79], [0,78,2,74,3.5,69],
    [0,71,1.5,67,2,71,3,74], [0,69,2,66,3,62],
    [0,64,1,67,1.5,71,3,72], [0,71,1.5,67,2,62],
    [0,60,1,64,1.5,67,2.5,69,3,71], [0,69,2.5,66,3.5,62]],
  // Arpeggios, with the upper line resting
  ['COBE ADGT', 80,
    [2.5,76,3,79], [.5,78,2,74], [], [1.5,71,2,74,3,76],
    [0,72,2.5,71,3,69], [0,66,2,62,3.5,64], [0,67], []],
  ['ELCD BEAS', 72,
    [0,59,1.5,62,2,64,3.5,67], [0,66,2.5,64,3,62],
    [0,60,1,62,1.5,64,2.5,67], [0,69,2,66,3.5,62],
    [0,59,1.5,62,2,66,3,69], [0,67,1.5,64,3,59],
    [0,60,1,64,2.5,67,3,71], [0,69,1.5,67,2.5,66]],
  // Crest and reprise
  ['GFEB CHAD', 80,
    [0,74,.5,76,1.5,79,3,81], [0,78,1.5,74,3,69],
    [0,71,.5,74,1.5,76,3,79], [0,78,2,74,3,71],
    [0,72,1.5,76,2,79,3,76], [0,74,2,71,3,67],
    [0,69,1,71,1.5,72,2.5,76], [0,74,2,69,3,66]],
  ['GFED CHAD', 76,
    [0,71,1.5,74,2,76,3.5,74], [0,69,2,66,3,62],
    [0,64,1.5,67,2,71,3,74], [0,69,2.5,66,3,69],
    [0,67,1,64,2.5,62,3,60], [0,59,1.5,62,2,67],
    [0,64,1.5,67,2,71,3,72], [0,69,1.5,66,3,62]],
  ['COBE ADGT', 72,
    [0,64,1,67,1.5,71,3,72], [0,69,2.5,66,3,62],
    [0,59,1.5,62,2,66], [0,67,1.5,64,3,59],
    [0,60,1.5,64,2,67,3,71], [0,69,2.5,66,3.5,64],
    [0,67,2,71,3,69], [0,67]],
  // Let the wind, birds and surf through
  ['CEGS CAGD', 68,
    [], [2,71,3,74], [0,67], [], [2,64,3,67], [0,69], [], []]
];

const tau = 2 * Math.PI;
const hz = n => 440 * 2 ** ((n - 69) / 12);
const clamp = x => Math.max(0, Math.min(1, x));
const random = (a, b) => a + (b - a) * Math.random();

// Generate short instrument samples once. Notes reuse these buffers at different
// playback rates so live polyphony doesn't require dozens of FM oscillators.
function instruments(ctx) {
  function sample(root, length, render) {
    const rate = 24000;
    const omega = tau * hz(root);
    const buf = ctx.createBuffer(1, Math.ceil(length * rate), rate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      const t = i / rate;
      data[i] = render(t, omega * t) * clamp((length - t) * 12);
    }
    return {buf, root};
  }
  const {sin, exp} = Math;
  const keys = sample(60, 6, (t, p) =>
    (1-exp(-250*t)) * exp(-.79*t) *
    (.63*sin(p + .3*exp(-4*t)*sin(2*p)) + .18*sin(.9986*p)
      + .12*exp(-1.3*t)*sin(2.004*p) + .055*exp(-2.7*t)*sin(3.009*p)));
  const harp = sample(59, 3, (t, p) =>
    (1-exp(-630*t)) * exp(-1.95*t) *
    (.62*sin(p) + .23*exp(-1.1*t)*sin(2.002*p)
      + .12*exp(-3.3*t)*sin(3.004*p) + .07*exp(-4.4*t)*sin(5.014*p)));
  const bell = sample(76, 4.5, (t, p) =>
    (1-exp(-390*t)) * exp(-1.23*t) *
    (.61*sin(p) + .22*sin(1.004*p) + .12*exp(-3*t)*sin(2.757*p)
      + .05*exp(-5*t)*sin(4.082*p)));
  return {keys, harp, bell};
}

export function createAudio() {
  let ctx, master, music, fx, air, bank, strings, voice, noise;
  let muted = false, paused = false, hidden = false, ready = false;
  let night = 0, bar = 0, nextBar = 0, nextBird = 0, nextMix = 0;
  let wind, tide, breeze, jet, hum, step = 0, streak = 0;
  const last = Object.create(null);
  const active = () => ready && !muted && !hidden && !paused;
  function gain(out, value) {
    const node = ctx.createGain();
    node.gain.value = value;
    node.connect(out);
    return node;
  }
  function filter(out, type, freq, q) {
    const node = ctx.createBiquadFilter();
    node.type = type;
    node.frequency.value = freq;
    node.Q.value = q;
    node.connect(out);
    return node;
  }
  function pan(out, pos) {
    if (!pos || !ctx.createStereoPanner) return out;
    const node = ctx.createStereoPanner();
    node.pan.value = pos;
    node.connect(out);
    return node;
  }
  function noiseBuffer(seconds, channels, room = false) {
    const rate = ctx.sampleRate;
    const buf = ctx.createBuffer(channels, Math.ceil(rate * seconds), rate);
    for (let c = 0; c < channels; c++) {
      const data = buf.getChannelData(c);
      let smooth = 0;
      for (let i = 0; i < data.length; i++) {
        const t = i / rate;
        const value = random(-1, 1);
        if (!room) data[i] = value;
        else {
          smooth = .52 * smooth + .48 * value;
          if (t > .022) data[i] = smooth * .035 * Math.exp(-3.6*t) * Math.sqrt(48000 / rate);
        }
      }
    }
    return buf;
  }
  function noiseLoop(pos, freq, q) {
    const volume = gain(pan(air, pos), 0);
    const band = filter(volume, 'bandpass', freq, q);
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    src.connect(band);
    src.start(0, random(0, noise.duration));
    return {freq:band.frequency, vol:volume.gain};
  }
  function initialize() {
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -14;
    limit.knee.value = 9;
    limit.ratio.value = 9;
    limit.attack.value = .005;
    limit.release.value = .16;
    // Leave room for the compressor's automatic makeup gain on stacked effects.
    limit.connect(gain(ctx.destination, .82));
    master = gain(limit, 0);
    const mix = filter(master, 'highpass', 34, .63);
    music = gain(mix, .88);
    fx = gain(mix, .91);
    air = gain(mix, 1);
    const room = ctx.createConvolver();
    room.normalize = false;
    room.buffer = noiseBuffer(1.75, 2, true);
    room.connect(filter(mix, 'lowpass', 4900, .5));
    music.connect(gain(room, .27));
    fx.connect(gain(room, .17));
    bank = instruments(ctx);
    function wave(partials) {
      return ctx.createPeriodicWave(new Float32Array(partials.length), new Float32Array(partials));
    }
    strings = wave([0,1,.32,.16,.11,.055,.04,.02,.009]);
    voice = wave([0,1,.8,.52,.23,.16,.12,.09,.06,.04,.03]);
    noise = noiseBuffer(4.7, 1);
    wind = noiseLoop(-.46, 320, 1.4);
    breeze = noiseLoop(.56, 790, 1.1);
    tide = noiseLoop(.24, 1400, .6);
    jet = noiseLoop(0, 900, 1.1);
    const motor = ctx.createOscillator();
    const volume = gain(air, 0);
    motor.connect(volume);
    motor.frequency.value = 83;
    motor.start();
    hum = {vol:volume.gain, freq:motor.frequency};
    nextBird = ctx.currentTime + 3.6;
    nextBar = ctx.currentTime + .09;
    ready = true;
  }
  function fade() {
    if (!ready) return;
    const now = ctx.currentTime;
    master.gain.setTargetAtTime(active() ? .97 : 0, now, active() ? .075 : .018);
    if (active()) {
      nextBird = Math.max(nextBird, now + 1.7);
      nextMix = now;
    }
  }
  function visibility() {
    hidden = document.hidden;
    fade();
  }
  function unlock() {
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Audio) return;
    if (!ctx) {
      try {
        ctx = new Audio({latencyHint:'interactive'});
        initialize();
        if (typeof document !== 'undefined') {
          document.addEventListener('visibilitychange', visibility);
          visibility();
        } else fade();
      } catch (e) {
        ctx?.close().catch(() => {});
        ctx = null;
        console.warn('音频初始化失败', e);
        return;
      }
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  }
  function mute(value) {
    muted = !!value;
    fade();
  }
  function dispose() {
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', visibility);
    ready = false;
    ctx?.close().catch(() => {});
    ctx = null;
  }

  // Every one-shot has a finite stop time, including long reverberant tails.
  function envelope(out, t, volume, attack, hold, release, pos = 0) {
    const node = gain(pan(out, pos), 0);
    const a = node.gain;
    a.setValueAtTime(0, t);
    a.linearRampToValueAtTime(volume, t + attack);
    a.setValueAtTime(volume, t + attack + hold);
    a.exponentialRampToValueAtTime(.00001, t + attack + hold + release);
    return node;
  }
  function note(instrument, key, t, vol, sustain, pos = 0, out = music) {
    const src = ctx.createBufferSource();
    src.buffer = instrument.buf;
    src.playbackRate.value = 2 ** ((key - instrument.root) / 12);
    src.connect(envelope(out, t, vol, .002, sustain, .55, pos));
    src.start(t);
    src.stop(t + sustain + .57);
  }
  function tone(t, from, to, vol, length, type = 'sine', pos = 0, attack = .008) {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + length);
    osc.connect(envelope(fx, t, vol, attack, .01, length, pos));
    osc.start(t);
    osc.stop(t + attack + length + .03);
  }
  function rustle(t, freq, end, vol, length, q = .85, pos = 0, attack = .006) {
    const src = ctx.createBufferSource();
    const band = filter(envelope(fx, t, vol, attack, .012, length, pos), 'bandpass', freq, q);
    band.frequency.setValueAtTime(freq, t);
    band.frequency.exponentialRampToValueAtTime(end, t + length);
    src.buffer = noise;
    src.connect(band);
    src.start(t, random(0, 2), attack + .03 + length);
  }
  function bow(t, key, vol, duration, pos) {
    const osc = ctx.createOscillator();
    osc.setPeriodicWave(strings);
    osc.frequency.value = hz(key);
    const cents = random(-5, 5);
    osc.detune.setValueAtTime(cents, t);
    osc.detune.linearRampToValueAtTime(-cents, t + duration);
    const node = gain(pan(music, pos), 0);
    node.gain.setValueAtTime(0, t);
    node.gain.linearRampToValueAtTime(vol, t + .68);
    node.gain.linearRampToValueAtTime(vol * .8, t + duration - .48);
    node.gain.linearRampToValueAtTime(0, t + duration + .34);
    osc.connect(node);
    osc.start(t);
    osc.stop(t + duration + .35);
  }

  function measure(t) {
    const section = Math.floor(bar / 8) % phrases.length;
    const i = bar % 8;
    const [path, bpm, ...leads] = phrases[section];
    const chord = chords[path.replace(' ', '')[i]];
    const beat = 60 / (bpm - 5 * night - (i === 7 ? 2 : 0));
    const quiet = section === 7;
    const swell = [1,.93,.78,.84,1.06,.94,.87,.55][section];
    const {keys, harp, bell} = bank;
    const flow = section === 2 || section === 4 || (section === 1 && i > 3);
    const cadence = i === 7 || (i === 3 && section !== 4);
    const lead = leads[i];
    const dusk = night > .58;
    if (quiet && (i === 3 || i === 7)) return beat * 4;
    note(keys, chord[0], t, .126*swell, beat * 3.5, -.08);
    if (flow && !cadence) note(keys, chord[0]+12, t+2*beat, .066*swell, beat*1.7, -.11);
    for (let j = 0; j < 3; j++) {
      const offset = j * .032 + .018;
      note(keys, chord[1+j], t+offset, (.062-j*.006)*swell, beat*2.6, -.28+j*.17);
      if (!quiet && (section > 0 || i > 3 || dusk))
        bow(t+offset, chord[2+j] - (j === 0 ? 12 : 0),
          (.021 + .009*night)*swell, beat*4, (j-1)*.54);
    }
    if (!quiet) {
      const figure = flow ? [2,3,4,5,3,4,2] : (i % 2 ? [3,4,0,2,5] : [2,0,4,3,0,2]);
      figure.forEach((part, j) => {
        if (!part || (cadence && j > 3)) return;
        const delay = (.5 + j*.5)*beat + random(-.011, .015);
        const instrument = dusk && part === 5 ? bell : harp;
        note(instrument, chord[part], t + delay, (.048-.013*night)*swell*random(.8,1.1),
          beat*.95, .32-j*.04);
      });
    }
    for (let j = 0; j < lead.length; j += 2) {
      const on = lead[j], key = lead[j+1];
      const duration = ((lead[j+2] ?? 4.18) - on) * beat;
      const when = t + beat*on + random(.008, .024);
      const v = (on % 1 ? .132 : .157) * swell;
      note(keys, key, when, v * (1-.33*night), duration, .065);
      if (dusk || (section === 4 && on % 1 === 0) || (section === 2 && j === 0))
        note(bell, key + (section === 3 ? 12 : 0), when+.015,
          .039 + .033*night, duration+.35, -.22);
      if (section === 4 && j === 0) note(harp, key-12, when, .062, duration, .38);
    }
    return beat * 4;
  }

  function birds(t) {
    const pos = random(-.83,.83);
    if (night > .65) {
      for (let i = 0; i < 5; i++) {
        tone(t + i*.095, 3940, 4300, .005, .09, 'sine', pos, .02);
      }
      return;
    }
    const pitch = random(1530, 2310);
    for (let i = 0; i < (pitch < 1970 ? 3 : 2); i++) {
      const start = t + i*.21;
      const p = pitch * random(.91, 1.08);
      const bird = ctx.createOscillator();
      bird.frequency.setValueAtTime(p, start);
      bird.frequency.exponentialRampToValueAtTime(p*1.37, start+.056);
      bird.frequency.exponentialRampToValueAtTime(p*.93, start+.115);
      bird.connect(envelope(air, start, .011*(1-night), .03, .038, .09, pos));
      bird.start(start);
      bird.stop(start+.17);
    }
  }
  function meow(t) {
    const osc = ctx.createOscillator();
    osc.setPeriodicWave(voice);
    const pitch = random(.93,1.06);
    osc.frequency.setValueAtTime(409*pitch, t);
    osc.frequency.exponentialRampToValueAtTime(704*pitch, t+.103);
    osc.frequency.exponentialRampToValueAtTime(596*pitch, t+.25);
    osc.frequency.exponentialRampToValueAtTime(370*pitch, t+.44);
    const env = envelope(fx, t, .12, .053, .188, .41, .16);
    const mouth = filter(env, 'bandpass', 1170, 1.35);
    mouth.frequency.setValueAtTime(1170, t);
    mouth.frequency.linearRampToValueAtTime(1680, t+.12);
    mouth.frequency.linearRampToValueAtTime(680, t+.425);
    osc.connect(mouth);
    osc.start(t);
    osc.stop(t+.67);
    const purr = ctx.createOscillator();
    const trem = ctx.createOscillator();
    const depth = gain(envelope(fx, t+.34, .046, .21, .46, .48, .16), .55);
    const mod = gain(depth.gain, .4);
    trem.frequency.value = 24;
    trem.connect(mod);
    purr.type = 'triangle';
    purr.frequency.value = 103;
    purr.connect(depth);
    for (const source of [purr,trem]) {
      source.start(t+.34);
      source.stop(t+1.51);
    }
  }
  function play(name) {
    if (!active()) return;
    const t = ctx.currentTime + .006;
    const gap = t - (last[name] ?? -100);
    if (gap < (name === 'pet' ? .8 : name === 'click' ? .032 : .072)) return;
    last[name] = t;
    const {keys, harp, bell} = bank;
    function run(inst, notes, spacing, volume, sustain = .72, delay = 0) {
      notes.forEach((key, i) => note(inst, key, t+delay+i*spacing, volume, sustain, i % 2 ? .16 : -.16, fx));
    }
    switch (name) {
      case 'jump':
        tone(t, 260, 980, .079, .32, 'triangle', 0, .029);
        rustle(t, 570, 3300, .14, .29);
        break;
      case 'land':
        tone(t, 146, 48, .17, .31);
        rustle(t, 540, 170, .32, .25);
        rustle(t+.033, 2460, 700, .11, .19);
        break;
      case 'boost':
        tone(t, 86, 368, .108, .64, 'triangle', 0, .083);
        rustle(t, 196, 3500, .32, .73, .65, -.17, .14);
        rustle(t+.11, 1350, 360, .23, .68, 1.2, .26, .07);
        break;
      case 'scan':
        tone(t, 587, 1174, .066, .41, 'sine', -.12, .068);
        run(bell, [86,86,86], .31, .048, .26, .11);
        rustle(t, 400, 3500, .145, 1.05, 2.9, .35, .18);
        break;
      case 'ring':
      case 'collect': {
        const rise = [0,2,4,7,9,12];
        streak = gap < 2.4 ? (streak + 1) % rise.length : 0;
        const k = 67 + rise[streak];
        run(bell, [k,k+7], .085, .121, .85);
        run(harp, [k-12], 0, .08);
        if (name === 'ring') rustle(t, 1850, 320, .175, .54, .94, .2, .053);
        break;
      }
      case 'activate':
        run(keys, [43,55,62,71], .052, .122, 1.7);
        run(bell, [67,71,74,81], .13, .094, 1.5, .18);
        rustle(t, 220, 2260, .16, 1.2, 1.9, -.23, .29);
        break;
      case 'teleport':
        rustle(t, 350, 4420, .262, .78, .91, -.37, .29);
        rustle(t+.32, 1710, 230, .18, .88, 1.1, .35, .12);
        tone(t, 155, 1240, .086, .62, 'sine', 0, .26);
        run(bell, [74,79,83,86], .057, .081, 1, .41);
        break;
      case 'finish':
        run(keys, [48,55,64,67], .046, .102, .72);
        run(bell, [72,76,79,81,78,74], .146, .092, .59);
        run(keys, [43,50,59,62,67], .026, .116, 2, .922);
        run(bell, [79,83,86,91], .152, .073, 1.6, .922);
        break;
      case 'pet': meow(t); break;
      case 'click':
        tone(t, 848, 435, .059, .071);
        rustle(t, 2260, 600, .093, .055);
        break;
      case 'place':
        tone(t, 217, 105, .116, .17, 'triangle');
        rustle(t, 1860, 340, .18, .16);
        run(harp, [62,67], .063, .097, .32);
        break;
      case 'wave':
        tone(t, 544, 803, .085, .24, 'sine', -.14, .066);
        tone(t+.13, 770, 473, .073, .33, 'sine', .14, .043);
        break;
      case 'shutter':
        for (const delay of [0,.085]) {
          rustle(t+delay, 3700, 910, .25, .099);
          tone(t+delay, 633, 173, .116, .097, 'triangle');
        }
        break;
        case 'bell0':
        case 'bell1':
        case 'bell2': {
          const notes=[[62,69,74,78,81],[67,71,76,79,83],[59,66,69,74,78]][Number(name.at(-1))];
          run(bell,notes,.24,.103,2.42);
          run(harp,notes.slice().reverse(),.346,.065,2.6,.74);
          break;
        }
        case 'chime':
        run(bell, [74,81], .16, .091, 1.45);
        break;
      case 'open':
      case 'close':
        run(harp, name === 'open' ? [62,69] : [69,62], .055, .103, .26);
        rustle(t, 1200, 360, .086, .145);
        break;
    }
  }

  function update(state = {}) {
    if (state.paused != null && paused !== !!state.paused) {
      paused = !!state.paused;
      fade();
    }
    if (!active()) return;
    const {dt = 0, speed = 0, flying = false, grounded = true, sea = 0} = state;
    night = clamp(state.night ?? night);
    const now = ctx.currentTime;
    if (now + .36 >= nextBar) {
      // Avoid a burst of missed notes after a tab sleeps.
      const onset = Math.max(now + .025, nextBar);
      nextBar = onset + measure(onset);
      bar++;
    }
    if (now > nextBird) {
      if (!flying || speed < 12) birds(now+.03);
      nextBird = now + random(7.4, 18);
    }
    if (grounded && !flying && speed > .12) {
      const prev = Math.floor(step);
      step += Math.min(dt,.14) * Math.min(4.8, 1.55+speed*.39);
      if (Math.floor(step) !== prev && now - (last.land ?? -1) > .15 && now - (last.step ?? -1) > .08) {
        last.step = now;
        const pos = prev % 2 ? -.16 : .16;
        const strength = .48 + .52 * clamp(speed/6);
        tone(now, random(140,164), 65, .067*strength, .152, 'sine', pos);
        rustle(now, random(570,850), 170, .166*strength, .123, .93, pos);
        rustle(now+.026, random(2150,2640), 840, .045*strength, .083, .75, pos);
      }
    }
    if (now < nextMix) return;
    nextMix = now + .076;
    const motion = clamp(speed / 32);
    const windiness = .5 + .34*Math.sin(now*.52) + .16*Math.sin(now*1.41);
    const swell = (.5 + .5*Math.cos(now*.89 + .34*Math.sin(now*.36))) ** 2;
    const surf = clamp(sea);
    const smooth = (param, value, tau = .2) => param.setTargetAtTime(value, now, tau);
    smooth(wind.vol, .043 + .044*windiness + .036*motion);
    smooth(wind.freq, 270 + 134*windiness + 257*motion);
    smooth(breeze.vol, .021 + .012*(1-windiness) + .011*motion);
    smooth(tide.vol, (.009 + .062*surf) * (.33 + .67*swell));
    smooth(tide.freq, 720 + 716*swell);
    smooth(jet.vol, flying ? .035 + .077*motion : 0, .095);
    smooth(jet.freq, 496 + 948*motion, .13);
    smooth(hum.vol, flying ? .026 + .013*motion : 0, .12);
    smooth(hum.freq, 83 + 49*motion + 1.62*Math.sin(now*7.7), .15);
  }
  return {unlock, mute, update, play, dispose};
}
