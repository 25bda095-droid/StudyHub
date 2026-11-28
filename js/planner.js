/* ═══════════════════════════════════════
   StudyHub — Planner (Daily / Weekly / Monthly)
   ═══════════════════════════════════════ */

const Planner = (() => {
  let currentWeek = getISOWeek(new Date());
  let currentMonth = new Date().toISOString().slice(0, 7);

  function init() {
    initDaily();
    initWeekly();
    initMonthly();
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
  }

  function renderDailyTasks() {
    const data = Storage.get('planner');
    const today = new Date().toISOString().slice(0, 10);
    const tasks = data.dailyTasks.filter(t => t.date === today);
    const list = document.getElementById('daily-list');

    if (tasks.length === 0) {
      list.innerHTML = '<li class="task-item"><span class="muted-hint">No routine items for today yet. Add one above or click "+ Study Template".</span></li>';
      updateProgress('daily', tasks);
      return;
    }

    list.innerHTML = tasks
      .sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'))
      .map(t => `
        <li class="task-item" data-id="${t.id}">
          <input type="checkbox" ${t.completed ? 'checked' : ''} onchange="Planner.toggleDaily('${t.id}')">
          ${t.time ? `<span class="task-time">${t.time}</span>` : ''}
          <span class="task-text ${t.completed ? 'completed' : ''}">${escapeHtml(t.text)}</span>
          <button class="delete-task" onclick="Planner.deleteDaily('${t.id}')" title="Delete">✕</button>
        </li>
      `).join('');

    updateProgress('daily', tasks);
  }

  function toggleDaily(id) {
    const data = Storage.get('planner');
    const task = data.dailyTasks.find(t => t.id === id);
    if (task) task.completed = !task.completed;
    Storage.set('planner', data);
    renderDailyTasks();
  }

  function deleteDaily(id) {
    const data = Storage.get('planner');
    data.dailyTasks = data.dailyTasks.filter(t => t.id !== id);
    Storage.set('planner', data);
    renderDailyTasks();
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
      ? '<li class="task-item"><span class="muted-hint">No weekly targets for this week yet.</span></li>'
      : targets.map(t => `
          <li class="task-item" data-id="${t.id}">
            <input type="checkbox" ${t.completed ? 'checked' : ''} onchange="Planner.toggleWeekly('${t.id}')">
            <span class="task-priority">${icons[t.priority] || '🟡'}</span>
            <span class="task-text ${t.completed ? 'completed' : ''}">${escapeHtml(t.text)}</span>
            <button class="delete-task" onclick="Planner.deleteWeekly('${t.id}')" title="Delete">✕</button>
          </li>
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
      ? '<li class="task-item"><span class="muted-hint">No monthly targets for this month yet.</span></li>'
      : targets.map(t => `
          <li class="task-item" data-id="${t.id}">
            <input type="checkbox" ${t.completed ? 'checked' : ''} onchange="Planner.toggleMonthly('${t.id}')">
            <span class="task-priority">${icons[t.priority] || '🟡'}</span>
            <span class="task-text ${t.completed ? 'completed' : ''}">${escapeHtml(t.text)}</span>
            <button class="delete-task" onclick="Planner.deleteMonthly('${t.id}')" title="Delete">✕</button>
          </li>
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
    toggleDaily, deleteDaily,
    toggleWeekly, deleteWeekly,
    toggleMonthly, deleteMonthly,
  };
})();
