/* ═══════════════════════════════════════
   StudyHub — Backward-Compatible localStorage Layer
   ═══════════════════════════════════════ */

const Storage = (() => {
  const KEYS = {
    settings: 'studyhub_settings',
    pomodoro: 'studyhub_pomodoro',
    planner: 'studyhub_planner',
    study: 'studyhub_study',
    projects: 'studyhub_projects',
    initialized: 'studyhub_initialized',
  };

  const DEFAULTS = {
    settings: {
      theme: 'light',
      youtubeApiKey: '',
      pomodoroPreset: '25/5',
      autoStartBreak: true,
      autoStartMigrated: true,
    },
    pomodoro: {
      totalSessions: 0,
      todaySessions: 0,
      todayMinutes: 0,
      lastDate: new Date().toISOString().slice(0, 10),
      currentTask: '',
      history: {},
      timerState: null,
    },
    planner: {
      dailyTasks: [],
      weeklyTargets: [],
      monthlyTargets: [],
    },
    study: {
      subjects: [],
    },
    projects: {
      projects: [],
    },
  };

  let saveListeners = [];

  function onSave(fn) {
    saveListeners.push(fn);
  }

  function get(key) {
    try {
      const raw = localStorage.getItem(KEYS[key]);
      if (!raw) return JSON.parse(JSON.stringify(DEFAULTS[key]));
      const parsed = JSON.parse(raw);
      const merged = { ...JSON.parse(JSON.stringify(DEFAULTS[key])), ...parsed };
      if (key === 'settings' && !parsed.autoStartMigrated) {
        merged.autoStartBreak = true;
        merged.autoStartMigrated = true;
        localStorage.setItem(KEYS.settings, JSON.stringify(merged));
      }
      return merged;
    } catch {
      return JSON.parse(JSON.stringify(DEFAULTS[key]));
    }
  }

  function set(key, data) {
    try {
      localStorage.setItem(KEYS[key], JSON.stringify(data));
      const ts = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      saveListeners.forEach(fn => fn(ts));
    } catch (e) {
      console.error('Storage full or error:', e);
      if (typeof App !== 'undefined') App.toast('Browser cache nearly full! Export a JSON backup.', 'error');
    }
  }

  function exportAll() {
    const data = {};
    for (const k of ['settings', 'pomodoro', 'planner', 'study', 'projects']) {
      data[k] = get(k);
    }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `studyhub-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function importAll(jsonString) {
    try {
      const data = JSON.parse(jsonString);
      let importedAny = false;
      for (const k of ['settings', 'pomodoro', 'planner', 'study', 'projects']) {
        if (data[k] && typeof data[k] === 'object') {
          set(k, data[k]);
          importedAny = true;
        }
      }
      if (!importedAny) return false;
      localStorage.setItem(KEYS.initialized, '1');
      return true;
    } catch (e) {
      console.error('Import error:', e);
      return false;
    }
  }

  function clearAll() {
    for (const k of Object.values(KEYS)) {
      localStorage.removeItem(k);
    }
  }

  function getUsage() {
    let total = 0;
    for (const k of Object.keys(localStorage)) {
      if (k.startsWith('studyhub_')) {
        total += (k.length + (localStorage.getItem(k) || '').length) * 2;
      }
    }
    return total;
  }

  function uuid() {
    return crypto.randomUUID
      ? crypto.randomUUID()
      : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
          const r = (Math.random() * 16) | 0;
          return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
        });
  }

  return { get, set, onSave, exportAll, importAll, clearAll, getUsage, uuid, KEYS };
})();
