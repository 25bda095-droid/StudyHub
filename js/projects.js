/* ═══════════════════════════════════════
   StudyHub — Projects & Research Tracker
   ═══════════════════════════════════════ */

const Projects = (() => {
  let currentProjectId = null;
  let editingProjectId = null;

  function init() {
    initProjectModal();
    initProjectDetail();
    refresh();
  }

  function refresh() {
    if (currentProjectId && Storage.get('projects').projects.some(p => p.id === currentProjectId)) {
      renderProjectDetail();
    } else {
      currentProjectId = null;
      document.getElementById('project-detail-view').style.display = 'none';
      document.querySelector('.projects-header').style.display = '';
      document.getElementById('projects-grid').style.display = '';
      renderProjectGrid();
    }
  }

  function initProjectModal() {
    document.getElementById('add-project-btn').addEventListener('click', () => {
      editingProjectId = null;
      document.getElementById('project-modal-title').textContent = '➕ New Project';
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

    const tagsRaw = document.getElementById('project-tags-input').value;
    const tags = tagsRaw.split(',').map(t => t.trim()).filter(Boolean);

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
        notes: '',
        createdAt: new Date().toISOString(),
      });
    }

    Storage.set('projects', data);
    document.getElementById('project-modal').classList.remove('active');
    renderProjectGrid();
    if (editingProjectId) openProject(editingProjectId);
    editingProjectId = null;
    App.toast('Project saved!', 'success');
  }

  function renderProjectGrid() {
    const data = Storage.get('projects');
    const grid = document.getElementById('projects-grid');
    const empty = document.getElementById('projects-empty');

    if (data.projects.length === 0) {
      grid.innerHTML = '';
      empty.style.display = '';
      return;
    }

    empty.style.display = 'none';
    const statusIcons = { planning: '💡', 'in-progress': '🔨', completed: '✅', 'on-hold': '⏸️' };
    const statusLabels = { planning: 'Planning', 'in-progress': 'In Progress', completed: 'Completed', 'on-hold': 'On Hold' };

    grid.innerHTML = data.projects.map(p => {
      const tasksDone = p.tasks ? p.tasks.filter(t => t.completed).length : 0;
      const tasksTotal = p.tasks ? p.tasks.length : 0;
      const papersCount = p.resources ? p.resources.length : 0;

      return `
        <div class="project-card" onclick="Projects.openProject('${p.id}')">
          <div class="project-card-header">
            <h4>${escapeHtml(p.title)}</h4>
            <span class="badge badge-${p.status}">${statusIcons[p.status]} ${statusLabels[p.status]}</span>
          </div>
          <p class="project-desc">${escapeHtml(p.description || 'No description')}</p>
          ${(p.tags && p.tags.length) ? `<div class="tag-row">${p.tags.map(t => `<span class="tag-chip">${escapeHtml(t)}</span>`).join('')}</div>` : ''}
          <div class="project-card-footer">
            <span>📋 ${tasksDone}/${tasksTotal} tasks · 📄 ${papersCount} refs</span>
            <span class="badge badge-${p.priority}">${p.priority}</span>
          </div>
        </div>
      `;
    }).join('');
  }

  function initProjectDetail() {
    document.getElementById('back-to-projects').addEventListener('click', () => {
      document.getElementById('project-detail-view').style.display = 'none';
      document.querySelector('.projects-header').style.display = '';
      document.getElementById('projects-grid').style.display = '';
      currentProjectId = null;
      renderProjectGrid();
    });

    document.getElementById('edit-project-btn').addEventListener('click', () => {
      if (!currentProjectId) return;
      const proj = Storage.get('projects').projects.find(p => p.id === currentProjectId);
      if (!proj) return;
      editingProjectId = currentProjectId;
      document.getElementById('project-modal-title').textContent = '✏️ Edit Project';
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
      currentProjectId = null;
      refresh();
      App.toast('Project deleted', 'info');
    });

    document.getElementById('project-task-add').addEventListener('click', addProjectTask);
    document.getElementById('project-task-input').addEventListener('keydown', e => {
      if (e.key === 'Enter') addProjectTask();
    });
    document.getElementById('project-resource-add').addEventListener('click', addProjectResource);
    document.getElementById('save-project-notes').addEventListener('click', () => {
      const data = Storage.get('projects');
      const proj = data.projects.find(p => p.id === currentProjectId);
      if (proj) proj.notes = document.getElementById('project-notes').value;
      Storage.set('projects', data);
      App.toast('Project notes saved!', 'success');
    });
  }

  function openProject(id) {
    currentProjectId = id;
    document.querySelector('.projects-header').style.display = 'none';
    document.getElementById('projects-grid').style.display = 'none';
    document.getElementById('projects-empty').style.display = 'none';
    document.getElementById('project-detail-view').style.display = '';
    renderProjectDetail();
  }

  function renderProjectDetail() {
    const proj = Storage.get('projects').projects.find(p => p.id === currentProjectId);
    if (!proj) return;

    const statusIcons = { planning: '💡', 'in-progress': '🔨', completed: '✅', 'on-hold': '⏸️' };
    const statusLabels = { planning: 'Planning', 'in-progress': 'In Progress', completed: 'Completed', 'on-hold': 'On Hold' };

    document.getElementById('pd-title').textContent = proj.title;
    document.getElementById('pd-status').textContent = `${statusIcons[proj.status]} ${statusLabels[proj.status]}`;
    document.getElementById('pd-status').className = `badge badge-${proj.status}`;
    document.getElementById('pd-priority').textContent = proj.priority;
    document.getElementById('pd-priority').className = `badge badge-${proj.priority}`;
    document.getElementById('pd-description').textContent = proj.description || '';
    document.getElementById('pd-tags').innerHTML = (proj.tags || []).map(t => `<span class="tag-chip">${escapeHtml(t)}</span>`).join('');

    let dateText = '';
    if (proj.startDate) dateText += `Started: ${proj.startDate}`;
    if (proj.targetDate) dateText += ` · Target: ${proj.targetDate}`;
    document.getElementById('pd-dates').textContent = dateText;

    renderProjectTasks(proj);
    renderProjectResources(proj);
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
    const pct = total > 0 ? (done / total) * 100 : 0;

    document.getElementById('project-task-progress').style.width = pct + '%';
    document.getElementById('project-task-progress-text').textContent = `${done}/${total}`;

    list.innerHTML = tasks.length === 0
      ? '<li class="task-item"><span class="muted-hint">No tasks yet. Add implementation milestones above.</span></li>'
      : tasks.map(t => `
          <li class="task-item" data-id="${t.id}">
            <input type="checkbox" ${t.completed ? 'checked' : ''} onchange="Projects.toggleTask('${t.id}')">
            <span class="task-text ${t.completed ? 'completed' : ''}">${escapeHtml(t.text)}</span>
            <button class="delete-task" onclick="Projects.deleteTask('${t.id}')">✕</button>
          </li>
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
    const icons = { paper: '📄', repo: '💻', dataset: '📊', docs: '📋', other: '🔗' };

    list.innerHTML = resources.length === 0
      ? '<li class="resource-item"><span class="muted-hint">No papers or resources attached yet.</span></li>'
      : resources.map(r => `
          <li class="resource-item">
            <span>${icons[r.type] || '🔗'}</span>
            ${r.url ? `<a href="${escapeHtml(r.url)}" target="_blank" rel="noopener">${escapeHtml(r.title)}</a>` : `<span style="flex:1">${escapeHtml(r.title)}</span>`}
            <button class="delete-task" onclick="Projects.deleteResource('${r.id}')">✕</button>
          </li>
        `).join('');
  }

  function deleteResource(rId) {
    const data = Storage.get('projects');
    const proj = data.projects.find(p => p.id === currentProjectId);
    if (proj) proj.resources = proj.resources.filter(r => r.id !== rId);
    Storage.set('projects', data);
    renderProjectDetail();
  }

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  return { init, refresh, openProject, toggleTask, deleteTask, deleteResource };
})();
