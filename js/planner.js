/* ═══════════════════════════════════════
   StudyHub — Planner (Daily / Weekly / Monthly / Heatmap)
   ═══════════════════════════════════════ */

const Planner = (() => {
  let currentWeek = getISOWeek(new Date());
  let currentMonth = new Date().toISOString().slice(0, 7);

  function init() {
    renderHeaderGreeting();
    initDaily();
    initWeekly();
    initMonthly();
    renderHeatmap();
  }

  function renderHeaderGreeting() {
    const hr = new Date().getHours();
    const greet = hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
    const greetEl = document.getElementById('planner-greeting');
    const dateEl = document.getElementById('planner-date');
    if (greetEl) greetEl.textContent = greet;
    if (dateEl) {
      dateEl.textContent = new Date().toLocaleDateString('en-US', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
    }
  }

  // ════════ DAILY ════════
  function initDaily() {
    document.getElementById('daily-add').addEventListener('click', addDailyTask);
    document.getElementById('daily-input').addEventListener('keydown', e => {
      if (e.key === 'Enter') addDailyTask();
    });
    document.getElementById('daily-clear-done').addEventListener('click', () => {
      const today = new Date().toISOString().slice(0, 10);
      const data = Storage.get('planner');
      data.dailyTasks = data.dailyTasks.filter(t => !(t.date === today && t.completed));
      Storage.set('planner', data);
      renderDailyTasks();
    });
    document.getElementById('daily-template-btn').addEventListener('click', loadStudyTemplate);
    renderDailyTasks();
  }

  function loadStudyTemplate() {
    const today = new Date().toISOString().slice(0, 10);
    const data = Storage.get('planner');
    const defaults = [
      { time: '07:30', text: 'Morning review & flashcards (25/5 Pomodoro)' },
      { time: '09:00', text: 'Deep Work: Watch 2 playlist lectures & take notes (40/10)' },
      { time: '14:00', text: 'Implement topic / paper from scratch (60/20 Deep Work)' },
      { time: '19:00', text: 'Read 1 research paper section & note open questions' },
    ];
    defaults.forEach(d => {
      data.dailyTasks.push({ id: Storage.uuid(), text: d.text, time: d.time, completed: false, date: today });
    });
    Storage.set('planner', data);
    renderDailyTasks();
    App.toast('Added study routine template for today!', 'success');
  }

  function addDailyTask() {
    const input = document.getElementById('daily-input');
    const timeInput = document.getElementById('daily-time');
    const text = input.value.trim();
    if (!text) return;

    const data = Storage.get('planner');
    data.dailyTasks.push({
      id: Storage.uuid(),
      text,
      time: timeInput.value || '',
      completed: false,
      date: new Date().toISOString().slice(0, 10),
    });
    Storage.set('planner', data);
    input.value = '';
    timeInput.value = '';
    renderDailyTasks();
    renderHeatmap();
  }

  function renderDailyTasks() {
    const data = Storage.get('planner');
    const today = new Date().toISOString().slice(0, 10);
    const tasks = data.dailyTasks.filter(t => t.date === today);
    const list = document.getElementById('daily-list');

    if (tasks.length === 0) {
      list.innerHTML = '<div class="mu" style="padding:10px 0">No routine items for today yet. Add one above or click "+ Study template".</div>';
      updateProgress('daily', tasks);
      updateTodaySummary(tasks);
      return;
    }

    list.innerHTML = tasks
      .sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'))
      .map(t => `
        <div class="chk ${t.completed ? 'd' : ''}" data-id="${t.id}">
          <input type="checkbox" ${t.completed ? 'checked' : ''} onchange="Planner.toggleDaily('${t.id}')" aria-label="Toggle ${escapeHtml(t.text)}">
          ${t.time ? `<span class="chk-time">${t.time}</span>` : ''}
          <span class="chk-txt" onclick="Planner.toggleDaily('${t.id}')">${escapeHtml(t.text)}</span>
          <button class="del-x" onclick="Planner.deleteDaily('${t.id}')" title="Delete" aria-label="Delete task">✕</button>
        </div>
      `).join('');

    updateProgress('daily', tasks);
    updateTodaySummary(tasks);
  }

  function updateTodaySummary(tasks) {
    const done = tasks.filter(t => t.completed).length;
    const total = tasks.length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    const textEl = document.getElementById('today-summary-text');
    const barEl = document.getElementById('today-summary-bar');
    if (textEl) textEl.textContent = `Today ${pct}% complete (${done}/${total} tasks)`;
    if (barEl) barEl.style.width = pct + '%';
  }

  function toggleDaily(id) {
    const data = Storage.get('planner');
    const task = data.dailyTasks.find(t => t.id === id);
    if (task) task.completed = !task.completed;
    Storage.set('planner', data);
    renderDailyTasks();
    renderHeatmap();
  }

  function deleteDaily(id) {
    const data = Storage.get('planner');
    data.dailyTasks = data.dailyTasks.filter(t => t.id !== id);
    Storage.set('planner', data);
    renderDailyTasks();
    renderHeatmap();
  }

  // ════════ WEEKLY ════════
  function initWeekly() {
    document.getElementById('weekly-add').addEventListener('click', addWeeklyTarget);
    document.getElementById('weekly-input').addEventListener('keydown', e => {
      if (e.key === 'Enter') addWeeklyTarget();
    });
    document.getElementById('week-prev').addEventListener('click', () => { currentWeek = adjustWeek(currentWeek, -1); renderWeeklyTargets(); });
    document.getElementById('week-next').addEventListener('click', () => { currentWeek = adjustWeek(currentWeek, 1); renderWeeklyTargets(); });
    renderWeeklyTargets();
  }

  function addWeeklyTarget() {
    const input = document.getElementById('weekly-input');
    const priority = document.getElementById('weekly-priority').value;
    const text = input.value.trim();
    if (!text) return;

    const data = Storage.get('planner');
    data.weeklyTargets.push({ id: Storage.uuid(), text, priority, completed: false, week: currentWeek });
    Storage.set('planner', data);
    input.value = '';
    renderWeeklyTargets();
  }

  function renderWeeklyTargets() {
    document.getElementById('week-label').textContent = formatWeek(currentWeek);
    const data = Storage.get('planner');
    const targets = data.weeklyTargets.filter(t => t.week === currentWeek);
    const list = document.getElementById('weekly-list');
    const icons = { high: '🔴', medium: '🟡', low: '🟢' };

    list.innerHTML = targets.length === 0
      ? '<div class="mu" style="padding:10px 0">No weekly targets for this week yet.</div>'
      : targets.map(t => `
          <div class="chk ${t.completed ? 'd' : ''}" data-id="${t.id}">
            <input type="checkbox" ${t.completed ? 'checked' : ''} onchange="Planner.toggleWeekly('${t.id}')" aria-label="Toggle ${escapeHtml(t.text)}">
            <span>${icons[t.priority] || '🟡'}</span>
            <span class="chk-txt" onclick="Planner.toggleWeekly('${t.id}')">${escapeHtml(t.text)}</span>
            <button class="del-x" onclick="Planner.deleteWeekly('${t.id}')" title="Delete">✕</button>
          </div>
        `).join('');

    updateProgress('weekly', targets);
  }

  function toggleWeekly(id) {
    const data = Storage.get('planner');
    const t = data.weeklyTargets.find(x => x.id === id);
    if (t) t.completed = !t.completed;
    Storage.set('planner', data);
    renderWeeklyTargets();
  }

  function deleteWeekly(id) {
    const data = Storage.get('planner');
    data.weeklyTargets = data.weeklyTargets.filter(t => t.id !== id);
    Storage.set('planner', data);
    renderWeeklyTargets();
  }

  // ════════ MONTHLY ════════
  function initMonthly() {
    document.getElementById('monthly-add').addEventListener('click', addMonthlyTarget);
    document.getElementById('monthly-input').addEventListener('keydown', e => {
      if (e.key === 'Enter') addMonthlyTarget();
    });
    document.getElementById('month-prev').addEventListener('click', () => { currentMonth = adjustMonth(currentMonth, -1); renderMonthlyTargets(); });
    document.getElementById('month-next').addEventListener('click', () => { currentMonth = adjustMonth(currentMonth, 1); renderMonthlyTargets(); });
    renderMonthlyTargets();
  }

  function addMonthlyTarget() {
    const input = document.getElementById('monthly-input');
    const priority = document.getElementById('monthly-priority').value;
    const text = input.value.trim();
    if (!text) return;

    const data = Storage.get('planner');
    data.monthlyTargets.push({ id: Storage.uuid(), text, priority, completed: false, month: currentMonth });
    Storage.set('planner', data);
    input.value = '';
    renderMonthlyTargets();
  }

  function renderMonthlyTargets() {
    document.getElementById('month-label').textContent = formatMonth(currentMonth);
    const data = Storage.get('planner');
    const targets = data.monthlyTargets.filter(t => t.month === currentMonth);
    const list = document.getElementById('monthly-list');
    const icons = { high: '🔴', medium: '🟡', low: '🟢' };

    list.innerHTML = targets.length === 0
      ? '<div class="mu" style="padding:10px 0">No monthly targets for this month yet.</div>'
      : targets.map(t => `
          <div class="chk ${t.completed ? 'd' : ''}" data-id="${t.id}">
            <input type="checkbox" ${t.completed ? 'checked' : ''} onchange="Planner.toggleMonthly('${t.id}')" aria-label="Toggle ${escapeHtml(t.text)}">
            <span>${icons[t.priority] || '🟡'}</span>
            <span class="chk-txt" onclick="Planner.toggleMonthly('${t.id}')">${escapeHtml(t.text)}</span>
            <button class="del-x" onclick="Planner.deleteMonthly('${t.id}')" title="Delete">✕</button>
          </div>
        `).join('');

    updateProgress('monthly', targets);
  }

  function toggleMonthly(id) {
    const data = Storage.get('planner');
    const t = data.monthlyTargets.find(x => x.id === id);
    if (t) t.completed = !t.completed;
    Storage.set('planner', data);
    renderMonthlyTargets();
  }

  function deleteMonthly(id) {
    const data = Storage.get('planner');
    data.monthlyTargets = data.monthlyTargets.filter(t => t.id !== id);
    Storage.set('planner', data);
    renderMonthlyTargets();
  }

  // ════════ 12-WEEK ACTIVITY HEATMAP ════════
  function renderHeatmap() {
    const el = document.getElementById('activity-heatmap');
    if (!el) return;

    const pomo = Storage.get('pomodoro');
    const planner = Storage.get('planner');
    const counts = {};

    if (pomo.history && typeof pomo.history === 'object') {
      for (const [day, cnt] of Object.entries(pomo.history)) {
        counts[day] = (counts[day] || 0) + Number(cnt || 0);
      }
    }
    if (pomo.lastDate && pomo.todaySessions) {
      counts[pomo.lastDate] = Math.max(counts[pomo.lastDate] || 0, pomo.todaySessions);
    }
    (planner.dailyTasks || []).forEach(t => {
      if (t.completed && t.date) counts[t.date] = (counts[t.date] || 0) + 1;
    });

    const cells = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    let activeDays = 0;
    for (let offset = 83; offset >= 0; offset--) {
      const d = new Date(today);
      d.setDate(today.getDate() - offset);
      const iso = d.toISOString().slice(0, 10);
      const c = counts[iso] || 0;
      if (c > 0) activeDays++;
      const cls = c >= 5 ? 'l3' : c >= 3 ? 'l2' : c >= 1 ? 'l1' : '';
      cells.push(`<i class="${cls}" title="${iso}: ${c} activity points"></i>`);
    }
    el.innerHTML = cells.join('');

    // Calculate current streak
    let streak = 0;
    for (let offset = 0; offset < 84; offset++) {
      const d = new Date(today);
      d.setDate(today.getDate() - offset);
      const iso = d.toISOString().slice(0, 10);
      if ((counts[iso] || 0) > 0) streak++;
      else if (offset > 0) break;
    }

    const streakEl = document.getElementById('streak-badge');
    const summaryEl = document.getElementById('heatmap-summary');
    if (streakEl) streakEl.textContent = `${streak} day streak`;
    if (summaryEl) summaryEl.textContent = `${activeDays} active days in last 12 weeks · ${pomo.totalSessions || 0} total Pomodoro sessions`;
  }

  // ════════ HELPERS ════════
  function updateProgress(type, tasks) {
    const done = tasks.filter(t => t.completed).length;
    const total = tasks.length;
    const pct = total > 0 ? (done / total) * 100 : 0;
    document.getElementById(`${type}-progress`).style.width = pct + '%';
    document.getElementById(`${type}-progress-text`).textContent = `${done}/${total}`;
  }

  function getISOWeek(d) {
    const date = new Date(d);
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() + 3 - ((date.getDay() + 6) % 7));
    const week1 = new Date(date.getFullYear(), 0, 4);
    const weekNum = 1 + Math.round(((date - week1) / 86400000 - 3 + ((week1.getDay() + 6) % 7)) / 7);
    return `${date.getFullYear()}-W${String(weekNum).padStart(2, '0')}`;
  }

  function adjustWeek(week, delta) {
    const [y, w] = week.split('-W').map(Number);
    const d = new Date(y, 0, 4 + (w - 1) * 7);
    d.setDate(d.getDate() + delta * 7);
    return getISOWeek(d);
  }

  function formatWeek(week) {
    const [y, w] = week.split('-W');
    return `Week ${parseInt(w, 10)}, ${y}`;
  }

  function adjustMonth(month, delta) {
    const [y, m] = month.split('-').map(Number);
    const d = new Date(y, m - 1 + delta, 15);
    return d.toISOString().slice(0, 7);
  }

  function formatMonth(month) {
    const [y, m] = month.split('-');
    const names = ['January','February','March','April','May','June','July','August','September','October','November','December'];
    return `${names[parseInt(m, 10) - 1]} ${y}`;
  }

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  return {
    init,
    refresh: () => { renderHeaderGreeting(); renderDailyTasks(); renderWeeklyTargets(); renderMonthlyTargets(); renderHeatmap(); },
    toggleDaily, deleteDaily,
    toggleWeekly, deleteWeekly,
    toggleMonthly, deleteMonthly,
    renderHeatmap,
  };
})();
