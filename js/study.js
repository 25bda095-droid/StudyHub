/* ═══════════════════════════════════════
   StudyHub — Study Dashboard
   Library View + Paginated Playlists + Research Papers + Auto-Save Notes
   ═══════════════════════════════════════ */

const Study = (() => {
  const PAGE_SIZE = 40;
  let currentSubjectId = null;
  let activeTab = 'playlists';
  let selectedColor = '#7f9c78';
  let editingSubjectId = null;
  let materialFilter = 'all';
  let playlistUI = {}; // { [plId]: { open, filter, search, page, showAll } }
  let noteSaveTimer = null;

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
    renderSidebar();
    const subjects = Storage.get('study').subjects;
    if (currentSubjectId && subjects.some(s => s.id === currentSubjectId)) {
      showSubjectDetail(currentSubjectId);
    } else {
      showLibrary();
    }
  }

  function showLibrary() {
    currentSubjectId = null;
    document.getElementById('subject-detail').style.display = 'none';
    document.getElementById('study-library-view').style.display = '';
    renderSidebar();
    renderLibraryGrid();
  }

  function openSubject(id, tabName) {
    currentSubjectId = id;
    if (tabName) activeTab = tabName;
    showSubjectDetail(id);
  }

  function showSubjectDetail(id) {
    currentSubjectId = id;
    document.getElementById('study-library-view').style.display = 'none';
    document.getElementById('subject-detail').style.display = '';
    setTab(activeTab);
    renderSidebar();
    renderSubjectDetail();
  }

  // ════════ SUBJECT MANAGEMENT ════════
  function initSubjectUI() {
    document.getElementById('study-library-btn').addEventListener('click', showLibrary);
    document.getElementById('back-to-library').addEventListener('click', showLibrary);

    document.getElementById('add-subject-btn').addEventListener('click', () => {
      editingSubjectId = null;
      document.getElementById('subject-modal-title').textContent = 'New Subject';
      document.getElementById('subject-name-input').value = '';
      selectedColor = '#7f9c78';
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
      document.getElementById('subject-modal-title').textContent = 'Edit Subject';
      document.getElementById('subject-name-input').value = subj.name;
      selectedColor = subj.color || '#7f9c78';
      document.querySelectorAll('.color-opt').forEach(c => c.classList.toggle('selected', c.dataset.color === selectedColor));
      document.getElementById('subject-modal').classList.add('active');
    });

    document.getElementById('delete-subject-btn').addEventListener('click', () => {
      if (!currentSubjectId || !confirm('Delete this subject and all its playlists, papers & notes?')) return;
      const data = Storage.get('study');
      data.subjects = data.subjects.filter(s => s.id !== currentSubjectId);
      Storage.set('study', data);
      showLibrary();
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
      Storage.set('study', data);
      document.getElementById('subject-modal').classList.remove('active');
      showSubjectDetail(editingSubjectId);
    } else {
      const newId = Storage.uuid();
      data.subjects.push({ id: newId, name, color: selectedColor, playlists: [], materials: [], notes: '' });
      Storage.set('study', data);
      document.getElementById('subject-modal').classList.remove('active');
      showSubjectDetail(newId);
    }

    editingSubjectId = null;
    App.toast('Subject saved!', 'success');
  }

  function subjectStats(s) {
    const totalVideos = (s.playlists || []).reduce((sum, p) => sum + (p.videos ? p.videos.length : 0), 0);
    const doneVideos = (s.playlists || []).reduce((sum, p) => sum + (p.videos ? p.videos.filter(v => v.completed).length : 0), 0);
    const pct = totalVideos > 0 ? Math.round((doneVideos / totalVideos) * 100) : 0;
    const papers = (s.materials || []).length;
    return { totalVideos, doneVideos, pct, papers };
  }

  function renderSidebar() {
    const subjects = Storage.get('study').subjects;
    document.getElementById('overall-study-stat').textContent = String(subjects.length);
    document.getElementById('study-library-btn').classList.toggle('on', !currentSubjectId);

    const list = document.getElementById('subject-list');
    list.innerHTML = subjects.map(s => {
      const st = subjectStats(s);
      return `
        <button class="it ${s.id === currentSubjectId ? 'on' : ''}" onclick="Study.openSubject('${s.id}')" type="button">
          <div style="display:flex;align-items:center;gap:6px">
            <span class="subj-dot" style="background:${s.color || 'var(--ac)'}"></span>
            <span style="flex:1;font-weight:700;font-size:14px">${escapeHtml(s.name)}</span>
            <span class="mu">${st.pct}%</span>
          </div>
          <div class="bar" style="margin-top:6px"><b style="width:${st.pct}%;background:${s.color || 'var(--ac)'}"></b></div>
        </button>
      `;
    }).join('');
  }

  function renderLibraryGrid() {
    const subjects = Storage.get('study').subjects;
    const grid = document.getElementById('study-library-grid');
    const empty = document.getElementById('study-empty');

    if (subjects.length === 0) {
      grid.innerHTML = '';
      empty.style.display = '';
      return;
    }

    empty.style.display = 'none';
    grid.innerHTML = subjects.map(s => {
      const st = subjectStats(s);
      return `
        <div class="card" style="cursor:pointer" onclick="Study.openSubject('${s.id}')">
          <div class="row sub">
            <span class="subj-dot" style="background:${s.color || 'var(--ac)'};width:13px;height:13px"></span>
            <span class="sp"></span>
            <span class="badge ac">${st.pct}%</span>
          </div>
          <h3 style="margin-bottom:6px">${escapeHtml(s.name)}</h3>
          <p class="mu" style="margin-bottom:10px">${st.doneVideos}/${st.totalVideos} videos · ${st.papers} papers & materials</p>
          <div class="bar"><b style="width:${st.pct}%;background:${s.color || 'var(--ac)'}"></b></div>
        </div>
      `;
    }).join('');
  }

  function renderSubjectDetail() {
    const subj = Storage.get('study').subjects.find(s => s.id === currentSubjectId);
    if (!subj) return;

    const st = subjectStats(subj);
    document.getElementById('subject-title').textContent = subj.name;
    document.getElementById('subject-summary').textContent =
      `${st.doneVideos}/${st.totalVideos} videos completed (${st.pct}%) · ${st.papers} research papers & materials`;

    renderPlaylists(subj);
    renderMaterials(subj);
    const notesEl = document.getElementById('subject-notes');
    notesEl.value = subj.notes || '';
    document.getElementById('notes-subject-name').textContent = subj.name;
    document.getElementById('notes-char-count').textContent = `${notesEl.value.length} chars`;
  }

  // ════════ TABS ════════
  function initTabUI() {
    document.querySelectorAll('#study-tabs .tab-btn').forEach(btn => {
      btn.addEventListener('click', () => setTab(btn.dataset.tab));
    });
  }

  function setTab(tabName) {
    activeTab = tabName;
    document.querySelectorAll('#study-tabs .tab-btn').forEach(b => b.classList.toggle('on', b.dataset.tab === tabName));
    document.querySelectorAll('#subject-detail .tab-content').forEach(c => {
      c.style.display = c.id === `tab-${tabName}` ? '' : 'none';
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

    const newPlId = Storage.uuid();
    subj.playlists.push({
      id: newPlId,
      url,
      title,
      videos: lines.map((line, i) => {
        const parts = line.split('|').map(x => x.trim());
        let videoId = '';
        if (parts[1]) {
          try { videoId = new URL(parts[1]).searchParams.get('v') || ''; } catch {}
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

    playlistUI[newPlId] = { open: true, filter: 'all', search: '', page: 1, showAll: false };
    Storage.set('study', data);
    document.getElementById('bulk-playlist-modal').classList.remove('active');
    renderSubjectDetail();
    renderSidebar();
    App.toast(`Added ${lines.length} topics!`, 'success');
  }

  async function extractAndSavePlaylist(refreshPlaylistId = null) {
    if (!currentSubjectId) { App.toast('Select a subject first!', 'info'); return; }

    const data = Storage.get('study');
    const subj = data.subjects.find(s => s.id === currentSubjectId);
    if (!subj) return;

    let url = '';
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
    loading.style.display = '';
    loadingText.textContent = 'Extracting videos from YouTube playlist (API / Piped / Invidious / HTML fallback)...';

    try {
      const result = await fetchPlaylistVideos(playlistId);
      if (!result || !result.videos || result.videos.length === 0) {
        App.toast('Could not auto-fetch playlist right now. Add a free YouTube API key in Settings or use "Bulk Paste"!', 'error');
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
        App.toast(`Synced ${result.videos.length} videos!`, 'success');
      } else {
        const newPlId = Storage.uuid();
        subj.playlists.push({
          id: newPlId,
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
        playlistUI[newPlId] = { open: true, filter: 'all', search: '', page: 1, showAll: false };
        document.getElementById('playlist-url').value = '';
        App.toast(`Extracted ${result.videos.length} videos!`, 'success');
      }

      Storage.set('study', data);
      renderSubjectDetail();
      renderSidebar();
    } catch (e) {
      console.error('Playlist extraction error:', e);
      App.toast('Extraction failed. Try adding a YouTube API key or use Bulk Paste.', 'error');
    }

    loading.style.display = 'none';
  }

  function extractPlaylistId(url) {
    try { return new URL(url).searchParams.get('list'); }
    catch {
      const m = url.match(/[?&]list=([^&]+)/);
      return m ? m[1] : null;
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
          return { title: data.title || '', videos: data.videos.map(v => ({ videoId: v.videoId, title: v.title })) };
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
            videos.push({ videoId: r.videoId, title: r.title?.runs?.[0]?.text || r.title?.simpleText || 'Untitled' });
          }
        }
        if (videos.length > 0) return { title, videos };
      } catch { continue; }
    }
    return null;
  }

  function getPlState(plId, idx) {
    if (!playlistUI[plId]) {
      playlistUI[plId] = { open: idx === 0, filter: 'all', search: '', page: 1, showAll: false };
    }
    return playlistUI[plId];
  }

  function getFilteredVideos(pl, state) {
    const q = (state.search || '').toLowerCase();
    return (pl.videos || []).map((v, i) => ({ v, origIndex: i })).filter(({ v }) => {
      const okFilter =
        state.filter === 'all' ||
        (state.filter === 'completed' && v.completed) ||
        (state.filter === 'pending' && !v.completed) ||
        (state.filter === 'revision' && v.revision);
      const okSearch = !q || v.title.toLowerCase().includes(q);
      return okFilter && okSearch;
    });
  }

  function renderPlaylists(subj) {
    const container = document.getElementById('playlists-container');
    if (!subj.playlists || subj.playlists.length === 0) {
      container.innerHTML = '<div class="card empty-state"><p>No playlists yet. Paste a YouTube playlist URL above to extract video checklists.</p></div>';
      return;
    }

    container.innerHTML = subj.playlists.map((pl, idx) => {
      const state = getPlState(pl.id, idx);
      const done = pl.videos.filter(v => v.completed).length;
      const total = pl.videos.length;
      const revision = pl.videos.filter(v => v.revision).length;
      const pct = total > 0 ? Math.round((done / total) * 100) : 0;

      return `
        <div class="card pl-card" data-playlist="${pl.id}">
          <div class="pl-head" onclick="Study.togglePlaylistExpand('${pl.id}')">
            <h3 style="flex:1">${escapeHtml(pl.title)}</h3>
            <span class="badge ok">${done}/${total} done (${pct}%)</span>
            ${revision > 0 ? `<span class="badge wn">🔄 ${revision}</span>` : ''}
            ${pl.url ? `<button class="chip" onclick="event.stopPropagation(); Study.refreshPlaylist('${pl.id}')" title="Re-extract live video list from YouTube" type="button">🔄 Sync YT</button>` : ''}
            <button class="del-x" onclick="event.stopPropagation(); Study.deletePlaylist('${pl.id}')" title="Delete playlist" type="button">🗑️</button>
            <span class="mu">${state.open ? '▲' : '▼'}</span>
          </div>
          <div class="bar" style="margin-top:10px"><b style="width:${pct}%"></b></div>

          <div class="pl-body ${state.open ? 'open' : ''}" id="pv-${pl.id}">
            <div class="row sub" style="gap:6px">
              <button class="chip ${state.filter === 'all' ? 'on' : ''}" onclick="Study.setVideoFilter('${pl.id}', 'all')" type="button">All (${total})</button>
              <button class="chip ${state.filter === 'pending' ? 'on' : ''}" onclick="Study.setVideoFilter('${pl.id}', 'pending')" type="button">Pending (${total - done})</button>
              <button class="chip ${state.filter === 'revision' ? 'on' : ''}" onclick="Study.setVideoFilter('${pl.id}', 'revision')" type="button">Revision (${revision})</button>
              <button class="chip ${state.filter === 'completed' ? 'on' : ''}" onclick="Study.setVideoFilter('${pl.id}', 'completed')" type="button">Done (${done})</button>
              <span class="sp"></span>
              <input type="text" class="inp" style="padding:5px 12px;max-width:210px" placeholder="Search videos..." value="${escapeHtml(state.search)}" oninput="Study.setVideoSearch('${pl.id}', this.value)">
            </div>
            <div id="vl-${pl.id}">${renderVideoRowsHtml(pl, state)}</div>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderVideoRowsHtml(pl, state) {
    const listId = extractPlaylistId(pl.url || '');
    const filtered = getFilteredVideos(pl, state);
    if (filtered.length === 0) return '<p class="mu" style="padding:12px 0">No videos match this filter.</p>';

    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    if (state.page > totalPages) state.page = totalPages;

    const slice = state.showAll
      ? filtered
      : filtered.slice((state.page - 1) * PAGE_SIZE, state.page * PAGE_SIZE);

    const rowsHtml = slice.map(({ v, origIndex }) => {
      const href = v.videoId
        ? `https://www.youtube.com/watch?v=${v.videoId}${listId ? '&list=' + listId : ''}`
        : (v.customUrl || pl.url || '#');
      return `
        <div class="vid" data-video="${v.id}">
          <span class="mu" style="min-width:26px">${String(origIndex + 1).padStart(2, '0')}</span>
          <span class="vid-title ${v.completed ? 'done' : ''}">
            <a href="${escapeHtml(href)}" target="_blank" rel="noopener">${escapeHtml(v.title)}</a>
          </span>
          <div class="vid-actions">
            <label title="Completed"><input type="checkbox" ${v.completed ? 'checked' : ''} onchange="Study.toggleVideoComplete('${pl.id}', '${v.id}')"> Done</label>
            <label title="Needs revision"><input type="checkbox" ${v.revision ? 'checked' : ''} onchange="Study.toggleVideoRevision('${pl.id}', '${v.id}')"> Rev</label>
            <button class="del-x" onclick="Study.editVideoNote('${pl.id}', '${v.id}')" title="${v.notes ? escapeHtml(v.notes) : 'Add note'}" style="opacity:${v.notes ? 1 : 0.65}" type="button">📝</button>
          </div>
        </div>
      `;
    }).join('');

    let pagerHtml = '';
    if (filtered.length > PAGE_SIZE) {
      pagerHtml = `
        <div class="pagination-bar">
          <span class="mu">Showing ${slice.length} of ${filtered.length} videos</span>
          <div class="row" style="gap:6px">
            ${!state.showAll ? `
              <button class="chip" onclick="Study.changePage('${pl.id}', -1)" ${state.page <= 1 ? 'disabled' : ''} type="button">◀ Prev</button>
              <span class="mu">Page ${state.page}/${totalPages}</span>
              <button class="chip" onclick="Study.changePage('${pl.id}', 1)" ${state.page >= totalPages ? 'disabled' : ''} type="button">Next ▶</button>
            ` : ''}
            <button class="chip" onclick="Study.toggleShowAll('${pl.id}')" type="button">${state.showAll ? 'Paginate' : 'Show all'}</button>
          </div>
        </div>
      `;
    }

    return rowsHtml + pagerHtml;
  }

  function updateVideoListOnly(plId) {
    const subj = Storage.get('study').subjects.find(s => s.id === currentSubjectId);
    const pl = subj?.playlists.find(p => p.id === plId);
    const el = document.getElementById(`vl-${plId}`);
    if (pl && el) el.innerHTML = renderVideoRowsHtml(pl, getPlState(plId, 0));
  }

  function togglePlaylistExpand(plId) {
    const st = getPlState(plId, 0);
    st.open = !st.open;
    const subj = Storage.get('study').subjects.find(s => s.id === currentSubjectId);
    if (subj) renderPlaylists(subj);
  }

  function setVideoFilter(plId, filter) {
    const st = getPlState(plId, 0);
    st.filter = filter;
    st.page = 1;
    const subj = Storage.get('study').subjects.find(s => s.id === currentSubjectId);
    if (subj) renderPlaylists(subj);
  }

  function setVideoSearch(plId, query) {
    const st = getPlState(plId, 0);
    st.search = query;
    st.page = 1;
    updateVideoListOnly(plId);
  }

  function changePage(plId, delta) {
    const st = getPlState(plId, 0);
    st.page = Math.max(1, st.page + delta);
    updateVideoListOnly(plId);
  }

  function toggleShowAll(plId) {
    const st = getPlState(plId, 0);
    st.showAll = !st.showAll;
    updateVideoListOnly(plId);
  }

  function toggleVideoComplete(plId, vId) {
    const data = Storage.get('study');
    const subj = data.subjects.find(s => s.id === currentSubjectId);
    const pl = subj?.playlists.find(p => p.id === plId);
    const video = pl?.videos.find(v => v.id === vId);
    if (video) video.completed = !video.completed;
    Storage.set('study', data);
    renderSubjectDetail();
    renderSidebar();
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
    updateVideoListOnly(plId);
  }

  function deletePlaylist(plId) {
    if (!confirm('Delete this playlist?')) return;
    const data = Storage.get('study');
    const subj = data.subjects.find(s => s.id === currentSubjectId);
    if (subj) subj.playlists = subj.playlists.filter(p => p.id !== plId);
    Storage.set('study', data);
    renderSubjectDetail();
    renderSidebar();
    App.toast('Playlist deleted', 'info');
  }

  // ════════ MATERIALS & RESEARCH PAPERS ════════
  function initMaterialUI() {
    document.getElementById('add-material-btn').addEventListener('click', addMaterial);
    document.querySelectorAll('#material-filters .chip').forEach(btn => {
      btn.addEventListener('click', () => {
        materialFilter = btn.dataset.mfilter;
        document.querySelectorAll('#material-filters .chip').forEach(b => b.classList.remove('on'));
        btn.classList.add('on');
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
    const typeLabels = {
      paper: '📄 Paper', scratch: '🛠️ From Scratch', 'open-problem': '🔬 Open Problem',
      article: '📰 Article', book: '📕 Book', docs: '📋 Docs', other: '📎 Other',
    };
    const statusLabels = { 'to-read': 'To read', reading: 'Reading', completed: 'Done' };
    const statusCls = { 'to-read': 'wn', reading: 'ac', completed: 'ok' };

    const items = (subj.materials || []).filter(m => {
      if (materialFilter === 'all') return true;
      if (['to-read', 'reading', 'completed'].includes(materialFilter)) return m.status === materialFilter;
      return m.type === materialFilter;
    });

    if (items.length === 0) {
      container.innerHTML = '<div class="card empty-state" style="grid-column:1/-1"><p>No matching materials. Attach research papers, open problems, or build-from-scratch blueprints above.</p></div>';
      return;
    }

    container.innerHTML = items.map(m => `
      <div class="card" style="display:flex;flex-direction:column;gap:8px">
        <div class="row">
          <span class="badge ac">${typeLabels[m.type] || '📎 Material'}</span>
          <span class="sp"></span>
          <button class="del-x" onclick="Study.deleteMaterial('${m.id}')" title="Delete" type="button">✕</button>
        </div>
        <h3 style="font-size:15px">
          ${m.url ? `<a href="${escapeHtml(m.url)}" target="_blank" rel="noopener" style="color:var(--tx);text-decoration:none">${escapeHtml(m.title)} ↗</a>` : escapeHtml(m.title)}
        </h3>
        <p class="mu" style="flex:1">${escapeHtml(m.notes || 'No notes attached yet.')}</p>
        <div class="row">
          <span class="sp"></span>
          <button class="badge ${statusCls[m.status] || 'wn'}" style="border:0;cursor:pointer" onclick="Study.cycleStatus('${m.id}')" title="Click to cycle status" type="button">
            ${statusLabels[m.status] || 'To read'}
          </button>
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

  // ════════ AUTO-SAVING NOTES ════════
  function initNotesUI() {
    const editor = document.getElementById('subject-notes');
    const saveNow = (showToast) => {
      const data = Storage.get('study');
      const subj = data.subjects.find(s => s.id === currentSubjectId);
      if (!subj) return;
      subj.notes = editor.value;
      Storage.set('study', data);
      if (showToast) App.toast('Subject notes saved!', 'success');
    };

    editor.addEventListener('input', () => {
      document.getElementById('notes-char-count').textContent = `${editor.value.length} chars`;
      clearTimeout(noteSaveTimer);
      noteSaveTimer = setTimeout(() => saveNow(false), 400);
    });

    document.getElementById('save-notes-btn').addEventListener('click', () => {
      clearTimeout(noteSaveTimer);
      saveNow(true);
    });
  }

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = String(text || '');
    return div.innerHTML;
  }

  return {
    init, refresh, openSubject, showLibrary,
    refreshPlaylist: id => extractAndSavePlaylist(id),
    togglePlaylistExpand, setVideoFilter, setVideoSearch, changePage, toggleShowAll,
    toggleVideoComplete, toggleVideoRevision, editVideoNote, deletePlaylist,
    cycleStatus, deleteMaterial,
  };
})();
