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
    if (window.Planner && Planner.renderHeatmap) Planner.renderHeatmap();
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

  return { init, toggleTimer, resetTimer, skipPhase, isPhoneDevice };
})();
