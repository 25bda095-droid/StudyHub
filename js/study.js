/* ═══════════════════════════════════════
   StudyHub — Study Dashboard
   Multi-Strategy YouTube Playlist Extractor + Materials + Notes
   ═══════════════════════════════════════ */

const Study = (() => {
  let currentSubjectId = null;
  let selectedColor = '#4CAF50';
  let editingSubjectId = null;
  let materialFilter = 'all';

  const PIPED_INSTANCES = [
    'https://pipedapi.kavin.rocks',
    'https://pipedapi.adminforge.de',
    'https://api.piped.private.coffee',
    'https://pipedapi.drgns.space',
  ];

  const INVIDIOUS_INSTANCES = [
    'https://inv.nadeko.net',
    'https://invidious.nerdvpn.de',
    'https://yewtu.be',
    'https://invidious.privacyredirect.com',
  ];

  function init() {
    initSubjectUI();
    initTabUI();
    initPlaylistUI();
    initMaterialUI();
    initNotesUI();
    refresh();
  }

  function refresh() {
    renderSubjectList();
    const subjects = Storage.get('study').subjects;
    if (subjects.length > 0 && !currentSubjectId) {
      selectSubject(subjects[0].id);
    } else if (currentSubjectId && subjects.some(s => s.id === currentSubjectId)) {
      renderSubjectDetail();
    } else {
      currentSubjectId = null;
      document.getElementById('subject-detail').style.display = 'none';
      document.getElementById('study-empty').style.display = '';
    }
  }

  // ════════ SUBJECT MANAGEMENT ════════
  function initSubjectUI() {
    document.getElementById('add-subject-btn').addEventListener('click', () => {
      editingSubjectId = null;
      document.getElementById('subject-modal-title').textContent = '➕ New Subject';
      document.getElementById('subject-name-input').value = '';
      selectedColor = '#4CAF50';
      document.querySelectorAll('.color-opt').forEach(c => c.classList.toggle('selected', c.dataset.color === selectedColor));
      document.getElementById('subject-modal').classList.add('active');
    });

    document.querySelectorAll('.color-opt').forEach(opt => {
      opt.addEventListener('click', () => {
        selectedColor = opt.dataset.color;
        document.querySelectorAll('.color-opt').forEach(c => c.classList.toggle('selected', c === opt));
      });
    });

    document.getElementById('save-subject-btn').addEventListener('click', saveSubject);

    document.getElementById('edit-subject-btn').addEventListener('click', () => {
      if (!currentSubjectId) return;
      const subj = Storage.get('study').subjects.find(s => s.id === currentSubjectId);
      if (!subj) return;
      editingSubjectId = currentSubjectId;
      document.getElementById('subject-modal-title').textContent = '✏️ Edit Subject';
      document.getElementById('subject-name-input').value = subj.name;
      selectedColor = subj.color;
      document.querySelectorAll('.color-opt').forEach(c => c.classList.toggle('selected', c.dataset.color === selectedColor));
      document.getElementById('subject-modal').classList.add('active');
    });

    document.getElementById('delete-subject-btn').addEventListener('click', () => {
      if (!currentSubjectId || !confirm('Delete this subject and all its playlists, papers & notes?')) return;
      const data = Storage.get('study');
      data.subjects = data.subjects.filter(s => s.id !== currentSubjectId);
      Storage.set('study', data);
      currentSubjectId = null;
      refresh();
      App.toast('Subject deleted', 'info');
    });
  }

  function saveSubject() {
    const name = document.getElementById('subject-name-input').value.trim();
    if (!name) return;

    const data = Storage.get('study');
    if (editingSubjectId) {
      const subj = data.subjects.find(s => s.id === editingSubjectId);
      if (subj) { subj.name = name; subj.color = selectedColor; }
    } else {
      const newId = Storage.uuid();
      data.subjects.push({ id: newId, name, color: selectedColor, playlists: [], materials: [], notes: '' });
      currentSubjectId = newId;
    }

    Storage.set('study', data);
    document.getElementById('subject-modal').classList.remove('active');
    renderSubjectList();
    if (currentSubjectId) selectSubject(currentSubjectId);
    editingSubjectId = null;
    App.toast('Subject saved!', 'success');
  }

  function renderSubjectList() {
    const data = Storage.get('study');
    const list = document.getElementById('subject-list');
    document.getElementById('overall-study-stat').textContent = `${data.subjects.length} subject${data.subjects.length === 1 ? '' : 's'}`;

    list.innerHTML = data.subjects.map(s => {
      const totalVideos = (s.playlists || []).reduce((sum, p) => sum + (p.videos ? p.videos.length : 0), 0);
      const doneVideos = (s.playlists || []).reduce((sum, p) => sum + (p.videos ? p.videos.filter(v => v.completed).length : 0), 0);
      const pct = totalVideos > 0 ? Math.round((doneVideos / totalVideos) * 100) : 0;

      return `
        <li class="subject-item ${s.id === currentSubjectId ? 'active' : ''}" onclick="Study.selectSubject('${s.id}')">
          <div class="subject-dot" style="background:${s.color}"></div>
          <span class="subject-name">${escapeHtml(s.name)}</span>
          <span class="subject-progress">${pct}%</span>
        </li>
      `;
    }).join('');
  }

  function selectSubject(id) {
    currentSubjectId = id;
    document.getElementById('study-empty').style.display = 'none';
    document.getElementById('subject-detail').style.display = '';
    renderSubjectList();
    renderSubjectDetail();
  }

  function renderSubjectDetail() {
    const subj = Storage.get('study').subjects.find(s => s.id === currentSubjectId);
    if (!subj) return;

    const totalVideos = (subj.playlists || []).reduce((sum, p) => sum + p.videos.length, 0);
    const doneVideos = (subj.playlists || []).reduce((sum, p) => sum + p.videos.filter(v => v.completed).length, 0);
    const totalPapers = (subj.materials || []).length;

    const titleEl = document.getElementById('subject-title');
    titleEl.textContent = subj.name;
    titleEl.style.borderLeft = `4px solid ${subj.color}`;
    titleEl.style.paddingLeft = '12px';
    document.getElementById('subject-summary').textContent =
      `${doneVideos}/${totalVideos} videos completed · ${totalPapers} research papers/materials`;

    renderPlaylists(subj);
    renderMaterials(subj);
    const notesEl = document.getElementById('subject-notes');
    notesEl.value = subj.notes || '';
    document.getElementById('notes-char-count').textContent = `${notesEl.value.length} chars`;
  }

  // ════════ TABS ════════
  function initTabUI() {
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
      });
    });
  }

  // ════════ YOUTUBE PLAYLIST EXTRACTION ════════
  function initPlaylistUI() {
    document.getElementById('add-playlist-btn').addEventListener('click', () => extractAndSavePlaylist());
    document.getElementById('manual-playlist-btn').addEventListener('click', () => {
      if (!currentSubjectId) { App.toast('Select a subject first!', 'info'); return; }
      document.getElementById('bulk-pl-title').value = '';
      document.getElementById('bulk-pl-url').value = '';
      document.getElementById('bulk-pl-items').value = '';
      document.getElementById('bulk-playlist-modal').classList.add('active');
    });
    document.getElementById('save-bulk-pl-btn').addEventListener('click', saveBulkPlaylist);
  }

  function saveBulkPlaylist() {
    const title = document.getElementById('bulk-pl-title').value.trim() || 'Custom Topic Checklist';
    const url = document.getElementById('bulk-pl-url').value.trim();
    const lines = document.getElementById('bulk-pl-items').value
      .split('\n')
      .map(l => l.trim())
      .filter(Boolean);

    if (lines.length === 0) return;

    const data = Storage.get('study');
    const subj = data.subjects.find(s => s.id === currentSubjectId);
    if (!subj) return;

    subj.playlists.push({
      id: Storage.uuid(),
      url,
      title,
      videos: lines.map((line, i) => {
        const parts = line.split('|').map(x => x.trim());
        let videoId = '';
        if (parts[1]) {
          try {
            const u = new URL(parts[1]);
            videoId = u.searchParams.get('v') || '';
          } catch {}
        }
        return {
          id: Storage.uuid(),
          videoId,
          customUrl: parts[1] || '',
          title: parts[0],
          index: i + 1,
          completed: false,
          revision: false,
          notes: '',
        };
      }),
    });

    Storage.set('study', data);
    document.getElementById('bulk-playlist-modal').classList.remove('active');
    renderSubjectDetail();
    renderSubjectList();
    App.toast(`Added ${lines.length} topics!`, 'success');
  }

  async function extractAndSavePlaylist(refreshPlaylistId = null) {
    if (!currentSubjectId) { App.toast('Select a subject first!', 'info'); return; }

    let url = '';
    const data = Storage.get('study');
    const subj = data.subjects.find(s => s.id === currentSubjectId);
    if (!subj) return;

    if (refreshPlaylistId) {
      const existing = subj.playlists.find(p => p.id === refreshPlaylistId);
      if (!existing || !existing.url) {
        App.toast('No YouTube playlist URL attached to refresh.', 'error');
        return;
      }
      url = existing.url;
    } else {
      url = document.getElementById('playlist-url').value.trim();
    }

    const playlistId = extractPlaylistId(url);
    if (!playlistId) {
      App.toast('Invalid YouTube playlist URL! Needs ?list=... parameter.', 'error');
      return;
    }

    const loading = document.getElementById('playlist-loading');
    const loadingText = document.getElementById('playlist-loading-text');
    loading.style.display = 'flex';
    loadingText.textContent = 'Extracting videos from YouTube playlist (trying API / Piped / Invidious / HTML fallback)...';

    try {
      const result = await fetchPlaylistVideos(playlistId);
      if (!result || !result.videos || result.videos.length === 0) {
        App.toast('Could not auto-fetch playlist right now (CORS/rate-limit). Add a free YouTube API key in Settings or use "Bulk Paste"!', 'error');
        loading.style.display = 'none';
        return;
      }

      if (refreshPlaylistId) {
        const existing = subj.playlists.find(p => p.id === refreshPlaylistId);
        const oldByTitle = new Map((existing.videos || []).map(v => [v.title, v]));
        const oldByVidId = new Map((existing.videos || []).filter(v => v.videoId).map(v => [v.videoId, v]));
        existing.title = result.title || existing.title;
        existing.videos = result.videos.map((v, i) => {
          const prev = oldByVidId.get(v.videoId) || oldByTitle.get(v.title);
          return {
            id: prev ? prev.id : Storage.uuid(),
            videoId: v.videoId,
            title: v.title,
            index: i + 1,
            completed: prev ? prev.completed : false,
            revision: prev ? prev.revision : false,
            notes: prev ? prev.notes : '',
          };
        });
        App.toast(`Refreshed playlist: ${result.videos.length} videos synced!`, 'success');
      } else {
        subj.playlists.push({
          id: Storage.uuid(),
          url,
          title: result.title || `YouTube Playlist (${result.videos.length} videos)`,
          videos: result.videos.map((v, i) => ({
            id: Storage.uuid(),
            videoId: v.videoId,
            title: v.title,
            index: i + 1,
            completed: false,
            revision: false,
            notes: '',
          })),
        });
        document.getElementById('playlist-url').value = '';
        App.toast(`Extracted ${result.videos.length} videos!`, 'success');
      }

      Storage.set('study', data);
      renderSubjectDetail();
      renderSubjectList();
    } catch (e) {
      console.error('Playlist extraction error:', e);
      App.toast('Extraction failed. Try adding a YouTube API key in Settings or use Bulk Paste.', 'error');
    }

    loading.style.display = 'none';
  }

  function extractPlaylistId(url) {
    try {
      const u = new URL(url);
      return u.searchParams.get('list');
    } catch {
      const match = url.match(/[?&]list=([^&]+)/);
      return match ? match[1] : null;
    }
  }

  async function fetchPlaylistVideos(playlistId) {
    const settings = Storage.get('settings');
    if (settings.youtubeApiKey) {
      try {
        const res = await fetchWithYouTubeAPI(playlistId, settings.youtubeApiKey);
        if (res && res.videos.length > 0) return res;
      } catch (e) { console.warn('YT API failed, trying fallbacks', e); }
    }

    const piped = await fetchWithPiped(playlistId);
    if (piped && piped.videos.length > 0) return piped;

    const inv = await fetchWithInvidious(playlistId);
    if (inv && inv.videos.length > 0) return inv;

    const htmlParsed = await fetchWithCorsProxyHtml(playlistId);
    if (htmlParsed && htmlParsed.videos.length > 0) return htmlParsed;

    return null;
  }

  async function fetchWithYouTubeAPI(playlistId, apiKey) {
    const videos = [];
    let pageToken = '';
    let playlistTitle = '';

    try {
      const metaResp = await fetch(`https://www.googleapis.com/youtube/v3/playlists?part=snippet&id=${playlistId}&key=${apiKey}`);
      if (metaResp.ok) {
        const meta = await metaResp.json();
        playlistTitle = meta.items?.[0]?.snippet?.title || '';
      }
    } catch {}

    do {
      const url = `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&maxResults=50&playlistId=${playlistId}&key=${apiKey}${pageToken ? '&pageToken=' + pageToken : ''}`;
      const resp = await fetch(url);
      if (!resp.ok) throw new Error('YouTube API error');
      const data = await resp.json();
      for (const item of data.items || []) {
        const title = item.snippet?.title;
        const videoId = item.snippet?.resourceId?.videoId;
        if (videoId && title && title !== 'Private video' && title !== 'Deleted video') {
          videos.push({ videoId, title });
        }
      }
      pageToken = data.nextPageToken || '';
    } while (pageToken);

    return { title: playlistTitle, videos };
  }

  async function fetchWithPiped(playlistId) {
    for (const instance of PIPED_INSTANCES) {
      try {
        const resp = await fetch(`${instance}/playlists/${playlistId}`, { signal: AbortSignal.timeout(8000) });
        if (!resp.ok) continue;
        const data = await resp.json();
        if (data.relatedStreams && data.relatedStreams.length > 0) {
          const videos = data.relatedStreams.map(v => ({
            videoId: (v.url || '').replace('/watch?v=', '').split('&')[0],
            title: v.title || 'Untitled Video',
          })).filter(v => v.videoId);
          return { title: data.name || '', videos };
        }
      } catch { continue; }
    }
    return null;
  }

  async function fetchWithInvidious(playlistId) {
    for (const instance of INVIDIOUS_INSTANCES) {
      try {
        const resp = await fetch(`${instance}/api/v1/playlists/${playlistId}`, { signal: AbortSignal.timeout(8000) });
        if (!resp.ok) continue;
        const data = await resp.json();
        if (data.videos && data.videos.length > 0) {
          return {
            title: data.title || '',
            videos: data.videos.map(v => ({ videoId: v.videoId, title: v.title })),
          };
        }
      } catch { continue; }
    }
    return null;
  }

  async function fetchWithCorsProxyHtml(playlistId) {
    const ytUrl = `https://www.youtube.com/playlist?list=${playlistId}`;
    const proxies = [
      `https://api.allorigins.win/raw?url=${encodeURIComponent(ytUrl)}`,
      `https://corsproxy.io/?${encodeURIComponent(ytUrl)}`,
    ];
    for (const proxyUrl of proxies) {
      try {
        const resp = await fetch(proxyUrl, { signal: AbortSignal.timeout(10000) });
        if (!resp.ok) continue;
        const html = await resp.text();
        const match = html.match(/var ytInitialData = (\{.*?\});<\/script>/s);
        if (!match) continue;
        const data = JSON.parse(match[1]);
        const title = data?.metadata?.playlistMetadataRenderer?.title || '';
        const tabs = data?.contents?.twoColumnBrowseResultsRenderer?.tabs || [];
        const items = tabs[0]?.tabRenderer?.content?.sectionListRenderer?.contents?.[0]
          ?.itemSectionRenderer?.contents?.[0]?.playlistVideoListRenderer?.contents || [];
        const videos = [];
        for (const item of items) {
          const r = item.playlistVideoRenderer;
          if (r && r.videoId) {
            const t = r.title?.runs?.[0]?.text || r.title?.simpleText || 'Untitled';
            videos.push({ videoId: r.videoId, title: t });
          }
        }
        if (videos.length > 0) return { title, videos };
      } catch { continue; }
    }
    return null;
  }

  function renderPlaylists(subj) {
    const container = document.getElementById('playlists-container');
    if (!subj.playlists || subj.playlists.length === 0) {
      container.innerHTML = '<div class="empty-state"><p>No playlists yet. Paste a YouTube playlist URL above to extract all video topics automatically.</p></div>';
      return;
    }

    container.innerHTML = subj.playlists.map((pl, idx) => {
      const done = pl.videos.filter(v => v.completed).length;
      const total = pl.videos.length;
      const revision = pl.videos.filter(v => v.revision).length;
      const pct = total > 0 ? Math.round((done / total) * 100) : 0;
      const listId = extractPlaylistId(pl.url || '');

      return `
        <div class="playlist-card" data-playlist="${pl.id}">
          <div class="playlist-header" onclick="Study.togglePlaylistExpand('${pl.id}')">
            <div class="playlist-header-left">
              <h4>${escapeHtml(pl.title)}</h4>
              <div class="playlist-progress-mini">
                <div class="progress-bar"><div class="progress-fill" style="width:${pct}%"></div></div>
                <span>${done}/${total} (${pct}%)</span>
                ${revision > 0 ? `<span>· 🔄 ${revision}</span>` : ''}
              </div>
            </div>
            <div class="playlist-actions">
              ${pl.url ? `<button class="btn btn-secondary btn-sm" onclick="event.stopPropagation(); Study.refreshPlaylist('${pl.id}')" title="Re-extract full live video list from YouTube">🔄 Sync YT</button>` : ''}
              <button class="btn btn-danger btn-sm" onclick="event.stopPropagation(); Study.deletePlaylist('${pl.id}')" title="Delete playlist">🗑️</button>
              <button class="playlist-toggle ${idx === 0 ? 'expanded' : ''}" data-playlist="${pl.id}">▼</button>
            </div>
          </div>
          <div class="playlist-videos ${idx === 0 ? 'expanded' : ''}" id="pv-${pl.id}">
            <div class="playlist-filter">
              <button class="filter-btn active" onclick="Study.filterVideos('${pl.id}', 'all', this)">All (${total})</button>
              <button class="filter-btn" onclick="Study.filterVideos('${pl.id}', 'pending', this)">Pending (${total - done})</button>
              <button class="filter-btn" onclick="Study.filterVideos('${pl.id}', 'completed', this)">Completed (${done})</button>
              <button class="filter-btn" onclick="Study.filterVideos('${pl.id}', 'revision', this)">Needs Revision (${revision})</button>
              <input type="text" class="playlist-search" placeholder="Search topics..." oninput="Study.searchPlaylist('${pl.id}', this.value)">
            </div>
            <ul class="video-list">
              ${pl.videos.map((v, i) => {
                const href = v.videoId
                  ? `https://www.youtube.com/watch?v=${v.videoId}${listId ? '&list=' + listId : ''}`
                  : (v.customUrl || pl.url || '#');
                return `
                  <li class="video-item" data-video="${v.id}" data-title="${escapeHtml(v.title.toLowerCase())}" data-status="${v.completed ? 'completed' : 'pending'}${v.revision ? ' revision' : ''}">
                    <span class="video-index">${i + 1}</span>
                    <span class="video-title ${v.completed ? 'completed' : ''}">
                      <a href="${escapeHtml(href)}" target="_blank" rel="noopener">${escapeHtml(v.title)}</a>
                    </span>
                    <div class="video-checks">
                      <label title="Mark completed">
                        <input type="checkbox" ${v.completed ? 'checked' : ''} onchange="Study.toggleVideoComplete('${pl.id}', '${v.id}')"> Done
                      </label>
                      <label title="Mark for revision">
                        <input type="checkbox" ${v.revision ? 'checked' : ''} onchange="Study.toggleVideoRevision('${pl.id}', '${v.id}')"> Rev
                      </label>
                      <button class="video-note-btn ${v.notes ? 'has-note' : ''}" onclick="Study.editVideoNote('${pl.id}', '${v.id}')" title="${v.notes ? escapeHtml(v.notes) : 'Add note'}">📝</button>
                    </div>
                  </li>
                `;
              }).join('')}
            </ul>
          </div>
        </div>
      `;
    }).join('');
  }

  function togglePlaylistExpand(plId) {
    document.getElementById(`pv-${plId}`).classList.toggle('expanded');
    document.querySelector(`.playlist-toggle[data-playlist="${plId}"]`).classList.toggle('expanded');
  }

  function filterVideos(plId, filter, btn) {
    const container = document.getElementById(`pv-${plId}`);
    container.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    container.dataset.filter = filter;
    applyVideoFilters(plId);
  }

  function searchPlaylist(plId, query) {
    const container = document.getElementById(`pv-${plId}`);
    container.dataset.search = query.trim().toLowerCase();
    applyVideoFilters(plId);
  }

  function applyVideoFilters(plId) {
    const container = document.getElementById(`pv-${plId}`);
    const filter = container.dataset.filter || 'all';
    const search = container.dataset.search || '';
    container.querySelectorAll('.video-item').forEach(item => {
      const status = item.dataset.status;
      const title = item.dataset.title || '';
      const matchesFilter =
        filter === 'all' ||
        (filter === 'completed' && status.includes('completed')) ||
        (filter === 'pending' && !status.includes('completed')) ||
        (filter === 'revision' && status.includes('revision'));
      const matchesSearch = !search || title.includes(search);
      item.style.display = matchesFilter && matchesSearch ? '' : 'none';
    });
  }

  function toggleVideoComplete(plId, vId) {
    const data = Storage.get('study');
    const subj = data.subjects.find(s => s.id === currentSubjectId);
    const pl = subj?.playlists.find(p => p.id === plId);
    const video = pl?.videos.find(v => v.id === vId);
    if (video) video.completed = !video.completed;
    Storage.set('study', data);
    renderSubjectDetail();
    renderSubjectList();
  }

  function toggleVideoRevision(plId, vId) {
    const data = Storage.get('study');
    const subj = data.subjects.find(s => s.id === currentSubjectId);
    const pl = subj?.playlists.find(p => p.id === plId);
    const video = pl?.videos.find(v => v.id === vId);
    if (video) video.revision = !video.revision;
    Storage.set('study', data);
    renderSubjectDetail();
  }

  function editVideoNote(plId, vId) {
    const data = Storage.get('study');
    const subj = data.subjects.find(s => s.id === currentSubjectId);
    const pl = subj?.playlists.find(p => p.id === plId);
    const video = pl?.videos.find(v => v.id === vId);
    if (!video) return;
    const note = prompt(`Note for "${video.title}":`, video.notes || '');
    if (note === null) return;
    video.notes = note.trim();
    Storage.set('study', data);
    renderSubjectDetail();
  }

  function deletePlaylist(plId) {
    if (!confirm('Delete this playlist?')) return;
    const data = Storage.get('study');
    const subj = data.subjects.find(s => s.id === currentSubjectId);
    if (subj) subj.playlists = subj.playlists.filter(p => p.id !== plId);
    Storage.set('study', data);
    renderSubjectDetail();
    renderSubjectList();
    App.toast('Playlist deleted', 'info');
  }

  // ════════ MATERIALS & RESEARCH PAPERS ════════
  function initMaterialUI() {
    document.getElementById('add-material-btn').addEventListener('click', addMaterial);
    document.querySelectorAll('#material-filters .filter-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        materialFilter = btn.dataset.mfilter;
        document.querySelectorAll('#material-filters .filter-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const subj = Storage.get('study').subjects.find(s => s.id === currentSubjectId);
        if (subj) renderMaterials(subj);
      });
    });
  }

  function addMaterial() {
    const title = document.getElementById('material-title').value.trim();
    const url = document.getElementById('material-url').value.trim();
    const type = document.getElementById('material-type').value;
    const notes = document.getElementById('material-note-input').value.trim();
    if (!title || !currentSubjectId) return;

    const data = Storage.get('study');
    const subj = data.subjects.find(s => s.id === currentSubjectId);
    if (!subj) return;

    subj.materials.push({ id: Storage.uuid(), title, url, type, status: 'to-read', notes });
    Storage.set('study', data);
    document.getElementById('material-title').value = '';
    document.getElementById('material-url').value = '';
    document.getElementById('material-note-input').value = '';
    renderSubjectDetail();
    App.toast('Research material attached!', 'success');
  }

  function renderMaterials(subj) {
    const container = document.getElementById('materials-container');
    const typeIcons = {
      paper: '📄', scratch: '🛠️', 'open-problem': '🔬',
      article: '📰', book: '📕', docs: '📋', other: '📎',
    };
    const typeLabels = {
      paper: 'Paper', scratch: 'From Scratch', 'open-problem': 'Open Problem',
      article: 'Article', book: 'Book', docs: 'Docs', other: 'Other',
    };
    const statusLabels = { 'to-read': '📋 To Read', reading: '📖 Reading', completed: '✅ Done' };

    const items = (subj.materials || []).filter(m => {
      if (materialFilter === 'all') return true;
      if (['to-read', 'reading', 'completed'].includes(materialFilter)) return m.status === materialFilter;
      return m.type === materialFilter;
    });

    if (items.length === 0) {
      container.innerHTML = '<div class="empty-state"><p>No matching materials. Attach research papers, open problems, or build-from-scratch blueprints above.</p></div>';
      return;
    }

    container.innerHTML = items.map(m => `
      <div class="material-item">
        <span class="material-type-icon" title="${typeLabels[m.type] || 'Material'}">${typeIcons[m.type] || '📎'}</span>
        <div class="material-info">
          <div class="material-title">
            ${m.url ? `<a href="${escapeHtml(m.url)}" target="_blank" rel="noopener">${escapeHtml(m.title)}</a>` : escapeHtml(m.title)}
          </div>
          ${m.notes ? `<div class="material-subnote">${escapeHtml(m.notes)}</div>` : ''}
        </div>
        <div class="material-meta-actions">
          <button class="material-status ${m.status}" onclick="Study.cycleStatus('${m.id}')">${statusLabels[m.status] || '📋 To Read'}</button>
          <button class="delete-task" onclick="Study.deleteMaterial('${m.id}')">✕</button>
        </div>
      </div>
    `).join('');
  }

  function cycleStatus(mId) {
    const data = Storage.get('study');
    const subj = data.subjects.find(s => s.id === currentSubjectId);
    const mat = subj?.materials.find(m => m.id === mId);
    if (!mat) return;
    const cycle = ['to-read', 'reading', 'completed'];
    mat.status = cycle[(cycle.indexOf(mat.status) + 1) % cycle.length];
    Storage.set('study', data);
    renderSubjectDetail();
  }

  function deleteMaterial(mId) {
    const data = Storage.get('study');
    const subj = data.subjects.find(s => s.id === currentSubjectId);
    if (subj) subj.materials = subj.materials.filter(m => m.id !== mId);
    Storage.set('study', data);
    renderSubjectDetail();
  }

  // ════════ NOTES ════════
  function initNotesUI() {
    const editor = document.getElementById('subject-notes');
    editor.addEventListener('input', () => {
      document.getElementById('notes-char-count').textContent = `${editor.value.length} chars`;
    });
    document.getElementById('save-notes-btn').addEventListener('click', () => {
      const data = Storage.get('study');
      const subj = data.subjects.find(s => s.id === currentSubjectId);
      if (!subj) return;
      subj.notes = editor.value;
      Storage.set('study', data);
      App.toast('Subject notes saved!', 'success');
    });
  }

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  return {
    init, refresh, selectSubject,
    refreshPlaylist: id => extractAndSavePlaylist(id),
    togglePlaylistExpand, filterVideos, searchPlaylist,
    toggleVideoComplete, toggleVideoRevision, editVideoNote, deletePlaylist,
    cycleStatus, deleteMaterial,
  };
})();
