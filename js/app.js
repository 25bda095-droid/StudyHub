/* ═══════════════════════════════════════
   StudyHub — Main App Controller
   ═══════════════════════════════════════ */

const App = (() => {
  function init() {
    SeedData.loadIfFirstRun();
    initTheme();
    initNavigation();
    initSettings();
    initExportImport();
    initKeyboardShortcuts();

    Pomodoro.init();
    Ambient.init();
    Planner.init();
    Study.init();
    Projects.init();
  }

  function initTheme() {
    const settings = Storage.get('settings');
    document.documentElement.setAttribute('data-theme', settings.theme);
    updateThemeIcon(settings.theme);
    document.getElementById('theme-toggle').addEventListener('click', toggleTheme);
  }

  function toggleTheme() {
    const settings = Storage.get('settings');
    settings.theme = settings.theme === 'dark' ? 'light' : 'dark';
    Storage.set('settings', settings);
    document.documentElement.setAttribute('data-theme', settings.theme);
    updateThemeIcon(settings.theme);
  }

  function updateThemeIcon(theme) {
    document.getElementById('theme-toggle').textContent = theme === 'dark' ? '🌙' : '☀️';
  }

  function initNavigation() {
    document.querySelectorAll('.nav-btn').forEach(btn => {
      btn.addEventListener('click', () => switchSection(btn.dataset.section));
    });
  }

  function switchSection(section) {
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.section === section));
    document.querySelectorAll('.dashboard').forEach(d => d.classList.toggle('active', d.id === section));
  }

  function initSettings() {
    const modal = document.getElementById('settings-modal');
    document.getElementById('settings-btn').addEventListener('click', () => {
      const settings = Storage.get('settings');
      document.getElementById('yt-api-key').value = settings.youtubeApiKey || '';
      document.getElementById('default-preset').value = settings.pomodoroPreset || '25/5';
      document.getElementById('auto-start-break').checked = Boolean(settings.autoStartBreak);
      updateStorageInfo();
      modal.classList.add('active');
    });

    document.getElementById('save-settings').addEventListener('click', () => {
      const settings = Storage.get('settings');
      settings.youtubeApiKey = document.getElementById('yt-api-key').value.trim();
      settings.pomodoroPreset = document.getElementById('default-preset').value;
      settings.autoStartBreak = document.getElementById('auto-start-break').checked;
      Storage.set('settings', settings);
      modal.classList.remove('active');
      toast('Settings saved to local cache!', 'success');
    });

    document.getElementById('load-sample-btn').addEventListener('click', () => {
      SeedData.forceLoadSample();
      Study.refresh();
      Projects.refresh();
      modal.classList.remove('active');
      toast('ML / DL / RAG sample plan loaded!', 'success');
    });

    document.getElementById('clear-all-btn').addEventListener('click', () => {
      if (!confirm('Clear ALL cached StudyHub data? Make sure you exported a JSON backup first!')) return;
      Storage.clearAll();
      localStorage.setItem(Storage.KEYS.initialized, '1');
      location.reload();
    });

    document.querySelectorAll('[data-close]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.getElementById(btn.dataset.close).classList.remove('active');
      });
    });

    document.querySelectorAll('.modal-overlay').forEach(overlay => {
      overlay.addEventListener('click', e => {
        if (e.target === overlay) overlay.classList.remove('active');
      });
    });
  }

  function updateStorageInfo() {
    const usage = Storage.getUsage();
    const maxBytes = 5 * 1024 * 1024;
    const pct = Math.min((usage / maxBytes) * 100, 100);
    document.getElementById('storage-fill').style.width = pct + '%';
    document.getElementById('storage-text').textContent =
      `${(usage / 1024).toFixed(1)} KB / 5 MB used (${pct.toFixed(1)}%)`;
  }

  function initExportImport() {
    document.getElementById('export-btn').addEventListener('click', () => {
      Storage.exportAll();
      toast('JSON backup downloaded!', 'success');
    });

    const fileInput = document.getElementById('import-file');
    document.getElementById('import-btn').addEventListener('click', () => fileInput.click());

    fileInput.addEventListener('change', e => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = ev => {
        if (Storage.importAll(ev.target.result)) {
          toast('Backup imported! Reloading...', 'success');
          setTimeout(() => location.reload(), 800);
        } else {
          toast('Invalid JSON backup file!', 'error');
        }
      };
      reader.readAsText(file);
      fileInput.value = '';
    });
  }

  function initKeyboardShortcuts() {
    document.addEventListener('keydown', e => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
      if (e.key === '1') switchSection('planner');
      else if (e.key === '2') switchSection('study');
      else if (e.key === '3') switchSection('projects');
      else if (e.key === ' ') { e.preventDefault(); Pomodoro.toggleTimer(); }
      else if (e.key === 'r' || e.key === 'R') Pomodoro.resetTimer();

      if (e.ctrlKey || e.metaKey) {
        if (e.key === 'e' || e.key === 'E') { e.preventDefault(); Storage.exportAll(); toast('JSON backup downloaded!', 'success'); }
        if (e.key === 'i' || e.key === 'I') { e.preventDefault(); document.getElementById('import-file').click(); }
        if (e.key === 'd' || e.key === 'D') { e.preventDefault(); toggleTheme(); }
      }
    });
  }

  function toast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    const icons = { success: '✅', error: '❌', info: 'ℹ️' };
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.innerHTML = `<span>${icons[type] || 'ℹ️'}</span> <span>${message}</span>`;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateX(20px)';
      setTimeout(() => el.remove(), 300);
    }, 3200);
  }

  return { init, toast, switchSection };
})();

document.addEventListener('DOMContentLoaded', App.init);
