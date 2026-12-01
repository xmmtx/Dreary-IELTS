# Project Context & Instructions: Dreary-IELTS

## 1. Project Overview & Phased Strategy
You are assisting in building **Dreary-IELTS**, an online IELTS self-study and small private tutoring platform.
The project is strictly divided into two phases. **Focus exclusively on building Phase 1 (MVP) right now**, while keeping the frontend code modular enough to evolve into Phase 2 without a complete rewrite.

### Phase 1: Current Scope (MVP - Build Now)
- **Architecture**: Pure static web application (Vanilla HTML5, CSS3, modern ES6+ JavaScript, and local JSON data files). **NO backend server, NO database, NO user authentication/login, and NO build frameworks (no Next.js/Node runtime required).**
- **Deployment Target**: Deployed directly to an Nginx static site host (Baota Panel HTML Project) and backed up on GitHub. All asset paths must be clean, predictable, and compatible with direct static file serving.
- **Pages**:
  1. **Landing Page (`/index.html`)**: Clean, modern homepage introducing the platform, featuring a public **Roadmap section** displaying Phase 2 goals, and a prominent CTA linking to `/listening/`.
  2. **Listening Practice Page (`/listening/index.html`)**: An interactive song-lyric gap-fill (cloze test) training workspace (NOT a full IELTS mock exam).
- **Internationalization (i18n)**: Full UI support for **Simplified Chinese (`zh-CN`)**, **Traditional Chinese (`zh-TW`)**, and **English (`en`)** via client-side JSON translation dictionaries and a language switcher.

### Phase 2: Long-Term Roadmap (Do NOT build now — for Homepage Roadmap display & architectural foresight only)
1. **1:1 Authentic IELTS Computer-Delivered Mock Exams**: Featuring text highlighting, sticky notes/annotations, and strict locking/disabling of browser find shortcuts (`Ctrl+F` / `Cmd+F`).
2. **Dual-Track UI Themes**:
   - *Exam Mode*: Pixel-accurate replication of official IELTS CBT UI with only 3 switchable color schemes during the test (Black on White, White on Black, Yellow on Black).
   - *Practice Mode*: Modern UI inspired by Apple's Liquid Glass design language.
3. **Dual-Role Accounts (Teacher & Student)**: Single account switchable between Student (self-initiated mock tests with free UI choice) and Teacher (invite students to class mocks with forced UI policy: Student Choice vs. Exam UI Only).
4. **Institutional Hierarchy**: Teachers can create Schools / Grades / Classes to manage students and sync data with co-teachers.
5. **Analytics**: Comprehensive answer logging, summaries, and performance analytics.
6. **Data Import**: Bulk import of historical answer records.
7. **Auto-Grading**: Automated scoring engine for objective and AI-assisted sections.
8. **Speaking Exam**: Live speaking practice via AI Agent dialogue or Teacher-initiated live sessions.

---

## 2. Directory Structure & Static Hosting Rules (CRITICAL)
To ensure zero 404 errors when hosted on Nginx static servers (such as Baota Panel HTML Projects) without custom rewrite rules, strictly organize the repository using folder-based routing:

```text
Dreary-IELTS/
├── AGENTS.md
├── index.html                  # Homepage (with Phase 2 Roadmap & i18n switcher)
├── listening/
│   └── index.html              # Listening Practice Page (accessible via /listening or /listening/)
├── assets/
│   ├── css/
│   │   ├── common.css          # CSS variables, base reset, typography, shared components
│   │   ├── home.css            # Landing page & Roadmap styles
│   │   └── listening.css       # Two-column App Shell layout & cloze test styles
│   ├── js/
│   │   ├── i18n.js             # Client-side language switcher & dictionary loader
│   │   ├── home.js             # Homepage logic
│   │   └── listening.js        # Audio player, mode switcher (Full/Prep), search/random, cloze & grading
│   └── audio/                  # Audio files (.mp3/.ogg/.m4a) using ASCII/alphanumeric kebab-case filenames only
│                               # e.g., 001-shape-of-you-full.mp3, 001-shape-of-you-prep.mp3 (or single audio + start/end timestamps)
├── locales/
│   ├── zh-CN.json              # Simplified Chinese UI strings
│   ├── zh-TW.json              # Traditional Chinese UI strings
│   └── en.json                 # English UI strings
└── data/
    ├── listening.json          # Catalog of root-relative per-song JSON paths
    └── listening/              # One complete exercise JSON file per song

```

* **Path Safety**: Use root-relative paths (`/assets/...`, `/data/...`, `/locales/...`, `/listening/`) or carefully verified relative paths so both `/index.html` and `/listening/index.html` load resources reliably.
* **Audio Naming**: Enforce lowercase alphanumeric kebab-case filenames for audio assets (e.g., `001-sample-song-full.mp3`, `001-sample-song-prep.mp3`) to avoid URL encoding issues on Linux/Nginx servers. Keep each display title and its full/prep lyrics in that song's JSON file under `data/listening/`.
* **Brand Mark**: Use `/assets/images/logo.svg#brand-wordmark` as one complete brand mark in the homepage header, homepage footer, and listening sidebar. Keep the existing inline `<svg><use href="/assets/images/logo.svg#brand-wordmark"></use></svg>` pattern so the page's `--brand-*` CSS variables preserve the established colors, and size it with the existing logo classes. Keep the separate “Listening” sidebar label beside the mark as specified; do not rebuild the logo from separate icon and text elements.

---

## 3. Detailed Specification for `/listening/index.html` (Phase 1 Core)

Implement a full-viewport (`100vh`) two-column App Shell layout with independent scrolling regions so the audio player and bottom status bar remain persistently visible.

### Left Sidebar (Fixed width ~280px–320px, collapsible on mobile)

* **Row 1 (Brand Header)**: Display `Dreary IELTS` in primary text color, followed immediately on the right by `Listening` in a distinct accent color.
* **Row 2 (Search Bar)**: Combined search input with a mode selector allowing the user to filter exercises by either **Exercise Name (练习名)** or **Exercise Number/Index (序号)**.
* **Row 3 (Random Action)**: A `[Random Exercise / 随机练习]` button that loads a random track (excluding the currently active track when possible).
* **Row 4+ (Exercise List)**: Scrollable list of available exercises (song titles with their index numbers). Clicking an item loads its audio and lyrics into the main workspace. Highlight the active item.

### Right Main Workspace (Flex-grow, divided into Top Header, Scrollable Body, Bottom Footer)

* **Top Bar (Audio Controller & Version Switcher)**:
* Displays `[Exercise Index]` and `[Exercise Name]`.
* **Version Switcher (`[Full Version / 完整版]` vs. `[Prep Version / 准备版]`)**:
* *Prep Version (准备版)* is designed for short pre-class warm-up listening (e.g., listening to an opening segment multiple times and filling in blanks). *Full Version (完整版)* provides the full song practice.
* Switching versions updates the active audio source (or playback segment window if using time bounds) and swaps the lyric cloze content to that version's data.


* Interactive audio scrubber / progress bar (with current time and total duration).
* Playback controls: `[Rewind 5s / 快退5秒]`, `[Play/Pause / 暂停/播放]` (also triggered by `Space` key when not typing in an input), `[Forward 5s / 快进5秒]`, `[Playback Speed / 倍速设定]` (`0.75x`, `1.0x`, `1.25x`, `1.5x`), and `[Restart / 从头播放]`.


* **Center Area (Lyric Cloze Content)**:
* Renders song lyrics from the selected song JSON referenced by the catalog at `data/listening.json`, using that song's `full` or `prep` version.
* Gaps/blanks (e.g., `"I'm in love with the {{shape}} of you"`) are rendered as inline `<input type="text">` fields directly within the lyric lines.
* Pressing `Enter` or `Tab` inside a blank smoothly focuses the next blank.
* Visual feedback upon checking answers (green border/text for correct, red for incorrect with the correct answer revealed nearby).


* **Bottom Footer (Fixed Status & Actions)**:
* **Bottom-Left**:
* 1 Button: `[Font Size / 字号调整]` (cycles through preset lyric font sizes, e.g., Small / Medium / Large).
* 2 Status Text Blocks:
1. `[Completed Blanks Counter / 已完成填空计数]` (e.g., `Completed: 4 / 12`, updating live as the user types).
2. `[Current Exercise Name]` + `[Current Index / Total Exercises]` + current version indicator (e.g., `Shape of You [Prep] — 1 / 15`).




* **Bottom-Right**:
* 2 Action Buttons: `[Clear Answers / 清空答案]` and `[Check Answers / 检查答案]`.





---

## 4. Data Schema, State Persistence & Code Quality

* **Data Schema**: `data/listening.json` lists root-relative paths to song files. Each `data/listening/<song>.json` contains one exercise with `id`, `index`, `title`, and separate `versions` objects (`full` and `prep`); each version has its own `audio` path (plus optional `startSec`/`endSec` when sharing one audio file) and `lyrics` lines with `{{answer}}` placeholders.
* **State Persistence**: Use `localStorage` to save user preferences (selected language `zh-CN`/`zh-TW`/`en`, font size setting, preferred version `full`/`prep`, and draft/completed answers keyed per track + version) without requiring a login system.
* **Theme Extensibility**: Keep CSS variables clean and semantic (`--bg-primary`, `--text-primary`, `--accent-color`, etc.) in `assets/css/common.css` to make future Phase 2 theme extensions (Liquid Glass and High-Contrast Exam themes) straightforward.
