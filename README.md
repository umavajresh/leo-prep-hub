# LEO v2.0 — Placement OS + Multiplayer Friends Arena

Standalone offline-ready web application (`.html` + complete `.zip` source package) preserving the **original LEO color theme** (**Sakura Morning** default, **Battle Mode** Ember dark, **Midnight**), left-side **maple artwork**, theme-matched **Year-25 Goal Achievement** visual, Antigravity reference layout, non-repeating 30-day question engine, Daily Streak, To-Do list, Python auto-indent, and explained coding questions — now expanded with a **Multiplayer Friends Arena**, **Weak-Topic Mistake Notebook**, **Interview Approach Mode**, **Speed & Accuracy Analytics**, and a **Slide-Out Cheat-Sheets Drawer**.

## Quick Start (Zero Dependencies Needed)
- **Run immediately:** Double-click `LEO-Prep-Hub.html` (or open it in Chrome/Safari/Firefox/Edge). Runs **100% offline** with zero CDN requests.
- **Rebuild from source:**
  ```bash
  node --test tests/core.test.mjs
  node build.mjs
  ```
  Outputs `dist/LEO-Prep-Hub.html` (and pass a second path argument to also copy it elsewhere).

## What Works Completely Offline
1. **Original LEO Theme, Left-Side Maple Artwork & Year-25 Goal Visual:**
   - **Sakura Morning** (`#FFF8F3` / `#A83257`, default), **Battle Mode** (`#0B0B0F` / `#E11D48` / `#F97316`), and **Midnight** (`#0D101B` / `#B49CE6` / `#89E0C4`).
   - Left sidebar pairs the procedural Canvas2D **Maple Artwork** strip (`prefers-reduced-motion` aware) with theme-matched **Year-25 Goal Achievement** editorial illustrations (`assets/goal25-sakura.jpg` and `assets/goal25-battle.jpg`, embedded offline as base64 data URIs) across every main screen.
   - Swap in your own custom photo anytime from **Preferences → Photo** (or the **Use my photo** button on the card). Custom photos stay strictly inside browser `localStorage` and are never bundled into exports or repos. Includes **Reset** and **Hide / Show Visuals** controls.
2. **Top Navigation & Overview Dashboard:**
   - `Overview` | `Practice` | `Progress` | `Coding` | `Daily Streak` + theme switcher pill & local profile.
   - Compact **Daily Streak** status right on the Overview screen alongside the dedicated `Daily Streak` tab.
   - **4 live progress bars** (`Coding`, `Quizzes`, `Daily Streak`, `Daily Tasks`) and a persistent **Daily To-Do List** (add, filter, complete, delete, clear completed).
3. **Searchable Assessment Hub & Timed Sections:**
   - Filter by company/exam (`GATE CS`, `GATE DA`, `TCS NQT`, `Infosys`, `Accenture`, `Amazon`, `Microsoft`), difficulty (`Easy`/`Medium`/`Hard`), status (`Unsolved`/`Solved`/`Starred`), and bucket (`Active`/`Completed`/`Expired`/`Verified Links`/`CS & Pattern Notes`).
   - **Pre-Assessment Gate:** Time window, local storage readiness, network status, section/question/marks/duration summary, instructions list, acknowledgment checkbox unlocking `Start assessment`.
   - Section-wise and overall timers with auto-save on every selection, auto-submit on expiry, GATE negative marking on MCQs, full explanations, and retake support.
   - **Source Transparency:** 11 verified official portal URLs are cleanly separated from practice tests labeled **Original simulations** (never claimed as verbatim past papers).
4. **Coding Studio — Section 4 Standard, Smart Auto-Indent & 5-Language Selector:**
   - Every coding problem (`LEO-01`–`LEO-08`, daily prompts, and quarterly pack imports) renders:
     1. Problem statement + explicit **Input Format**, **Output Format**, and **Constraints**
     2. **Minimum 2 Examples** (`Example 1`, `Example 2`) in monospace blocks with **Copy** and **Load into Custom Input** buttons preserving exact whitespace and line breaks
     3. Step-by-step **Explanation (Dry Run)** directly below each example
     4. Collapsible **Show a hint** progressive toggle + **Edge Cases to Watch** box
     5. **Smart Auto-Indent & Tab Handling** (shared across `Coding` and `Daily Streak` mini-coding boxes): pressing `Enter` after Python block headers ending with `:` (`if`, `elif`, `else`, `for`, `while`, `def`, `class`, `try`, `except`, `finally`, `with`) auto-indents +4 spaces preserving depth (ignoring `#` comments & quoted strings); brace languages auto-indent after `{`; `Tab` inserts 4 spaces (or indents multi-line selections) without losing editor focus; `Shift+Tab` unindents up to 4 spaces; paste normalizes CRLF/tabs cleanly while preserving Undo/Redo (`Cmd+Z` / `Ctrl+Z`).
     6. **5-Language Dropdown** with honest runtime status badges and separate persisted drafts per language per question in `localStorage`:
        - **Python 3 (`Live · Skulpt 1.2.0`):** Real offline Python 3 execution (`input()`, `sys.stdin.read()`, `print()`, `1800ms` loop kill, line-adjusted tracebacks).
        - **JavaScript (`Live · Sandboxed JS`):** Real offline ES2022 execution inside a strict `<iframe sandbox="allow-scripts">` (`default-src 'none'`, `input()`/`readline()`/`readAll()`/`console.log()`/`print()`, `1500ms` infinite-loop kill).
        - **Java, C, C++ (`Draft & Syntax Mode`):** Tailored starter templates (`main` / `Scanner` / `stdio.h` / `bits/stdc++.h`), brace auto-indent, and separate local draft saving — `Run code` and `Submit solution` stay honestly disabled (no fake compiler output).
5. **Daily Streak Engine (All 5 Mixed Question Types):**
   - Local streak count, best streak, active days, 30-day calendar, and freeze-shield reset protection (+1 shield earned every 7 active days, max 3).
   - Daily challenge covering: (1) Multiple-choice, (2) Fill-in / numerical, (3) Pseudocode output prediction, (4) Debugging, (5) Mini **Python 3 (Skulpt)** prompt rendered with the full Section 4 coding format.
6. **Multiplayer Friends Arena (`Arena` Tab — Local + Optional Online Adapter):**
   - Private rooms with short codes (`LEO-XXXX`) and shareable `#arena=...` URL hash links.
   - Match types: **Coding Duel (`Python 3` & `Java` only)**, **Aptitude Sprint**, or **Full Placement Mix** (`15 / 30 / 45 min`, `Easy / Medium / Hard`).
   - Two honest modes:
     - **Offline Pass-and-Play & Simulated Bots** (works immediately in the single `.html` file; bots clearly labeled `(Bot)`).
     - **Optional Live Online Adapter** (`createOnlineRoomAdapter` in `src/lib/arena.js`) ready for **Firebase / Supabase Realtime + Judge0** proxy — see [ARENA_BACKEND_SETUP.md](ARENA_BACKEND_SETUP.md). Zero fake online syncing or Java compilation.
   - **Multi-Factor Composite Score (`0–1000`):** 50% Correctness & Test Cases · 20% Heuristic Big-O Complexity & Runtime · 20% Speed · 10% Code Quality minus penalties (`−8` wrong submission, `−6` hint). Sortable leaderboard + **Post-Match Breakdown** comparing your code vs. friend/bot.
7. **Placement OS Features:**
   - **Weak-Topic Mistake Notebook & Spaced Repetition (`Day 1 → Day 3 → Day 7 → Day 14`):** Auto-captures wrong or slow (`>60s`) answers across `Practice`, `Daily Streak`, and `Arena` with a one-click **Drill My Weakest Topics** button.
   - **Guided Interview & Approach Mode (`Brute Force → Optimal`):** Toggle inside every coding problem showing Intuition, Time/Space Complexity, and a 2-line verbal script to say out loud.
   - **Speed & Accuracy Analytics:** Tracks avg seconds per aptitude question, slow flags (`>60s`), per-topic accuracy, and **Placement Readiness Score** per company (`TCS NQT`, `Infosys`, `Accenture`, `Amazon`, `Microsoft`, `GATE CS`, `GATE DA`).
   - **Non-Repeating 30-Day Daily Rotation:** Tracks served daily IDs in `localStorage` so consecutive days avoid repeating recent items.
   - **Slide-Out Shortcut & Formula Cheat-Sheets Drawer:** Accessible on every screen via **Cheat Sheets** (`Alt+C` / `Esc`) across `Aptitude`, `Python 3`, `Java`, `Big-O`, and `CS & SQL` with live search.
8. **Quarterly Update Packs (`leo-quarterly-pack-v2`) & Backup/Restore:**
   - Built-in **Import Update Pack (JSON)** with dry-run preview, non-destructive merge preserving streak/drafts/tasks/progress, and strict coding validation (requires `constraints`, >=2 `examples` with `input`/`output`/`explanation`, `edgeCases`, and example ↔ `testCases` parity).
   - **Export Backup**, **Restore Backup**, **Reset All Local Data**, and **Sample Pack JSON** download. See [QUARTERLY_UPDATE_GUIDE.md](QUARTERLY_UPDATE_GUIDE.md).

## Current Technical Limitations (Honest)
- **Java, C, and C++ tabs are Draft & Syntax Mode offline:** Save separate drafts per question with tailored boilerplate and brace auto-indent, but do **not** compile or produce fake execution output inside the standalone `.html`.
- **Skulpt 1.2.0 is a pure-JS Python 3 subset:** Supports core syntax, `input()`, `sys.stdin.read()`, `print()`, `list`/`dict`/`set`/comprehensions/f-strings, `math`, `collections`, etc., but does **not** include C-extension packages (`numpy`, `pandas`, `scipy`), filesystem/network access, or Python 3.10+ `match/case`.
- **Sandboxed JavaScript runner:** Pure algorithmic JS (zero DOM, `localStorage`, `fetch`, or Node `fs` access) with a `1500ms` timeout.
- **No automatic internet fetching inside standalone `.html`:** Updates arrive via verified quarterly JSON packs (sample included at `scripts/sample_quarterly_pack_2027_q1.json`).
- **Local storage only:** Clearing browser site data erases `localStorage` unless you keep an exported JSON backup.
- **Not a proctored exam platform:** No Safe Exam Browser lock or backend auth/answer secrecy.

## Attribution & License Notes
- **Skulpt 1.2.0** is vendored locally in `vendor/skulpt/` (`skulpt.min.js` + `skulpt-stdlib.js`) under the MIT License — see [`vendor/skulpt/LICENSE`](vendor/skulpt/LICENSE).
- Default **Year-25 Goal Achievement** illustrations (`assets/goal25-sakura.jpg`, `assets/goal25-battle.jpg`) are original generated editorial art embedded for offline use; no personal user photos are bundled in this package.

## Testing
- **Unit, schema & real Python 3.12 reference tests:** `node --test tests/core.test.mjs`
- **Playwright Chrome offline E2E (`file://`):** `node tests/e2e.mjs` (captures desktop Sakura, Battle Mode, Gate, Sections, Coding Studio Skulpt, Daily Streak, and 390px mobile screenshots).
