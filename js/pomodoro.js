/* ═══════════════════════════════════════
   StudyHub — Deadline-Based Pomodoro Timer
   Drifting-free via Date.now() + visibilitychange + persistence
   ═══════════════════════════════════════ */

const Pomodoro = (() => {
  const RING_CIRC = 2 * Math.PI * 46; // 289.0265
  const SCIENCE_TIPS = {
    '25/5': 'Classic cadence — prevents mental fatigue & builds momentum',
    '40/10': 'Extended flow — matches natural peak attention window (35–45m)',
    '60/20': 'Deep work block — best for research papers & coding from scratch',
    'custom': 'Custom cadence — tailored to your current energy level',
  };

  let tickTimer = null;
  let focusMinutes = 25;
  let breakMinutes = 5;
  let isRunning = false;
  let isBreak = false;
  let endTime = 0;
  let remainingSeconds = 25 * 60;
  let isCompleting = false;
  let wakeSentinel = null;
  let wakeState = 'idle'; // 'idle' | 'active' | 'blocked'
  let pipWin = null;
  let pipCanvas = null;
  let pipVideo = null;
  let pipVideoActive = false;
  let pipDrawTimer = null;
  let pipSilentCtx = null;
  let isSyncingVideo = false;

  function isPhoneDevice() {
    const ua = navigator.userAgent || '';
    const mobileUA = /Android.*Mobile|iPhone|iPod|webOS|BlackBerry|IEMobile|Opera Mini/i.test(ua);
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    const touch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    return mobileUA || (coarse && touch && Math.min(window.innerWidth, window.innerHeight) <= 600);
  }

  async function acquireWakeLock() {
    if (!isPhoneDevice()) return;
    if (!('wakeLock' in navigator)) {
      wakeState = 'blocked';
      updateWakeBadge();
      return;
    }
    if (wakeSentinel) {
      wakeState = 'active';
      updateWakeBadge();
      return;
    }
    try {
      wakeSentinel = await navigator.wakeLock.request('screen');
      wakeState = 'active';
      wakeSentinel.addEventListener('release', () => {
        wakeSentinel = null;
        if (isRunning && document.hidden) wakeState = 'idle';
        else if (!isRunning) wakeState = 'idle';
        updateWakeBadge();
      });
      updateWakeBadge();
    } catch (e) {
      console.warn('Wake Lock unavailable:', e);
      wakeState = 'blocked';
      updateWakeBadge();
    }
  }

  async function releaseWakeLock() {
    wakeState = 'idle';
    if (!wakeSentinel) {
      updateWakeBadge();
      return;
    }
    try { await wakeSentinel.release(); } catch {}
    wakeSentinel = null;
    updateWakeBadge();
  }

  function updateWakeBadge() {
    const el = document.getElementById('wake-lock-status');
    if (!el) return;
    if (!isRunning || !isPhoneDevice() || wakeState === 'idle') {
      el.style.display = 'none';
      el.classList.remove('warn');
      return;
    }
    el.style.display = 'inline-flex';
    if (wakeState === 'active') {
      el.classList.remove('warn');
      el.textContent = '🔆 Screen kept awake';
    } else {
      el.classList.add('warn');
      el.textContent = '⚠️ Wake Lock blocked (check battery saver)';
    }
  }

  function enterPhoneFocusMode() {
    if (!isPhoneDevice()) return;
    const hero = document.getElementById('pomo-hero');
    if (!hero) return;
    if (document.activeElement && typeof document.activeElement.blur === 'function') {
      document.activeElement.blur();
    }
    hero.classList.add('phone-focus-mode');
    document.body.classList.add('phone-focus-locked');

    if (!document.fullscreenElement) {
      const target = document.documentElement;
      const req = target.requestFullscreen || target.webkitRequestFullscreen;
      if (typeof req === 'function') {
        try {
          const p = req.call(target, { navigationUI: 'hide' });
          if (p && typeof p.catch === 'function') {
            p.catch(() => {
              try {
                const p2 = req.call(target);
                if (p2 && typeof p2.catch === 'function') p2.catch(() => {});
              } catch {}
            });
          }
        } catch {
          try {
            const p2 = req.call(target);
            if (p2 && typeof p2.catch === 'function') p2.catch(() => {});
          } catch {}
        }
      }
    }
  }

  function exitPhoneFocusMode() {
    const hero = document.getElementById('pomo-hero');
    if (hero) hero.classList.remove('phone-focus-mode');
    document.body.classList.remove('phone-focus-locked');
    if (document.fullscreenElement) {
      const exitFn = document.exitFullscreen || document.webkitExitFullscreen;
      if (typeof exitFn === 'function') {
        try {
          const p = exitFn.call(document);
          if (p && typeof p.catch === 'function') p.catch(() => {});
        } catch {}
      }
    }
  }

  function init() {
    const settings = Storage.get('settings');
    const pomo = Storage.get('pomodoro');

    // Hydrate task input
    const taskInput = document.getElementById('pomo-task-input');
    if (taskInput) {
      taskInput.value = pomo.currentTask || '';
      taskInput.addEventListener('input', () => {
        const d = Storage.get('pomodoro');
        d.currentTask = taskInput.value;
        Storage.set('pomodoro', d);
        renderPiP();
      });
    }

    // Load default preset first
    applyPresetString(settings.pomodoroPreset || '25/5', false);

    // Restore persisted timerState if present
    if (pomo.timerState && typeof pomo.timerState === 'object') {
      const ts = pomo.timerState;
      focusMinutes = Math.max(1, Number(ts.focusMinutes) || focusMinutes);
      breakMinutes = Math.max(1, Number(ts.breakMinutes) || breakMinutes);
      isBreak = Boolean(ts.isBreak);
      syncPresetChips();

      if (ts.isRunning && ts.endTime) {
        const leftNow = Math.round((ts.endTime - Date.now()) / 1000);
        if (leftNow > 0) {
          endTime = ts.endTime;
          remainingSeconds = leftNow;
          isRunning = true;
          startInterval();
        } else {
          // Completed while away: transition cleanly without looping infinitely
          remainingSeconds = 0;
          handleCompletion(false);
        }
      } else if (typeof ts.remainingSeconds === 'number') {
        remainingSeconds = Math.max(1, ts.remainingSeconds);
        isRunning = false;
      }
    }

    // Preset chips
    document.querySelectorAll('.preset-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (isRunning) {
          App.toast('Pause or reset timer before changing preset.', 'info');
          return;
        }
        document.querySelectorAll('.preset-btn').forEach(b => b.classList.remove('on'));
        btn.classList.add('on');

        const customBox = document.getElementById('custom-timer-inputs');
        if (btn.dataset.focus === 'custom') {
          customBox.style.display = 'flex';
          updateScienceTip('custom');
        } else {
          customBox.style.display = 'none';
          focusMinutes = parseInt(btn.dataset.focus, 10);
          breakMinutes = parseInt(btn.dataset.break, 10);
          updateScienceTip(`${focusMinutes}/${breakMinutes}`);
          resetTimer();
        }
      });
    });

    document.getElementById('apply-custom-timer').addEventListener('click', () => {
      if (isRunning) {
        App.toast('Pause timer before applying custom duration.', 'info');
        return;
      }
      const f = Math.max(1, Math.min(180, parseInt(document.getElementById('custom-focus-min').value, 10) || 45));
      const b = Math.max(1, Math.min(60, parseInt(document.getElementById('custom-break-min').value, 10) || 10));
      focusMinutes = f;
      breakMinutes = b;
      resetTimer();
      App.toast(`Custom timer set: ${f}m focus / ${b}m break`, 'success');
    });

    document.getElementById('timer-start').addEventListener('click', () => toggleTimer(true));
    document.getElementById('timer-reset').addEventListener('click', resetTimer);
    document.getElementById('timer-skip').addEventListener('click', skipPhase);
    const pipBtn = document.getElementById('timer-pip');
    if (pipBtn) pipBtn.addEventListener('click', togglePiP);
    const pipCloseBtn = document.getElementById('pip-video-close');
    if (pipCloseBtn) pipCloseBtn.addEventListener('click', closePiP);

    const exitFocusBtn = document.getElementById('phone-focus-exit');
    if (exitFocusBtn) exitFocusBtn.addEventListener('click', exitPhoneFocusMode);
    const enterFocusBtn = document.getElementById('phone-focus-enter');
    if (enterFocusBtn) enterFocusBtn.addEventListener('click', enterPhoneFocusMode);

    document.addEventListener('fullscreenchange', () => {
      if (!document.fullscreenElement) {
        const hero = document.getElementById('pomo-hero');
        if (hero) hero.classList.remove('phone-focus-mode');
        document.body.classList.remove('phone-focus-locked');
      }
    });

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && isRunning) {
        syncFromDeadline();
        acquireWakeLock();
      }
    });

    const ring = document.getElementById('timer-progress');
    if (ring) ring.style.strokeDasharray = String(RING_CIRC);

    updateDisplay();
    updateSessionDisplay();
  }

  function applyPresetString(preset, shouldReset = true) {
    const [f, b] = preset.split('/').map(Number);
    focusMinutes = f || 25;
    breakMinutes = b || 5;
    if (shouldReset) {
      isBreak = false;
      remainingSeconds = focusMinutes * 60;
    } else {
      remainingSeconds = (isBreak ? breakMinutes : focusMinutes) * 60;
    }
    updateScienceTip(`${focusMinutes}/${breakMinutes}`);
    syncPresetChips();
  }

  function syncPresetChips() {
    let matchedStandard = false;
    document.querySelectorAll('.preset-btn').forEach(btn => {
      const f = parseInt(btn.dataset.focus, 10);
      const b = parseInt(btn.dataset.break, 10);
      const match = !Number.isNaN(f) && f === focusMinutes && b === breakMinutes;
      if (match) matchedStandard = true;
      btn.classList.toggle('on', match);
    });
    const customBox = document.getElementById('custom-timer-inputs');
    const customBtn = document.getElementById('custom-preset-btn');
    if (!matchedStandard && customBtn) {
      customBtn.classList.add('on');
      if (customBox) {
        customBox.style.display = 'flex';
        document.getElementById('custom-focus-min').value = focusMinutes;
        document.getElementById('custom-break-min').value = breakMinutes;
      }
      updateScienceTip('custom');
    } else if (customBox) {
      customBox.style.display = 'none';
      updateScienceTip(`${focusMinutes}/${breakMinutes}`);
    }
  }

  function updateScienceTip(key) {
    const el = document.getElementById('preset-science-tip');
    if (el) el.textContent = SCIENCE_TIPS[key] || SCIENCE_TIPS.custom;
  }

  function persistTimerState() {
    const data = Storage.get('pomodoro');
    data.timerState = {
      isRunning,
      isBreak,
      focusMinutes,
      breakMinutes,
      endTime: isRunning ? endTime : 0,
      remainingSeconds,
    };
    Storage.set('pomodoro', data);
  }

  function toggleTimer(fromUserGesture = false) {
    isRunning ? pauseTimer() : startTimer(fromUserGesture);
  }

  function startTimer(fromUserGesture = false) {
    if (isRunning) return;
    if (fromUserGesture) enterPhoneFocusMode();
    acquireWakeLock();
    isCompleting = false;
    isRunning = true;
    endTime = Date.now() + remainingSeconds * 1000;
    persistTimerState();
    startInterval();
    updateDisplay();
    updateWakeBadge();
  }

  function startInterval() {
    clearInterval(tickTimer);
    tickTimer = setInterval(syncFromDeadline, 250);
  }

  function pauseTimer() {
    if (!isRunning) return;
    syncFromDeadline();
    isRunning = false;
    clearInterval(tickTimer);
    endTime = 0;
    persistTimerState();
    exitPhoneFocusMode();
    releaseWakeLock();
    updateDisplay();
  }

  function resetTimer() {
    isRunning = false;
    isBreak = false;
    isCompleting = false;
    clearInterval(tickTimer);
    endTime = 0;
    remainingSeconds = focusMinutes * 60;
    persistTimerState();
    exitPhoneFocusMode();
    releaseWakeLock();
    document.title = 'StudyHub';
    updateDisplay();
  }

  function skipPhase() {
    clearInterval(tickTimer);
    isRunning = false;
    isCompleting = false;
    endTime = 0;
    isBreak = !isBreak;
    remainingSeconds = (isBreak ? breakMinutes : focusMinutes) * 60;
    startTimer(true);
  }

  function syncFromDeadline() {
    if (!isRunning || isCompleting) return;
    const left = Math.max(0, Math.round((endTime - Date.now()) / 1000));
    if (left !== remainingSeconds) {
      remainingSeconds = left;
      updateDisplay();
    }
    if (left <= 0) {
      handleCompletion(true);
    }
  }

  function handleCompletion(playSoundAndNotify) {
    if (isCompleting) return;
    isCompleting = true;
    clearInterval(tickTimer);
    isRunning = false;
    endTime = 0;

    if (playSoundAndNotify) playNotification();

    if (!isBreak) {
      incrementSession(focusMinutes);
      isBreak = true;
      remainingSeconds = breakMinutes * 60;
      if (playSoundAndNotify) {
        App.toast(`Focus complete! Enjoy a ${breakMinutes}-min break.`, 'success');
      }
    } else {
      isBreak = false;
      remainingSeconds = focusMinutes * 60;
      if (playSoundAndNotify) {
        App.toast('Break over! Ready for your next focus block.', 'info');
      }
    }

    isCompleting = false;
    persistTimerState();
    updateDisplay();

    if (playSoundAndNotify && Storage.get('settings').autoStartBreak) {
      startTimer();
    }
  }

  function updateDisplay() {
    const totalSec = (isBreak ? breakMinutes : focusMinutes) * 60;
    const mins = Math.floor(remainingSeconds / 60);
    const secs = remainingSeconds % 60;
    const minStr = String(mins).padStart(2, '0');
    const secStr = String(secs).padStart(2, '0');

    const minEl = document.getElementById('timer-minutes');
    const secEl = document.getElementById('timer-seconds');
    if (minEl) minEl.textContent = minStr;
    if (secEl) secEl.textContent = secStr;

    // Scene state (focus vs break)
    const sceneEl = document.getElementById('scene');
    if (sceneEl) sceneEl.setAttribute('class', isBreak ? 'break' : 'focus');

    // Pill & ring
    const pillEl = document.getElementById('timer-pill');
    if (pillEl) {
      pillEl.textContent = isBreak ? 'BREAK' : 'FOCUS';
      pillEl.classList.toggle('break-pill', isBreak);
    }

    const ringEl = document.getElementById('timer-progress');
    if (ringEl) {
      const offset = totalSec > 0 ? RING_CIRC * (remainingSeconds / totalSec) : 0;
      ringEl.style.strokeDashoffset = String(offset);
      ringEl.style.stroke = isBreak ? 'var(--ok)' : 'var(--ac)';
    }

    const nextEl = document.getElementById('timer-next');
    if (nextEl) {
      const data = Storage.get('pomodoro');
      nextEl.textContent = isBreak
        ? `Up next: ${focusMinutes} min focus · session ${(data.todaySessions || 0) + 1}`
        : `Up next: ${breakMinutes} min break`;
    }

    const startBtn = document.getElementById('timer-start');
    if (startBtn) {
      if (isRunning) {
        startBtn.textContent = 'Pause';
      } else if (remainingSeconds < totalSec) {
        startBtn.textContent = 'Resume';
      } else {
        startBtn.textContent = isBreak ? 'Start Break' : 'Start';
      }
    }

    document.title = isRunning ? `${minStr}:${secStr} · StudyHub` : 'StudyHub';
    renderPiP();
  }

  function incrementSession(minutesEarned) {
    const data = Storage.get('pomodoro');
    const today = new Date().toISOString().slice(0, 10);
    if (data.lastDate !== today) {
      data.todaySessions = 0;
      data.todayMinutes = 0;
      data.lastDate = today;
    }
    data.todaySessions++;
    data.todayMinutes = (data.todayMinutes || 0) + minutesEarned;
    data.totalSessions++;
    if (!data.history || typeof data.history !== 'object') data.history = {};
    data.history[today] = (data.history[today] || 0) + 1;
    Storage.set('pomodoro', data);
    updateSessionDisplay();
    if (typeof Planner !== 'undefined' && Planner.renderHeatmap) Planner.renderHeatmap();
  }

  function updateSessionDisplay() {
    const data = Storage.get('pomodoro');
    const today = new Date().toISOString().slice(0, 10);
    const sameDay = data.lastDate === today;
    const todaySess = sameDay ? data.todaySessions : 0;
    const todayMins = sameDay ? (data.todayMinutes || 0) : 0;

    document.getElementById('session-count').textContent = todaySess;
    document.getElementById('today-minutes').textContent = todayMins;
    document.getElementById('total-sessions').textContent = data.totalSessions || 0;

    const dotsEl = document.getElementById('session-dots');
    if (dotsEl) {
      const filled = todaySess > 0 && todaySess % 4 === 0 ? 4 : todaySess % 4;
      dotsEl.innerHTML = [0, 1, 2, 3].map(i => `<i class="${i < filled ? 'f' : ''}"></i>`).join('');
    }
    renderPiP();
  }

  // ════════ OUT-OF-TAB FLOATING MINI VIEW (PiP) ════════
  async function togglePiP() {
    if (isPiPOpen()) {
      await closePiP();
      return;
    }
    await openPiP();
  }

  function isPiPOpen() {
    return Boolean((pipWin && !pipWin.closed) || pipVideoActive || document.pictureInPictureElement);
  }

  function updatePiPButton() {
    const btn = document.getElementById('timer-pip');
    if (!btn) return;
    const open = isPiPOpen();
    btn.classList.toggle('pip-on', open);
    btn.textContent = open ? '✕ Close Mini' : '⧉ Mini View';
  }

  async function openPiP() {
    // Primary: Native Video Picture-in-Picture (pins across all desktops/workspaces 1->2->3 like YouTube)
    try {
      await openCanvasVideoPiP();
      return;
    } catch (e) {
      console.warn('Video PiP failed, trying Document PiP:', e);
    }

    // Fallback: Document Picture-in-Picture
    if (window.documentPictureInPicture && typeof window.documentPictureInPicture.requestWindow === 'function') {
      try {
        const win = await window.documentPictureInPicture.requestWindow({ width: 320, height: 270 });
        mountPiPWindow(win);
        return;
      } catch (e) {
        console.warn('Document PiP unavailable:', e);
      }
    }
    App.toast('Picture-in-Picture is not supported in this browser.', 'error');
  }

  async function closePiP() {
    if (pipWin && !pipWin.closed) {
      try { pipWin.close(); } catch {}
    }
    pipWin = null;
    if (document.pictureInPictureElement) {
      try { await document.exitPictureInPicture(); } catch {}
    }
    cleanupCanvasVideoPiP();
    updatePiPButton();
  }

  function mountPiPWindow(win) {
    pipWin = win;
    const doc = win.document;
    const theme = document.documentElement.getAttribute('data-theme') || 'light';
    doc.documentElement.setAttribute('data-theme', theme);
    doc.title = 'Picture-in-Picture';

    doc.head.innerHTML = `
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width,initial-scale=1">
      <style>
        :root{--bg:#faf5ec;--sf:#fffaf2;--s2:#f3eadb;--bd:#e6d9c4;--tx:#3a2a24;--mu:#8a766a;--ac:#c9674a;--ok:#7f9c78}
        [data-theme="dark"]{--bg:#241c18;--sf:#2e2420;--s2:#3a2e28;--bd:#4a3b33;--tx:#f2e6d6;--mu:#b5a08f;--ac:#e08a6c;--ok:#8fae87}
        *{box-sizing:border-box;margin:0;padding:0}
        html,body{height:100%;overflow:hidden;background:var(--bg);color:var(--tx);font-family:system-ui,-apple-system,'Segoe UI',sans-serif}
        .wrap{height:100%;display:flex;flex-direction:column;justify-content:center;align-items:center;padding:clamp(8px,3vh,16px);gap:clamp(6px,2vh,10px);text-align:center}
        .pill{padding:3px 12px;border-radius:99px;font-size:11px;font-weight:800;letter-spacing:.08em;background:var(--ac);color:#fff}
        .pill.brk{background:var(--ok)}
        .time{font-family:Georgia,serif;font-weight:700;font-size:clamp(28px,18vw,52px);line-height:1;font-variant-numeric:tabular-nums}
        .task{font-size:12.5px;color:var(--mu);max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0 6px}
        .bar{width:min(240px,90%);height:6px;background:var(--s2);border-radius:9px;overflow:hidden}
        .bar b{display:block;height:100%;background:var(--ac);border-radius:9px;transition:width .4s linear}
        .bar.brk b{background:var(--ok)}
        .ctl{display:flex;gap:6px;flex-wrap:wrap;justify-content:center}
        .btn{border:0;background:var(--ac);color:#fff;padding:6px 13px;border-radius:99px;font-weight:700;font-size:12.5px;cursor:pointer}
        .btn.g{background:var(--s2);color:var(--tx);border:1px solid var(--bd)}
        .meta{font-size:11.5px;color:var(--mu);display:flex;align-items:center;gap:8px}
        .dots{display:inline-flex;gap:4px}
        .dots i{width:8px;height:8px;border-radius:9px;border:1.5px solid var(--ac);display:inline-block}
        .dots i.f{background:var(--ac)}
        @media (max-height:205px){.meta,.task{display:none}}
        @media (max-height:150px){.bar{display:none}}
      </style>
    `;

    doc.body.innerHTML = `
      <div class="wrap">
        <span class="pill" id="p-pill">FOCUS</span>
        <div class="time" id="p-time">25:00</div>
        <div class="bar" id="p-bar"><b id="p-fill"></b></div>
        <div class="task" id="p-task"></div>
        <div class="ctl">
          <button class="btn" id="p-start" type="button">Start</button>
          <button class="btn g" id="p-skip" type="button">Skip</button>
          <button class="btn g" id="p-reset" type="button">Reset</button>
        </div>
        <div class="meta">
          <span class="dots" id="p-dots"></span>
          <span id="p-sess">Today: 0</span>
        </div>
      </div>
    `;

    doc.getElementById('p-start').addEventListener('click', () => toggleTimer(false));
    doc.getElementById('p-skip').addEventListener('click', skipPhase);
    doc.getElementById('p-reset').addEventListener('click', resetTimer);

    const onClose = () => {
      pipWin = null;
      updatePiPButton();
    };
    win.addEventListener('pagehide', onClose);
    win.addEventListener('beforeunload', onClose);

    updatePiPButton();
    renderPiP();
  }

  async function openCanvasVideoPiP() {
    if (!pipCanvas) {
      pipCanvas = document.createElement('canvas');
      pipCanvas.width = 640;
      pipCanvas.height = 360;
    }

    const card = document.getElementById('pip-video-card');
    if (card) card.style.display = 'flex';

    pipVideo = document.getElementById('pip-video-el');
    if (!pipVideo) throw new Error('Missing #pip-video-el');

    if (!pipVideo.dataset.bound) {
      pipVideo.dataset.bound = '1';
      pipVideo.addEventListener('leavepictureinpicture', () => {
        cleanupCanvasVideoPiP();
        updatePiPButton();
      });
      pipVideo.addEventListener('play', () => {
        if (!isSyncingVideo && !isRunning) startTimer(false);
      });
      pipVideo.addEventListener('pause', () => {
        if (!isSyncingVideo && isRunning && pipVideoActive) pauseTimer();
      });
    }

    drawCanvasFrame();
    const stream = pipCanvas.captureStream(4);

    // Attach a silent Web Audio track so Firefox detects audio and displays its native PiP toggle
    try {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (AudioCtor) {
        if (!pipSilentCtx) pipSilentCtx = new AudioCtor();
        if (pipSilentCtx.state === 'suspended') await pipSilentCtx.resume();
        const osc = pipSilentCtx.createOscillator();
        const gain = pipSilentCtx.createGain();
        gain.gain.value = 0.00001;
        const dest = pipSilentCtx.createMediaStreamDestination();
        osc.connect(gain).connect(dest);
        osc.start();
        const track = dest.stream.getAudioTracks()[0];
        if (track) stream.addTrack(track);
      }
    } catch {}

    pipVideo.srcObject = stream;
    pipVideo.muted = false;
    pipVideo.volume = 0.01;
    isSyncingVideo = true;
    await pipVideo.play();
    isSyncingVideo = false;
    pipVideoActive = true;

    clearInterval(pipDrawTimer);
    pipDrawTimer = setInterval(drawCanvasFrame, 500);

    // If browser supports JS-triggered Video PiP (Chrome/Safari/Edge), launch OS-pinned PiP immediately
    let nativeAutoPopped = false;
    if (document.pictureInPictureEnabled && typeof pipVideo.requestPictureInPicture === 'function') {
      try {
        await pipVideo.requestPictureInPicture();
        nativeAutoPopped = Boolean(document.pictureInPictureElement);
      } catch {}
    }

    // Keep card hidden when Chrome/Edge auto-popped into native OS PiP; keep visible for Firefox hover/Ctrl+Shift+]
    if (card) card.style.display = nativeAutoPopped ? 'none' : 'flex';

    if ('mediaSession' in navigator) {
      try {
        navigator.mediaSession.setActionHandler('play', () => startTimer(false));
        navigator.mediaSession.setActionHandler('pause', () => pauseTimer());
        navigator.mediaSession.setActionHandler('nexttrack', () => skipPhase());
        navigator.mediaSession.setActionHandler('previoustrack', () => resetTimer());
      } catch {}
    }
    updatePiPButton();
    renderPiP();
  }

  function cleanupCanvasVideoPiP() {
    pipVideoActive = false;
    clearInterval(pipDrawTimer);
    const card = document.getElementById('pip-video-card');
    if (card) card.style.display = 'none';
    if (pipVideo) {
      isSyncingVideo = true;
      try {
        if (pipVideo.srcObject) {
          pipVideo.srcObject.getTracks().forEach(t => t.stop());
          pipVideo.srcObject = null;
        }
        pipVideo.pause();
      } catch {}
      isSyncingVideo = false;
    }
  }

  function drawCanvasFrame() {
    if (!pipCanvas) return;
    const ctx = pipCanvas.getContext('2d');
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const bg = isDark ? '#241c18' : '#faf5ec';
    const sf = isDark ? '#2e2420' : '#fffaf2';
    const tx = isDark ? '#f2e6d6' : '#3a2a24';
    const mu = isDark ? '#b5a08f' : '#8a766a';
    const ac = isBreak ? (isDark ? '#8fae87' : '#7f9c78') : (isDark ? '#e08a6c' : '#c9674a');

    const w = pipCanvas.width;
    const h = pipCanvas.height;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = sf;
    ctx.beginPath();
    ctx.roundRect(24, 24, w - 48, h - 48, 28);
    ctx.fill();

    const totalSec = (isBreak ? breakMinutes : focusMinutes) * 60;
    const pct = totalSec > 0 ? Math.max(0, Math.min(1, 1 - remainingSeconds / totalSec)) : 0;

    // Progress bar
    ctx.fillStyle = isDark ? '#3a2e28' : '#f3eadb';
    ctx.beginPath();
    ctx.roundRect(72, h - 76, w - 144, 12, 6);
    ctx.fill();
    ctx.fillStyle = ac;
    if (pct > 0) {
      ctx.beginPath();
      ctx.roundRect(72, h - 76, Math.max(12, (w - 144) * pct), 12, 6);
      ctx.fill();
    }

    // Phase pill
    ctx.fillStyle = ac;
    ctx.beginPath();
    ctx.roundRect(w / 2 - 58, 52, 116, 32, 16);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isBreak ? 'BREAK' : 'FOCUS', w / 2, 68);

    // Countdown
    const mins = String(Math.floor(remainingSeconds / 60)).padStart(2, '0');
    const secs = String(remainingSeconds % 60).padStart(2, '0');
    ctx.fillStyle = tx;
    ctx.font = 'bold 112px Georgia, serif';
    ctx.fillText(`${mins}:${secs}`, w / 2, 168);

    // Task + Running status
    const task = document.getElementById('pomo-task-input')?.value?.trim() || (isBreak ? 'Take a breather' : 'Stay focused');
    const statusLabel = isRunning ? '● Running' : '❚❚ Paused';
    ctx.fillStyle = mu;
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(`${statusLabel} · ${task.slice(0, 32)}`, w / 2, 244);
  }

  function syncPiPTheme() {
    if (pipWin && !pipWin.closed) {
      const theme = document.documentElement.getAttribute('data-theme') || 'light';
      pipWin.document.documentElement.setAttribute('data-theme', theme);
    }
    if (pipVideoActive) drawCanvasFrame();
  }

  function renderPiP() {
    if (pipVideoActive) {
      drawCanvasFrame();
      if ('mediaSession' in navigator && typeof MediaMetadata === 'function') {
        try {
          const task = document.getElementById('pomo-task-input')?.value?.trim() || 'StudyHub Pomodoro';
          navigator.mediaSession.metadata = new MediaMetadata({
            title: `${isBreak ? 'BREAK' : 'FOCUS'} · ${task}`,
            artist: 'StudyHub',
          });
          navigator.mediaSession.playbackState = isRunning ? 'playing' : 'paused';
        } catch {}
      }
    }
    if (!pipWin || pipWin.closed) return;

    const doc = pipWin.document;
    const totalSec = (isBreak ? breakMinutes : focusMinutes) * 60;
    const mins = String(Math.floor(remainingSeconds / 60)).padStart(2, '0');
    const secs = String(remainingSeconds % 60).padStart(2, '0');
    const pct = totalSec > 0 ? Math.max(0, Math.min(100, ((totalSec - remainingSeconds) / totalSec) * 100)) : 0;

    const pill = doc.getElementById('p-pill');
    const time = doc.getElementById('p-time');
    const bar = doc.getElementById('p-bar');
    const fill = doc.getElementById('p-fill');
    const taskEl = doc.getElementById('p-task');
    const startBtn = doc.getElementById('p-start');
    const dotsEl = doc.getElementById('p-dots');
    const sessEl = doc.getElementById('p-sess');

    if (pill) {
      pill.textContent = isBreak ? 'BREAK' : 'FOCUS';
      pill.classList.toggle('brk', isBreak);
    }
    if (time) time.textContent = `${mins}:${secs}`;
    if (bar) bar.classList.toggle('brk', isBreak);
    if (fill) fill.style.width = `${pct}%`;

    if (taskEl) {
      const task = document.getElementById('pomo-task-input')?.value?.trim() || '';
      taskEl.textContent = task || (isBreak ? 'Take a breather ☕' : 'Focus session');
    }

    if (startBtn) {
      if (isRunning) startBtn.textContent = 'Pause';
      else if (remainingSeconds < totalSec) startBtn.textContent = 'Resume';
      else startBtn.textContent = isBreak ? 'Start Break' : 'Start';
    }

    const data = Storage.get('pomodoro');
    const today = new Date().toISOString().slice(0, 10);
    const todaySess = data.lastDate === today ? (data.todaySessions || 0) : 0;
    if (dotsEl) {
      const filled = todaySess > 0 && todaySess % 4 === 0 ? 4 : todaySess % 4;
      dotsEl.innerHTML = [0, 1, 2, 3].map(i => `<i class="${i < filled ? 'f' : ''}"></i>`).join('');
    }
    if (sessEl) sessEl.textContent = `Today: ${todaySess} (${data.lastDate === today ? (data.todayMinutes || 0) : 0}m)`;
  }

  function playNotification() {
    try {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return;
      const ctx = new AudioCtor();
      [523.25, 659.25, 783.99].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.22, ctx.currentTime + i * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.14 + 0.55);
        osc.connect(gain).connect(ctx.destination);
        osc.start(ctx.currentTime + i * 0.14);
        osc.stop(ctx.currentTime + i * 0.14 + 0.55);
      });
    } catch (e) {
      console.warn('Audio chime blocked by browser policy:', e);
    }
  }

  return { init, toggleTimer, resetTimer, skipPhase, isPhoneDevice, togglePiP, syncPiPTheme };
})();
