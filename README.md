# 🧠 StudyHub — Personal Study, Research & Project Command Center

A zero-backend, browser-cached (`localStorage`) productivity web application with three integrated dashboards: **Planner**, **Study**, and **Projects**.

---

## ✨ Features

### 1. 📋 Planner Dashboard
- **🍅 Pomodoro Timer**: `25/5` (Classic), `40/10` (Extended Flow), `60/20` (Deep Work), plus **Custom** focus/break timings, skip phase, auto-start toggle, synthesized chime, and daily/all-time session & minute tracking.
- **🎵 Ambient Soundscape Mixer**: 12 real-time Web Audio API synthesized sounds (no MP3 files needed, works offline):
  - Brown Noise, Pink Noise, White Noise, Rain, Thunderstorm, Forest Birds, Fireplace, Ocean Waves, Wind Breeze, Café Murmur, Night Field Crickets, Alpha Focus Drone.
  - Mix multiple sounds simultaneously with per-sound + master volume sliders and 1-click presets.
- **📅 Daily Routine**: Add timed or untimed tasks, tick/untick completion, progress bar, `+ Study Template` loader.
- **📊 Weekly & 📆 Monthly Targets**: Week/month navigation, priority flags (`🔴 High`, `🟡 Medium`, `🟢 Low`), tick/untick, live progress bars.

### 2. 📚 Study Dashboard
- **📂 Unlimited Subjects**: Color-coded subjects (pre-seeded with **Machine Learning**, **Deep Learning**, and **RAG & GenAI**).
- **🎬 YouTube Playlist Auto-Extractor**: Paste any YouTube playlist URL to auto-extract video titles and links into a topic checklist with:
  - `Done` checkbox + `Rev` (Revision) checkbox + personal note (`📝`) per video.
  - Filter (`All`, `Pending`, `Completed`, `Needs Revision`) + topic search.
  - Multi-strategy extraction: YouTube Data API v3 (optional key in Settings) → Piped API → Invidious API → CORS Proxy `ytInitialData` parser → Bulk Paste fallback.
- **📄 Research Papers & Study Materials**: Attach papers, open research problems, build-from-scratch blueprints, books, or docs with reading status (`To Read` → `Reading` → `Done`) and filters.
- **📝 Subject Notes**: Persistent per-subject notes editor.

### 3. 🔬 Projects Dashboard
- Track research & build-from-scratch projects with status (`Planning`, `In Progress`, `Completed`, `On Hold`), priority, dates, tags, milestone checklist, attached research papers/repos/datasets, and experiment notes.

---

## 💾 Cache Trick & How Not to Lose Data

- **How it works**: Everything is stored in your browser's `localStorage` (`studyhub_*` keys). No backend, login, or database is required.
- **Important**: Clearing browser site data/cache or switching browsers/devices will not carry over `localStorage`.
- **Safety Habit**: Click **💾 Export** (or press `Ctrl+E`) periodically to download a timestamped `.json` backup. Restore it anywhere with **📂 Import** (`Ctrl+I`).

---

## 🌐 Free Hosting (And Why Static Beats Streamlit for This)

### Best Free Hosting Options
1. **GitHub Pages** (Recommended — free forever, HTTPS, custom domain optional)
   - Push this folder to a GitHub repository.
   - Open **Settings → Pages → Deploy from branch (`main` / root)**.
   - Your site goes live at `https://<username>.github.io/<repo>/`.
2. **Cloudflare Pages** / **Netlify Drop** / **Vercel**: Drag and drop the `SimpleWebsite` folder for instant global CDN hosting at `$0`.

### Can you use the `localStorage` cache trick on Streamlit?
- **Short answer**: Static HTML/CSS/JS on GitHub Pages is **much better** for this use case than Streamlit.
- **Why**:
  - Streamlit runs Python on a backend server; free Streamlit Community Cloud apps go to sleep after inactivity, reset `st.session_state`, and add boot latency.
  - While Streamlit *can* read/write browser `localStorage` via third-party JS bridge components (like `streamlit-local-storage`), every interaction triggers a Python script rerun over WebSockets and audio synthesis (Pomodoro chimes & Web Audio brown/rain/fire noise) is sluggish inside Streamlit iframes.
  - Hosting these static files on **GitHub Pages** or **Cloudflare Pages** gives you instant loads, zero server sleep, smooth 60fps Web Audio synthesis, and native `localStorage` persistence.

---

## 📄 Included Planning Files
- `planning.md` — Full architecture, schema, and dashboard specification.
- `ML_DL_RAG_Research_And_Study_Plan.docx` — Google Docs-ready (`docs.google.com`) topic-wise checklist for your Machine Learning, Deep Learning, and RAG playlists, curated research papers on open unsolved problems, and build-from-scratch blueprints.
