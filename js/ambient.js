/* ═══════════════════════════════════════
   StudyHub — Ambient Soundscape & Custom Music Mixer
   All 12 sounds synthesized via Web Audio API + Custom Audio File Player (IndexedDB)
   ═══════════════════════════════════════ */

const Ambient = (() => {
  let audioCtx = null;
  let masterGain = null;
  const sounds = {};

  // Custom Audio Player state
  const DB_NAME = 'studyhub_audio_db';
  const STORE_NAME = 'custom_track';
  let customAudioEl = null;
  let customMediaNode = null;
  let customGainNode = null;
  let customObjectUrl = null;
  let customPlaying = false;
  let customLoop = true;

  // YouTube IFrame Player state
  let ytPlayer = null;
  let ytApiLoading = false;
  let ytApiReady = false;
  let ytLoop = true;
  let ytPlaying = false;
  let ytPendingTarget = null;

  const SOUND_DEFS = [
    { id: 'brown',    name: 'Brown Noise',  icon: '🟤' },
    { id: 'pink',     name: 'Pink Noise',   icon: '🩷' },
    { id: 'white',    name: 'White Noise',  icon: '⚪' },
    { id: 'rain',     name: 'Rain',         icon: '🌧️' },
    { id: 'thunder',  name: 'Lightning',    icon: '⚡' },
    { id: 'forest',   name: 'Forest Birds', icon: '🌳' },
    { id: 'fire',     name: 'Fireplace',    icon: '🔥' },
    { id: 'ocean',    name: 'Ocean Waves',  icon: '🌊' },
    { id: 'wind',     name: 'Wind Breeze',  icon: '💨' },
    { id: 'cafe',     name: 'Café Murmur',  icon: '☕' },
    { id: 'crickets', name: 'Night Field',  icon: '🦗' },
    { id: 'alpha',    name: 'Focus Drone',  icon: '🎧' },
  ];

  const PRESETS = {
    study:   { brown: 60, rain: 45 },
    cozy:    { fire: 65, rain: 40 },
    nature:  { forest: 55, wind: 35, ocean: 30 },
    storm:   { thunder: 75, rain: 40 },
    night:   { crickets: 50, brown: 40, alpha: 25 },
    silence: {},
  };

  function init() {
    renderSoundGrid();
    initPresets();
    initMasterVolume();
    initCustomPlayer();
    initYouTubePlayer();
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
        <div class="sound-top" data-toggle-sound="${s.id}">
          <button class="sound-toggle" data-sound="${s.id}" title="Toggle ${s.name}" type="button">${s.icon}</button>
          <span class="sound-name">${s.name}</span>
          <span class="sound-vol-pct" data-pct="${s.id}">55%</span>
        </div>
        <input type="range" min="0" max="100" value="55" data-sound="${s.id}" aria-label="${s.name} volume">
      </div>
    `).join('');

    grid.querySelectorAll('[data-toggle-sound]').forEach(el => {
      el.addEventListener('click', () => toggleSound(el.dataset.toggleSound));
    });

    grid.querySelectorAll('input[type="range"]').forEach(slider => {
      slider.addEventListener('input', () => {
        const id = slider.dataset.sound;
        const pctEl = grid.querySelector(`[data-pct="${id}"]`);
        if (pctEl) pctEl.textContent = slider.value + '%';
        if (sounds[id] && sounds[id].gain) {
          sounds[id].gain.gain.value = slider.value / 100;
        }
      });
    });
  }

  function initPresets() {
    document.querySelectorAll('.sound-preset-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.preset;
        if (key === 'custom') {
          if (!customAudioEl || !customAudioEl.src) {
            document.getElementById('custom-music-file').click();
          } else {
            toggleCustomPlay();
          }
          return;
        }

        const preset = PRESETS[key] || {};
        Object.keys(sounds).forEach(id => stopSound(id));
        if (key === 'silence') {
          if (customPlaying) pauseCustomPlay();
          if (ytPlayer && ytPlaying) {
            try { ytPlayer.pauseVideo(); } catch {}
          }
        }

        for (const [id, vol] of Object.entries(preset)) {
          const slider = document.querySelector(`.sound-item[data-sound="${id}"] input[type="range"]`);
          const pctEl = document.querySelector(`[data-pct="${id}"]`);
          if (slider) slider.value = vol;
          if (pctEl) pctEl.textContent = vol + '%';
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
      const v = e.target.value / 100;
      if (masterGain) masterGain.gain.value = v;
      if (customAudioEl && !customMediaNode) {
        const cVol = (document.getElementById('custom-volume').value || 80) / 100;
        customAudioEl.volume = v * cVol;
      }
      syncYouTubeVolume();
    });
  }

  // ════════ CUSTOM AUDIO FILE PLAYER ════════
  function initCustomPlayer() {
    const fileInput = document.getElementById('custom-music-file');
    const chooseBtn = document.getElementById('custom-music-choose');
    const playBtn = document.getElementById('custom-music-play');
    const loopBtn = document.getElementById('custom-music-loop');
    const seekEl = document.getElementById('custom-seek');
    const volEl = document.getElementById('custom-volume');

    customAudioEl = new Audio();
    customAudioEl.loop = customLoop;
    customAudioEl.preload = 'metadata';

    chooseBtn.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', e => {
      const file = e.target.files[0];
      if (!file) return;
      loadCustomTrack(file, file.name, true);
      saveTrackToIDB(file, file.name);
      fileInput.value = '';
    });

    playBtn.addEventListener('click', toggleCustomPlay);

    loopBtn.addEventListener('click', () => {
      customLoop = !customLoop;
      customAudioEl.loop = customLoop;
      loopBtn.classList.toggle('on', customLoop);
    });

    volEl.addEventListener('input', () => {
      const v = volEl.value / 100;
      if (customGainNode) customGainNode.gain.value = v;
      else if (customAudioEl) customAudioEl.volume = v * ((document.getElementById('master-volume').value || 70) / 100);
    });

    seekEl.addEventListener('input', () => {
      if (customAudioEl && customAudioEl.duration) {
        customAudioEl.currentTime = (seekEl.value / 100) * customAudioEl.duration;
      }
    });

    customAudioEl.addEventListener('loadedmetadata', () => {
      document.getElementById('custom-time-dur').textContent = fmtSec(customAudioEl.duration);
    });

    customAudioEl.addEventListener('timeupdate', () => {
      if (!customAudioEl.duration) return;
      document.getElementById('custom-time-cur').textContent = fmtSec(customAudioEl.currentTime);
      document.getElementById('custom-seek').value = String((customAudioEl.currentTime / customAudioEl.duration) * 100);
    });

    customAudioEl.addEventListener('ended', () => {
      if (!customLoop) {
        customPlaying = false;
        updateCustomUI();
      }
    });

    restoreTrackFromIDB();
  }

  function loadCustomTrack(blob, name, autoPlay) {
    if (customObjectUrl) URL.revokeObjectURL(customObjectUrl);
    customObjectUrl = URL.createObjectURL(blob);
    customAudioEl.src = customObjectUrl;
    document.getElementById('custom-track-name').textContent = name;
    document.getElementById('custom-music-play').disabled = false;
    document.getElementById('custom-player-controls').style.display = 'flex';
    if (autoPlay) playCustomTrack();
  }

  function connectCustomToAudioCtx() {
    if (customMediaNode || !customAudioEl) return;
    try {
      const ctx = getAudioCtx();
      customMediaNode = ctx.createMediaElementSource(customAudioEl);
      customGainNode = ctx.createGain();
      customGainNode.gain.value = (document.getElementById('custom-volume').value || 80) / 100;
      customMediaNode.connect(customGainNode).connect(masterGain);
    } catch (e) {
      console.warn('Direct audio element playback fallback:', e);
    }
  }

  function toggleCustomPlay() {
    customPlaying ? pauseCustomPlay() : playCustomTrack();
  }

  function playCustomTrack() {
    if (!customAudioEl || !customAudioEl.src) return;
    connectCustomToAudioCtx();
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
    customAudioEl.play().then(() => {
      customPlaying = true;
      updateCustomUI();
    }).catch(e => {
      console.warn('Playback prevented:', e);
    });
  }

  function pauseCustomPlay() {
    if (!customAudioEl) return;
    customAudioEl.pause();
    customPlaying = false;
    updateCustomUI();
  }

  function updateCustomUI() {
    const playBtn = document.getElementById('custom-music-play');
    const box = document.getElementById('custom-player-box');
    const presetBtn = document.getElementById('custom-music-preset-btn');
    if (playBtn) playBtn.textContent = customPlaying ? '⏸ Pause' : '▶ Play';
    if (box) box.classList.toggle('active', customPlaying);
    if (presetBtn) presetBtn.classList.toggle('on', customPlaying);
  }

  function fmtSec(sec) {
    if (!sec || !Number.isFinite(sec)) return '00:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function openAudioDB() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) return reject(new Error('No IndexedDB'));
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE_NAME)) {
          req.result.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function saveTrackToIDB(file, name) {
    try {
      const db = await openAudioDB();
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put({ blob: file, name }, 'current');
    } catch {}
  }

  async function restoreTrackFromIDB() {
    try {
      const db = await openAudioDB();
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get('current');
      req.onsuccess = () => {
        const res = req.result;
        if (res && res.blob && res.name) {
          loadCustomTrack(res.blob, res.name, false);
        }
      };
    } catch {}
  }

  // ════════ SYNTHESIZED AMBIENT SOUNDS ════════
  function toggleSound(id) {
    if (sounds[id] && sounds[id].playing) {
      stopSound(id);
    } else {
      const slider = document.querySelector(`.sound-item[data-sound="${id}"] input[type="range"]`);
      startSound(id, slider ? slider.value / 100 : 0.55);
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
        case 'brown':    nodes = createBrownNoise(ctx, gainNode); break;
        case 'white':    nodes = createWhiteNoise(ctx, gainNode); break;
        case 'pink':     nodes = createPinkNoise(ctx, gainNode); break;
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
      s.nodes.forEach(n => {
        try {
          if (typeof n.stop === 'function') n.stop();
          else if (typeof n.disconnect === 'function') n.disconnect();
        } catch {}
      });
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
      for (let i = 0; i < size; i++) data[i] = (Math.random() * 2 - 1) * 0.32;
    } else if (type === 'brown') {
      let last = 0;
      for (let i = 0; i < size; i++) {
        const w = Math.random() * 2 - 1;
        data[i] = (last + 0.02 * w) / 1.02;
        last = data[i];
        data[i] *= 2.6;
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
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.24;
        b6 = w * 0.115926;
      }
    }
    return buffer;
  }

  function createBrownNoise(ctx, dest) {
    const src = ctx.createBufferSource();
    src.buffer = createNoiseBuffer(ctx, 'brown');
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 650;
    src.connect(lp).connect(dest);
    src.start();
    return [src];
  }

  function createWhiteNoise(ctx, dest) {
    const src = ctx.createBufferSource();
    src.buffer = createNoiseBuffer(ctx, 'white');
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 8500;
    src.connect(lp).connect(dest);
    src.start();
    return [src];
  }

  function createPinkNoise(ctx, dest) {
    const src = ctx.createBufferSource();
    src.buffer = createNoiseBuffer(ctx, 'pink');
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
    hp.frequency.value = 420;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 6800;
    const boost = ctx.createGain();
    boost.gain.value = 1.25;
    src.connect(hp).connect(lp).connect(boost).connect(dest);
    src.start();
    return [src];
  }

  function triggerLightningStrike(ctx, dest) {
    const now = ctx.currentTime;
    const isClose = Math.random() > 0.35;

    // 1. Sharp electrical lightning crack / snap (only prominent on closer strikes)
    const crackDur = isClose ? 0.18 : 0.1;
    const crackBuf = createNoiseBuffer(ctx, 'white');
    const crackSrc = ctx.createBufferSource();
    crackSrc.buffer = crackBuf;

    const crackBp = ctx.createBiquadFilter();
    crackBp.type = 'bandpass';
    crackBp.frequency.setValueAtTime(isClose ? 2400 : 1500, now);
    crackBp.Q.value = 0.75;

    const crackGain = ctx.createGain();
    crackGain.gain.setValueAtTime(0.01, now);
    crackGain.gain.linearRampToValueAtTime(isClose ? 1.4 : 0.55, now + 0.008);
    crackGain.gain.exponentialRampToValueAtTime(0.001, now + crackDur);

    crackSrc.connect(crackBp).connect(crackGain).connect(dest);
    crackSrc.start(now);
    crackSrc.stop(now + crackDur + 0.02);

    // 2. Main thunder boom + rolling echoes (pure lightning/thunder, zero continuous rain)
    const layers = [
      { delay: 0.03, dur: 2.4, startFreq: 680, endFreq: 115, peak: 1.35 },
      { delay: 0.45, dur: 2.6, startFreq: 380, endFreq: 95,  peak: 0.85 },
      { delay: 1.15, dur: 2.8, startFreq: 240, endFreq: 75,  peak: 0.55 },
    ];

    layers.forEach(layer => {
      const t0 = now + layer.delay;
      const buf = createNoiseBuffer(ctx, 'brown');
      const src = ctx.createBufferSource();
      src.buffer = buf;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(layer.startFreq, t0);
      lp.frequency.exponentialRampToValueAtTime(layer.endFreq, t0 + layer.dur);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.005, t0);
      g.gain.linearRampToValueAtTime(layer.peak, t0 + 0.07);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + layer.dur);

      src.connect(lp).connect(g).connect(dest);
      src.start(t0);
      src.stop(t0 + layer.dur + 0.05);
    });

    // 3. Low-mid punch audible on laptop & phone speakers
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(120 + Math.random() * 25, now + 0.02);
    osc.frequency.exponentialRampToValueAtTime(58, now + 1.6);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.01, now + 0.02);
    og.gain.linearRampToValueAtTime(0.45, now + 0.08);
    og.gain.exponentialRampToValueAtTime(0.001, now + 1.7);
    osc.connect(og).connect(dest);
    osc.start(now + 0.02);
    osc.stop(now + 1.75);
  }

  function createThunder(ctx, dest) {
    // Pure lightning & rolling thunder (no rain loop — mix Rain separately or use Storm preset)
    const firstTimeout = setTimeout(() => {
      if (sounds.thunder && sounds.thunder.playing) triggerLightningStrike(ctx, dest);
    }, 80);

    const rumbleInterval = setInterval(() => {
      if (!sounds.thunder || !sounds.thunder.playing) { clearInterval(rumbleInterval); return; }
      triggerLightningStrike(ctx, dest);
    }, 4000 + Math.random() * 3500);

    return [
      { stop: () => { clearTimeout(firstTimeout); clearInterval(rumbleInterval); } },
    ];
  }

  function createForest(ctx, dest) {
    const src = ctx.createBufferSource();
    src.buffer = createNoiseBuffer(ctx, 'pink');
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 900;
    const windGain = ctx.createGain();
    windGain.gain.value = 0.45;
    src.connect(lp).connect(windGain).connect(dest);
    src.start();

    const chirp = () => {
      if (!sounds.forest || !sounds.forest.playing) return;
      const count = 1 + Math.floor(Math.random() * 3);
      for (let c = 0; c < count; c++) {
        setTimeout(() => {
          if (!sounds.forest || !sounds.forest.playing) return;
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          const base = 2200 + Math.random() * 2100;
          osc.frequency.setValueAtTime(base, ctx.currentTime);
          osc.frequency.exponentialRampToValueAtTime(base * 1.28, ctx.currentTime + 0.06);
          osc.frequency.exponentialRampToValueAtTime(base * 0.85, ctx.currentTime + 0.14);
          g.gain.setValueAtTime(0.09, ctx.currentTime);
          g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.16);
          osc.connect(g).connect(dest);
          osc.start();
          osc.stop(ctx.currentTime + 0.17);
        }, c * 175);
      }
    };

    const firstChirp = setTimeout(chirp, 300);
    const birdInterval = setInterval(chirp, 2200 + Math.random() * 2400);
    return [src, { stop: () => { clearTimeout(firstChirp); clearInterval(birdInterval); } }];
  }

  function createFire(ctx, dest) {
    const src = ctx.createBufferSource();
    src.buffer = createNoiseBuffer(ctx, 'brown');
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 520;
    bp.Q.value = 0.8;
    const baseGain = ctx.createGain();
    baseGain.gain.value = 0.65;
    src.connect(bp).connect(baseGain).connect(dest);
    src.start();

    const crackleInterval = setInterval(() => {
      if (!sounds.fire || !sounds.fire.playing) { clearInterval(crackleInterval); return; }
      const bursts = 1 + Math.floor(Math.random() * 3);
      for (let j = 0; j < bursts; j++) {
        setTimeout(() => {
          if (!sounds.fire || !sounds.fire.playing) return;
          const popBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.028), ctx.sampleRate);
          const d = popBuf.getChannelData(0);
          for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (d.length * 0.15));
          const popSrc = ctx.createBufferSource();
          popSrc.buffer = popBuf;
          const hp = ctx.createBiquadFilter();
          hp.type = 'highpass';
          hp.frequency.value = 1100;
          const g = ctx.createGain();
          g.gain.value = 0.24 + Math.random() * 0.28;
          popSrc.connect(hp).connect(g).connect(dest);
          popSrc.start();
        }, j * (40 + Math.random() * 85));
      }
    }, 200 + Math.random() * 320);

    return [src, { stop: () => clearInterval(crackleInterval) }];
  }

  function createOcean(ctx, dest) {
    const src = ctx.createBufferSource();
    src.buffer = createNoiseBuffer(ctx, 'pink');
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 650;
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.value = 0.13;
    lfoGain.gain.value = 420;
    lfo.connect(lfoGain).connect(lp.frequency);
    const vol = ctx.createGain();
    vol.gain.value = 0.78;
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
    bp.frequency.value = 500;
    bp.Q.value = 1.4;
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.value = 0.09;
    lfoGain.gain.value = 220;
    lfo.connect(lfoGain).connect(bp.frequency);
    const vol = ctx.createGain();
    vol.gain.value = 0.75;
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
    bp.frequency.value = 880;
    bp.Q.value = 0.55;
    const vol = ctx.createGain();
    vol.gain.value = 0.72;
    src.connect(bp).connect(vol).connect(dest);
    src.start();
    return [src];
  }

  function createCrickets(ctx, dest) {
    const nightAir = createBrownNoise(ctx, dest);
    const pulse = () => {
      if (!sounds.crickets || !sounds.crickets.playing) return;
      for (let i = 0; i < 3; i++) {
        setTimeout(() => {
          if (!sounds.crickets || !sounds.crickets.playing) return;
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.value = 3950 + Math.random() * 180;
          g.gain.setValueAtTime(0.055, ctx.currentTime);
          g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.06);
          osc.connect(g).connect(dest);
          osc.start();
          osc.stop(ctx.currentTime + 0.065);
        }, i * 85);
      }
    };
    const first = setTimeout(pulse, 250);
    const interval = setInterval(pulse, 900 + Math.random() * 600);
    return [...nightAir, { stop: () => { clearTimeout(first); clearInterval(interval); } }];
  }

  function createAlphaDrone(ctx, dest) {
    const o1 = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    const g = ctx.createGain();
    o1.type = 'sine';
    o2.type = 'sine';
    o1.frequency.value = 136.1;
    o2.frequency.value = 146.1;
    g.gain.value = 0.16;
    o1.connect(g).connect(dest);
    o2.connect(g);
    o1.start();
    o2.start();
    return [o1, o2];
  }

  // ════════ YOUTUBE SONG / AMBIENT PLAYER ════════
  function initYouTubePlayer() {
    const urlInput = document.getElementById('yt-ambient-url');
    const loadBtn = document.getElementById('yt-ambient-load');
    const playBtn = document.getElementById('yt-play-toggle');
    const loopBtn = document.getElementById('yt-loop-toggle');
    const clearBtn = document.getElementById('yt-clear-btn');
    const volSlider = document.getElementById('yt-volume');

    if (!urlInput || !loadBtn) return;

    loadBtn.addEventListener('click', () => loadYouTubeFromInput(true));
    urlInput.addEventListener('keydown', e => {
      if (e.key === 'Enter') loadYouTubeFromInput(true);
    });

    playBtn.addEventListener('click', () => {
      if (!ytPlayer) return;
      try {
        if (ytPlaying) ytPlayer.pauseVideo();
        else ytPlayer.playVideo();
      } catch {}
    });

    loopBtn.addEventListener('click', () => {
      ytLoop = !ytLoop;
      loopBtn.classList.toggle('on', ytLoop);
      if (ytPlayer && typeof ytPlayer.setLoop === 'function') {
        try { ytPlayer.setLoop(ytLoop); } catch {}
      }
    });

    volSlider.addEventListener('input', () => {
      document.getElementById('yt-volume-val').textContent = volSlider.value + '%';
      syncYouTubeVolume();
      const s = Storage.get('settings');
      if (s.ytAudio) {
        s.ytAudio.volume = parseInt(volSlider.value, 10);
        Storage.set('settings', s);
      }
    });

    clearBtn.addEventListener('click', clearYouTubePlayer);

    // Restore last saved URL (cued, not autoplaying)
    const settings = Storage.get('settings');
    if (settings.ytAudio && settings.ytAudio.url) {
      urlInput.value = settings.ytAudio.url;
      if (typeof settings.ytAudio.volume === 'number') {
        volSlider.value = settings.ytAudio.volume;
        document.getElementById('yt-volume-val').textContent = settings.ytAudio.volume + '%';
      }
      const parsed = parseYouTubeUrl(settings.ytAudio.url);
      if (parsed) mountYouTubeTarget(parsed, false);
    }
  }

  function parseYouTubeUrl(raw) {
    if (!raw) return null;
    const str = raw.trim();
    if (/^[a-zA-Z0-9_-]{11}$/.test(str)) return { videoId: str, listId: null };
    try {
      const u = new URL(str.startsWith('http') ? str : 'https://' + str);
      const listId = u.searchParams.get('list');
      let videoId = u.searchParams.get('v');
      if (!videoId && u.hostname.includes('youtu.be')) {
        videoId = u.pathname.replace('/', '').split('/')[0];
      }
      if (!videoId) {
        const m = u.pathname.match(/\/(?:shorts|live|embed)\/([a-zA-Z0-9_-]{11})/);
        if (m) videoId = m[1];
      }
      if (!videoId && !listId) return null;
      return { videoId: videoId || null, listId: listId || null };
    } catch {
      return null;
    }
  }

  function loadYouTubeFromInput(autoPlay) {
    const raw = document.getElementById('yt-ambient-url').value.trim();
    const parsed = parseYouTubeUrl(raw);
    if (!parsed) {
      App.toast('Paste a valid YouTube video or playlist URL!', 'error');
      return;
    }
    const settings = Storage.get('settings');
    settings.ytAudio = {
      url: raw,
      volume: parseInt(document.getElementById('yt-volume').value, 10) || 75,
    };
    Storage.set('settings', settings);
    mountYouTubeTarget(parsed, autoPlay);
  }

  function mountYouTubeTarget(target, autoPlay) {
    document.getElementById('yt-player-wrap').style.display = 'flex';
    document.getElementById('yt-status-text').textContent = 'Loading YouTube player...';
    ytPendingTarget = { ...target, autoPlay };

    if (window.YT && window.YT.Player) {
      ytApiReady = true;
      createOrUpdateYTPlayer();
      return;
    }

    if (!ytApiLoading) {
      ytApiLoading = true;
      const prevCb = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        ytApiReady = true;
        if (typeof prevCb === 'function') prevCb();
        createOrUpdateYTPlayer();
      };
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.onerror = () => {
        ytApiLoading = false;
        document.getElementById('yt-status-text').textContent = 'Offline or blocked by ad-blocker.';
        App.toast('Could not load YouTube player (offline or blocked).', 'error');
      };
      document.head.appendChild(tag);
    }
  }

  function createOrUpdateYTPlayer() {
    if (!ytApiReady || !ytPendingTarget) return;
    const { videoId, listId, autoPlay } = ytPendingTarget;

    if (ytPlayer) {
      try {
        if (listId && !videoId) {
          if (autoPlay) ytPlayer.loadPlaylist({ list: listId, listType: 'playlist' });
          else ytPlayer.cuePlaylist({ list: listId, listType: 'playlist' });
        } else if (videoId) {
          if (autoPlay) ytPlayer.loadVideoById({ videoId });
          else ytPlayer.cueVideoById({ videoId });
        }
        syncYouTubeVolume();
        return;
      } catch {}
    }

    const playerVars = {
      autoplay: autoPlay ? 1 : 0,
      playsinline: 1,
      rel: 0,
      modestbranding: 1,
    };
    if (listId) {
      playerVars.listType = 'playlist';
      playerVars.list = listId;
    } else if (videoId && ytLoop) {
      playerVars.loop = 1;
      playerVars.playlist = videoId;
    }

    ytPlayer = new window.YT.Player('yt-ambient-frame', {
      height: '118',
      width: '210',
      videoId: videoId || undefined,
      playerVars,
      events: {
        onReady: () => {
          syncYouTubeVolume();
          document.getElementById('yt-status-text').textContent = autoPlay ? 'Playing · Mixes with ambient sounds' : 'Ready · Click Play';
          if (autoPlay) {
            try { ytPlayer.playVideo(); } catch {}
          }
        },
        onStateChange: ev => {
          const YTState = window.YT.PlayerState;
          ytPlaying = ev.data === YTState.PLAYING;
          document.getElementById('yt-play-toggle').textContent = ytPlaying ? '⏸ Pause' : '▶ Play';
          document.getElementById('custom-player-box').classList.toggle('active', customPlaying || ytPlaying);
          if (ev.data === YTState.PLAYING) {
            document.getElementById('yt-status-text').textContent = 'Playing · Mixes with ambient sounds';
          } else if (ev.data === YTState.PAUSED) {
            document.getElementById('yt-status-text').textContent = 'Paused';
          } else if (ev.data === YTState.ENDED && ytLoop && ytPendingTarget?.videoId && !ytPendingTarget?.listId) {
            try { ytPlayer.seekTo(0); ytPlayer.playVideo(); } catch {}
          }
        },
        onError: ev => {
          const msg = (ev.data === 101 || ev.data === 150)
            ? 'Video owner disabled embedding — try another YouTube link.'
            : 'Could not play this YouTube link.';
          document.getElementById('yt-status-text').textContent = msg;
          App.toast(msg, 'error');
        },
      },
    });
  }

  function syncYouTubeVolume() {
    if (!ytPlayer || typeof ytPlayer.setVolume !== 'function') return;
    const master = (document.getElementById('master-volume').value || 70) / 100;
    const ytVol = parseInt(document.getElementById('yt-volume').value, 10) || 75;
    try { ytPlayer.setVolume(Math.round(master * ytVol)); } catch {}
  }

  function clearYouTubePlayer() {
    ytPendingTarget = null;
    ytPlaying = false;
    if (ytPlayer) {
      try { ytPlayer.destroy(); } catch {}
      ytPlayer = null;
    }
    const frameBox = document.querySelector('.yt-frame-box');
    if (frameBox) frameBox.innerHTML = '<div id="yt-ambient-frame"></div>';
    document.getElementById('yt-player-wrap').style.display = 'none';
    document.getElementById('yt-ambient-url').value = '';
    const s = Storage.get('settings');
    delete s.ytAudio;
    Storage.set('settings', s);
    document.getElementById('custom-player-box').classList.toggle('active', customPlaying);
  }

  return {
    init,
    parseYouTubeUrl,
    isPlaying: id => Boolean(sounds[id]?.playing),
    isCustomPlaying: () => customPlaying,
  };
})();
