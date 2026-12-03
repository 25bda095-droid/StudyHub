/* ═══════════════════════════════════════
   StudyHub — Main App Controller
   Navigation, Global Search, Theme, Shortcuts, Autosave
   ═══════════════════════════════════════ */

const App = (() => {
  let currentSection = 'planner';

  function init() {
    initViewportDetector();
    initTheme();
    initAutosaveIndicator();
    initNavigation();
    initGlobalSearch();
    initSettings();
    initExportImport();
    initKeyboardShortcuts();

    Pomodoro.init();
    Ambient.init();
    Planner.init();
    Study.init();
    Projects.init();

    // Respect URL hash on load (#planner, #study, #projects)
    const hash = location.hash.replace('#', '');
    if (['planner', 'study', 'projects'].includes(hash)) {
      switchSection(hash, false);
    }
  }

  function initViewportDetector() {
    const update = () => {
      const w = window.innerWidth;
      const mode = w <= 640 ? 'phone' : w <= 960 ? 'tablet' : w <= 1366 ? 'laptop' : 'desktop';
      document.documentElement.setAttribute('data-device', mode);
    };
    update();
    window.addEventListener('resize', update, { passive: true });
  }

  function initTheme() {
    const settings = Storage.get('settings');
    const theme = settings.theme || 'light';
    document.documentElement.setAttribute('data-theme', theme);
    updateThemeIcon(theme);
    document.getElementById('theme-toggle').addEventListener('click', toggleTheme);
  }

  function toggleTheme() {
    const settings = Storage.get('settings');
    settings.theme = settings.theme === 'dark' ? 'light' : 'dark';
    Storage.set('settings', settings);
    document.documentElement.setAttribute('data-theme', settings.theme);
    updateThemeIcon(settings.theme);
    if (typeof Pomodoro !== 'undefined' && Pomodoro.syncPiPTheme) Pomodoro.syncPiPTheme();
  }

  function updateThemeIcon(theme) {
    document.getElementById('theme-toggle').textContent = theme === 'dark' ? '☀️' : '🌙';
  }

  function initAutosaveIndicator() {
    const el = document.getElementById('autosave-status');
    Storage.onSave(ts => {
      if (el) el.textContent = `Saved ${ts}`;
    });
  }

  function initNavigation() {
    document.querySelectorAll('#desktop-tabs .tab, #mobile-nav button').forEach(btn => {
      btn.addEventListener('click', () => switchSection(btn.dataset.section));
    });
  }

  function switchSection(section, updateHash = true) {
    currentSection = section;
    document.querySelectorAll('#desktop-tabs .tab, #mobile-nav button').forEach(b => {
      b.classList.toggle('on', b.dataset.section === section);
    });
    document.querySelectorAll('.dashboard').forEach(d => d.classList.toggle('active', d.id === section));
    if (updateHash) {
      try { history.replaceState(null, '', '#' + section); } catch {}
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  // ════════ GLOBAL SEARCH ════════
  function initGlobalSearch() {
    const input = document.getElementById('global-search');
    const resBox = document.getElementById('search-results');

    input.addEventListener('input', () => {
      const q = input.value.trim().toLowerCase();
      if (!q) {
        resBox.classList.remove('open');
        resBox.innerHTML = '';
        return;
      }

      const hits = [];
      const study = Storage.get('study');
      (study.subjects || []).forEach(s => {
        if (s.name.toLowerCase().includes(q)) {
          hits.push({ label: `📚 ${s.name}`, sub: 'Subject', action: () => { switchSection('study'); Study.openSubject(s.id, 'playlists'); } });
        }
        (s.playlists || []).forEach(pl => {
          (pl.videos || []).forEach(v => {
            if (v.title.toLowerCase().includes(q)) {
              hits.push({ label: `▶ ${v.title}`, sub: s.name, action: () => { switchSection('study'); Study.openSubject(s.id, 'playlists'); } });
            }
          });
        });
        (s.materials || []).forEach(m => {
          if (m.title.toLowerCase().includes(q) || (m.notes || '').toLowerCase().includes(q)) {
            hits.push({ label: `📄 ${m.title}`, sub: `${s.name} · Paper`, action: () => { switchSection('study'); Study.openSubject(s.id, 'materials'); } });
          }
        });
      });

      const projects = Storage.get('projects');
      (projects.projects || []).forEach(p => {
        const hay = `${p.title} ${(p.tags || []).join(' ')} ${p.description || ''}`.toLowerCase();
        if (hay.includes(q)) {
          hits.push({ label: `🧪 ${p.title}`, sub: 'Project', action: () => { switchSection('projects'); Projects.openProject(p.id); } });
        }
      });

      const planner = Storage.get('planner');
      (planner.dailyTasks || []).forEach(t => {
        if (t.text.toLowerCase().includes(q)) {
          hits.push({ label: `📅 ${t.text}`, sub: 'Daily', action: () => switchSection('planner') });
        }
      });

      const topHits = hits.slice(0, 8);
      if (topHits.length === 0) {
        resBox.innerHTML = '<div class="search-res-item mu">No matching results</div>';
      } else {
        resBox.innerHTML = topHits.map((h, i) => `
          <div class="search-res-item" data-hit="${i}">
            <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(h.label)}</span>
            <span class="search-res-sub">${escapeHtml(h.sub)}</span>
          </div>
        `).join('');
        resBox.querySelectorAll('[data-hit]').forEach(el => {
          el.addEventListener('click', () => {
            const idx = parseInt(el.dataset.hit, 10);
            topHits[idx].action();
            resBox.classList.remove('open');
            input.value = '';
          });
        });
      }
      resBox.classList.add('open');
    });

    document.addEventListener('click', e => {
      if (!e.target.closest('.search')) resBox.classList.remove('open');
    });
  }

  // ════════ SETTINGS ════════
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
      if (!confirm('Clear ALL cached StudyHub data? Export a JSON backup first!')) return;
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
          setTimeout(() => location.reload(), 700);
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
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) {
        if (e.key === 'Escape') e.target.blur();
        return;
      }

      if (e.key === '1') switchSection('planner');
      else if (e.key === '2') switchSection('study');
      else if (e.key === '3') switchSection('projects');
      else if (e.key === '/') { e.preventDefault(); document.getElementById('global-search').focus(); }
      else if (e.key === ' ') { e.preventDefault(); Pomodoro.toggleTimer(); }
      else if (e.key === 's' || e.key === 'S') Pomodoro.skipPhase();
      else if (e.key === 'r' || e.key === 'R') Pomodoro.resetTimer();
      else if (e.key === 'p' || e.key === 'P') Pomodoro.togglePiP();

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
    el.innerHTML = `<span>${icons[type] || 'ℹ️'}</span> <span>${escapeHtml(message)}</span>`;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateX(20px)';
      setTimeout(() => el.remove(), 250);
    }, 3000);
  }

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = String(text || '');
    return div.innerHTML;
  }

  return { init, toast, switchSection, currentSection: () => currentSection };
})();

document.addEventListener('DOMContentLoaded', App.init);
