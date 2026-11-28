/* ═══════════════════════════════════════
   StudyHub — Projects & Research Tracker
   ═══════════════════════════════════════ */

const Projects = (() => {
  let currentProjectId = null;
  let editingProjectId = null;
  let noteSaveTimer = null;

  function init() {
    initProjectModal();
    initProjectDetail();
    refresh();
  }

  function refresh() {
    if (currentProjectId && Storage.get('projects').projects.some(p => p.id === currentProjectId)) {
      openProject(currentProjectId);
    } else {
      showProjectList();
    }
  }

  function showProjectList() {
    currentProjectId = null;
    document.getElementById('project-detail-view').style.display = 'none';
    document.getElementById('projects-list-view').style.display = '';
    renderProjectGrid();
  }

  function initProjectModal() {
    document.getElementById('add-project-btn').addEventListener('click', () => {
      editingProjectId = null;
      document.getElementById('project-modal-title').textContent = 'New Project';
      document.getElementById('project-title-input').value = '';
      document.getElementById('project-desc-input').value = '';
      document.getElementById('project-tags-input').value = '';
      document.getElementById('project-status-input').value = 'planning';
      document.getElementById('project-priority-input').value = 'medium';
      document.getElementById('project-start-input').value = new Date().toISOString().slice(0, 10);
      document.getElementById('project-end-input').value = '';
      document.getElementById('project-modal').classList.add('active');
    });

    document.getElementById('save-project-btn').addEventListener('click', saveProject);
  }

  function saveProject() {
    const title = document.getElementById('project-title-input').value.trim();
    if (!title) return;

    const tags = document.getElementById('project-tags-input').value
      .split(',')
      .map(t => t.trim())
      .filter(Boolean);

    const projectData = {
      title,
      description: document.getElementById('project-desc-input').value.trim(),
      tags,
      status: document.getElementById('project-status-input').value,
      priority: document.getElementById('project-priority-input').value,
      startDate: document.getElementById('project-start-input').value,
      targetDate: document.getElementById('project-end-input').value,
    };

    const data = Storage.get('projects');
    if (editingProjectId) {
      const proj = data.projects.find(p => p.id === editingProjectId);
      if (proj) Object.assign(proj, projectData);
    } else {
      data.projects.push({
        id: Storage.uuid(),
        ...projectData,
        tasks: [],
        resources: [],
        experiments: [],
        notes: '',
        createdAt: new Date().toISOString(),
      });
    }

    Storage.set('projects', data);
    document.getElementById('project-modal').classList.remove('active');
    if (editingProjectId) openProject(editingProjectId);
    else renderProjectGrid();
    editingProjectId = null;
    App.toast('Project saved!', 'success');
  }

  function renderProjectGrid() {
    const projects = Storage.get('projects').projects;
    const grid = document.getElementById('projects-grid');
    const empty = document.getElementById('projects-empty');

    if (projects.length === 0) {
      grid.innerHTML = '';
      empty.style.display = '';
      return;
    }

    empty.style.display = 'none';
    const statusLabels = { planning: 'Planning', 'in-progress': 'Active', completed: 'Completed', 'on-hold': 'On Hold' };
    const statusBadge = { planning: 'wn', 'in-progress': 'ok', completed: 'ok', 'on-hold': '' };

    grid.innerHTML = projects.map(p => {
      const tasksDone = (p.tasks || []).filter(t => t.completed).length;
      const tasksTotal = (p.tasks || []).length;
      const pct = tasksTotal > 0 ? Math.round((tasksDone / tasksTotal) * 100) : 0;
      const refs = (p.resources || []).length;

      return `
        <div class="card" style="cursor:pointer;display:flex;flex-direction:column" onclick="Projects.openProject('${p.id}')">
          <div class="row">
            <span class="badge ${statusBadge[p.status] || ''}">${statusLabels[p.status] || p.status}</span>
            <span class="sp"></span>
            <span class="badge ac">${escapeHtml(p.priority || 'medium')}</span>
          </div>
          <h3 style="margin:10px 0 6px">${escapeHtml(p.title)}</h3>
          <p class="mu" style="margin-bottom:10px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">
            ${escapeHtml(p.description || 'No description')}
          </p>
          <div class="row sub" style="gap:6px">
            ${(p.tags || []).map(t => `<span class="badge">#${escapeHtml(t)}</span>`).join('')}
          </div>
          <div style="margin-top:auto">
            <div class="bar ok"><b style="width:${pct}%"></b></div>
            <div class="mu" style="margin-top:6px">${tasksDone}/${tasksTotal} tasks · ${refs} papers/refs</div>
          </div>
        </div>
      `;
    }).join('');
  }

  function initProjectDetail() {
    document.getElementById('back-to-projects').addEventListener('click', showProjectList);

    document.getElementById('edit-project-btn').addEventListener('click', () => {
      if (!currentProjectId) return;
      const proj = Storage.get('projects').projects.find(p => p.id === currentProjectId);
      if (!proj) return;
      editingProjectId = currentProjectId;
      document.getElementById('project-modal-title').textContent = 'Edit Project';
      document.getElementById('project-title-input').value = proj.title;
      document.getElementById('project-desc-input').value = proj.description || '';
      document.getElementById('project-tags-input').value = (proj.tags || []).join(', ');
      document.getElementById('project-status-input').value = proj.status;
      document.getElementById('project-priority-input').value = proj.priority;
      document.getElementById('project-start-input').value = proj.startDate || '';
      document.getElementById('project-end-input').value = proj.targetDate || '';
      document.getElementById('project-modal').classList.add('active');
    });

    document.getElementById('delete-project-btn').addEventListener('click', () => {
      if (!currentProjectId || !confirm('Delete this project?')) return;
      const data = Storage.get('projects');
      data.projects = data.projects.filter(p => p.id !== currentProjectId);
      Storage.set('projects', data);
      showProjectList();
      App.toast('Project deleted', 'info');
    });

    document.getElementById('project-task-add').addEventListener('click', addProjectTask);
    document.getElementById('project-task-input').addEventListener('keydown', e => {
      if (e.key === 'Enter') addProjectTask();
    });
    document.getElementById('project-resource-add').addEventListener('click', addProjectResource);

    document.getElementById('exp-add').addEventListener('click', addExperiment);
    document.getElementById('exp-result').addEventListener('keydown', e => {
      if (e.key === 'Enter') addExperiment();
    });

    const notesEl = document.getElementById('project-notes');
    const saveNotes = (showToast) => {
      const data = Storage.get('projects');
      const proj = data.projects.find(p => p.id === currentProjectId);
      if (proj) {
        proj.notes = notesEl.value;
        Storage.set('projects', data);
        if (showToast) App.toast('Project notes saved!', 'success');
      }
    };
    notesEl.addEventListener('input', () => {
      clearTimeout(noteSaveTimer);
      noteSaveTimer = setTimeout(() => saveNotes(false), 400);
    });
    document.getElementById('save-project-notes').addEventListener('click', () => {
      clearTimeout(noteSaveTimer);
      saveNotes(true);
    });
  }

  function openProject(id) {
    currentProjectId = id;
    document.getElementById('projects-list-view').style.display = 'none';
    document.getElementById('project-detail-view').style.display = '';
    renderProjectDetail();
  }

  function renderProjectDetail() {
    const proj = Storage.get('projects').projects.find(p => p.id === currentProjectId);
    if (!proj) return;

    const statusLabels = { planning: 'Planning', 'in-progress': 'Active', completed: 'Completed', 'on-hold': 'On Hold' };
    const statusBadge = { planning: 'wn', 'in-progress': 'ok', completed: 'ok', 'on-hold': '' };

    document.getElementById('pd-title').textContent = proj.title;
    const statusEl = document.getElementById('pd-status');
    statusEl.textContent = statusLabels[proj.status] || proj.status;
    statusEl.className = `badge ${statusBadge[proj.status] || ''}`;

    document.getElementById('pd-priority').textContent = `${proj.priority || 'medium'} priority`;
    document.getElementById('pd-description').textContent = proj.description || '';
    document.getElementById('pd-tags').innerHTML = (proj.tags || []).map(t => `<span class="badge">#${escapeHtml(t)}</span>`).join('');

    let dateText = '';
    if (proj.startDate) dateText += `Started: ${proj.startDate}`;
    if (proj.targetDate) dateText += ` · Target: ${proj.targetDate}`;
    document.getElementById('pd-dates').textContent = dateText;

    renderProjectTasks(proj);
    renderProjectResources(proj);
    renderProjectExperiments(proj);
    document.getElementById('project-notes').value = proj.notes || '';
  }

  function addProjectTask() {
    const input = document.getElementById('project-task-input');
    const text = input.value.trim();
    if (!text || !currentProjectId) return;

    const data = Storage.get('projects');
    const proj = data.projects.find(p => p.id === currentProjectId);
    if (!proj) return;
    if (!proj.tasks) proj.tasks = [];
    proj.tasks.push({ id: Storage.uuid(), text, completed: false });
    Storage.set('projects', data);
    input.value = '';
    renderProjectDetail();
  }

  function renderProjectTasks(proj) {
    const list = document.getElementById('project-task-list');
    const tasks = proj.tasks || [];
    const done = tasks.filter(t => t.completed).length;
    const total = tasks.length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;

    document.getElementById('project-task-progress').style.width = pct + '%';
    document.getElementById('project-task-progress-text').textContent = `${done}/${total} (${pct}%)`;

    list.innerHTML = tasks.length === 0
      ? '<div class="mu" style="padding:10px 0">No implementation tasks yet.</div>'
      : tasks.map(t => `
          <div class="chk ${t.completed ? 'd' : ''}" data-id="${t.id}">
            <input type="checkbox" ${t.completed ? 'checked' : ''} onchange="Projects.toggleTask('${t.id}')">
            <span class="chk-txt" onclick="Projects.toggleTask('${t.id}')">${escapeHtml(t.text)}</span>
            <button class="del-x" onclick="Projects.deleteTask('${t.id}')" title="Delete" type="button">✕</button>
          </div>
        `).join('');
  }

  function toggleTask(taskId) {
    const data = Storage.get('projects');
    const proj = data.projects.find(p => p.id === currentProjectId);
    const task = proj?.tasks?.find(t => t.id === taskId);
    if (task) task.completed = !task.completed;
    Storage.set('projects', data);
    renderProjectDetail();
  }

  function deleteTask(taskId) {
    const data = Storage.get('projects');
    const proj = data.projects.find(p => p.id === currentProjectId);
    if (proj) proj.tasks = proj.tasks.filter(t => t.id !== taskId);
    Storage.set('projects', data);
    renderProjectDetail();
  }

  function addProjectResource() {
    const title = document.getElementById('project-resource-title').value.trim();
    const url = document.getElementById('project-resource-url').value.trim();
    const type = document.getElementById('project-resource-type').value;
    if (!title || !currentProjectId) return;

    const data = Storage.get('projects');
    const proj = data.projects.find(p => p.id === currentProjectId);
    if (!proj) return;
    if (!proj.resources) proj.resources = [];
    proj.resources.push({ id: Storage.uuid(), title, url, type });
    Storage.set('projects', data);
    document.getElementById('project-resource-title').value = '';
    document.getElementById('project-resource-url').value = '';
    renderProjectDetail();
    App.toast('Resource attached!', 'success');
  }

  function renderProjectResources(proj) {
    const list = document.getElementById('project-resource-list');
    const resources = proj.resources || [];
    const labels = { paper: 'Paper', repo: 'Repo', dataset: 'Dataset', docs: 'Docs', other: 'Link' };

    list.innerHTML = resources.length === 0
      ? '<div class="mu" style="padding:10px 0">No papers or resources attached yet.</div>'
      : resources.map(r => `
          <div class="vid">
            <span class="badge ac">${labels[r.type] || 'Link'}</span>
            <span class="vid-title">
              ${r.url ? `<a href="${escapeHtml(r.url)}" target="_blank" rel="noopener">${escapeHtml(r.title)} ↗</a>` : escapeHtml(r.title)}
            </span>
            <button class="del-x" onclick="Projects.deleteResource('${r.id}')" title="Delete" type="button">✕</button>
          </div>
        `).join('');
  }

  function deleteResource(rId) {
    const data = Storage.get('projects');
    const proj = data.projects.find(p => p.id === currentProjectId);
    if (proj) proj.resources = proj.resources.filter(r => r.id !== rId);
    Storage.set('projects', data);
    renderProjectDetail();
  }

  function addExperiment() {
    const setupInput = document.getElementById('exp-setup');
    const resultInput = document.getElementById('exp-result');
    const setup = setupInput.value.trim();
    const result = resultInput.value.trim();
    if (!setup || !currentProjectId) return;

    const data = Storage.get('projects');
    const proj = data.projects.find(p => p.id === currentProjectId);
    if (!proj) return;
    if (!proj.experiments) proj.experiments = [];
    proj.experiments.push({ id: Storage.uuid(), setup, result: result || 'Running' });
    Storage.set('projects', data);
    setupInput.value = '';
    resultInput.value = '';
    renderProjectDetail();
  }

  function renderProjectExperiments(proj) {
    const body = document.getElementById('project-experiments-body');
    const exps = proj.experiments || [];
    body.innerHTML = exps.length === 0
      ? '<tr><td colspan="4" class="mu">No experiments logged yet.</td></tr>'
      : exps.map((e, i) => `
          <tr>
            <td class="mu">E${i + 1}</td>
            <td>${escapeHtml(e.setup)}</td>
            <td>${escapeHtml(e.result)}</td>
            <td><button class="del-x" onclick="Projects.deleteExperiment('${e.id}')" title="Delete" type="button">✕</button></td>
          </tr>
        `).join('');
  }

  function deleteExperiment(expId) {
    const data = Storage.get('projects');
    const proj = data.projects.find(p => p.id === currentProjectId);
    if (proj && proj.experiments) {
      proj.experiments = proj.experiments.filter(e => e.id !== expId);
      Storage.set('projects', data);
      renderProjectDetail();
    }
  }

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = String(text || '');
    return div.innerHTML;
  }

  return {
    init, refresh, openProject, showProjectList,
    toggleTask, deleteTask,
    deleteResource,
    deleteExperiment,
  };
})();
