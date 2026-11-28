/* ═══════════════════════════════════════
   StudyHub — Ambient Soundscape Mixer
   100% Web Audio API Synthesis (Zero Audio Files)
   ═══════════════════════════════════════ */

const Ambient = (() => {
  let audioCtx = null;
  let masterGain = null;
  const sounds = {};

  const SOUND_DEFS = [
    { id: 'brown',    name: 'Brown Noise',  icon: '🟤' },
    { id: 'pink',     name: 'Pink Noise',   icon: '🩷' },
    { id: 'white',    name: 'White Noise',  icon: '⚪' },
    { id: 'rain',     name: 'Rain',         icon: '🌧️' },
    { id: 'thunder',  name: 'Thunderstorm', icon: '⛈️' },
    { id: 'forest',   name: 'Forest Birds', icon: '🌳' },
    { id: 'fire',     name: 'Fireplace',    icon: '🔥' },
    { id: 'ocean',    name: 'Ocean Waves',  icon: '🌊' },
    { id: 'wind',     name: 'Wind Breeze',  icon: '💨' },
    { id: 'cafe',     name: 'Café Murmur',  icon: '☕' },
    { id: 'crickets', name: 'Night Field',  icon: '🦗' },
    { id: 'alpha',    name: 'Focus Drone',  icon: '🎧' },
  ];

  const PRESETS = {
    study:   { brown: 65, rain: 35 },
    cozy:    { fire: 65, rain: 35 },
    nature:  { forest: 55, wind: 30, ocean: 25 },
    night:   { crickets: 45, brown: 40, alpha: 20 },
    silence: {},
  };

  function init() {
    renderSoundGrid();
    initPresets();
    initMasterVolume();
  }

  function getAudioCtx() {
    if (!audioCtx) {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AudioCtor();
      masterGain = audioCtx.createGain();
      masterGain.gain.value = (document.getElementById('master-volume').value || 70) / 100;
      masterGain.connect(audioCtx.destination);
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  }

  function renderSoundGrid() {
    const grid = document.getElementById('sound-grid');
    grid.innerHTML = SOUND_DEFS.map(s => `
      <div class="sound-item" data-sound="${s.id}">
        <button class="sound-toggle" data-sound="${s.id}" title="Toggle ${s.name}" type="button">${s.icon}</button>
        <span class="sound-name">${s.name}</span>
        <input type="range" min="0" max="100" value="50" data-sound="${s.id}" aria-label="${s.name} volume">
      </div>
    `).join('');

    grid.querySelectorAll('.sound-toggle').forEach(btn => {
      btn.addEventListener('click', () => toggleSound(btn.dataset.sound));
    });

    grid.querySelectorAll('input[type="range"]').forEach(slider => {
      slider.addEventListener('input', () => {
        const id = slider.dataset.sound;
        if (sounds[id] && sounds[id].gain) {
          sounds[id].gain.gain.value = slider.value / 100;
        }
      });
    });
  }

  function initPresets() {
    document.querySelectorAll('.sound-preset-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const preset = PRESETS[btn.dataset.preset] || {};
        Object.keys(sounds).forEach(id => stopSound(id));

        for (const [id, vol] of Object.entries(preset)) {
          const slider = document.querySelector(`.sound-item[data-sound="${id}"] input[type="range"]`);
          if (slider) slider.value = vol;
          startSound(id, vol / 100);
        }

        document.querySelectorAll('.sound-preset-btn').forEach(b => b.classList.remove('on'));
        if (Object.keys(preset).length > 0) btn.classList.add('on');
      });
    });
  }

  function initMasterVolume() {
    const slider = document.getElementById('master-volume');
    const valEl = document.getElementById('master-volume-val');
    slider.addEventListener('input', e => {
      valEl.textContent = e.target.value + '%';
      if (masterGain) masterGain.gain.value = e.target.value / 100;
    });
  }

  function toggleSound(id) {
    if (sounds[id] && sounds[id].playing) {
      stopSound(id);
    } else {
      const slider = document.querySelector(`.sound-item[data-sound="${id}"] input[type="range"]`);
      startSound(id, slider ? slider.value / 100 : 0.5);
    }
  }

  function startSound(id, volume) {
    try {
      const ctx = getAudioCtx();
      if (sounds[id] && sounds[id].playing) stopSound(id);

      const gainNode = ctx.createGain();
      gainNode.gain.value = volume;
      gainNode.connect(masterGain);

      let nodes = [];
      switch (id) {
        case 'brown':    nodes = createLoopingNoise(ctx, 'brown', gainNode); break;
        case 'white':    nodes = createLoopingNoise(ctx, 'white', gainNode); break;
        case 'pink':     nodes = createLoopingNoise(ctx, 'pink', gainNode); break;
        case 'rain':     nodes = createRain(ctx, gainNode); break;
        case 'thunder':  nodes = createThunder(ctx, gainNode); break;
        case 'forest':   nodes = createForest(ctx, gainNode); break;
        case 'fire':     nodes = createFire(ctx, gainNode); break;
        case 'ocean':    nodes = createOcean(ctx, gainNode); break;
        case 'wind':     nodes = createWind(ctx, gainNode); break;
        case 'cafe':     nodes = createCafe(ctx, gainNode); break;
        case 'crickets': nodes = createCrickets(ctx, gainNode); break;
        case 'alpha':    nodes = createAlphaDrone(ctx, gainNode); break;
        default: return;
      }

      sounds[id] = { gain: gainNode, nodes, playing: true };
      document.querySelector(`.sound-item[data-sound="${id}"]`)?.classList.add('playing');
    } catch (e) {
      console.warn('Ambient audio error:', e);
    }
  }

  function stopSound(id) {
    if (!sounds[id]) return;
    const s = sounds[id];
    s.playing = false;
    if (s.nodes) {
      s.nodes.forEach(n => { try { n.stop ? n.stop() : n.disconnect(); } catch {} });
    }
    try { s.gain.disconnect(); } catch {}
    delete sounds[id];
    document.querySelector(`.sound-item[data-sound="${id}"]`)?.classList.remove('playing');
  }

  function createNoiseBuffer(ctx, type) {
    const size = ctx.sampleRate * 4;
    const buffer = ctx.createBuffer(1, size, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    if (type === 'white') {
      for (let i = 0; i < size; i++) data[i] = (Math.random() * 2 - 1) * 0.45;
    } else if (type === 'brown') {
      let last = 0;
      for (let i = 0; i < size; i++) {
        const w = Math.random() * 2 - 1;
        data[i] = (last + 0.02 * w) / 1.02;
        last = data[i];
        data[i] *= 3.4;
      }
    } else if (type === 'pink') {
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < size; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179;
        b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.96900 * b2 + w * 0.1538520;
        b3 = 0.86650 * b3 + w * 0.3104856;
        b4 = 0.55000 * b4 + w * 0.5329522;
        b5 = -0.7616 * b5 - w * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
        b6 = w * 0.115926;
      }
    }
    return buffer;
  }

  function createLoopingNoise(ctx, type, dest) {
    const src = ctx.createBufferSource();
    src.buffer = createNoiseBuffer(ctx, type);
    src.loop = true;
    src.connect(dest);
    src.start();
    return [src];
  }

  function createRain(ctx, dest) {
    const src = ctx.createBufferSource();
    src.buffer = createNoiseBuffer(ctx, 'pink');
    src.loop = true;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 350;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 6500;
    src.connect(hp).connect(lp).connect(dest);
    src.start();
    return [src];
  }

  function createThunder(ctx, dest) {
    const rainNodes = createRain(ctx, dest);
    const rumbleInterval = setInterval(() => {
      if (!sounds.thunder || !sounds.thunder.playing) { clearInterval(rumbleInterval); return; }
      const osc = ctx.createOscillator();
      const noise = ctx.createBufferSource();
      noise.buffer = createNoiseBuffer(ctx, 'brown');
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 140;
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = 38 + Math.random() * 20;
      g.gain.setValueAtTime(0.01, ctx.currentTime);
      g.gain.linearRampToValueAtTime(0.65, ctx.currentTime + 0.3);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 3.5);
      osc.connect(g).connect(dest);
      noise.connect(lp).connect(g);
      osc.start();
      noise.start();
      osc.stop(ctx.currentTime + 3.6);
      noise.stop(ctx.currentTime + 3.6);
    }, 6500 + Math.random() * 8000);
    return [...rainNodes, { stop: () => clearInterval(rumbleInterval) }];
  }

  function createForest(ctx, dest) {
    const src = ctx.createBufferSource();
    src.buffer = createNoiseBuffer(ctx, 'pink');
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 950;
    const windGain = ctx.createGain();
    windGain.gain.value = 0.35;
    src.connect(lp).connect(windGain).connect(dest);
    src.start();

    const birdInterval = setInterval(() => {
      if (!sounds.forest || !sounds.forest.playing) { clearInterval(birdInterval); return; }
      const chirps = 1 + Math.floor(Math.random() * 3);
      for (let c = 0; c < chirps; c++) {
        setTimeout(() => {
          if (!sounds.forest || !sounds.forest.playing) return;
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          const base = 2200 + Math.random() * 2400;
          osc.frequency.setValueAtTime(base, ctx.currentTime);
          osc.frequency.exponentialRampToValueAtTime(base * 1.28, ctx.currentTime + 0.06);
          osc.frequency.exponentialRampToValueAtTime(base * 0.85, ctx.currentTime + 0.14);
          g.gain.setValueAtTime(0.07, ctx.currentTime);
          g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.16);
          osc.connect(g).connect(dest);
          osc.start();
          osc.stop(ctx.currentTime + 0.17);
        }, c * 180);
      }
    }, 1800 + Math.random() * 2800);

    return [src, { stop: () => clearInterval(birdInterval) }];
  }

  function createFire(ctx, dest) {
    const src = ctx.createBufferSource();
    src.buffer = createNoiseBuffer(ctx, 'brown');
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 500;
    bp.Q.value = 0.8;
    const baseGain = ctx.createGain();
    baseGain.gain.value = 0.55;
    src.connect(bp).connect(baseGain).connect(dest);
    src.start();

    const crackleInterval = setInterval(() => {
      if (!sounds.fire || !sounds.fire.playing) { clearInterval(crackleInterval); return; }
      const bursts = 1 + Math.floor(Math.random() * 3);
      for (let j = 0; j < bursts; j++) {
        setTimeout(() => {
          if (!sounds.fire || !sounds.fire.playing) return;
          const popBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.025), ctx.sampleRate);
          const d = popBuf.getChannelData(0);
          for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (d.length * 0.14));
          const popSrc = ctx.createBufferSource();
          popSrc.buffer = popBuf;
          const hp = ctx.createBiquadFilter();
          hp.type = 'highpass';
          hp.frequency.value = 1200;
          const g = ctx.createGain();
          g.gain.value = 0.18 + Math.random() * 0.25;
          popSrc.connect(hp).connect(g).connect(dest);
          popSrc.start();
        }, j * (40 + Math.random() * 90));
      }
    }, 220 + Math.random() * 360);

    return [src, { stop: () => clearInterval(crackleInterval) }];
  }

  function createOcean(ctx, dest) {
    const src = ctx.createBufferSource();
    src.buffer = createNoiseBuffer(ctx, 'brown');
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 550;
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.value = 0.12;
    lfoGain.gain.value = 320;
    lfo.connect(lfoGain).connect(lp.frequency);
    const vol = ctx.createGain();
    vol.gain.value = 0.7;
    src.connect(lp).connect(vol).connect(dest);
    src.start();
    lfo.start();
    return [src, lfo];
  }

  function createWind(ctx, dest) {
    const src = ctx.createBufferSource();
    src.buffer = createNoiseBuffer(ctx, 'pink');
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 420;
    bp.Q.value = 1.6;
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.value = 0.08;
    lfoGain.gain.value = 180;
    lfo.connect(lfoGain).connect(bp.frequency);
    const vol = ctx.createGain();
    vol.gain.value = 0.55;
    src.connect(bp).connect(vol).connect(dest);
    src.start();
    lfo.start();
    return [src, lfo];
  }

  function createCafe(ctx, dest) {
    const src = ctx.createBufferSource();
    src.buffer = createNoiseBuffer(ctx, 'pink');
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 850;
    bp.Q.value = 0.45;
    const vol = ctx.createGain();
    vol.gain.value = 0.35;
    src.connect(bp).connect(vol).connect(dest);
    src.start();
    return [src];
  }

  function createCrickets(ctx, dest) {
    const nightAir = createLoopingNoise(ctx, 'brown', dest);
    const interval = setInterval(() => {
      if (!sounds.crickets || !sounds.crickets.playing) { clearInterval(interval); return; }
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 4100 + Math.random() * 250;
      g.gain.setValueAtTime(0.03, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
      osc.connect(g).connect(dest);
      osc.start();
      osc.stop(ctx.currentTime + 0.13);
    }, 350 + Math.random() * 500);
    return [...nightAir, { stop: () => clearInterval(interval) }];
  }

  function createAlphaDrone(ctx, dest) {
    const o1 = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    const g = ctx.createGain();
    o1.type = 'sine';
    o2.type = 'sine';
    o1.frequency.value = 110;
    o2.frequency.value = 120;
    g.gain.value = 0.14;
    o1.connect(g).connect(dest);
    o2.connect(g);
    o1.start();
    o2.start();
    return [o1, o2];
  }

  return { init, isPlaying: id => Boolean(sounds[id]?.playing) };
})();
