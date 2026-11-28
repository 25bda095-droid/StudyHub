/* ═══════════════════════════════════════
   StudyHub — Pomodoro Timer (25/5, 40/10, 60/20, Custom)
   ═══════════════════════════════════════ */

const Pomodoro = (() => {
  let timer = null;
  let totalSeconds = 25 * 60;
  let remainingSeconds = 25 * 60;
  let isRunning = false;
  let isBreak = false;
  let focusMinutes = 25;
  let breakMinutes = 5;
  const CIRCUMFERENCE = 2 * Math.PI * 90;

  const SCIENCE_TIPS = {
    '25/5': 'Classic cadence — prevents mental fatigue & builds momentum',
    '40/10': 'Extended flow — matches natural peak attention window (35–45m)',
    '60/20': 'Deep work block — best for research papers & coding from scratch',
    'custom': 'Custom cadence — tailored to your current energy level',
  };

  function init() {
    const settings = Storage.get('settings');
    setPresetFromString(settings.pomodoroPreset || '25/5');

    document.querySelectorAll('.preset-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (isRunning) {
          App.toast('Pause or reset timer before changing preset.', 'info');
          return;
        }
        document.querySelectorAll('.preset-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');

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
      const f = Math.max(1, Math.min(180, parseInt(document.getElementById('custom-focus-min').value, 10) || 45));
      const b = Math.max(1, Math.min(60, parseInt(document.getElementById('custom-break-min').value, 10) || 10));
      focusMinutes = f;
      breakMinutes = b;
      resetTimer();
      App.toast(`Custom timer set: ${f}m focus / ${b}m break`, 'success');
    });

    document.getElementById('timer-start').addEventListener('click', toggleTimer);
    document.getElementById('timer-reset').addEventListener('click', resetTimer);
    document.getElementById('timer-skip').addEventListener('click', skipPhase);

    document.getElementById('timer-progress').style.strokeDasharray = CIRCUMFERENCE;
    updateDisplay();
    updateSessionDisplay();
  }

  function updateScienceTip(key) {
    const tipEl = document.getElementById('preset-science-tip');
    if (tipEl) tipEl.textContent = SCIENCE_TIPS[key] || SCIENCE_TIPS.custom;
  }

  function setPresetFromString(preset) {
    const [f, b] = preset.split('/').map(Number);
    focusMinutes = f || 25;
    breakMinutes = b || 5;
    totalSeconds = focusMinutes * 60;
    remainingSeconds = totalSeconds;
    updateScienceTip(`${focusMinutes}/${breakMinutes}`);
    document.querySelectorAll('.preset-btn').forEach(btn => {
      btn.classList.toggle('active',
        parseInt(btn.dataset.focus, 10) === focusMinutes && parseInt(btn.dataset.break, 10) === breakMinutes
      );
    });
  }

  function toggleTimer() {
    isRunning ? pauseTimer() : startTimer();
  }

  function startTimer() {
    isRunning = true;
    document.getElementById('timer-start').textContent = '⏸ Pause';
    timer = setInterval(tick, 1000);
  }

  function pauseTimer() {
    isRunning = false;
    clearInterval(timer);
    document.getElementById('timer-start').textContent = '▶ Resume';
  }

  function resetTimer() {
    isRunning = false;
    isBreak = false;
    clearInterval(timer);
    totalSeconds = focusMinutes * 60;
    remainingSeconds = totalSeconds;
    document.getElementById('timer-start').textContent = '▶ Start';
    document.getElementById('timer-label').textContent = 'Focus Time';
    document.getElementById('timer-progress').style.stroke = 'var(--accent)';
    document.title = 'StudyHub — Your Personal Study Command Center';
    updateDisplay();
  }

  function skipPhase() {
    clearInterval(timer);
    isRunning = false;
    switchPhase(false);
  }

  function tick() {
    remainingSeconds--;
    if (remainingSeconds <= 0) {
      clearInterval(timer);
      isRunning = false;
      playNotification();
      switchPhase(true);
    } else {
      updateDisplay();
    }
  }

  function switchPhase(countSession) {
    if (!isBreak) {
      if (countSession) incrementSession(focusMinutes);
      isBreak = true;
      totalSeconds = breakMinutes * 60;
      remainingSeconds = totalSeconds;
      document.getElementById('timer-label').textContent = 'Break Time ☕';
      document.getElementById('timer-progress').style.stroke = 'var(--success)';
      document.getElementById('timer-start').textContent = '▶ Start Break';
      if (countSession) App.toast(`Focus complete! Enjoy a ${breakMinutes}-min break.`, 'success');
    } else {
      isBreak = false;
      totalSeconds = focusMinutes * 60;
      remainingSeconds = totalSeconds;
      document.getElementById('timer-label').textContent = 'Focus Time';
      document.getElementById('timer-progress').style.stroke = 'var(--accent)';
      document.getElementById('timer-start').textContent = '▶ Start';
      if (countSession) App.toast('Break over! Ready for your next focus block.', 'info');
    }
    updateDisplay();

    if (countSession && Storage.get('settings').autoStartBreak) {
      startTimer();
    }
  }

  function updateDisplay() {
    const mins = Math.floor(remainingSeconds / 60);
    const secs = remainingSeconds % 60;
    const minStr = String(mins).padStart(2, '0');
    const secStr = String(secs).padStart(2, '0');
    document.getElementById('timer-minutes').textContent = minStr;
    document.getElementById('timer-seconds').textContent = secStr;

    if (isRunning) {
      document.title = `${minStr}:${secStr} ${isBreak ? '☕ Break' : '🍅 Focus'} — StudyHub`;
    }

    const progress = totalSeconds > 0 ? (totalSeconds - remainingSeconds) / totalSeconds : 0;
    document.getElementById('timer-progress').style.strokeDashoffset = CIRCUMFERENCE * (1 - progress);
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
    Storage.set('pomodoro', data);
    updateSessionDisplay();
  }

  function updateSessionDisplay() {
    const data = Storage.get('pomodoro');
    const today = new Date().toISOString().slice(0, 10);
    const sameDay = data.lastDate === today;
    document.getElementById('session-count').textContent = sameDay ? data.todaySessions : 0;
    document.getElementById('today-minutes').textContent = sameDay ? (data.todayMinutes || 0) : 0;
    document.getElementById('total-sessions').textContent = data.totalSessions || 0;
  }

  function playNotification() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      [523.25, 659.25, 783.99].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.25, ctx.currentTime + i * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.14 + 0.55);
        osc.connect(gain).connect(ctx.destination);
        osc.start(ctx.currentTime + i * 0.14);
        osc.stop(ctx.currentTime + i * 0.14 + 0.55);
      });
    } catch (e) {
      console.warn('Audio chime blocked:', e);
    }
  }

  return { init, toggleTimer, resetTimer };
})();
