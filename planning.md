# 📋 StudyHub — Full Planning Document

> A comprehensive, no-backend, browser-cached personal productivity & study management webapp.

---

## 🏗️ Project Overview

**StudyHub** is a fully client-side single-page application (SPA) for students and researchers. It provides three integrated dashboards — **Planner**, **Study**, and **Projects** — with all data persisted in `localStorage` (the "cache trick"). No server, no database, no login required.

### Core Principles
- **Zero Backend** — All logic runs in the browser; data lives in `localStorage` + `IndexedDB` for large files
- **Offline-First** — Works without internet after first load
- **Data Sovereignty** — Export/import JSON backups so you never lose data
- **Free Hosting** — Deploy to GitHub Pages, Netlify, Vercel, or Cloudflare Pages for $0

---

## 🎯 Three Dashboards

### Dashboard 1: 📋 Planner

The daily command center. Contains the Pomodoro timer, ambient sounds mixer, and task planners.

#### 🍅 Pomodoro Timer
| Preset | Focus | Break | Best For |
|--------|-------|-------|----------|
| Classic | 25 min | 5 min | General study, revision |
| Extended | 40 min | 10 min | Deep reading, problem solving |
| Deep Work | 60 min | 20 min | Research, complex projects |
| Custom | User-defined | User-defined | Personal preference |

**Features:**
- Circular progress ring animation
- Audio notification on completion (synthesized bell sound)
- Auto-switch between focus and break
- Session counter (daily + total all-time)
- Long break every 4 sessions (preset × 3)
- Keyboard shortcut: `Space` to start/pause

**Science behind the presets:**
- **25/5** — Francesco Cirillo's original technique; ideal for tasks requiring frequent context switches
- **40/10** — Extended flow state; research shows skilled practitioners maintain focus 35-45 minutes
- **60/20** — Cal Newport's deep work block; best for complex analytical work where ramp-up time is significant

#### 🎵 Ambient Sound Mixer
| Sound | Generation Method | Description |
|-------|-------------------|-------------|
| Brown Noise | Web Audio API (filtered noise) | Deep, rumbling, best for concentration |
| White Noise | Web Audio API (random buffer) | Full-spectrum masking noise |
| Pink Noise | Web Audio API (1/f filter) | Softer than white, nature-like |
| Rain | Synthesis (filtered noise + modulation) | Steady rainfall ambience |
| Thunder Storm | Synthesis (noise bursts + low rumble) | Rain + distant thunder |
| Forest | Synthesis (bird chirps + wind) | Birds, leaves rustling |
| Fire / Crackling | Synthesis (impulse pops + filter) | Cozy fireplace crackling |
| Ocean Waves | Synthesis (modulated noise) | Rhythmic wave sounds |
| Café Chatter | Synthesis (murmur noise) | Coffee shop background |
| Wind | Synthesis (slow modulated noise) | Gentle breeze |

**Features:**
- Multiple sounds can play simultaneously (mixer)
- Individual volume slider per sound
- Master volume control
- Play/pause per sound
- Presets: "Study Mode" (brown noise + rain), "Cozy" (fire + rain), "Nature" (forest + ocean)

#### 📅 Daily Routine
- Add tasks with optional time slots (e.g., "08:00 — Morning workout")
- Drag-to-reorder
- Check/uncheck completion
- Auto-resets daily (previous day's uncompleted items highlighted)
- Quick templates: "Morning Routine", "Evening Routine", "Study Block"
- Progress bar showing % completed today

#### 📊 Weekly Targets
- Add goals for the week
- Week selector (current week highlighted)
- Check/uncheck with progress percentage
- Carry-forward: uncompleted items from previous weeks can be forwarded
- Color-coded priority (High / Medium / Low)

#### 📆 Monthly Targets
- Add goals for the month
- Month selector (calendar view)
- Check/uncheck with progress percentage
- Breakdown: each monthly target can have sub-tasks
- Trend tracking: shows completion rates over past months

---

### Dashboard 2: 📚 Study

The academic command center for tracking courses, playlists, and study materials.

#### 📂 Subject Management
- Create unlimited subjects (e.g., "Machine Learning", "Deep Learning", "RAG")
- Assign colors for visual differentiation
- Per-subject progress overview (overall completion %)
- Each subject contains:
  - YouTube Playlists
  - Study Materials / Research Papers
  - Notes

#### 🎬 YouTube Playlist Tracker
- **Input:** Paste any YouTube playlist URL
- **Extraction:** Auto-fetches all video titles using Invidious API (no API key needed) with YouTube Data API v3 as optional upgrade
- **Per Video:**
  - Title (clickable link to YouTube)
  - Duration (if available)
  - ✅ Completed checkbox
  - 🔄 Revision checkbox (mark for re-watching)
  - 📝 Personal notes field
- **Per Playlist:**
  - Overall progress bar
  - Videos completed / total count
  - Filter: All | Completed | Pending | Needs Revision
  - Collapse/expand toggle

#### 📄 Study Materials & Research Papers
- Add materials with:
  - Title, URL/link, type (Paper / Article / Book / Documentation / Video)
  - Reading status: 📋 To Read → 📖 Reading → ✅ Completed
  - Personal notes
  - Tags for categorization
- Pre-loaded curated research papers (see Section below)

#### 📝 Notes
- Per-subject Markdown notes editor
- Quick notes attached to individual videos or papers

---

### Dashboard 3: 🔬 Projects

The research & development tracker for personal projects.

#### 🗂️ Project Cards
- Create projects with:
  - Title, description
  - Status: 💡 Planning → 🔨 In Progress → ✅ Completed → ⏸️ On Hold
  - Start date, target deadline
  - Tags/categories
  - Priority level

#### 📋 Project Detail View (Expanded)
- **Task Checklist** — Unlimited sub-tasks with checkboxes and nesting
- **Resources Section** — Links to papers, repos, datasets, documentation
- **Research Papers** — Attached papers relevant to the project
- **Notes** — Rich text notes for the project
- **Progress Tracker** — Visual progress based on task completion
- **Timeline** — Key milestones

---

## 💾 Data Architecture

### localStorage Schema

```json
{
  "studyhub_settings": {
    "theme": "dark",
    "youtubeApiKey": "",
    "pomodoroPreset": "25/5",
    "soundPresets": {}
  },
  "studyhub_pomodoro": {
    "totalSessions": 0,
    "todaySessions": 0,
    "lastDate": "2026-11-28",
    "currentStreak": 0
  },
  "studyhub_planner": {
    "dailyTasks": [],
    "weeklyTargets": [],
    "monthlyTargets": []
  },
  "studyhub_study": {
    "subjects": [
      {
        "id": "uuid",
        "name": "Machine Learning",
        "color": "#4CAF50",
        "playlists": [
          {
            "id": "uuid",
            "url": "https://youtube.com/playlist?list=...",
            "title": "Playlist Title",
            "videos": [
              {
                "id": "uuid",
                "videoId": "ytVideoId",
                "title": "Video Title",
                "completed": false,
                "revision": false,
                "notes": ""
              }
            ]
          }
        ],
        "materials": [],
        "notes": ""
      }
    ]
  },
  "studyhub_projects": {
    "projects": []
  }
}
```

### Data Safety
- **Auto-save** on every change (debounced 300ms)
- **Export** — Download all data as JSON file
- **Import** — Upload JSON to restore data
- **Storage Monitor** — Shows localStorage usage (5-10 MB limit)

---

## 🎨 UI / UX Design

### Layout
```
┌──────────────────────────────────────────────────────────────┐
│  🧠 StudyHub        [Planner] [Study] [Projects]    [⚙️] [🌙]│
├──────────────────────────────────────────────────────────────┤
│                                                              │
│   ┌─────────────┐  ┌─────────────────────────────────────┐   │
│   │  🍅 Pomodoro │  │  📅 Daily Routine                   │   │
│   │  Timer Ring  │  │  ☐ Task 1                          │   │
│   │   25:00      │  │  ☑ Task 2                          │   │
│   │  [▶] [⏸] [⏹]│  │  ☐ Task 3                          │   │
│   └─────────────┘  └─────────────────────────────────────┘   │
│                                                              │
│   ┌─────────────────────────────────────────────────────┐    │
│   │  🎵 Ambient Sounds                                   │    │
│   │  🌧️ Rain ━━━━━━━━━━━━━━ 70%  [▶]                   │    │
│   │  🔥 Fire ━━━━━━━━━━━━━━ 40%  [▶]                   │    │
│   │  🌳 Forest ━━━━━━━━━━━━ 0%   [⏹]                   │    │
│   └─────────────────────────────────────────────────────┘    │
│                                                              │
│   ┌───────────────────┐  ┌───────────────────────────────┐   │
│   │ 📊 Weekly Targets  │  │  📆 Monthly Targets           │   │
│   │  Progress: 60%     │  │  Progress: 35%                │   │
│   └───────────────────┘  └───────────────────────────────┘   │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

### Theme
- **Dark mode** (default) — Easy on eyes during long study sessions
- **Light mode** — Toggle available
- **Color palette:** Deep navy/charcoal background, vibrant accent colors
- **Typography:** System font stack (fast loading, no external deps)

### Responsive Design
- Desktop-first (primary use case is laptop/desktop)
- Tablet-friendly with responsive grid
- Mobile: stacked layout with hamburger navigation

---

## 🔧 Technical Stack

| Layer | Technology | Why |
|-------|-----------|-----|
| Structure | HTML5 | Semantic, accessible |
| Styling | CSS3 (Custom Properties, Grid, Flexbox) | No framework overhead |
| Logic | Vanilla JavaScript (ES6+) | Zero dependencies, fast |
| Data | localStorage API | Browser-native persistence |
| Audio | Web Audio API | Synthesize all sounds in-browser |
| YouTube | Invidious API / YouTube Data API v3 | Extract playlist data |
| Icons | Emoji + inline SVG | No icon library needed |

### File Structure
```
SimpleWebsite/
├── index.html          # Main HTML (SPA shell + all section markup)
├── css/
│   └── style.css       # All styles, themes, responsive breakpoints
├── js/
│   ├── app.js          # Navigation, theme, settings, export/import
│   ├── storage.js      # localStorage abstraction layer
│   ├── pomodoro.js     # Timer logic + audio notifications
│   ├── planner.js      # Daily/Weekly/Monthly task management
│   ├── ambient.js      # Web Audio sound generator + mixer
│   ├── study.js        # Subject management, YouTube extraction, materials
│   └── projects.js     # Project CRUD, detail views
├── planning.md         # This document
└── README.md           # Quick start & hosting guide
```

---

## 🌐 Hosting Options

### Recommended: GitHub Pages (Free)
1. Push code to a GitHub repository
2. Go to Settings → Pages → Deploy from `main` branch
3. Access at `https://username.github.io/SimpleWebsite/`
4. Data persists in browser's localStorage (per-device)

### Alternatives
| Platform | Free Tier | Setup |
|----------|----------|-------|
| Netlify | ✅ Unlimited | Drag & drop folder |
| Vercel | ✅ Unlimited | Connect GitHub repo |
| Cloudflare Pages | ✅ Unlimited | Connect GitHub repo |
| Surge.sh | ✅ Unlimited | `npx surge` CLI |

### Why NOT Streamlit?
Streamlit is for Python web apps with server-side logic. This project is pure HTML/CSS/JS. Benefits of static hosting:
- **Instant load** (no Python server boot time)
- **localStorage** works natively in browsers
- **Free forever** on GitHub Pages (no compute costs)
- **Data stays on YOUR device** (privacy-first)

### Data Backup Strategy
Since localStorage is per-browser:
1. Use the **Export** button to download a JSON backup
2. Use the **Import** button on another device to restore
3. Keep backups in Google Drive / Dropbox for safety

---

## 📚 Curated Research Papers (Pre-loaded)

### Machine Learning — Foundational & Open Problems

| # | Paper | Topic | Why Read It |
|---|-------|-------|-------------|
| 1 | [Attention Is All You Need](https://arxiv.org/abs/1706.03762) | Transformers | THE foundational paper for modern DL — build from scratch to understand |
| 2 | [BERT: Pre-training of Deep Bidirectional Transformers](https://arxiv.org/abs/1810.04805) | NLP | Bidirectional pre-training revolution |
| 3 | [An Image is Worth 16x16 Words (ViT)](https://arxiv.org/abs/2010.11929) | Vision Transformers | How transformers conquered computer vision |
| 4 | [Deep Residual Learning (ResNet)](https://arxiv.org/abs/1512.03385) | CNNs | Skip connections — still foundational |
| 5 | [Batch Normalization](https://arxiv.org/abs/1502.03167) | Training | Why BN works, controversies, and alternatives |
| 6 | [Adam Optimizer](https://arxiv.org/abs/1412.6980) | Optimization | The default optimizer — understand its math |
| 7 | [Dropout: A Simple Way to Prevent Overfitting](https://jmlr.org/papers/v15/srivastava14a.html) | Regularization | Foundational regularization technique |
| 8 | [Open Problems in Machine Unlearning for AI Safety](https://arxiv.org/abs/2501.04952) | AI Safety | Active research: making models forget safely |
| 9 | [Open Problems in Mechanistic Interpretability](https://arxiv.org/abs/2501.16496) | Interpretability | Active research: understanding how NNs think |
| 10 | [Structure in Deep RL: Survey and Open Problems](https://arxiv.org/abs/2306.16021) | Deep RL | Active research: structural priors in RL |

### Deep Learning — Build-From-Scratch Papers

| # | Paper | Build What | Learning Goal |
|---|-------|-----------|---------------|
| 1 | [GPT-2 (Language Models are Unsupervised Multitask Learners)](https://cdn.openai.com/better-language-models/language_models_are_unsupervised_multitask_learners.pdf) | GPT from scratch | Autoregressive LM architecture |
| 2 | [U-Net: Convolutional Networks for Biomedical Image Segmentation](https://arxiv.org/abs/1505.04597) | U-Net from scratch | Encoder-decoder architecture |
| 3 | [Generative Adversarial Nets (GANs)](https://arxiv.org/abs/1406.2661) | GAN from scratch | Adversarial training |
| 4 | [Auto-Encoding Variational Bayes (VAE)](https://arxiv.org/abs/1312.6114) | VAE from scratch | Latent space generative models |
| 5 | [Denoising Diffusion Probabilistic Models (DDPM)](https://arxiv.org/abs/2006.11239) | Diffusion from scratch | State-of-art image generation |
| 6 | [Sequence to Sequence Learning](https://arxiv.org/abs/1409.3215) | Seq2Seq from scratch | Encoder-decoder for translation |
| 7 | [Neural Machine Translation by Jointly Learning to Align and Translate (Attention)](https://arxiv.org/abs/1409.0473) | Attention mechanism from scratch | Bahdanau attention |
| 8 | [Word2Vec (Efficient Estimation of Word Representations)](https://arxiv.org/abs/1301.3781) | Word embeddings from scratch | Word vector representations |

### RAG — Retrieval Augmented Generation

| # | Paper | Topic | Research Status |
|---|-------|-------|----------------|
| 1 | [Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks](https://arxiv.org/abs/2005.11401) | Original RAG | Foundational paper |
| 2 | [REALM: Retrieval-Augmented Language Model Pre-Training](https://arxiv.org/abs/2002.08909) | Pre-training with retrieval | Architecture integration |
| 3 | [Self-RAG: Learning to Retrieve, Generate, and Critique](https://arxiv.org/abs/2310.11511) | Self-reflective RAG | Adaptive retrieval |
| 4 | [Corrective RAG (CRAG)](https://arxiv.org/abs/2401.15884) | Error correction in RAG | Retrieval quality improvement |
| 5 | [Lost in the Middle: How Language Models Use Long Contexts](https://arxiv.org/abs/2307.03172) | Context utilization | Open problem: positional bias |
| 6 | [Dense Passage Retrieval (DPR)](https://arxiv.org/abs/2004.04906) | Dense retrieval | Foundational retriever |
| 7 | [ColBERT: Efficient and Effective Passage Search](https://arxiv.org/abs/2004.12832) | Late interaction | Efficient retrieval |
| 8 | [HyDE: Hypothetical Document Embeddings](https://arxiv.org/abs/2212.10496) | Query expansion | Zero-shot dense retrieval |
| 9 | [RAPTOR: Recursive Abstractive Processing for Tree-Organized Retrieval](https://arxiv.org/abs/2401.18059) | Hierarchical RAG | Multi-level summarization |
| 10 | [Graph RAG](https://arxiv.org/abs/2404.16130) | Knowledge graphs + RAG | Structured retrieval |

### Open Research Problems Worth Working On

| Problem | Why It Matters | Starting Paper |
|---------|---------------|----------------|
| Multi-hop reasoning in RAG | Current RAG fails on questions needing info from multiple docs | Self-RAG, CRAG |
| Retriever-Generator alignment | Retrievers optimize for relevance, LLMs need synthesis-friendly text | DPR, ColBERT |
| Machine Unlearning | GDPR compliance + AI safety require selective forgetting | arXiv:2501.04952 |
| Mechanistic Interpretability | We don't understand how neural nets actually work inside | arXiv:2501.16496 |
| Adversarial robustness in RAG | Poisoned documents can hijack RAG outputs | Secure RAG surveys |
| Efficient fine-tuning | LoRA, QLoRA, and beyond — reducing compute for adaptation | LoRA paper |
| Multimodal RAG | Retrieving across text, images, tables, code | Multimodal RAG surveys |
| Hallucination detection & mitigation | LLMs confidently generate false information | Various survey papers |

---

## ⌨️ Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `1` | Switch to Planner |
| `2` | Switch to Study |
| `3` | Switch to Projects |
| `Space` | Start/Pause Pomodoro |
| `R` | Reset Pomodoro |
| `Ctrl+E` | Export data |
| `Ctrl+I` | Import data |
| `Ctrl+D` | Toggle dark/light theme |

---

## 🚀 Future Enhancements (v2+)

- [ ] Service Worker for full offline support
- [ ] Spaced repetition system (Anki-like) integrated
- [ ] Calendar view for daily routines
- [ ] Habit tracker with streaks
- [ ] AI-powered study recommendations
- [ ] Markdown export of notes
- [ ] Collaborative mode (using WebRTC)
- [ ] Mobile app wrapper (PWA)

---

*Document created: 2026-11-28*
*Author: StudyHub Planning Team*
