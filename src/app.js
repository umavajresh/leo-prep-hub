/* LEO — One-Stop Placement & Exam Prep Hub (Main Application Controller)
 * Restores original Sakura Morning / Battle Mode / Midnight palettes + left-side maple tree anchor,
 * preserves the owner's reference layout/flow strictly as structural blueprint, runs REAL Python 3
 * offline via vendored Skulpt 1.2.0 (MIT), and enforces Section 4 coding problem standards everywhere.
 */

import {
  addDaysKey,
  computeDashboardBars,
  computeNextQuarterlyReview,
  computeProtectedStreak,
  dateKeyInZone,
  diffDaysKey,
  formatClock,
  gradeQuestion,
  scoreAssessment,
  validateQuarterlyPack,
} from "./lib/core.js";
import { mountMapleCanvas } from "./lib/maple.js";
import { evaluatePythonTestCases, isSkulptReady, runPythonSkulpt } from "./lib/python.js";
import { evaluateJsTestCases, runJsSandbox } from "./lib/jsrunner.js";
import {
  applyEditorEdit,
  computeEnterEdit,
  computePasteEdit,
  computeTabEdit,
  LANGUAGE_META,
  LANGUAGE_ORDER,
  normalizeLang,
} from "./lib/editor.js";
import {
  buildRoomShareHash,
  buildShareableRoomLink,
  buildSimulatedBots,
  computeArenaCompositeScore,
  createOnlineRoomAdapter,
  estimateComplexityHeuristic,
  generateRoomCode,
  parseRoomJoinInput,
  parseRoomShareHash,
  sortLeaderboard,
} from "./lib/arena.js";
import {
  applySpacedReview,
  computePlacementAnalytics,
  getDueMistakes,
  getWeakestTopics,
  recordMistakeEntry,
  selectNonRepeatingDaily,
  SLOW_APTITUDE_THRESHOLD_SEC,
  SPACED_INTERVALS_DAYS,
} from "./lib/placement.js";
import { ASSESSMENTS } from "./data/assessments.js";
import { EXAM_BLUEPRINTS } from "./data/blueprints.js";
import { CODING_PROBLEMS } from "./data/coding.js";
import { getStarterFor } from "./data/starters.js";
import { getApproachFor } from "./data/approaches.js";
import { CHEAT_SHEETS } from "./data/cheatsheets.js";
import { DAILY_MIXED_BANK } from "./data/daily.js";
import { INITIAL_PACK_META, OFFICIAL_RESOURCES, STUDY_NOTES } from "./data/resources.js";

const STORAGE_KEY = "leo.prephub.v1";

const THEME_ORDER = ["sakura", "battle", "midnight"];
const THEME_LABELS = {
  sakura: "Sakura Morning",
  battle: "Battle Mode",
  midnight: "Midnight",
};

function normalizeTheme(raw) {
  if (raw === "dark") return "battle";
  if (raw === "light") return "sakura";
  return THEME_ORDER.includes(raw) ? raw : "sakura";
}

function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getInitials(name) {
  const parts = String(name || "Learner").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "LE";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

function getDefaultGoalArt(theme) {
  if (typeof GOAL25_ASSETS === "undefined") return "";
  return theme === "sakura" ? GOAL25_ASSETS.sakura : GOAL25_ASSETS.battle;
}

function defaultState() {
  return {
    theme: "sakura",
    goalPhoto: null, // Optional user-uploaded custom photo data URL (never bundled in repo/ZIP)
    hideVisuals: false,
    profile: { name: "Learner", meta: "Placement & Exam Prep · Local Workspace", email: "" },
    timeZone: "Asia/Kolkata",
    packMeta: { ...INITIAL_PACK_META },
    importedAssessments: [],
    importedCoding: [],
    importedResources: [],
    importedDaily: [],
    starredAssessments: [],
    starredCoding: [],
    attempts: {},
    attemptHistory: [],
    codingDrafts: {}, // { [`${id}:${lang}`]: code }
    codingSolved: {}, // { [id]: { solvedAt, passed, total, lang } }
    codingLang: "python",
    dailyCodingLang: {}, // { [qId]: lang }
    dailyDrafts: {}, // { [`${dateKey}:${qId}:${lang}`]: code }
    streakCompletedDays: [],
    streakFrozenDays: [],
    freezesAvailable: 1,
    dailyResponses: {}, // { [`${dateKey}:${qId}`]: val }
    dailyResults: {}, // { [`${dateKey}:${qId}`]: { ok, msg, details?, totalMs?, passed?, total? } }
    dailyCustomInputs: {}, // { [`${dateKey}:${qId}`]: stdinStr }
    dailyHistory: {}, // { [dateKey]: [questionIds] } for non-repeating 30-day rotation
    mistakeNotebook: {}, // Spaced repetition Day 1 -> 3 -> 7 -> 14
    topicStats: {}, // { [topic]: { attempts, correct, slow, totalSec } }
    arenaHistory: [],
    arenaAdapterCfg: { provider: "none", endpoint: "", judge0Url: "" },
    todos: [],
  };
}

let storageBlocked = false;
function loadState() {
  const base = defaultState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    const merged = {
      ...base,
      ...parsed,
      theme: normalizeTheme(parsed.theme),
      goalPhoto: parsed.goalPhoto || parsed.maplePhoto || null,
      hideVisuals: Boolean(parsed.hideVisuals ?? parsed.hideMaple),
      codingLang: normalizeLang(parsed.codingLang),
      dailyCodingLang: parsed.dailyCodingLang || {},
      dailyDrafts: parsed.dailyDrafts || {},
      dailyHistory: parsed.dailyHistory || {},
      mistakeNotebook: parsed.mistakeNotebook || {},
      topicStats: parsed.topicStats || {},
      arenaHistory: Array.isArray(parsed.arenaHistory) ? parsed.arenaHistory : [],
      arenaAdapterCfg: { ...base.arenaAdapterCfg, ...(parsed.arenaAdapterCfg || {}) },
      profile: { ...base.profile, ...(parsed.profile || {}) },
      packMeta: { ...base.packMeta, ...(parsed.packMeta || {}) },
    };
    return merged;
  } catch {
    storageBlocked = true;
    return base;
  }
}

function saveState() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    storageBlocked = false;
  } catch {
    storageBlocked = true;
  }
}

const state = loadState();

const ui = {
  tab: "overview", // overview | practice | progress | coding | arena | streak | profile
  practiceBucket: "active", // active | completed | expired | resources | notes
  assessSearch: "",
  assessCompany: "All",
  assessDiff: "All",
  assessStatus: "All",
  activeAssessmentId: null,
  practiceStage: "list", // list | gate | sections | question | result
  gateAck: false,
  activeSectionId: null,
  activeQuestionIndex: 0,
  questionOpenedAt: null,
  questionElapsed: {}, // { [qId]: sec }
  flaggedQuestions: {},
  visitedQuestions: {},
  examPaperOpen: false,
  examCodeLang: {}, // { [qId]: "python" | "javascript" }
  examCodeRun: {}, // { [qId]: runOutput }
  examCodeBusy: null,
  calcOpen: false,
  calcExpr: "",
  calcResult: "",
  // Coding Studio
  codeSearch: "",
  codeCompany: "All",
  codeDiff: "All",
  codeStatus: "All",
  activeProblemId: "two-sum",
  customInput: "",
  runOutput: null,
  submitOutput: null,
  showComplexity: false,
  approachMode: {}, // { [probId]: "brute" | "optimal" }
  isRunningCode: false,
  // Daily Coding Run Output
  dailyRunOutput: {}, // { [qId]: runResult }
  dailyRunningId: null,
  dailyOpenedAt: null,
  // Cheat-Sheets Drawer
  cheatOpen: false,
  cheatTab: "aptitude",
  cheatSearch: "",
  // Mistake Drill
  drillQueue: null,
  drillShowAnswer: false,
  // Multiplayer Friends Arena
  arena: {
    stage: "lobby", // lobby | match | results
    roomCode: generateRoomCode(),
    joinInput: "",
    mode: "duel", // duel | aptitude | mix
    durationMin: 15,
    difficulty: "Easy",
    questionCount: 2,
    opponentType: "bots", // bots | passplay
    friendName: "Friend",
    activePlayerIdx: 0, // 0 = You, 1 = Friend (pass-and-play)
    matchStartedAt: 0,
    matchEndsAt: 0,
    codingProblemId: "two-sum",
    lang: "python", // ONLY python or java in Coding Duel!
    drafts: {}, // { [`${playerIdx}:${lang}`]: code }
    customInput: "",
    runOutput: null,
    isRunning: false,
    aptQuestions: [],
    aptResponses: {}, // { [`${playerIdx}:${qId}`]: val }
    playerResults: [], // saved turns in pass-and-play or solo
    wrongSubs: [0, 0],
    hintsUsed: [0, 0],
    sortBy: "total",
    lastEntries: [],
    showAdapter: false,
    adapterMsg: "",
  },
  // To-Do
  todoFilter: "all",
  todoError: "",
  // Quarterly Pack Import
  updateModal: null,
  importError: "",
  toast: "",
};

let toastTimer = null;
function showToast(msg) {
  ui.toast = msg;
  renderToast();
  if (toastTimer) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    ui.toast = "";
    renderToast();
  }, 3800);
}

function renderToast() {
  let el = document.getElementById("leo-toast");
  if (!ui.toast) {
    if (el) el.remove();
    return;
  }
  if (!el) {
    el = document.createElement("div");
    el.id = "leo-toast";
    el.className = "toast";
    el.setAttribute("role", "status");
    el.setAttribute("aria-live", "polite");
    document.body.appendChild(el);
  }
  el.textContent = ui.toast;
}

async function copyExactText(text, label) {
  const payload = String(text ?? "");
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      await navigator.clipboard.writeText(payload);
      showToast(`${label} copied (exact whitespace preserved).`);
      return;
    }
  } catch {
    // Fallback below for restricted file:// contexts
  }
  const ta = document.createElement("textarea");
  ta.value = payload;
  ta.style.position = "fixed";
  ta.style.left = "-9999px";
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand("copy");
    showToast(`${label} copied (exact whitespace preserved).`);
  } catch {
    showToast("Could not copy automatically — select text inside the box.");
  } finally {
    ta.remove();
  }
}

function allAssessments() {
  return [...ASSESSMENTS, ...(state.importedAssessments || [])];
}
function allCoding() {
  return [...CODING_PROBLEMS, ...(state.importedCoding || [])];
}
function allResources() {
  return [...OFFICIAL_RESOURCES, ...(state.importedResources || [])];
}
function allDailyPool() {
  return [...DAILY_MIXED_BANK, ...(state.importedDaily || [])];
}
function todayKey() {
  return dateKeyInZone(new Date(), state.timeZone);
}

function getTodayDailyQuestions() {
  const pool = allDailyPool();
  const key = todayKey();
  const picks = selectNonRepeatingDaily(pool, state.dailyHistory, key);
  if (!state.dailyHistory[key] && picks.length) {
    state.dailyHistory[key] = picks.map((q) => q.id);
    saveState();
  }
  return picks;
}

function trackTopicAttempt({ id, topic, source, prompt, answerNote, ok, elapsedSec }) {
  const tName = topic || "General";
  const prev = state.topicStats[tName] || { attempts: 0, correct: 0, slow: 0, totalSec: 0 };
  const isSlow = elapsedSec > SLOW_APTITUDE_THRESHOLD_SEC;
  state.topicStats[tName] = {
    attempts: prev.attempts + 1,
    correct: prev.correct + (ok ? 1 : 0),
    slow: prev.slow + (isSlow ? 1 : 0),
    totalSec: prev.totalSec + Math.max(0, Math.round(elapsedSec || 0)),
  };
  if (!ok || isSlow) {
    state.mistakeNotebook = recordMistakeEntry(state.mistakeNotebook, {
      id,
      topic: tName,
      source,
      reason: !ok && isSlow ? "both" : !ok ? "wrong" : "slow",
      prompt,
      answerNote,
      elapsedSec,
    }, todayKey());
  }
  saveState();
}

function findCodingSpec(scope, id) {
  if (scope === "daily") return allDailyPool().find((q) => q.id === id);
  return allCoding().find((p) => p.id === id);
}

function applyTheme() {
  state.theme = normalizeTheme(state.theme);
  document.documentElement.dataset.theme = state.theme;
}

function markTodayStreakActive() {
  const tk = todayKey();
  if (!state.streakCompletedDays.includes(tk)) {
    state.streakCompletedDays.push(tk);
    if (state.streakCompletedDays.length % 7 === 0 && state.freezesAvailable < 3) {
      state.freezesAvailable += 1;
      showToast("Streak milestone! Earned +1 streak freeze shield.");
    }
    saveState();
  }
}

const ICONS = {
  clip: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/></svg>',
  code: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>',
  flame: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>',
  link: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>',
  list: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/></svg>',
  clock: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 15"/></svg>',
  help: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
  brand: `<svg class="brand-mark-svg" width="34" height="34" viewBox="0 0 32 32" aria-hidden="true">
    <rect width="32" height="32" rx="8" fill="var(--tint)"/>
    <path d="M5 24 L13 11 L18 18 L22 13 L28 24 Z" fill="var(--accent-primary)"/>
    <circle cx="9.5" cy="9.5" r="3" fill="var(--accent-secondary)"/>
  </svg>`,
};

// ---------- Live Timer Loop ----------
let tickInterval = null;
function startTimerLoop() {
  if (tickInterval) return;
  tickInterval = window.setInterval(() => {
    if (ui.tab === "arena" && ui.arena.stage === "match" && ui.arena.matchEndsAt) {
      const remA = Math.max(0, Math.ceil((ui.arena.matchEndsAt - Date.now()) / 1000));
      const aPill = document.getElementById("arena-timer-pill");
      if (aPill) {
        aPill.textContent = formatClock(remA);
        aPill.classList.toggle("urgent", remA <= 60);
      }
      if (remA <= 0) finalizeArenaMatch();
      return;
    }
    if (ui.tab !== "practice" || !ui.activeAssessmentId) return;
    const assess = allAssessments().find((a) => a.id === ui.activeAssessmentId);
    const att = state.attempts[ui.activeAssessmentId];
    if (!assess || !att || att.status !== "in-progress") return;

    let shouldSubmitSection = null;
    if (ui.practiceStage === "question" && ui.activeSectionId) {
      const sec = assess.sections.find((s) => s.id === ui.activeSectionId);
      if (sec && !att.sectionSubmitted[sec.id]) {
        const rem = Math.max(0, Math.ceil((att.sectionEndsAt[sec.id] - Date.now()) / 1000));
        const pill = document.getElementById("sec-timer-pill");
        if (pill) {
          pill.textContent = formatClock(rem);
          pill.classList.toggle("urgent", rem <= 30);
        }
        if (rem <= 0) shouldSubmitSection = sec.id;
      }
    }
    const totalPill = document.getElementById("total-timer-pill");
    if (totalPill && att.totalEndsAt) {
      const remTotal = Math.max(0, Math.ceil((att.totalEndsAt - Date.now()) / 1000));
      totalPill.textContent = formatClock(remTotal);
      totalPill.classList.toggle("urgent", remTotal <= 60);
      if (remTotal <= 0) {
        submitAssessmentNow(assess.id, true);
        return;
      }
    }
    if (shouldSubmitSection) submitSectionNow(assess.id, shouldSubmitSection, true);
  }, 500);
}

// ---------- Assessment Engine Helpers ----------
function assessmentTotals(a) {
  let questions = 0, marks = 0, minutes = 0;
  for (const s of a.sections) {
    questions += s.questions.length;
    minutes += Number(s.durationMinutes || 0);
    for (const q of s.questions) marks += Number(q.marks ?? 1);
  }
  return { sections: a.sections.length, questions, marks, minutes };
}

function beginAssessment(assessmentId) {
  const assess = allAssessments().find((a) => a.id === assessmentId);
  if (!assess) return;
  const totals = assessmentTotals(assess);
  const now = Date.now();
  state.attempts[assessmentId] = {
    status: "in-progress",
    startedAt: new Date(now).toISOString(),
    totalEndsAt: now + totals.minutes * 60000,
    sectionEndsAt: {},
    sectionSubmitted: {},
    responses: {},
    score: null,
  };
  saveState();
  ui.visitedQuestions = {};
  ui.flaggedQuestions = {};
  ui.examCodeRun = {};
  ui.examPaperOpen = false;
  ui.calcOpen = false;
  ui.activeAssessmentId = assessmentId;
  ui.practiceStage = "sections";
  ui.activeSectionId = null;
  render();
}

function startSection(assessmentId, sectionId) {
  const assess = allAssessments().find((a) => a.id === assessmentId);
  const att = state.attempts[assessmentId];
  const sec = assess?.sections.find((s) => s.id === sectionId);
  if (!assess || !att || !sec || att.sectionSubmitted[sectionId]) return;
  if (!att.sectionEndsAt[sectionId]) {
    att.sectionEndsAt[sectionId] = Date.now() + sec.durationMinutes * 60000;
    saveState();
  }
  ui.activeSectionId = sectionId;
  ui.activeQuestionIndex = 0;
  ui.practiceStage = "question";
  render();
}

function submitSectionNow(assessmentId, sectionId, auto = false) {
  const att = state.attempts[assessmentId];
  if (!att || att.sectionSubmitted[sectionId]) return;
  att.sectionSubmitted[sectionId] = true;
  saveState();
  showToast(auto ? "Section timer ended — auto-submitted." : "Section submitted.");
  const assess = allAssessments().find((a) => a.id === assessmentId);
  if (assess && assess.sections.every((s) => att.sectionSubmitted[s.id])) {
    submitAssessmentNow(assessmentId, false);
    return;
  }
  ui.practiceStage = "sections";
  ui.activeSectionId = null;
  render();
}

function submitAssessmentNow(assessmentId, auto = false) {
  const assess = allAssessments().find((a) => a.id === assessmentId);
  const att = state.attempts[assessmentId];
  if (!assess || !att) return;
  const score = scoreAssessment(assess, att.responses);
  att.status = "completed";
  att.score = score;
  att.completedAt = new Date().toISOString();
  for (const s of assess.sections) {
    att.sectionSubmitted[s.id] = true;
    for (const q of s.questions) {
      const g = gradeQuestion(q, att.responses[q.id]);
      if (g.attempted) {
        const ansText = Array.isArray(q.answer) ? q.answer.map((x) => q.options[x]).join(", ") : q.options ? q.options[q.answer] : String(q.answer);
        trackTopicAttempt({
          id: `prac:${q.id}`,
          topic: q.topic,
          source: assess.company,
          prompt: q.prompt,
          answerNote: `${ansText} — ${q.explanation}`,
          ok: g.correct,
          elapsedSec: ui.questionElapsed[q.id] || 0,
        });
      }
    }
  }
  state.attemptHistory.unshift({
    id: `att-${Date.now()}`,
    assessmentId,
    title: assess.title,
    company: assess.company,
    earned: score.earned,
    totalMarks: score.totalMarks,
    pct: score.pct,
    completedAt: att.completedAt,
  });
  state.attemptHistory = state.attemptHistory.slice(0, 60);
  markTodayStreakActive();
  saveState();
  ui.practiceStage = "result";
  showToast(auto ? "Time expired — assessment auto-submitted." : `Assessment submitted: ${score.pct}%`);
  render();
}

function getBars() {
  const activeList = allAssessments().filter((a) => a.status !== "expired");
  const completedCount = activeList.filter((a) => state.attempts[a.id]?.status === "completed").length;
  const solvedCodingCount = allCoding().filter((c) => Boolean(state.codingSolved[c.id])).length;
  const streak = computeProtectedStreak(state.streakCompletedDays, state.streakFrozenDays, todayKey());
  return {
    bars: computeDashboardBars({
      solvedCodingCount,
      totalCodingCount: allCoding().length,
      completedAssessmentsCount: completedCount,
      totalActiveAssessments: activeList.length,
      streakCurrent: streak.current,
      streakGoal: 7,
      todos: state.todos,
    }),
    streak,
  };
}

// ---------- Left-Side Maple Artwork + Year-25 Goal Achievement Visual ----------
function renderMapleAnchor() {
  if (state.hideVisuals) {
    return `
      <div class="maple-hidden-bar">
        <span>Sidebar visuals hidden</span>
        <button type="button" class="io-mini-btn" data-action="maple-show">Show visuals</button>
      </div>
    `;
  }
  const hasCustomPhoto = Boolean(state.goalPhoto);
  const goalSrc = hasCustomPhoto ? state.goalPhoto : getDefaultGoalArt(state.theme);
  return `
    <div class="sidebar-visuals" aria-label="LEO visual anchors">
      <div class="maple-anchor" aria-label="Procedural maple tree artwork">
        <canvas id="leo-maple-canvas" aria-label="Procedural ${esc(THEME_LABELS[state.theme])} maple tree"></canvas>
        <span class="maple-tag">${esc(THEME_LABELS[state.theme])} · Maple Art</span>
      </div>
      <div class="goal-anchor" aria-label="Year 25 goal achievement visual">
        ${goalSrc
          ? `<img src="${esc(goalSrc)}" class="${hasCustomPhoto ? "" : "goal-default-art"}" alt="${hasCustomPhoto ? "Your custom sidebar photo" : "Focused individual reaching his Year 25 goal on a mountain summit overlook"}" />`
          : ""}
        <div class="goal-anchor-overlay">
          <div class="maple-caption">
            <span>${hasCustomPhoto ? "Custom Photo" : "Year 25 · Goal"}</span>
            <small>${hasCustomPhoto ? "Local only" : "Summit milestone"}</small>
          </div>
          <div class="maple-actions">
            <label class="maple-photo-btn" style="cursor:pointer;" title="Upload your own custom photo (stored only in browser localStorage)">
              ${hasCustomPhoto ? "Change" : "Use my photo"}
              <input id="goal-photo-input" type="file" accept="image/jpeg,image/png,image/webp" hidden />
            </label>
            ${hasCustomPhoto ? `<button type="button" class="maple-photo-btn" data-action="goal-photo-reset" title="Restore default Year 25 goal artwork">Reset</button>` : ""}
            <button type="button" class="maple-photo-btn" data-action="maple-hide" title="Hide visuals">Hide</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

// ---------- Topbar ----------
function renderTopbar() {
  const tabs = [
    ["overview", "Overview"],
    ["practice", "Practice"],
    ["progress", "Progress"],
    ["coding", "Coding"],
    ["arena", "Arena"],
    ["streak", "Daily Streak"],
  ];
  return `
    <header class="topbar">
      <button type="button" class="brand-box" data-action="go-tab" data-tab="overview">
        ${ICONS.brand}
        <span>
          <span class="brand-title">LEO</span>
          <span class="brand-sub">Placement OS &amp; Prep Hub</span>
        </span>
      </button>

      <nav class="topnav" aria-label="Main navigation">
        ${tabs.map(([id, label]) => `<button type="button" data-action="go-tab" data-tab="${id}" ${ui.tab === id ? 'aria-current="page"' : ""}>${label}</button>`).join("")}
      </nav>

      <div class="top-right">
        <button type="button" class="btn-ghost" data-action="toggle-cheat" title="Shortcut & Formula Cheat-Sheets Drawer (Alt+C)" aria-label="Open Cheat Sheets drawer" style="padding:6px 10px;">
          <span aria-hidden="true">⌘</span><span class="cheat-btn-label">Cheat Sheets</span>
        </button>
        <button type="button" class="theme-pill-btn" data-action="cycle-theme" title="Switch between Sakura Morning, Battle Mode, and Midnight" aria-label="Switch theme (current: ${esc(THEME_LABELS[state.theme])})">
          <span class="theme-dot"></span>
          <span>${state.theme === "sakura" ? "Sakura" : state.theme === "battle" ? "Battle" : "Midnight"}</span>
        </button>
        <button type="button" class="profile-btn" data-action="go-tab" data-tab="profile" aria-label="Open local profile">
          <span>
            <span class="profile-name">${esc(state.profile.name)}</span>
            <span class="profile-meta">v2.0 · ${esc(state.packMeta.version)}</span>
          </span>
          <span class="avatar">${esc(getInitials(state.profile.name))}</span>
        </button>
      </div>
    </header>
  `;
}

// ---------- Reusable Progress Bars, To-Do, Quarterly Bar ----------
function renderProgressStrip() {
  const { bars } = getBars();
  const cards = [
    ["Coding", `${bars.coding.done} / ${bars.coding.total} solved`, bars.coding.pct, bars.coding.pct === 100 && bars.coding.total > 0],
    ["Quizzes", `${bars.quizzes.done} / ${bars.quizzes.total} mocks`, bars.quizzes.pct, bars.quizzes.pct === 100 && bars.quizzes.total > 0],
    ["Daily Streak", `${bars.streak.raw} day(s) · 7d goal`, bars.streak.pct, bars.streak.pct >= 100],
    ["Daily Tasks", `${bars.tasks.done} / ${bars.tasks.total} done`, bars.tasks.pct, bars.tasks.pct === 100 && bars.tasks.total > 0],
  ];
  return `
    <section class="progress-grid" aria-label="Live progress analytics">
      ${cards.map(([label, sub, pct, ok]) => `
        <div class="prog-card">
          <div class="prog-top">
            <span class="prog-label">${label}</span>
            <span class="prog-pct">${pct}%</span>
          </div>
          <div class="bar-track" role="progressbar" aria-label="${label} progress" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100">
            <div class="bar-fill ${ok ? "ok" : ""}" style="width:${pct}%"></div>
          </div>
          <span class="prog-sub">${sub}</span>
        </div>
      `).join("")}
    </section>
  `;
}

function renderTodoCard() {
  const doneCount = state.todos.filter((t) => t.done).length;
  const totalCount = state.todos.length;
  const pct = totalCount === 0 ? 0 : Math.round((doneCount / totalCount) * 100);
  const filtered = state.todos.filter((t) => (ui.todoFilter === "active" ? !t.done : ui.todoFilter === "done" ? t.done : true));

  return `
    <section class="card stack" aria-label="Daily to-do list">
      <div class="row-between">
        <div>
          <h2 style="font-size:19px;font-weight:800;">Daily Study To-Do List</h2>
          <p class="muted">${totalCount === 0 ? "No tasks yet — add your study targets below." : `${doneCount} of ${totalCount} tasks completed (${pct}%)`}</p>
        </div>
        <div class="filter-row">
          ${["all", "active", "done"].map((f) => `<button type="button" class="chip ${ui.todoFilter === f ? "active" : ""}" data-action="todo-filter" data-filter="${f}">${f[0].toUpperCase() + f.slice(1)}</button>`).join("")}
        </div>
      </div>

      <div class="bar-track" role="progressbar" aria-label="To-do completion bar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100">
        <div class="bar-fill ${pct === 100 && totalCount > 0 ? "ok" : ""}" style="width:${pct}%"></div>
      </div>

      <form id="todo-form" class="row" style="align-items:stretch;">
        <input id="todo-input" class="input" style="flex:1;min-width:190px;" type="text" maxlength="100" placeholder="Add a study task (e.g. Solve LEO-01 in Python, Revise DBMS 3NF)..." />
        <select id="todo-tag" class="select" style="width:130px;">
          <option value="Coding">Coding</option>
          <option value="Quiz">Quiz</option>
          <option value="Revision">Revision</option>
          <option value="Aptitude">Aptitude</option>
        </select>
        <button type="submit" class="btn btn-primary btn-sm">+ Add Task</button>
      </form>
      ${ui.todoError ? `<p class="notice bad" role="alert">${esc(ui.todoError)}</p>` : ""}

      ${state.todos.length === 0 ? `
        <div class="card-soft row-between">
          <span class="muted">Starts honestly empty — nothing pre-checked.</span>
          <button type="button" class="btn-ghost" data-action="todo-starter">Load 3 sample study tasks</button>
        </div>
      ` : filtered.length === 0 ? `<p class="muted">No tasks match "${ui.todoFilter}".</p>` : `
        <div class="stack-sm">
          ${filtered.map((t) => `
            <div class="todo-row ${t.done ? "done" : ""}">
              <button type="button" class="todo-check ${t.done ? "checked" : ""}" data-action="todo-toggle" data-id="${esc(t.id)}" aria-label="${t.done ? "Mark incomplete" : "Mark complete"}">${t.done ? "✓" : ""}</button>
              <div style="min-width:0;">
                <div class="todo-text" style="font-weight:700;font-size:14px;overflow-wrap:anywhere;">${esc(t.title)}</div>
                <span class="badge" style="margin-top:3px;font-size:10.5px;">${esc(t.tag)}</span>
              </div>
              <button type="button" class="btn-icon" data-action="todo-delete" data-id="${esc(t.id)}" aria-label="Delete task" title="Delete">✕</button>
            </div>
          `).join("")}
        </div>
      `}
      ${doneCount > 0 ? `<div class="row" style="justify-content:flex-end;"><button type="button" class="btn-ghost" data-action="todo-clear-done">Clear ${doneCount} completed</button></div>` : ""}
    </section>
  `;
}

function renderQuarterlyBar() {
  const nextDue = computeNextQuarterlyReview(state.packMeta.releasedAt);
  const daysLeft = diffDaysKey(todayKey(), nextDue);
  return `
    <section class="card stack-sm" aria-label="Quarterly update pack controls">
      <div class="row-between">
        <div class="stack-sm">
          <div class="row">
            <span class="badge badge-tint">Pack ${esc(state.packMeta.version)}</span>
            <span class="badge">Schema ${esc(state.packMeta.schema || "leo-quarterly-pack-v2")}</span>
            <span class="badge">Next quarterly review: ${esc(nextDue)} (${daysLeft !== null && daysLeft >= 0 ? `${daysLeft}d left` : "Due now"})</span>
          </div>
          <p class="muted">Drop in quarterly JSON packs offline without losing your streak, scores, to-dos, or code drafts. Coding questions in packs are strictly validated for constraints, 2+ explained examples, edge cases, and test-case parity.</p>
        </div>
        <div class="row">
          <label class="btn btn-primary btn-sm" style="cursor:pointer;">
            Import Update Pack (JSON)
            <input id="pack-import-input" type="file" accept=".json,application/json" hidden />
          </label>
          <button type="button" class="btn btn-secondary btn-sm" data-action="export-backup">Export Backup</button>
          <button type="button" class="btn-ghost" data-action="download-template">Sample Pack JSON</button>
        </div>
      </div>
      ${ui.importError ? `<div class="notice bad" role="alert"><strong>Pack validation failed:</strong> ${esc(ui.importError)}</div>` : ""}
    </section>
  `;
}

// ---------- Shared Section 4 Coding Spec Renderer (Coding Studio + Daily Python!) ----------
function renderCodingSpecBlock(prob, scope) {
  const examples = Array.isArray(prob.examples) ? prob.examples : [];
  const edgeCases = Array.isArray(prob.edgeCases) ? prob.edgeCases : [];
  const hints = Array.isArray(prob.hints) ? prob.hints : [];
  const constraints = Array.isArray(prob.constraints) ? prob.constraints : [];

  return `
    <div class="stack-sm">
      <p style="font-size:14.2px;color:var(--text-primary);">${esc(prob.statement || prob.prompt)}</p>

      <div class="example-io">
        <div class="card-soft stack-sm">
          <span class="coding-spec-label">Input Format</span>
          <span style="font-size:13px;">${esc(prob.inputFormat || "Read from standard input.")}</span>
        </div>
        <div class="card-soft stack-sm">
          <span class="coding-spec-label">Output Format</span>
          <span style="font-size:13px;">${esc(prob.outputFormat || "Print exact result to standard output.")}</span>
        </div>
      </div>

      ${constraints.length ? `
        <div class="stack-sm">
          <span class="coding-spec-label">Constraints</span>
          <ul style="padding-left:18px;font-size:13px;color:var(--text-secondary);">
            ${constraints.map((c) => `<li><span class="mono-inline">${esc(c)}</span></li>`).join("")}
          </ul>
        </div>
      ` : ""}

      <div class="stack-sm">
        <span class="coding-spec-label">Sample Examples (${examples.length})</span>
        ${examples.map((ex, i) => `
          <div class="example-card">
            <div class="example-head">
              <strong style="font-size:13.5px;">Example ${i + 1}</strong>
              <button type="button" class="btn-ghost" style="padding:4px 9px;font-size:11.5px;" data-action="load-example" data-scope="${scope}" data-id="${esc(prob.id)}" data-ex-idx="${i}">Load into Custom Input</button>
            </div>
            <div class="example-io">
              <div>
                <div class="io-label">
                  <span>Input</span>
                  <button type="button" class="io-mini-btn" data-action="copy-example" data-scope="${scope}" data-id="${esc(prob.id)}" data-ex-idx="${i}" data-field="input">Copy</button>
                </div>
                <pre class="code-pre">${esc(ex.input)}</pre>
              </div>
              <div>
                <div class="io-label">
                  <span>Output</span>
                  <button type="button" class="io-mini-btn" data-action="copy-example" data-scope="${scope}" data-id="${esc(prob.id)}" data-ex-idx="${i}" data-field="output">Copy</button>
                </div>
                <pre class="code-pre">${esc(ex.output)}</pre>
              </div>
            </div>
            <div class="example-exp"><strong>Explanation (Dry Run):</strong> ${esc(ex.explanation)}</div>
          </div>
        `).join("")}
      </div>

      ${hints.length ? `
        <details class="hint-details">
          <summary>Show a hint (${hints.length} step${hints.length === 1 ? "" : "s"})</summary>
          <ol class="hint-list">
            ${hints.map((h) => `<li>${esc(h)}</li>`).join("")}
          </ol>
        </details>
      ` : ""}

      ${edgeCases.length ? `
        <div class="edge-box">
          <strong>Edge Cases to Watch</strong>
          <ul>
            ${edgeCases.map((ec) => `<li>${esc(ec)}</li>`).join("")}
          </ul>
        </div>
      ` : ""}

      ${scope === "coding" ? (() => {
        const appData = getApproachFor(prob);
        const mode = ui.approachMode[prob.id] === "brute" ? "brute" : "optimal";
        const cur = appData[mode];
        return `
          <div class="approach-card" aria-label="Guided Interview & Approach Mode">
            <div class="row-between">
              <strong style="font-size:13.5px;">Interview Approach (Brute Force → Optimal)</strong>
              <div class="approach-tabs">
                <button type="button" class="chip ${mode === "brute" ? "active" : ""}" style="padding:4px 10px;font-size:11.5px;" data-action="set-approach" data-id="${esc(prob.id)}" data-mode="brute">Brute Force</button>
                <button type="button" class="chip ${mode === "optimal" ? "active" : ""}" style="padding:4px 10px;font-size:11.5px;" data-action="set-approach" data-id="${esc(prob.id)}" data-mode="optimal">Optimal</button>
              </div>
            </div>
            <div class="row">
              <span class="badge badge-tint">Time: ${esc(cur.time)}</span>
              <span class="badge">Space: ${esc(cur.space)}</span>
            </div>
            <p style="font-size:13px;color:var(--text-secondary);"><strong>Intuition:</strong> ${esc(cur.intuition)}</p>
            <div class="verbal-box"><strong>Say This Out Loud:</strong> “${esc(cur.verbal)}”</div>
          </div>
        `;
      })() : ""}
    </div>
  `;
}

// ---------- Overview Tab (Left Maple Sidebar + Reference Hub Grid) ----------
function renderOverview() {
  const firstName = (state.profile.name || "Learner").trim().split(/\s+/)[0];
  const { streak, bars } = getBars();
  return `
    <div class="split-shell">
      <aside class="sidebar" aria-label="LEO anchor panel">
        ${renderMapleAnchor()}
        <div class="side-highlight">
          <strong>Daily Streak</strong>
          <span style="font-size:24px;font-weight:800;color:var(--accent-primary);font-variant-numeric:tabular-nums;">${streak.current} day(s)</span>
          <span class="muted" style="font-size:12px;">${streak.activeToday ? "Today's activity logged ✓" : "Solve 1 item today to extend streak."}</span>
        </div>
        <div class="side-mini-stats">
          <div class="side-stat"><small>Coding</small><strong>${bars.coding.done}/${bars.coding.total}</strong></div>
          <div class="side-stat"><small>Mocks</small><strong>${bars.quizzes.done}/${bars.quizzes.total}</strong></div>
          <div class="side-stat"><small>Tasks</small><strong>${bars.tasks.done}/${bars.tasks.total}</strong></div>
          <div class="side-stat"><small>Freezes</small><strong>${state.freezesAvailable}</strong></div>
        </div>
        <button type="button" class="btn btn-primary btn-sm btn-block" data-action="go-tab" data-tab="streak">Open Daily Streak →</button>
        <div class="muted" style="font-size:11.5px;">
          Runners: <strong>Python 3 &amp; JS (Offline)</strong><br/>
          Active theme: <strong>${esc(THEME_LABELS[state.theme])}</strong>
        </div>
      </aside>

      <div class="stack">
        <section class="hero-banner">
          <div>
            <h1 class="serif">Hi, ${esc(firstName.toUpperCase())}</h1>
            <p>One quiet, focused hub for GATE CS/DA, TCS NQT, Infosys, Accenture, Amazon &amp; Microsoft prep — powered offline by Python 3 (Skulpt) &amp; sandboxed JavaScript.</p>
          </div>
          <div class="streak-compact">
            <span class="prog-label">Streak Status</span>
            <strong style="font-size:22px;font-variant-numeric:tabular-nums;color:var(--text-primary);">${streak.current} day${streak.current === 1 ? "" : "s"} 🔥</strong>
            <span class="muted" style="font-size:12px;">Best: ${streak.best}d · ${streak.activeToday ? "Active today ✓" : "Pending today"}</span>
          </div>
        </section>

        ${storageBlocked ? `<div class="notice warn">Browser storage is unavailable or blocked. Changes apply to this session only.</div>` : ""}

        <section class="hub-grid" aria-label="Main workspaces">
          <article class="hub-card">
            <div class="icon-square">${ICONS.clip}</div>
            <h2>My Assessments</h2>
            <p>Timed mock tests modeled on GATE CS/DA, TCS NQT, Infosys, Accenture, Amazon &amp; Microsoft — with pre-start checklist gate and section timers.</p>
            <div class="hub-card-foot">
              <button type="button" class="btn btn-primary btn-sm" data-action="open-assessments">Open →</button>
            </div>
          </article>

          <article class="hub-card">
            <div class="icon-square">${ICONS.code}</div>
            <h2>Coding Studio (5 Languages)</h2>
            <p>Python 3 (Skulpt live) &amp; JavaScript (sandboxed live) plus Java, C &amp; C++ draft mode — with smart auto-indent, Tab/Shift+Tab &amp; explained examples.</p>
            <div class="hub-card-foot">
              <button type="button" class="btn btn-primary btn-sm" data-action="go-tab" data-tab="coding">Open →</button>
            </div>
          </article>

          <article class="hub-card">
            <div class="icon-square">${ICONS.flame}</div>
            <h2>Daily Streak</h2>
            <p>Mixed daily challenge across all 5 question types: MCQ, numerical/fill-in, pseudocode output, debugging &amp; mini Python 3 (Skulpt) coding.</p>
            <div class="hub-card-foot">
              <button type="button" class="btn btn-sage btn-sm" data-action="go-tab" data-tab="streak">Open →</button>
            </div>
          </article>

          <article class="hub-card">
            <div class="icon-square">${ICONS.link}</div>
            <h2>Verified Official Links &amp; Notes</h2>
            <p>Official IIT GATE portals, TCS NextStep/iON, Infosys HackWithInfy, Accenture, Amazon &amp; Microsoft career hubs plus Core CS notes.</p>
            <div class="hub-card-foot">
              <button type="button" class="btn btn-secondary btn-sm" data-action="open-resources">Open →</button>
            </div>
          </article>
        </section>

        ${renderProgressStrip()}
        ${renderTodoCard()}
        ${renderQuarterlyBar()}
      </div>
    </div>
  `;
}

// ---------- Practice / Assessments ----------
function renderPractice() {
  if (ui.practiceStage === "gate" && ui.activeAssessmentId) return renderAssessmentGate();
  if (ui.practiceStage === "sections" && ui.activeAssessmentId) return renderSectionDashboard();
  if (ui.practiceStage === "question" && ui.activeAssessmentId && ui.activeSectionId) return renderQuestionCanvas();
  if (ui.practiceStage === "result" && ui.activeAssessmentId) return renderAssessmentResult();

  const all = allAssessments();
  const companies = ["All", "GATE CS", "GATE DA", "TCS NQT", "Infosys", "Accenture", "Amazon", "Microsoft"];

  const filtered = all.filter((a) => {
    const completed = state.attempts[a.id]?.status === "completed";
    const starred = state.starredAssessments.includes(a.id);
    if (ui.practiceBucket === "active" && a.status === "expired") return false;
    if (ui.practiceBucket === "completed" && !completed) return false;
    if (ui.practiceBucket === "expired" && a.status !== "expired") return false;
    if (ui.assessCompany !== "All" && a.company !== ui.assessCompany) return false;
    if (ui.assessDiff !== "All" && a.difficulty !== ui.assessDiff) return false;
    if (ui.assessStatus === "Solved" && !completed) return false;
    if (ui.assessStatus === "Unsolved" && completed) return false;
    if (ui.assessStatus === "Starred" && !starred) return false;
    const q = ui.assessSearch.trim().toLowerCase();
    if (q) {
      const hay = `${a.title} ${a.subtitle} ${a.company} ${(a.tags || []).join(" ")}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const sidebarCounts = {
    active: all.filter((a) => a.status !== "expired").length,
    completed: all.filter((a) => state.attempts[a.id]?.status === "completed").length,
    expired: all.filter((a) => a.status === "expired").length,
  };

  return `
    <div class="split-shell">
      <aside class="sidebar" aria-label="Assessment filters">
        ${renderMapleAnchor()}
        <div class="side-title">Assessments</div>
        <nav class="side-nav">
          <button type="button" class="${ui.practiceBucket === "active" ? "active" : ""}" data-action="practice-bucket" data-bucket="active">Active <span class="badge">${sidebarCounts.active}</span></button>
          <button type="button" class="${ui.practiceBucket === "completed" ? "active" : ""}" data-action="practice-bucket" data-bucket="completed">Completed <span class="badge">${sidebarCounts.completed}</span></button>
          <button type="button" class="${ui.practiceBucket === "expired" ? "active" : ""}" data-action="practice-bucket" data-bucket="expired">Expired <span class="badge">${sidebarCounts.expired}</span></button>
          <button type="button" class="${ui.practiceBucket === "resources" ? "active" : ""}" data-action="practice-bucket" data-bucket="resources">Verified Links <span class="badge">${allResources().length}</span></button>
          <button type="button" class="${ui.practiceBucket === "notes" ? "active" : ""}" data-action="practice-bucket" data-bucket="notes">CS &amp; Pattern Notes <span class="badge">${STUDY_NOTES.length}</span></button>
        </nav>

        <div class="side-highlight">
          <strong>Source Transparency</strong>
          <p class="muted" style="font-size:12px;">Official links open verified exam &amp; career portals. All mock tests here are clearly labeled <strong>Original simulations</strong> — never claimed as verbatim past papers.</p>
          <button type="button" class="btn btn-primary btn-sm" style="margin-top:6px;" data-action="practice-bucket" data-bucket="resources">Open Official Portals</button>
        </div>
      </aside>

      <div class="stack">
        ${ui.practiceBucket === "resources" ? renderOfficialResources() : ui.practiceBucket === "notes" ? renderStudyNotes() : `
          <div class="page-head">
            <h1>My Assessments</h1>
            <span class="badge badge-tint">${filtered.length} shown</span>
          </div>

          <input id="assess-search" class="input" type="search" placeholder="Search assessments, companies, exams, topics..." value="${esc(ui.assessSearch)}" />

          <div class="filter-row">
            ${companies.map((c) => `<button type="button" class="chip ${ui.assessCompany === c ? "active" : ""}" data-action="assess-company" data-val="${c}">${c}</button>`).join("")}
          </div>
          <div class="filter-row">
            ${["All", "Easy", "Medium", "Hard"].map((d) => `<button type="button" class="chip ${ui.assessDiff === d ? "active" : ""}" data-action="assess-diff" data-val="${d}">${d === "All" ? "Any Difficulty" : d}</button>`).join("")}
            <span style="width:10px;"></span>
            ${["All", "Unsolved", "Solved", "Starred"].map((s) => `<button type="button" class="chip ${ui.assessStatus === s ? "active" : ""}" data-action="assess-status" data-val="${s}">${s}</button>`).join("")}
          </div>

          ${filtered.length === 0 ? `<div class="card"><p class="muted">No assessments match those filters. Clear a filter or import a quarterly update pack.</p></div>` : `
            <div class="assess-grid">
              ${filtered.map((a) => {
                const t = assessmentTotals(a);
                const att = state.attempts[a.id];
                const completed = att?.status === "completed";
                const starred = state.starredAssessments.includes(a.id);
                return `
                  <article class="assess-card">
                    <div class="assess-head">
                      <div style="min-width:0;">
                        <div class="assess-title">${esc(a.title)}</div>
                        <div class="assess-sub">${esc(a.subtitle)}</div>
                      </div>
                      <button type="button" class="btn-icon" data-action="star-assess" data-id="${esc(a.id)}" aria-label="${starred ? "Unstar" : "Star"} ${esc(a.title)}" title="Star">${starred ? "★" : "☆"}</button>
                    </div>

                    <div class="row">
                      <span class="badge badge-tint">${esc(a.company)}</span>
                      <span class="badge ${a.difficulty === "Easy" ? "badge-ok" : a.difficulty === "Hard" ? "badge-bad" : "badge-warn"}">${esc(a.difficulty)}</span>
                      ${completed ? `<span class="badge badge-ok">Solved ${att.score?.pct ?? 0}%</span>` : ""}
                    </div>

                    <div class="metric-grid">
                      <div class="metric-mini"><span class="metric-box">${ICONS.list}</span><span><small>Sections</small><strong>${t.sections}</strong></span></div>
                      <div class="metric-mini"><span class="metric-box">${ICONS.help}</span><span><small>Questions</small><strong>${t.questions}</strong></span></div>
                      <div class="metric-mini"><span class="metric-box">${ICONS.clock}</span><span><small>Duration</small><strong>${t.minutes}m</strong></span></div>
                      <div class="metric-mini"><span class="metric-box">★</span><span><small>Marks</small><strong>${t.marks}</strong></span></div>
                    </div>

                    ${a.realExamRef ? `<div class="blueprint-box"><strong>Real 2025–26 Pattern:</strong><span>${esc(a.realExamRef)}</span></div>` : ""}

                    <div class="date-row">
                      <div>Starts at:<strong>${esc(a.startsAt)}</strong></div>
                      <div>Ends at:<strong>${esc(a.endsAt)}</strong></div>
                    </div>

                    ${a.status === "expired" ? `
                      <button type="button" class="btn btn-primary btn-block" disabled>Window Expired</button>
                    ` : `
                      <button type="button" class="btn btn-primary btn-block" data-action="open-gate" data-id="${esc(a.id)}">${completed ? "Review / Retake" : att?.status === "in-progress" ? "Resume Assessment" : "Start Assessment"}</button>
                    `}
                  </article>
                `;
              }).join("")}
            </div>
          `}
        `}
      </div>
    </div>
  `;
}

function renderOfficialResources() {
  return `
    <div class="page-head">
      <h1>Verified Official Portals &amp; Sample Papers</h1>
      <span class="badge badge-ok">Official domains verified 2026-12-23</span>
    </div>
    <p class="muted">External links open directly on official organizing institute and company portals (zero scraped copyrighted papers).</p>
    <div class="hub-grid">
      ${allResources().map((r) => `
        <article class="assess-card">
          <div class="row-between">
            <span class="badge badge-tint">${esc(r.exam)}</span>
            <span class="badge">${esc(r.type)}</span>
          </div>
          <h3 style="font-size:15.5px;font-weight:750;">${esc(r.title)}</h3>
          <p class="muted">${esc(r.notes)}</p>
          <a class="btn btn-secondary btn-sm" href="${esc(r.url)}" target="_blank" rel="noopener noreferrer" style="width:fit-content;">Visit Official Portal ↗</a>
        </article>
      `).join("")}
    </div>
  `;
}

function renderStudyNotes() {
  return `
    <div class="page-head">
      <h1>Exam Patterns &amp; Core CS Cheat Notes</h1>
      <span class="badge">${STUDY_NOTES.length} quick guides</span>
    </div>
    <div class="hub-grid">
      ${STUDY_NOTES.map((n) => `
        <article class="assess-card">
          <span class="badge badge-tint" style="width:fit-content;">${esc(n.category)}</span>
          <h3 style="font-size:15.5px;font-weight:750;">${esc(n.title)}</h3>
          <p style="font-size:13.5px;color:var(--text-secondary);">${esc(n.body)}</p>
        </article>
      `).join("")}
    </div>
  `;
}

function renderAssessmentGate() {
  const assess = allAssessments().find((a) => a.id === ui.activeAssessmentId);
  if (!assess) return "";
  const t = assessmentTotals(assess);
  const online = navigator.onLine !== false;
  const att = state.attempts[assess.id];
  const bp = EXAM_BLUEPRINTS[assess.company];
  return `
    <div class="split-shell">
      <aside class="sidebar">
        ${renderMapleAnchor()}
        <div class="side-title">Assessment Info</div>
        <div class="side-highlight">
          <strong>${esc(assess.title)}</strong>
          <span>Sections: ${t.sections}</span>
          <span>Questions: ${t.questions}</span>
          <span>Total Marks: ${t.marks}</span>
          <span>Total Duration: ${t.minutes} min</span>
          ${assess.allowCalculator ? `<span>Virtual Calc: Enabled</span>` : ""}
        </div>
        ${bp ? `
          <div class="blueprint-box">
            <strong>Official Pattern Blueprint</strong>
            <span>${esc(bp.label)}</span>
            <span>${esc(bp.sectionsSummary)}</span>
            <span><strong>Marking:</strong> ${esc(bp.negativeMarking)}</span>
          </div>
        ` : ""}
        <p class="muted" style="font-size:12px;">Review the instructions, complete the checks, then start your assessment.</p>
      </aside>

      <div class="stack">
        <div class="row" style="align-items:flex-start;">
          <button type="button" class="btn-ghost" data-action="back-assessments">← Back</button>
          <div>
            <h1 style="font-size:clamp(22px,2.8vw,28px);font-weight:800;">${esc(assess.title)}</h1>
            <p class="muted">${esc(assess.subtitle)}</p>
          </div>
        </div>

        <div class="card gate-card">
          <div class="gate-col">
            <h2 style="font-size:19px;">Instructions</h2>
            <ul class="instr-list">
              <li>You have <strong>${t.minutes} minutes</strong> to complete this assessment.</li>
              <li>This assessment has <strong>${t.questions} questions</strong> across <strong>${t.sections} section(s)</strong>.</li>
              <li>When a section timer or overall timer ends, it is submitted automatically.</li>
              <li>Your answers are saved automatically as you go — no manual save needed.</li>
              <li>${assess.allowRetake ? "Retakes are allowed for this assessment (attempt history is preserved)." : "One attempt only."}</li>
              ${assess.instructions.filter((line) => !/retakes are allowed/i.test(line)).map((line) => `<li>${esc(line)}</li>`).join("")}
            </ul>
          </div>

          <div class="gate-col">
            <div>
              <h2 style="font-size:19px;">Before you start</h2>
              <div style="margin-top:12px;">
                <div class="check-row"><span>Time window</span><span class="check-ok">✓</span></div>
                <div class="check-row"><span>Local storage readiness</span><span class="check-ok">${storageBlocked ? "⚠" : "✓"}</span></div>
                <div class="check-row"><span>Network status</span><span class="check-ok">${online ? "✓ Online" : "✓ Offline OK"}</span></div>
              </div>
            </div>

            <div class="stack" style="margin-top:20px;">
              <label class="ack-label">
                <input id="gate-ack-box" type="checkbox" ${ui.gateAck ? "checked" : ""} />
                <span>I have read and understood the instructions.</span>
              </label>
              <div class="row" style="justify-content:flex-end;">
                ${att?.status === "completed" ? `<button type="button" class="btn btn-secondary btn-sm" data-action="view-result">View Last Score</button>` : ""}
                <button type="button" class="btn btn-primary" id="start-assess-btn" data-action="start-assessment" ${ui.gateAck ? "" : "disabled"}>Start assessment</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderSectionDashboard() {
  const assess = allAssessments().find((a) => a.id === ui.activeAssessmentId);
  const att = state.attempts[ui.activeAssessmentId];
  if (!assess || !att) return "";
  const t = assessmentTotals(assess);
  const remTotal = Math.max(0, Math.ceil((att.totalEndsAt - Date.now()) / 1000));

  return `
    <div class="split-shell">
      <aside class="sidebar">
        ${renderMapleAnchor()}
        <div class="side-title">Assessment Info</div>
        <div class="side-highlight">
          <strong>${esc(assess.title)}</strong>
          <span>Sections: ${t.sections}</span>
          <span>Total Marks: ${t.marks}</span>
          <span>Total Duration: ${t.minutes} min</span>
        </div>
        <p class="muted" style="font-size:12px;">Each section is timed separately and auto-submits at 00:00.</p>
        <div class="stack-sm">
          ${assess.sections.map((s) => {
            const done = Boolean(att.sectionSubmitted[s.id]);
            const sMarks = s.questions.reduce((acc, q) => acc + Number(q.marks ?? 1), 0);
            return `
              <div class="side-section-item ${done ? "done" : ""}">
                <strong>${esc(s.title)}</strong>
                <span>${s.questions.length} Qs · ${sMarks} Marks · ${s.durationMinutes} min</span>
                <span style="font-weight:700;">${done ? "Submitted" : att.sectionEndsAt[s.id] ? "In Progress" : "Not Started"}</span>
              </div>
            `;
          }).join("")}
        </div>
      </aside>

      <div class="stack">
        <div class="row-between">
          <div>
            <h1 style="font-size:clamp(22px,2.8vw,28px);font-weight:800;">${esc(assess.title)}</h1>
            <p class="muted">${esc(assess.subtitle)}</p>
          </div>
          <div class="row">
            <span id="total-timer-pill" class="timer-pill">${formatClock(remTotal)}</span>
            <button type="button" class="btn btn-tint" data-action="submit-assessment">Submit Assessment</button>
          </div>
        </div>

        <p class="muted">Select a section to begin the assessment.</p>

        ${assess.sections.map((s) => {
          const done = Boolean(att.sectionSubmitted[s.id]);
          const sMarks = s.questions.reduce((acc, q) => acc + Number(q.marks ?? 1), 0);
          return `
            <div class="section-card">
              <div>
                <h2 style="font-size:19px;font-weight:800;">${esc(s.title)}</h2>
                <div class="section-stats">
                  <span class="stat-box"><span class="stat-num-box">${s.questions.length}</span> Questions</span>
                  <span class="stat-box"><span class="stat-num-box">${sMarks}</span> Marks</span>
                  <span class="stat-box"><span class="stat-num-box">${s.durationMinutes}</span> Duration (m)</span>
                </div>
                <span class="muted">Includes: <span class="includes-pill">${esc(s.includes)}</span></span>
              </div>
              <button type="button" class="btn ${done ? "btn-secondary" : "btn-primary"}" data-action="start-section" data-sid="${esc(s.id)}" ${done ? "disabled" : ""}>${done ? "Submitted ✓" : att.sectionEndsAt[s.id] ? "Resume Section" : "Start Section"}</button>
            </div>
          `;
        }).join("")}
      </div>
    </div>
  `;
}

function isQuestionAnswered(resp) {
  if (resp === undefined || resp === null || resp === "") return false;
  if (Array.isArray(resp)) return resp.length > 0;
  if (typeof resp === "object") return Boolean(resp.code && resp.code.trim());
  return true;
}

function safeCalcEval(expr) {
  const tokens = String(expr || "").replace(/\s+/g, "").match(/(\d+(?:\.\d+)?|[+\-*/()])/g);
  if (!tokens || tokens.join("") !== String(expr || "").replace(/\s+/g, "")) return "Err";
  let pos = 0;
  function parseExpr() {
    let left = parseTerm();
    while (tokens[pos] === "+" || tokens[pos] === "-") {
      const op = tokens[pos++];
      const right = parseTerm();
      left = op === "+" ? left + right : left - right;
    }
    return left;
  }
  function parseTerm() {
    let left = parseFactor();
    while (tokens[pos] === "*" || tokens[pos] === "/") {
      const op = tokens[pos++];
      const right = parseFactor();
      left = op === "*" ? left * right : left / right;
    }
    return left;
  }
  function parseFactor() {
    if (tokens[pos] === "-") { pos++; return -parseFactor(); }
    if (tokens[pos] === "(") {
      pos++;
      const v = parseExpr();
      if (tokens[pos] === ")") pos++;
      return v;
    }
    const num = Number(tokens[pos++]);
    if (!Number.isFinite(num)) throw new Error("bad");
    return num;
  }
  try {
    const val = parseExpr();
    if (pos !== tokens.length || !Number.isFinite(val)) return "Err";
    return String(Number(val.toFixed(6)));
  } catch {
    return "Err";
  }
}

function renderQuestionCanvas() {
  const assess = allAssessments().find((a) => a.id === ui.activeAssessmentId);
  const att = state.attempts[ui.activeAssessmentId];
  const sec = assess?.sections.find((s) => s.id === ui.activeSectionId);
  if (!assess || !att || !sec) return "";
  const q = sec.questions[ui.activeQuestionIndex] || sec.questions[0];
  ui.visitedQuestions[q.id] = true;
  const resp = att.responses[q.id];
  const remSec = Math.max(0, Math.ceil((att.sectionEndsAt[sec.id] - Date.now()) / 1000));
  const remTotal = Math.max(0, Math.ceil((att.totalEndsAt - Date.now()) / 1000));

  let cntAns = 0, cntNotAns = 0, cntMarked = 0, cntNotVisited = 0;
  for (const item of sec.questions) {
    const ans = isQuestionAnswered(att.responses[item.id]);
    const flg = Boolean(ui.flaggedQuestions[item.id]);
    const vis = Boolean(ui.visitedQuestions[item.id]);
    if (flg) cntMarked += 1;
    if (ans) cntAns += 1;
    else if (vis) cntNotAns += 1;
    else cntNotVisited += 1;
  }

  const isChoice = q.type === "mcq" || q.type === "output" || q.type === "debug" || q.type === "sql";
  const codingProb = q.type === "coding" ? allCoding().find((p) => p.id === q.codingProblemId) : null;
  const examLang = q.type === "coding" ? (ui.examCodeLang[q.id] === "javascript" ? "javascript" : "python") : "python";
  const examCode = codingProb
    ? (resp && resp.lang === examLang && typeof resp.code === "string" ? resp.code : (state.codingDrafts[`exam:${q.id}:${examLang}`] ?? getStarterFor(codingProb, examLang)))
    : "";
  const examRun = ui.examCodeRun[q.id];

  return `
    <div class="split-shell">
      <aside class="sidebar">
        <div class="side-title">${esc(sec.title)}</div>
        <div class="side-highlight">
          <strong>Section Timer</strong>
          <span id="sec-timer-pill" class="timer-pill" style="text-align:center;">${formatClock(remSec)}</span>
          <span class="muted" style="font-size:12px;">Total left: <span id="total-timer-pill">${formatClock(remTotal)}</span></span>
        </div>

        <div class="palette-legend" aria-label="Question palette status counts">
          <span class="legend-item"><span class="legend-swatch ans"></span>Answered (${cntAns})</span>
          <span class="legend-item"><span class="legend-swatch noans"></span>Not Ans (${cntNotAns})</span>
          <span class="legend-item"><span class="legend-swatch flg"></span>Marked (${cntMarked})</span>
          <span class="legend-item"><span class="legend-swatch"></span>Not Visited (${cntNotVisited})</span>
        </div>

        <div class="q-palette" aria-label="Question navigator">
          ${sec.questions.map((item, i) => {
            const ans = isQuestionAnswered(att.responses[item.id]);
            const flg = Boolean(ui.flaggedQuestions[item.id]);
            const vis = Boolean(ui.visitedQuestions[item.id]);
            const cls = i === ui.activeQuestionIndex
              ? "current"
              : flg && ans ? "answered-flagged"
              : flg ? "flagged"
              : ans ? "answered"
              : vis ? "not-answered" : "";
            return `<button type="button" class="q-dot ${cls}" data-action="jump-q" data-idx="${i}">${i + 1}</button>`;
          }).join("")}
        </div>

        <div class="row" style="gap:6px;">
          <button type="button" class="btn-ghost" style="flex:1;justify-content:center;" data-action="toggle-exam-paper">Question Paper</button>
          ${assess.allowCalculator ? `<button type="button" class="btn-ghost" style="flex:1;justify-content:center;" data-action="toggle-calc">Calculator</button>` : ""}
        </div>

        <button type="button" class="btn btn-tint btn-block btn-sm" data-action="submit-section">Submit Section</button>
        <button type="button" class="btn-ghost btn-block" data-action="back-sections" style="justify-content:center;">← Sections Overview</button>
      </aside>

      <article class="card stack">
        <div class="row-between">
          <div class="row">
            <span class="badge badge-tint">Q${ui.activeQuestionIndex + 1} / ${sec.questions.length}</span>
            <span class="badge">${esc(q.type.toUpperCase())}</span>
            <span class="badge">${esc(q.topic)}</span>
            <span class="badge">+${q.marks ?? 1} Mark(s)${q.negativeMarks ? ` · −${q.negativeMarks} wrong` : " · 0 neg"}</span>
          </div>
          <span class="muted">Auto-saved ✓</span>
        </div>

        ${q.type === "coding" && codingProb ? `
          <h2 style="font-size:20px;font-weight:800;">${esc(codingProb.code)}: ${esc(codingProb.title)}</h2>
          <p class="muted">${esc(q.prompt)}</p>
          <div class="coding-grid">
            <div class="stack-sm">
              ${renderCodingSpecBlock(codingProb, "coding")}
            </div>
            <div class="stack-sm">
              <div class="editor-toolbar">
                <div class="lang-select-group">
                  <select id="exam-lang-select" class="select lang-select" data-qid="${esc(q.id)}" aria-label="Exam coding language">
                    <option value="python" ${examLang === "python" ? "selected" : ""}>Python 3 (Live)</option>
                    <option value="javascript" ${examLang === "javascript" ? "selected" : ""}>JavaScript (Live)</option>
                  </select>
                  <span class="runtime-badge live"><span class="runtime-dot"></span>${examLang === "python" ? "Skulpt 1.2.0" : "Sandboxed JS"}</span>
                </div>
              </div>
              <textarea id="exam-code-editor" class="textarea-code" data-qid="${esc(q.id)}" data-lang="${esc(examLang)}" spellcheck="false" aria-label="Exam coding editor">${esc(examCode)}</textarea>
              <div class="row">
                <button type="button" class="btn btn-secondary btn-sm" data-action="exam-run-sample" data-qid="${esc(q.id)}" data-pid="${esc(codingProb.id)}" ${ui.examCodeBusy === q.id ? "disabled" : ""}>${ui.examCodeBusy === q.id ? "Running…" : "▶ Run Sample"}</button>
                <button type="button" class="btn btn-primary btn-sm" data-action="exam-eval-code" data-qid="${esc(q.id)}" data-pid="${esc(codingProb.id)}" ${ui.examCodeBusy === q.id ? "disabled" : ""}>Evaluate &amp; Save Answer</button>
              </div>
              ${resp && typeof resp === "object" && resp.totalTests ? `<div class="notice ${resp.passed ? "ok" : "warn"}">Saved evaluation: <strong>${resp.passedTests} / ${resp.totalTests} tests passed</strong> (${Number((q.marks * resp.passedTests / resp.totalTests).toFixed(2))} / ${q.marks} marks)</div>` : ""}
              ${examRun ? `<pre class="code-pre">${esc(examRun.ok ? (examRun.stdout || "(no output)") : `${examRun.errorType}: ${examRun.error}`)}</pre>` : ""}
            </div>
          </div>
        ` : `
          <h2 style="font-size:18.5px;font-weight:750;line-height:1.42;">${esc(q.prompt)}</h2>
          ${q.code ? `<pre class="code-pre"><code>${esc(q.code)}</code></pre>` : ""}

          ${isChoice ? `
            <div class="option-list">
              ${q.options.map((opt, idx) => `
                <button type="button" class="option-btn ${Number(resp) === idx ? "selected" : ""}" data-action="pick-mcq" data-qid="${esc(q.id)}" data-idx="${idx}">
                  <span class="opt-key">${"ABCD"[idx]}</span>
                  <span>${esc(opt)}</span>
                </button>
              `).join("")}
            </div>
          ` : q.type === "msq" ? `
            <div class="option-list">
              <p class="muted">Select ALL correct options (zero negative marking, no partial credit):</p>
              ${q.options.map((opt, idx) => {
                const sel = Array.isArray(resp) && resp.includes(idx);
                return `
                  <button type="button" class="option-btn ${sel ? "selected" : ""}" data-action="pick-msq" data-qid="${esc(q.id)}" data-idx="${idx}">
                    <span class="opt-key">${sel ? "✓" : "ABCD"[idx]}</span>
                    <span>${esc(opt)}</span>
                  </button>
                `;
              }).join("")}
            </div>
          ` : `
            <div class="stack-sm">
              <label for="num-input" style="font-weight:700;font-size:13.5px;">Enter your numerical answer (NAT):</label>
              <input id="num-input" class="input" type="text" data-qid="${esc(q.id)}" value="${esc(resp ?? "")}" placeholder="Type exact numerical answer..." style="max-width:320px;" />
            </div>
          `}
        `}

        <div class="row-between" style="border-top:1px solid var(--border-subtle);padding-top:14px;">
          <div class="row">
            <button type="button" class="btn-ghost" data-action="mark-next" data-qid="${esc(q.id)}">${ui.flaggedQuestions[q.id] ? "Unmark & Next" : "Mark for Review & Next"}</button>
            <button type="button" class="btn-ghost" data-action="clear-q" data-qid="${esc(q.id)}">Clear Response</button>
          </div>
          <div class="row">
            <button type="button" class="btn btn-secondary btn-sm" data-action="prev-q" ${ui.activeQuestionIndex === 0 ? "disabled" : ""}>← Prev</button>
            ${ui.activeQuestionIndex < sec.questions.length - 1
              ? `<button type="button" class="btn btn-primary btn-sm" data-action="next-q">Save &amp; Next →</button>`
              : `<button type="button" class="btn btn-primary btn-sm" data-action="submit-section">Submit Section</button>`}
          </div>
        </div>
      </article>
    </div>
  `;
}

function renderExamPaperModal() {
  if (!ui.examPaperOpen || ui.tab !== "practice" || ui.practiceStage !== "question") return "";
  const assess = allAssessments().find((a) => a.id === ui.activeAssessmentId);
  const sec = assess?.sections.find((s) => s.id === ui.activeSectionId);
  if (!sec) return "";
  return `
    <div class="modal-bg" data-action="close-exam-paper" role="dialog" aria-modal="true" aria-label="Question paper overview">
      <div class="card modal-box stack" style="width:min(760px,100%);">
        <div class="row-between">
          <h2 style="font-size:19px;font-weight:800;">Question Paper — ${esc(sec.title)}</h2>
          <button type="button" class="btn-icon" data-action="toggle-exam-paper" aria-label="Close question paper">✕</button>
        </div>
        <div class="stack-sm">
          ${sec.questions.map((item, i) => `
            <button type="button" class="card-soft" style="text-align:left;cursor:pointer;" data-action="jump-q" data-idx="${i}">
              <div class="row-between"><span class="badge">Q${i + 1} · ${esc(item.type.toUpperCase())} · ${esc(item.topic)}</span><span class="muted">+${item.marks ?? 1}m</span></div>
              <div style="font-size:13.5px;margin-top:4px;color:var(--text-primary);">${esc(item.prompt)}</div>
            </button>
          `).join("")}
        </div>
      </div>
    </div>
  `;
}

function renderCalcWidget() {
  if (!ui.calcOpen || ui.tab !== "practice" || ui.practiceStage !== "question") return "";
  const keys = ["7", "8", "9", "/", "4", "5", "6", "*", "1", "2", "3", "-", "0", ".", "(", ")", "C", "⌫", "=", "+"];
  return `
    <div class="calc-widget" role="dialog" aria-label="Virtual exam calculator">
      <div class="row-between">
        <strong style="font-size:12.5px;">Virtual Calculator</strong>
        <button type="button" class="io-mini-btn" data-action="toggle-calc">Close</button>
      </div>
      <div class="calc-display" id="calc-display">${esc(ui.calcResult || ui.calcExpr || "0")}</div>
      <div class="calc-grid">
        ${keys.map((k) => `<button type="button" class="calc-btn ${["+", "-", "*", "/", "="].includes(k) ? "op" : ""}" data-action="calc-key" data-key="${k}">${k}</button>`).join("")}
      </div>
    </div>
  `;
}

function renderAssessmentResult() {
  const assess = allAssessments().find((a) => a.id === ui.activeAssessmentId);
  const att = state.attempts[ui.activeAssessmentId];
  if (!assess || !att || !att.score) return "";
  const sc = att.score;
  return `
    <div class="split-shell">
      <aside class="sidebar">
        ${renderMapleAnchor()}
        <div class="side-title">Result Summary</div>
        <div class="side-highlight">
          <strong>${sc.earned} / ${sc.totalMarks} (${sc.pct}%)</strong>
          <span>Correct: ${sc.correctCount}</span>
          <span>Wrong: ${sc.wrongCount}</span>
          <span>Skipped: ${sc.skippedCount}</span>
        </div>
        <button type="button" class="btn btn-secondary btn-sm btn-block" data-action="back-assessments">← All Assessments</button>
        ${assess.allowRetake ? `<button type="button" class="btn btn-primary btn-sm btn-block" data-action="open-gate" data-id="${esc(assess.id)}">Retake Assessment</button>` : ""}
      </aside>

      <div class="stack">
        <div class="page-head">
          <div>
            <h1>${esc(assess.title)} — Results</h1>
            <p class="muted">Score: <strong>${sc.earned} / ${sc.totalMarks} (${sc.pct}%)</strong> · Correct: ${sc.correctCount} · Wrong: ${sc.wrongCount} · Skipped: ${sc.skippedCount}</p>
          </div>
        </div>

        <div class="progress-grid" style="grid-template-columns:repeat(${Math.min(4, sc.sections.length)},minmax(0,1fr));">
          ${sc.sections.map((s) => `
            <div class="prog-card">
              <span class="prog-label">${esc(s.title)}</span>
              <span class="prog-pct">${s.earned} / ${s.total}</span>
              <span class="prog-sub">${s.correct} of ${s.questions} correct</span>
            </div>
          `).join("")}
        </div>

        <div class="stack">
          ${assess.sections.map((s) => s.questions.map((q, i) => {
            const respVal = att.responses[q.id];
            const g = gradeQuestion(q, respVal);
            const cls = !g.attempted ? "warn" : g.correct ? "ok" : (g.marksAwarded > 0 ? "warn" : "bad");
            const ansText = q.type === "coding"
              ? `${respVal?.passedTests ?? 0}/${respVal?.totalTests ?? 0} test cases passed`
              : Array.isArray(q.answer) ? q.answer.map((x) => q.options[x]).join(", ") : q.options ? q.options[q.answer] : String(q.answer);
            return `
              <article class="card stack-sm">
                <div class="row-between">
                  <span class="badge">${esc(s.title)} · Q${i + 1} (${esc(q.topic)})</span>
                  <span class="badge badge-${cls}">${!g.attempted ? "Skipped" : g.correct ? `Correct (+${g.marksAwarded})` : g.marksAwarded > 0 ? `Partial (+${g.marksAwarded})` : `Wrong (${g.marksAwarded})`}</span>
                </div>
                <strong>${esc(q.prompt)}</strong>
                ${q.code ? `<pre class="code-pre"><code>${esc(q.code)}</code></pre>` : ""}
                <p class="muted"><strong>${q.type === "coding" ? "Result" : "Answer"}:</strong> ${esc(ansText)}${q.explanation ? ` — ${esc(q.explanation)}` : ""}</p>
              </article>
            `;
          }).join("")).join("")}
        </div>
      </div>
    </div>
  `;
}

function renderLangOptions(selected) {
  return LANGUAGE_ORDER.map((id) => {
    const m = LANGUAGE_META[id];
    const tag = m.runnable ? "Live" : "Draft";
    return `<option value="${id}" ${selected === id ? "selected" : ""}>${esc(m.label)} (${tag})</option>`;
  }).join("");
}

function getDailyDraftCode(tk, q) {
  const lang = normalizeLang(state.dailyCodingLang[q.id] || "python");
  const k = `${tk}:${q.id}:${lang}`;
  if (state.dailyDrafts[k] !== undefined) return state.dailyDrafts[k];
  // Backward compatibility for legacy Python daily draft key
  if (lang === "python" && state.dailyResponses[`${tk}:${q.id}`] !== undefined) {
    return state.dailyResponses[`${tk}:${q.id}`];
  }
  return getStarterFor(q, lang);
}

// ---------- Coding Studio (Full Section 4 Standard + Multi-Language Editor!) ----------
function renderCoding() {
  const problems = allCoding();
  const companies = ["All", "Amazon", "Microsoft", "TCS NQT", "Infosys", "Accenture", "GATE CS"];
  const filtered = problems.filter((p) => {
    const solved = Boolean(state.codingSolved[p.id]);
    const starred = state.starredCoding.includes(p.id);
    if (ui.codeCompany !== "All" && !(p.tags || []).includes(ui.codeCompany) && p.company !== ui.codeCompany) return false;
    if (ui.codeDiff !== "All" && p.difficulty !== ui.codeDiff) return false;
    if (ui.codeStatus === "Solved" && !solved) return false;
    if (ui.codeStatus === "Unsolved" && solved) return false;
    if (ui.codeStatus === "Starred" && !starred) return false;
    const q = ui.codeSearch.trim().toLowerCase();
    if (q && !`${p.title} ${p.code} ${(p.tags || []).join(" ")}`.toLowerCase().includes(q)) return false;
    return true;
  });

  const prob = problems.find((p) => p.id === ui.activeProblemId) || problems[0];
  const lang = normalizeLang(state.codingLang);
  const meta = LANGUAGE_META[lang];
  const draftKey = `${prob.id}:${lang}`;
  const code = state.codingDrafts[draftKey] !== undefined ? state.codingDrafts[draftKey] : getStarterFor(prob, lang);
  const solvedInfo = state.codingSolved[prob.id];
  const starred = state.starredCoding.includes(prob.id);
  const firstExInput = prob.examples?.[0]?.input ?? "";

  return `
    <div class="split-shell">
      <aside class="sidebar" aria-label="Coding problem list">
        ${renderMapleAnchor()}
        <div class="side-title">Coding Bank</div>
        <input id="code-search" class="input" type="search" placeholder="Search problem..." value="${esc(ui.codeSearch)}" />
        <div class="filter-row">
          ${["All", "Easy", "Medium", "Hard"].map((d) => `<button type="button" class="chip ${ui.codeDiff === d ? "active" : ""}" style="padding:4px 8px;font-size:11px;" data-action="code-diff" data-val="${d}">${d}</button>`).join("")}
        </div>
        <div class="filter-row">
          ${["All", "Unsolved", "Solved", "Starred"].map((s) => `<button type="button" class="chip ${ui.codeStatus === s ? "active" : ""}" style="padding:4px 8px;font-size:11px;" data-action="code-status" data-val="${s}">${s}</button>`).join("")}
        </div>
        <select id="code-company" class="select" aria-label="Filter coding by company">
          ${companies.map((c) => `<option value="${c}" ${ui.codeCompany === c ? "selected" : ""}>${c === "All" ? "All Companies / Exams" : c}</option>`).join("")}
        </select>

        <div class="side-problem-list">
          ${filtered.map((p) => `
            <button type="button" class="side-problem-btn ${p.id === prob.id ? "active" : ""}" data-action="pick-problem" data-id="${esc(p.id)}">
              <div class="row-between">
                <span class="badge" style="font-size:10px;padding:1px 6px;">${esc(p.code)}</span>
                ${state.codingSolved[p.id] ? `<span class="badge badge-ok" style="font-size:10px;padding:1px 6px;">Solved</span>` : `<span class="muted" style="font-size:11px;">${esc(p.difficulty)}</span>`}
              </div>
              <strong>${esc(p.title)}</strong>
            </button>
          `).join("") || `<p class="muted">No matching problems.</p>`}
        </div>
      </aside>

      <div class="coding-grid">
        <article class="card stack">
          <div class="assess-head">
            <div style="min-width:0;">
              <div class="row">
                <span class="badge badge-tint">${esc(prob.code)}</span>
                <span class="badge ${prob.difficulty === "Easy" ? "badge-ok" : prob.difficulty === "Hard" ? "badge-bad" : "badge-warn"}">${esc(prob.difficulty)}</span>
                <span class="badge">${esc(prob.sourceLabel || "Original company-style")}</span>
                ${solvedInfo ? `<span class="badge badge-ok">Accepted (${solvedInfo.passed}/${solvedInfo.total})</span>` : ""}
              </div>
              <h1 style="font-size:21px;font-weight:800;margin-top:8px;">${esc(prob.title)}</h1>
            </div>
            <button type="button" class="btn-icon" data-action="star-code" data-id="${esc(prob.id)}" aria-label="${starred ? "Unstar" : "Star"} problem">${starred ? "★" : "☆"}</button>
          </div>

          ${renderCodingSpecBlock(prob, "coding")}

          ${prob.complexity ? `
            <div class="row">
              <button type="button" class="btn-ghost" data-action="toggle-complexity">${ui.showComplexity ? "Hide Complexity" : "Show Complexity Ladder"}</button>
            </div>
            ${ui.showComplexity ? `<div class="card-soft" style="font-size:13px;"><strong>Complexity:</strong> ${esc(prob.complexity)}</div>` : ""}
          ` : ""}
        </article>

        <div class="stack">
          <div class="card stack">
            <div class="editor-toolbar">
              <div class="lang-select-group">
                <label for="code-lang-select" class="sr-only">Select programming language</label>
                <select id="code-lang-select" class="select lang-select" aria-label="Programming language">
                  ${renderLangOptions(lang)}
                </select>
                <span class="runtime-badge ${meta.runnable ? "live" : "draft"}" data-testid="coding-runtime-badge">
                  <span class="runtime-dot"></span>${esc(meta.badge)}
                </span>
              </div>
              <button type="button" class="btn-ghost" data-action="reset-draft">Reset template</button>
            </div>

            <div class="${meta.draftOnly ? "notice warn" : "muted"}" style="font-size:12px;">${esc(meta.notice)}</div>

            <textarea id="code-editor" class="textarea-code" data-lang="${esc(lang)}" spellcheck="false" aria-label="${esc(meta.label)} code editor">${esc(code)}</textarea>

            <div class="stack-sm">
              <label for="custom-stdin" style="font-size:12.5px;font-weight:700;">Custom Input (defaults to Example 1 input if blank)</label>
              <textarea id="custom-stdin" class="textarea" rows="3" style="font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12.8px;" placeholder="${esc(firstExInput)}">${esc(ui.customInput)}</textarea>
            </div>

            <div class="row">
              <button type="button" class="btn btn-secondary btn-sm" data-action="run-code" ${ui.isRunningCode || !meta.runnable ? "disabled" : ""} title="${meta.runnable ? `Run ${meta.label} offline` : "Draft & Syntax Mode — live execution unavailable offline"}">${ui.isRunningCode ? "Running…" : "▶ Run code"}</button>
              <button type="button" class="btn btn-primary btn-sm" data-action="submit-code" ${ui.isRunningCode || !meta.runnable ? "disabled" : ""} title="${meta.runnable ? `Evaluate ${meta.label} against test cases` : "Draft & Syntax Mode — live execution unavailable offline"}">Submit solution</button>
              <span class="muted" style="font-size:12px;">Tab / Shift+Tab / Enter auto-indent · Separate draft saved</span>
            </div>
          </div>

          ${ui.runOutput ? `
            <div class="card stack-sm">
              <div class="row-between">
                <strong>Run Output</strong>
                <span class="badge ${ui.runOutput.ok ? "badge-ok" : "badge-bad"}">${ui.runOutput.ok ? `OK · ${ui.runOutput.ms}ms` : `${esc(ui.runOutput.errorType)} · ${ui.runOutput.ms}ms`}</span>
              </div>
              ${ui.runOutput.ok
                ? `<pre class="code-pre">${esc(ui.runOutput.stdout || "(no output printed)")}</pre>`
                : `${ui.runOutput.stdout ? `<pre class="code-pre">${esc(ui.runOutput.stdout)}</pre>` : ""}<div class="notice bad">${esc(ui.runOutput.errorType)}: ${esc(ui.runOutput.error)}</div>`}
            </div>
          ` : ""}

          ${ui.submitOutput ? `
            <div class="card stack-sm">
              <div class="row-between">
                <strong>Test Suite Evaluation</strong>
                <span class="badge ${ui.submitOutput.allPassed ? "badge-ok" : "badge-bad"}">${ui.submitOutput.passed} / ${ui.submitOutput.total} Passed · ${ui.submitOutput.totalMs}ms</span>
              </div>
              <div class="stack-sm">
                ${ui.submitOutput.details.map((d) => `
                  <div class="test-row ${d.ok ? "pass" : "fail"}">
                    <span><strong>Test ${d.index}</strong> ${d.hidden ? "(Hidden)" : `(Sample: ${esc(d.input.replace(/\n/g, " ↵ "))})`}</span>
                    <span>${d.ok ? "PASS" : "FAIL"} · ${esc(d.actual)}</span>
                  </div>
                `).join("")}
              </div>
            </div>
          ` : ""}
        </div>
      </div>
    </div>
  `;
}

// ---------- Daily Streak Tab (All 5 Types + Full Section 4 Python Prompt!) ----------
function renderDailyStreak() {
  const { streak } = getBars();
  const tk = todayKey();
  const items = getTodayDailyQuestions();
  const days = Array.from({ length: 30 }, (_, i) => addDaysKey(tk, i - 29));
  const doneToday = items.filter((q) => state.dailyResults[`${tk}:${q.id}`]?.ok).length;

  return `
    <div class="split-shell">
      <aside class="sidebar" aria-label="Streak controls">
        ${renderMapleAnchor()}
        <div class="side-title">Daily Streak</div>
        <div class="side-highlight">
          <strong>${streak.current} day(s)</strong>
          <span>Best record: ${streak.best} day(s)</span>
          <span>Active days: ${streak.completedCount}</span>
          <span>Today: ${doneToday} / ${items.length} solved</span>
        </div>
        <div class="card-soft stack-sm">
          <div class="row-between">
            <strong style="font-size:13px;">Freeze Shields</strong>
            <span class="badge badge-tint">${state.freezesAvailable} left</span>
          </div>
          <p class="muted" style="font-size:12px;">Protects a missed day without resetting your streak. Earn +1 shield every 7 active days (max 3).</p>
          <button type="button" class="btn btn-secondary btn-sm btn-block" data-action="use-freeze" ${state.freezesAvailable <= 0 || streak.activeToday ? "disabled" : ""}>Protect Yesterday</button>
        </div>
      </aside>

      <div class="stack">
        <div class="page-head">
          <div>
            <h1>Daily Streak &amp; Mixed Challenge</h1>
            <p class="muted">Today (${esc(tk)}): ${doneToday} / ${items.length} correct · Covers all 5 types including live Python 3 (Skulpt).</p>
          </div>
        </div>

        <section class="card stack-sm">
          <h2 style="font-size:16.5px;font-weight:750;">Last 30 Days Calendar</h2>
          <div class="cal-grid">
            ${days.map((k) => {
              const isDone = state.streakCompletedDays.includes(k);
              const isFrozen = state.streakFrozenDays.includes(k);
              const isToday = k === tk;
              return `<div class="cal-day ${isDone ? "done" : isFrozen ? "frozen" : ""} ${isToday ? "today" : ""}" title="${k}: ${isDone ? "Completed" : isFrozen ? "Freeze used" : "Inactive"}">${k.slice(8)}</div>`;
            }).join("")}
          </div>
        </section>

        <div class="stack">
          ${items.map((q, idx) => {
            const key = `${tk}:${q.id}`;
            const savedVal = state.dailyResponses[key];
            const res = state.dailyResults[key];
            const dailyRun = ui.dailyRunOutput[q.id];
            const dailyStdin = state.dailyCustomInputs[key] ?? "";
            const isDailyBusy = ui.dailyRunningId === q.id;
            return `
              <article class="card stack-sm">
                <div class="row-between">
                  <div class="row">
                    <span class="badge badge-tint">${esc(q.badge)}</span>
                    <span class="badge">${esc(q.topic)}</span>
                    ${q.code && q.type === "coding" ? `<span class="badge">${esc(q.code)}</span>` : ""}
                  </div>
                  ${res ? `<span class="badge ${res.ok ? "badge-ok" : "badge-bad"}">${res.ok ? "Correct ✓" : "Try Again"}</span>` : `<span class="badge">Challenge ${idx + 1}</span>`}
                </div>

                ${q.type === "coding" ? (() => {
                  const dLang = normalizeLang(state.dailyCodingLang[q.id] || "python");
                  const dMeta = LANGUAGE_META[dLang];
                  const dCode = getDailyDraftCode(tk, q);
                  return `
                  <h2 style="font-size:18px;font-weight:800;">${esc(q.title || "Mini Coding Challenge")}</h2>
                  ${renderCodingSpecBlock(q, "daily")}
                  <div class="stack-sm" style="margin-top:8px;">
                    <div class="editor-toolbar">
                      <div class="lang-select-group">
                        <label for="daily-lang-${esc(q.id)}" class="sr-only">Daily challenge language</label>
                        <select id="daily-lang-${esc(q.id)}" class="select lang-select" data-daily-lang="${esc(q.id)}" aria-label="Daily challenge language">
                          ${renderLangOptions(dLang)}
                        </select>
                        <span class="runtime-badge ${dMeta.runnable ? "live" : "draft"}">
                          <span class="runtime-dot"></span>${esc(dMeta.badge)}
                        </span>
                      </div>
                      <button type="button" class="btn-ghost" data-action="daily-reset-draft" data-qid="${esc(q.id)}">Reset template</button>
                    </div>
                    <div class="${dMeta.draftOnly ? "notice warn" : "muted"}" style="font-size:12px;">${esc(dMeta.notice)}</div>
                    <textarea id="daily-code-${esc(q.id)}" class="textarea-code small" data-daily-code="${esc(q.id)}" data-lang="${esc(dLang)}" spellcheck="false">${esc(dCode)}</textarea>
                    <label for="daily-stdin-${esc(q.id)}" class="coding-spec-label">Custom Input (defaults to Example 1 input)</label>
                    <textarea id="daily-stdin-${esc(q.id)}" class="textarea" data-daily-stdin="${esc(q.id)}" rows="2" style="font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12.5px;" placeholder="${esc(q.examples?.[0]?.input ?? "")}">${esc(dailyStdin)}</textarea>
                    <div class="row">
                      <button type="button" class="btn btn-secondary btn-sm" data-action="daily-run-custom" data-qid="${esc(q.id)}" ${isDailyBusy || !dMeta.runnable ? "disabled" : ""}>${isDailyBusy ? "Running…" : "▶ Run code"}</button>
                      <button type="button" class="btn btn-primary btn-sm" data-action="daily-run-code" data-qid="${esc(q.id)}" ${isDailyBusy || !dMeta.runnable ? "disabled" : ""}>Submit solution</button>
                    </div>
                  </div>
                  ${dailyRun ? `
                    <div class="card-soft stack-sm">
                      <div class="row-between">
                        <strong style="font-size:12.5px;">Run Output</strong>
                        <span class="badge ${dailyRun.ok ? "badge-ok" : "badge-bad"}">${dailyRun.ok ? `OK · ${dailyRun.ms}ms` : `${esc(dailyRun.errorType)} · ${dailyRun.ms}ms`}</span>
                      </div>
                      ${dailyRun.ok
                        ? `<pre class="code-pre">${esc(dailyRun.stdout || "(no output printed)")}</pre>`
                        : `<div class="notice bad">${esc(dailyRun.errorType)}: ${esc(dailyRun.error)}</div>`}
                    </div>
                  ` : ""}
                  ${res && Array.isArray(res.details) ? `
                    <div class="stack-sm">
                      ${res.details.map((d) => `
                        <div class="test-row ${d.ok ? "pass" : "fail"}">
                          <span><strong>Test ${d.index}</strong> ${d.hidden ? "(Hidden)" : `(Sample: ${esc(d.input.replace(/\n/g, " ↵ "))})`}</span>
                          <span>${d.ok ? "PASS" : "FAIL"} · ${esc(d.actual)}</span>
                        </div>
                      `).join("")}
                    </div>
                  ` : ""}
                `;
                })() : `
                  <strong style="font-size:15.5px;">${esc(q.prompt)}</strong>
                  ${q.code ? `<pre class="code-pre"><code>${esc(q.code)}</code></pre>` : ""}
                  ${(q.type === "mcq" || q.type === "output" || q.type === "debug") ? `
                    <div class="option-list">
                      ${q.options.map((opt, i) => `
                        <button type="button" class="option-btn ${Number(savedVal) === i ? "selected" : ""}" data-action="daily-pick" data-qid="${esc(q.id)}" data-idx="${i}">
                          <span class="opt-key">${"ABCD"[i]}</span>
                          <span>${esc(opt)}</span>
                        </button>
                      `).join("")}
                    </div>
                    <button type="button" class="btn btn-primary btn-sm" style="width:fit-content;" data-action="daily-check" data-qid="${esc(q.id)}">Check Answer</button>
                  ` : `
                    <div class="row">
                      <input class="input" style="max-width:260px;" id="daily-inp-${esc(q.id)}" value="${esc(savedVal ?? "")}" placeholder="Enter answer..." />
                      <button type="button" class="btn btn-primary btn-sm" data-action="daily-check-text" data-qid="${esc(q.id)}">Check Answer</button>
                    </div>
                  `}
                `}
                ${res ? `<div class="notice ${res.ok ? "ok" : "bad"}">${esc(res.msg)}</div>` : ""}
              </article>
            `;
          }).join("")}
        </div>
      </div>
    </div>
  `;
}

// ---------- Arena Helpers ----------
function pickArenaAptitudeQuestions(difficulty, count) {
  const pool = allAssessments()
    .flatMap((a) => a.sections.flatMap((s) => s.questions.map((q) => ({ ...q, diff: a.difficulty, company: a.company }))))
    .filter((q) => q.type === "mcq" || q.type === "output" || q.type === "debug");
  const pref = pool.filter((q) => q.diff === difficulty);
  const src = pref.length >= count ? pref : pool;
  return src.slice(0, Math.max(1, Math.min(count, src.length)));
}

function startArenaMatch() {
  const a = ui.arena;
  const codingCandidates = allCoding().filter((p) => p.difficulty === a.difficulty);
  const prob = codingCandidates[0] || allCoding()[0];
  a.codingProblemId = prob.id;
  a.activePlayerIdx = 0;
  a.lang = "python";
  a.drafts = {
    "0:python": getStarterFor(prob, "python"),
    "0:java": getStarterFor(prob, "java"),
    "1:python": getStarterFor(prob, "python"),
    "1:java": getStarterFor(prob, "java"),
  };
  a.customInput = "";
  a.runOutput = null;
  a.aptQuestions = a.mode === "duel" ? [] : pickArenaAptitudeQuestions(a.difficulty, a.mode === "mix" ? Math.max(2, a.questionCount) : Math.max(3, a.questionCount + 1));
  a.aptResponses = {};
  a.playerResults = [];
  a.wrongSubs = [0, 0];
  a.hintsUsed = [0, 0];
  const now = Date.now();
  a.matchStartedAt = now;
  a.matchEndsAt = now + a.durationMin * 60000;
  a.stage = "match";
  render();
}

async function submitArenaTurnAndAdvance() {
  const a = ui.arena;
  const idx = a.activePlayerIdx;
  const pName = idx === 0 ? (state.profile.name.split(/\s+/)[0] || "You") : (a.friendName || "Friend");
  const elapsedSec = Math.max(1, Math.round((Date.now() - a.matchStartedAt) / 1000));
  const limitSec = a.durationMin * 60;
  const prob = allCoding().find((p) => p.id === a.codingProblemId) || allCoding()[0];

  let passedTests = 0;
  let totalTests = 0;
  let runtimeMs = 20;
  let code = "";
  let comp = { label: "N/A", score: 0 };

  if (a.mode !== "aptitude") {
    const ta = document.getElementById("arena-code-editor");
    code = ta ? ta.value : (a.drafts[`${idx}:${a.lang}`] || "");
    a.drafts[`${idx}:${a.lang}`] = code;
    comp = estimateComplexityHeuristic(code, a.lang);
    totalTests += prob.testCases.length;

    if (a.lang === "python") {
      a.isRunning = true;
      render();
      const ev = await evaluatePythonTestCases(code, prob.testCases, 1800);
      a.isRunning = false;
      passedTests += ev.passed;
      runtimeMs = ev.totalMs || 20;
      if (!ev.allPassed) a.wrongSubs[idx] += 1;
    } else {
      // Honest offline policy: Java is Draft & Syntax Mode unless Judge0 proxy is configured!
      showToast("Java scored as Draft & Syntax Mode (0 execution points offline; connect Judge0 proxy for live Java grading).");
    }
  }

  let aptCorrect = 0;
  if (a.aptQuestions.length > 0) {
    totalTests += a.aptQuestions.length;
    for (const q of a.aptQuestions) {
      const resp = a.aptResponses[`${idx}:${q.id}`];
      const g = gradeQuestion(q, resp);
      if (g.correct) {
        aptCorrect += 1;
        passedTests += 1;
      } else {
        trackTopicAttempt({
          id: `arena:${q.id}`,
          topic: q.topic,
          source: "Arena",
          prompt: q.prompt,
          answerNote: q.explanation || "",
          ok: false,
          elapsedSec: Math.round(elapsedSec / Math.max(1, a.aptQuestions.length)),
        });
      }
    }
  }

  const isAptOnly = a.mode === "aptitude";
  const avgAptSec = a.aptQuestions.length > 0 ? Math.max(15, Math.round(elapsedSec / a.aptQuestions.length)) : 45;
  const score = computeArenaCompositeScore({
    passed: passedTests,
    total: Math.max(1, totalTests),
    bigOLabel: comp.label,
    complexityScore: comp.score,
    solveSec: elapsedSec,
    roundLimitSec: limitSec,
    wrongSubs: a.wrongSubs[idx],
    hintsUsed: a.hintsUsed[idx],
    runtimeMs,
    codeLength: code.length,
    isAptitudeOnly: isAptOnly,
    aptitudeAvgSec: avgAptSec,
  });

  a.playerResults[idx] = {
    id: `human-${idx}`,
    name: pName,
    isBot: false,
    language: isAptOnly ? "Aptitude" : (a.lang === "python" ? "Python 3 (Skulpt)" : "Java (Draft Only)"),
    score,
    approach: isAptOnly ? `${aptCorrect}/${a.aptQuestions.length} aptitude correct.` : `Heuristic Big-O: ${comp.label}${a.lang === "java" ? " (Draft only offline)" : ""}`,
    edgeMissed: passedTests === totalTests ? "None — all tests passed!" : `${totalTests - passedTests} test/question(s) missed.`,
    code: code || `Aptitude score: ${aptCorrect}/${a.aptQuestions.length}`,
  };

  if (a.opponentType === "passplay" && idx === 0) {
    a.activePlayerIdx = 1;
    a.runOutput = null;
    a.customInput = "";
    showToast(`${pName} finished! Pass device to ${a.friendName || "Friend"}.`);
    render();
    return;
  }
  finalizeArenaMatch();
}

function finalizeArenaMatch() {
  const a = ui.arena;
  const prob = allCoding().find((p) => p.id === a.codingProblemId) || allCoding()[0];
  const totalTests = (a.mode === "aptitude" ? 0 : prob.testCases.length) + a.aptQuestions.length;
  const humans = a.playerResults.filter(Boolean);
  const bots = a.opponentType === "bots"
    ? buildSimulatedBots({
        mode: a.mode,
        difficulty: a.difficulty,
        durationMin: a.durationMin,
        questionCount: Math.max(1, a.aptQuestions.length || 1),
        totalTests: Math.max(1, totalTests),
        seed: a.roomCode.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0),
      })
    : [];
  a.lastEntries = sortLeaderboard([...humans, ...bots], a.sortBy);
  a.stage = "results";
  if (humans.length) {
    state.arenaHistory.unshift({
      roomCode: a.roomCode,
      mode: a.mode,
      difficulty: a.difficulty,
      score: humans[0].score.total,
      rank: a.lastEntries.findIndex((x) => x.id === humans[0].id) + 1,
      players: a.lastEntries.length,
      date: todayKey(),
    });
    state.arenaHistory = state.arenaHistory.slice(0, 30);
    markTodayStreakActive();
    saveState();
  }
  render();
}

function renderArena() {
  const a = ui.arena;
  const adapter = createOnlineRoomAdapter(state.arenaAdapterCfg);
  const prob = allCoding().find((p) => p.id === a.codingProblemId) || allCoding()[0];
  const shareHash = buildRoomShareHash(a);
  const modeLabels = { duel: "Coding Duel (Python 3 & Java)", aptitude: "Aptitude Sprint", mix: "Full Placement Mix" };

  const sidebar = `
    <aside class="sidebar" aria-label="Arena room sidebar">
      ${renderMapleAnchor()}
      <div class="side-title">Friends Arena</div>
      <div class="room-code-pill" data-testid="arena-room-code">${esc(a.roomCode)}</div>
      <div class="side-highlight">
        <strong>${a.opponentType === "passplay" ? "Pass-and-Play Mode" : "Offline + Simulated Bots"}</strong>
        <span>${esc(modeLabels[a.mode])}</span>
        <span>${a.durationMin}m · ${esc(a.difficulty)}</span>
      </div>
      <button type="button" class="btn btn-secondary btn-sm btn-block" data-action="arena-copy-link">Copy Room Link</button>
      <button type="button" class="btn-ghost btn-block" style="justify-content:center;" data-action="arena-new-room">New Room Code</button>
      <div class="card-soft stack-sm" style="font-size:11.5px;">
        <strong>Online Plug-in Status</strong>
        <span class="muted">${esc(adapter.statusLabel)}</span>
        <button type="button" class="io-mini-btn" style="width:fit-content;" data-action="arena-toggle-adapter">${a.showAdapter ? "Hide Setup" : "Configure Firebase / Judge0"}</button>
      </div>
    </aside>
  `;

  if (a.stage === "lobby") {
    return `
      <div class="split-shell">
        ${sidebar}
        <div class="stack">
          <div class="page-head">
            <div>
              <h1>Multiplayer Friends Arena</h1>
              <p class="muted">Race friends in timed Python 3 / Java duels or Aptitude Sprints. Offline mode uses honest Pass-and-Play &amp; simulated bots; optional Firebase/Supabase + Judge0 plug-in connects live rooms.</p>
            </div>
            <span class="badge badge-tint">Weighted 0–1000 Score</span>
          </div>

          <div class="arena-grid">
            <section class="card stack">
              <h2 style="font-size:18px;font-weight:800;">Create Private Room</h2>
              <label class="stack-sm"><span class="coding-spec-label">Match Type</span>
                <select id="arena-mode" class="select">
                  <option value="duel" ${a.mode === "duel" ? "selected" : ""}>Coding Duel (Python 3 &amp; Java only)</option>
                  <option value="aptitude" ${a.mode === "aptitude" ? "selected" : ""}>Aptitude Sprint</option>
                  <option value="mix" ${a.mode === "mix" ? "selected" : ""}>Full Placement Mix (Aptitude + Coding)</option>
                </select>
              </label>
              <div class="example-io">
                <label class="stack-sm"><span class="coding-spec-label">Round Length</span>
                  <select id="arena-dur" class="select">
                    <option value="15" ${a.durationMin === 15 ? "selected" : ""}>15 minutes</option>
                    <option value="30" ${a.durationMin === 30 ? "selected" : ""}>30 minutes</option>
                    <option value="45" ${a.durationMin === 45 ? "selected" : ""}>45 minutes</option>
                  </select>
                </label>
                <label class="stack-sm"><span class="coding-spec-label">Difficulty</span>
                  <select id="arena-diff" class="select">
                    <option value="Easy" ${a.difficulty === "Easy" ? "selected" : ""}>Easy</option>
                    <option value="Medium" ${a.difficulty === "Medium" ? "selected" : ""}>Medium</option>
                    <option value="Hard" ${a.difficulty === "Hard" ? "selected" : ""}>Hard</option>
                  </select>
                </label>
              </div>
              <div class="example-io">
                <label class="stack-sm"><span class="coding-spec-label">Opponent Mode</span>
                  <select id="arena-opp" class="select">
                    <option value="bots" ${a.opponentType === "bots" ? "selected" : ""}>Solo vs Simulated Bots</option>
                    <option value="passplay" ${a.opponentType === "passplay" ? "selected" : ""}>Pass-and-Play (2 Friends)</option>
                  </select>
                </label>
                <label class="stack-sm"><span class="coding-spec-label">Aptitude Questions</span>
                  <select id="arena-qcount" class="select">
                    ${[1, 2, 3, 4].map((n) => `<option value="${n}" ${a.questionCount === n ? "selected" : ""}>${n}</option>`).join("")}
                  </select>
                </label>
              </div>
              ${a.opponentType === "passplay" ? `<label class="stack-sm"><span class="coding-spec-label">Friend's Name</span><input id="arena-friend" class="input" value="${esc(a.friendName)}" maxlength="40" /></label>` : ""}
              <button type="button" class="btn btn-primary btn-block" data-action="arena-start">Start Arena Round →</button>
            </section>

            <section class="card stack">
              <h2 style="font-size:18px;font-weight:800;">Join by Room Code or Invite</h2>
              <p class="muted">Paste a room code (<span class="mono-inline">LEO-4821</span>) or a copied invite (<span class="mono-inline">${esc(shareHash)}</span> — also accepts pasted URLs). <strong>Note:</strong> live links require hosting the HTML on <span class="mono-inline">https://</span> + connecting Firebase/Supabase for cross-device sync.</p>
              <div class="row">
                <input id="arena-join-input" class="input" style="flex:1;" placeholder="LEO-4821 or #arena=LEO-4821|..." value="${esc(a.joinInput)}" maxlength="200" />
                <button type="button" class="btn btn-secondary btn-sm" data-action="arena-join">Join</button>
              </div>
              <div class="card-soft stack-sm">
                <strong style="font-size:13px;">Composite Score Weights (0–1000)</strong>
                <div class="weight-bar">
                  <span class="badge badge-tint">50% Correctness</span>
                  <span class="badge">20% Complexity</span>
                  <span class="badge">20% Speed</span>
                  <span class="badge">10% Quality − Penalty</span>
                </div>
                <p class="muted" style="font-size:12px;">Wrong submission: −8 quality pts · Hint revealed: −6 quality pts. Java runs in honest Draft Mode offline unless Judge0 proxy is configured.</p>
              </div>
              ${state.arenaHistory.length ? `
                <div class="stack-sm">
                  <span class="coding-spec-label">Recent Matches</span>
                  ${state.arenaHistory.slice(0, 3).map((m) => `<div class="row-between card-soft" style="padding:7px 10px;font-size:12px;"><span><strong>${esc(m.roomCode)}</strong> · ${esc(m.mode)}</span><span>Rank #${m.rank}/${m.players} · <strong>${m.score}</strong></span></div>`).join("")}
                </div>
              ` : ""}
            </section>
          </div>

          ${a.showAdapter ? `
            <section class="card stack">
              <div class="row-between">
                <h2 style="font-size:17px;font-weight:800;">Optional Live Online Room Adapter (Firebase / Supabase + Judge0)</h2>
                <span class="badge badge-warn">Not connected</span>
              </div>
              <p class="muted">Zero fake networking: enter your own HTTPS backend proxy endpoints below. Full setup steps live in <span class="mono-inline">ARENA_BACKEND_SETUP.md</span>.</p>
              <div class="arena-grid">
                <label class="stack-sm"><span class="coding-spec-label">Realtime Provider</span>
                  <select id="adapter-provider" class="select">
                    <option value="none" ${state.arenaAdapterCfg.provider === "none" ? "selected" : ""}>None (Offline only)</option>
                    <option value="firebase" ${state.arenaAdapterCfg.provider === "firebase" ? "selected" : ""}>Firebase RTDB / Firestore</option>
                    <option value="supabase" ${state.arenaAdapterCfg.provider === "supabase" ? "selected" : ""}>Supabase Realtime</option>
                  </select>
                </label>
                <label class="stack-sm"><span class="coding-spec-label">HTTPS Backend URL</span><input id="adapter-url" class="input" placeholder="https://your-project.firebaseio.com" value="${esc(state.arenaAdapterCfg.endpoint)}" /></label>
                <label class="stack-sm"><span class="coding-spec-label">Judge0 Proxy URL (for real Java &amp; Python)</span><input id="adapter-judge0" class="input" placeholder="https://your-worker.example.com/judge0" value="${esc(state.arenaAdapterCfg.judge0Url)}" /></label>
              </div>
              <div class="row">
                <button type="button" class="btn btn-secondary btn-sm" data-action="arena-save-adapter">Save &amp; Test Adapter</button>
                ${a.adapterMsg ? `<span class="muted">${esc(a.adapterMsg)}</span>` : ""}
              </div>
            </section>
          ` : ""}
        </div>
      </div>
    `;
  }

  if (a.stage === "match") {
    const remSec = Math.max(0, Math.ceil((a.matchEndsAt - Date.now()) / 1000));
    const idx = a.activePlayerIdx;
    const pName = idx === 0 ? (state.profile.name.split(/\s+/)[0] || "You") : (a.friendName || "Friend");
    const curCode = a.drafts[`${idx}:${a.lang}`] ?? getStarterFor(prob, a.lang);
    const lMeta = LANGUAGE_META[a.lang];
    return `
      <div class="split-shell">
        ${sidebar}
        <div class="stack">
          <div class="row-between">
            <div>
              <span class="badge badge-tint">Turn: ${esc(pName)}</span>
              <h1 style="font-size:23px;font-weight:800;margin-top:4px;">${esc(modeLabels[a.mode])}</h1>
            </div>
            <div class="row">
              <span id="arena-timer-pill" class="timer-pill">${formatClock(remSec)}</span>
              <button type="button" class="btn btn-primary btn-sm" data-action="arena-submit-turn" ${a.isRunning ? "disabled" : ""}>${a.isRunning ? "Evaluating…" : (a.opponentType === "passplay" && idx === 0 ? "Submit & Pass to Friend" : "Submit & View Leaderboard")}</button>
            </div>
          </div>

          ${a.mode !== "aptitude" ? `
            <div class="coding-grid">
              <article class="card stack">
                <div class="row-between">
                  <span class="badge badge-tint">${esc(prob.code)} · ${esc(prob.difficulty)}</span>
                  <button type="button" class="btn-ghost" data-action="arena-use-hint">Use Hint (−6 pts) · ${a.hintsUsed[idx]}</button>
                </div>
                <h2 style="font-size:19px;font-weight:800;">${esc(prob.title)}</h2>
                ${renderCodingSpecBlock(prob, "arena")}
              </article>

              <div class="card stack">
                <div class="editor-toolbar">
                  <div class="lang-select-group">
                    <select id="arena-lang-select" class="select lang-select" aria-label="Arena language (Python 3 and Java only)">
                      <option value="python" ${a.lang === "python" ? "selected" : ""}>Python 3 (Live)</option>
                      <option value="java" ${a.lang === "java" ? "selected" : ""}>Java (Draft)</option>
                    </select>
                    <span class="runtime-badge ${lMeta.runnable ? "live" : "draft"}"><span class="runtime-dot"></span>${esc(a.lang === "python" ? "Live · Skulpt 1.2.0" : "Draft Only (No Judge0)")}</span>
                  </div>
                </div>
                ${a.lang === "java" ? `<div class="notice warn">Offline Java Duel stays in <strong>Draft &amp; Syntax Mode</strong> (0 execution points until Judge0 proxy is configured). Switch to Python 3 for live Skulpt test evaluation.</div>` : ""}
                <textarea id="arena-code-editor" class="textarea-code" data-lang="${esc(a.lang)}" spellcheck="false" aria-label="Arena code editor">${esc(curCode)}</textarea>
                <div class="row">
                  <button type="button" class="btn btn-secondary btn-sm" data-action="arena-run-code" ${!lMeta.runnable || a.isRunning ? "disabled" : ""}>▶ Run Sample</button>
                  <span class="muted" style="font-size:12px;">Wrong submits: ${a.wrongSubs[idx]} (−8 pts each)</span>
                </div>
                ${a.runOutput ? `<pre class="code-pre">${esc(a.runOutput.ok ? (a.runOutput.stdout || "(empty)") : `${a.runOutput.errorType}: ${a.runOutput.error}`)}</pre>` : ""}
              </div>
            </div>
          ` : ""}

          ${a.aptQuestions.length ? `
            <section class="card stack">
              <h2 style="font-size:18px;font-weight:800;">Timed Aptitude Questions (${a.aptQuestions.length})</h2>
              ${a.aptQuestions.map((q, qi) => {
                const chosen = a.aptResponses[`${idx}:${q.id}`];
                return `
                  <div class="card-soft stack-sm">
                    <div class="row-between"><span class="badge">${esc(q.topic)}</span><span class="muted">Q${qi + 1}</span></div>
                    <strong>${esc(q.prompt)}</strong>
                    ${q.code ? `<pre class="code-pre">${esc(q.code)}</pre>` : ""}
                    <div class="option-list">
                      ${q.options.map((opt, oi) => `
                        <button type="button" class="option-btn ${Number(chosen) === oi ? "selected" : ""}" data-action="arena-pick-apt" data-qid="${esc(q.id)}" data-oi="${oi}">
                          <span class="opt-key">${"ABCD"[oi]}</span><span>${esc(opt)}</span>
                        </button>
                      `).join("")}
                    </div>
                  </div>
                `;
              }).join("")}
            </section>
          ` : ""}
        </div>
      </div>
    `;
  }

  // Results & Multi-Factor Sortable Leaderboard
  const sorted = sortLeaderboard(a.lastEntries, a.sortBy);
  const userEntry = sorted.find((e) => !e.isBot) || sorted[0];
  const rivalEntry = sorted.find((e) => e.id !== userEntry?.id);
  const sortCols = [
    ["total", "Composite (0–1000)"],
    ["correctness", "Correctness (50%)"],
    ["efficiency", "Complexity (20%)"],
    ["speed", "Speed (20%)"],
    ["quality", "Quality (10%)"],
  ];

  return `
    <div class="split-shell">
      ${sidebar}
      <div class="stack">
        <div class="row-between">
          <div>
            <h1>Post-Match Arena Leaderboard</h1>
            <p class="muted">Room ${esc(a.roomCode)} · Complexity labels are static heuristics; rival bots are honestly simulated.</p>
          </div>
          <div class="row">
            <button type="button" class="btn btn-primary btn-sm" data-action="arena-start">Rematch</button>
            <button type="button" class="btn btn-secondary btn-sm" data-action="arena-lobby">Back to Lobby</button>
          </div>
        </div>

        <div class="podium-grid">
          ${sorted.slice(0, 3).map((e, i) => `
            <div class="podium-card ${i === 0 ? "first" : ""}">
              <span class="badge badge-tint" style="margin:0 auto;">#${i + 1} ${i === 0 ? "Winner" : "Finish"}</span>
              <strong style="font-size:17px;">${esc(e.name)}</strong>
              <span style="font-size:26px;font-weight:800;color:var(--accent-primary);font-variant-numeric:tabular-nums;">${e.score.total}</span>
              <span class="muted" style="font-size:12px;">${e.score.passed}/${e.score.totalTests} · ${esc(e.score.bigO)} · ${e.score.solveSec}s</span>
            </div>
          `).join("")}
        </div>

        <section class="card stack-sm">
          <div class="row-between">
            <h2 style="font-size:17px;font-weight:800;">Weighted Leaderboard (Sortable)</h2>
            <div class="filter-row">
              ${sortCols.map(([key, label]) => `<button type="button" class="chip ${a.sortBy === key ? "active" : ""}" style="padding:4px 9px;font-size:11px;" data-action="arena-sort" data-sort="${key}">${label}</button>`).join("")}
            </div>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Rank</th><th>Player</th><th>Composite</th><th>Correct (50%)</th><th>Complexity (20%)</th><th>Speed (20%)</th><th>Quality (10%)</th></tr></thead>
              <tbody>
                ${sorted.map((e, i) => `
                  <tr>
                    <td><strong>#${i + 1}</strong></td>
                    <td><strong>${esc(e.name)}</strong><br/><span class="muted" style="font-size:11px;">${esc(e.language)}</span></td>
                    <td><strong style="font-size:15px;">${e.score.total}</strong></td>
                    <td>${e.score.correctness} <span class="muted">(${e.score.passed}/${e.score.totalTests})</span></td>
                    <td>${e.score.efficiency} <span class="muted">(${esc(e.score.bigO)})</span></td>
                    <td>${e.score.speed} <span class="muted">(${e.score.solveSec}s)</span></td>
                    <td>${e.score.quality} <span class="muted">(${e.score.penalty ? `−${e.score.penalty}` : "0"})</span></td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        </section>

        ${userEntry && rivalEntry ? `
          <section class="card stack">
            <h2 style="font-size:17px;font-weight:800;">Post-Match Breakdown: Your Code vs ${esc(rivalEntry.name)}</h2>
            <div class="compare-grid">
              ${[userEntry, rivalEntry].map((ent) => `
                <div class="card-soft stack-sm">
                  <div class="row-between"><strong>${esc(ent.name)}</strong><span class="badge">${esc(ent.score.bigO)} · ${ent.score.solveSec}s</span></div>
                  <p style="font-size:12.5px;"><strong>Approach:</strong> ${esc(ent.approach)}</p>
                  <p style="font-size:12.5px;"><strong>Edge Cases Missed:</strong> ${esc(ent.edgeMissed)}</p>
                  <pre class="code-pre" style="max-height:190px;">${esc(ent.code)}</pre>
                </div>
              `).join("")}
            </div>
          </section>
        ` : ""}
      </div>
    </div>
  `;
}

// ---------- Slide-Out Cheat-Sheets Drawer ----------
function renderCheatDrawer() {
  if (!ui.cheatOpen) return "";
  const activeSheet = CHEAT_SHEETS.find((s) => s.id === ui.cheatTab) || CHEAT_SHEETS[0];
  const q = ui.cheatSearch.trim().toLowerCase();
  const items = q
    ? CHEAT_SHEETS.flatMap((s) => s.items.filter((it) => `${it.head} ${it.body}`.toLowerCase().includes(q)).map((it) => ({ ...it, cat: s.title })))
    : activeSheet.items;

  return `
    <div class="drawer-backdrop" data-action="cheat-backdrop" role="dialog" aria-modal="true" aria-label="Shortcut and Formula Cheat Sheets">
      <aside class="drawer-panel">
        <div class="drawer-head">
          <div class="row-between">
            <div>
              <h2 style="font-size:17px;font-weight:800;">Cheat Sheets &amp; Shortcuts</h2>
              <span class="muted" style="font-size:11.5px;">Quick slide-out reference · Alt+C or Esc</span>
            </div>
            <button type="button" class="btn-icon" data-action="toggle-cheat" aria-label="Close cheat sheets">✕</button>
          </div>
          <input id="cheat-search" class="input" type="search" placeholder="Search formulas, Big-O, Python/Java..." value="${esc(ui.cheatSearch)}" />
          <div class="filter-row">
            ${CHEAT_SHEETS.map((s) => `<button type="button" class="chip ${ui.cheatTab === s.id ? "active" : ""}" style="padding:4px 9px;font-size:11.5px;" data-action="cheat-tab" data-ctab="${s.id}">${esc(s.title)}</button>`).join("")}
          </div>
        </div>
        <div class="drawer-body">
          ${items.map((it) => `
            <div class="cheat-item">
              <div class="row-between"><strong>${esc(it.head)}</strong>${it.cat ? `<span class="badge" style="font-size:10px;padding:1px 6px;">${esc(it.cat)}</span>` : ""}</div>
              <span>${esc(it.body)}</span>
            </div>
          `).join("") || `<p class="muted">No matching formulas found.</p>`}
        </div>
      </aside>
    </div>
  `;
}

// ---------- Progress Tab (Placement OS Analytics + Mistake Notebook) ----------
function renderProgress() {
  const history = state.attemptHistory || [];
  const analytics = computePlacementAnalytics({
    topicStats: state.topicStats,
    attemptHistory: history,
    codingProblems: allCoding(),
    codingSolved: state.codingSolved,
    mistakeNotebook: state.mistakeNotebook,
  });
  const tk = todayKey();
  const due = getDueMistakes(state.mistakeNotebook, tk);
  const weak = getWeakestTopics(state.mistakeNotebook);
  const allNotes = Object.values(state.mistakeNotebook || {});
  const drillId = ui.drillQueue && ui.drillQueue.length ? ui.drillQueue[0] : null;
  const drillCard = drillId ? state.mistakeNotebook[drillId] : null;

  return `
    <div class="split-shell">
      <aside class="sidebar">
        ${renderMapleAnchor()}
        <div class="side-title">Placement OS</div>
        <div class="side-highlight">
          <strong>Pack ${esc(state.packMeta.version)}</strong>
          <span>${history.length} mock attempt(s)</span>
          <span>${due.length} mistake(s) due today</span>
          <span>Avg speed: ${analytics.avgAptSec ? `${analytics.avgAptSec}s/q` : "—"}</span>
        </div>
        <button type="button" class="btn btn-primary btn-sm btn-block" data-action="start-drill" ${allNotes.filter((m) => !m.mastered).length === 0 ? "disabled" : ""}>Drill My Weakest Topics</button>
        <button type="button" class="btn btn-secondary btn-sm btn-block" data-action="export-backup">Export Backup JSON</button>
      </aside>

      <div class="stack">
        <div class="page-head">
          <h1>Placement OS Analytics &amp; Updates</h1>
          <span class="badge">Spaced repetition: Day 1 → 3 → 7 → 14</span>
        </div>

        ${renderProgressStrip()}

        <section class="card stack">
          <div class="row-between">
            <div>
              <h2 style="font-size:19px;font-weight:800;">Placement Readiness Score by Company</h2>
              <p class="muted">Combines your timed mock scores, tagged coding solutions, and active mistake backlog.</p>
            </div>
            <span class="badge ${analytics.totalSlow > 0 ? "slow-badge" : "badge-ok"}">${analytics.totalSlow} slow (&gt;60s) flagged</span>
          </div>
          <div class="readiness-grid">
            ${analytics.readiness.map((r) => `
              <div class="readiness-row">
                <div class="row-between"><strong>${esc(r.company)}</strong><span class="badge badge-tint">${r.score}% Ready</span></div>
                <div class="bar-track"><div class="bar-fill ${r.score >= 70 ? "ok" : ""}" style="width:${r.score}%"></div></div>
                <span class="muted" style="font-size:11.5px;">Mocks: ${r.mockAttempts} · Coding: ${r.codingSolved}/${r.codingTotal}</span>
              </div>
            `).join("")}
          </div>
        </section>

        <section class="card stack">
          <div class="row-between">
            <div>
              <h2 style="font-size:19px;font-weight:800;">Weak-Topic Mistake Notebook</h2>
              <p class="muted">Wrong or slow (&gt;60s) questions auto-capture here for spaced-repetition review (${due.length} due today · ${weak.length} weak topic(s)).</p>
            </div>
            <button type="button" class="btn btn-primary btn-sm" data-action="start-drill" ${allNotes.filter((m) => !m.mastered).length === 0 ? "disabled" : ""}>Drill My Weakest Topics</button>
          </div>

          ${drillCard ? `
            <div class="drill-box">
              <div class="row-between">
                <div class="row"><span class="badge badge-tint">Drill Queue: ${ui.drillQueue.length} left</span><span class="badge">${esc(drillCard.topic)}</span><span class="badge">Box ${Math.min(drillCard.box + 1, 4)} / 4</span></div>
                <button type="button" class="btn-ghost" data-action="end-drill">Close Drill</button>
              </div>
              <strong style="font-size:15px;">${esc(drillCard.prompt)}</strong>
              ${ui.drillShowAnswer ? `
                <div class="notice ok"><strong>Key Takeaway:</strong> ${esc(drillCard.answerNote || "Review the concept and retry a timed question.")}</div>
                <div class="row">
                  <button type="button" class="btn btn-sage btn-sm" data-action="drill-grade" data-ok="1" data-mid="${esc(drillCard.id)}">Got It (Advance Interval)</button>
                  <button type="button" class="btn btn-secondary btn-sm" data-action="drill-grade" data-ok="0" data-mid="${esc(drillCard.id)}">Still Fuzzy (Reset to Day 1)</button>
                </div>
              ` : `<button type="button" class="btn btn-primary btn-sm" style="width:fit-content;" data-action="drill-reveal">Reveal Answer &amp; Takeaway</button>`}
            </div>
          ` : ""}

          ${allNotes.length === 0 ? `<div class="card-soft muted">No mistakes recorded yet. Wrong or slow (&gt;60s) answers across Practice, Daily Streak, and Arena appear here automatically.</div>` : `
            <div class="stack-sm">
              ${allNotes.slice(0, 8).map((m) => `
                <div class="mistake-card">
                  <div class="row-between">
                    <div class="row">
                      <span class="badge badge-tint">${esc(m.topic)}</span>
                      <span class="badge">${esc(m.source)}</span>
                      <span class="badge ${m.reason === "slow" ? "slow-badge" : "badge-bad"}">${m.reason === "both" ? "Wrong & Slow" : m.reason === "slow" ? `Slow (${m.elapsedSec}s)` : "Wrong"}</span>
                    </div>
                    <span class="muted" style="font-size:11.5px;">${m.mastered ? "Mastered ✓" : `Next review: ${esc(m.nextReview)} (Day ${SPACED_INTERVALS_DAYS[Math.min(m.box || 0, 3)]})`}</span>
                  </div>
                  <strong style="font-size:13.5px;">${esc(m.prompt)}</strong>
                  <span class="muted" style="font-size:12px;">Misses: ${m.misses} · ${esc(m.answerNote)}</span>
                </div>
              `).join("")}
            </div>
          `}
        </section>

        ${analytics.topics.length ? `
          <section class="card stack-sm">
            <h2 style="font-size:18px;font-weight:800;">Speed &amp; Accuracy by Topic</h2>
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>Topic</th><th>Accuracy</th><th>Avg Time</th><th>Slow (&gt;60s)</th><th>Attempts</th></tr></thead>
                <tbody>
                  ${analytics.topics.map((t) => `
                    <tr>
                      <td><strong>${esc(t.topic)}</strong></td>
                      <td>${t.accuracy}%</td>
                      <td>${t.avgSec}s</td>
                      <td>${t.slow > 0 ? `<span class="badge slow-badge">${t.slow}</span>` : "0"}</td>
                      <td>${t.total}</td>
                    </tr>
                  `).join("")}
                </tbody>
              </table>
            </div>
          </section>
        ` : ""}

        ${renderTodoCard()}
        ${renderQuarterlyBar()}

        <section class="card stack">
          <div class="row-between">
            <h2 style="font-size:19px;font-weight:800;">Assessment Attempt History</h2>
            <span class="badge">${history.length} attempt(s)</span>
          </div>
          ${history.length === 0 ? `<p class="muted">No submitted mock tests yet. Start an assessment inside the Practice tab.</p>` : `
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>Assessment</th><th>Track</th><th>Score</th><th>Date</th><th>Action</th></tr></thead>
                <tbody>
                  ${history.map((h) => `
                    <tr>
                      <td><strong>${esc(h.title)}</strong></td>
                      <td><span class="badge badge-tint">${esc(h.company)}</span></td>
                      <td><strong>${h.earned} / ${h.totalMarks} (${h.pct}%)</strong></td>
                      <td class="muted">${esc(h.completedAt.slice(0, 10))}</td>
                      <td><button type="button" class="btn-ghost" data-action="open-gate" data-id="${esc(h.assessmentId)}">Review / Retake</button></td>
                    </tr>
                  `).join("")}
                </tbody>
              </table>
            </div>
          `}
        </section>

        <section class="card row-between">
          <div>
            <h3 style="font-size:16px;font-weight:800;">Backup &amp; Recovery</h3>
            <p class="muted">Restore a previous JSON backup or wipe all local progress cleanly.</p>
          </div>
          <div class="row">
            <label class="btn btn-secondary btn-sm" style="cursor:pointer;">
              Restore Backup (JSON)
              <input id="backup-restore-input" type="file" accept=".json,application/json" hidden />
            </label>
            <button type="button" class="btn-ghost" data-action="reset-all">Reset All Local Data</button>
          </div>
        </section>
      </div>
    </div>
  `;
}

// ---------- Preferences / Profile & Photo Screen ----------
function renderProfile() {
  const hasCustomPhoto = Boolean(state.goalPhoto);
  return `
    <div class="card welcome-split">
      <div class="gate-col">
        <div class="row">${ICONS.brand}<span class="brand-title">LEO</span></div>
        <h1 class="serif" style="font-size:28px;">Preferences &amp; Photo</h1>
        <p class="muted">Customize your name, timezone, theme, and sidebar Goal-25 photo. Everything stays inside your browser — zero external account needed.</p>
        <form id="profile-form" class="stack">
          <label class="stack-sm"><strong style="font-size:13px;">Full Name</strong><input id="prof-name" class="input" value="${esc(state.profile.name)}" maxlength="60" /></label>
          <label class="stack-sm"><strong style="font-size:13px;">Subtitle / Batch</strong><input id="prof-meta" class="input" value="${esc(state.profile.meta)}" maxlength="80" /></label>
          <label class="stack-sm"><strong style="font-size:13px;">Timezone</strong>
            <select id="prof-tz" class="select">
              <option value="Asia/Kolkata" ${state.timeZone === "Asia/Kolkata" ? "selected" : ""}>Asia/Kolkata (IST)</option>
              <option value="UTC" ${state.timeZone === "UTC" ? "selected" : ""}>UTC</option>
              <option value="America/New_York" ${state.timeZone === "America/New_York" ? "selected" : ""}>America/New_York</option>
              <option value="Europe/London" ${state.timeZone === "Europe/London" ? "selected" : ""}>Europe/London</option>
            </select>
          </label>
          <div class="stack-sm">
            <strong style="font-size:13px;">Original LEO Theme</strong>
            <div class="filter-row">
              ${THEME_ORDER.map((t) => `<button type="button" class="chip ${state.theme === t ? "active" : ""}" data-action="set-theme" data-theme="${t}">${THEME_LABELS[t]}</button>`).join("")}
            </div>
          </div>
          <div class="pref-photo-card" aria-label="Preferences Photo Upload">
            <div class="row-between">
              <strong style="font-size:13.5px;">Photo</strong>
              <span class="badge">${hasCustomPhoto ? "Custom photo active" : "Default Year-25 Goal art"}</span>
            </div>
            <p class="muted" style="font-size:12px;">Swap in your own JPEG, PNG, or WebP photo (max 5 MB). Saved strictly in local browser storage — never bundled in public/git exports.</p>
            <div class="row">
              <label class="btn btn-primary btn-sm" style="cursor:pointer;">
                Upload Custom Photo
                <input id="pref-photo-input" type="file" accept="image/jpeg,image/png,image/webp" hidden />
              </label>
              ${hasCustomPhoto ? `<button type="button" class="btn btn-secondary btn-sm" data-action="goal-photo-reset">Reset to Year-25 Art</button>` : ""}
              <button type="button" class="btn-ghost" data-action="${state.hideVisuals ? "maple-show" : "maple-hide"}">${state.hideVisuals ? "Show Visuals" : "Hide Visuals"}</button>
            </div>
          </div>
          <div class="row">
            <button type="submit" class="btn btn-primary">Save Preferences</button>
            <button type="button" class="btn btn-secondary" data-action="go-tab" data-tab="overview">Back to Hub</button>
          </div>
        </form>
      </div>
      <div class="welcome-art">
        <div>
          <h2 class="serif" style="font-size:25px;">Year 25. Quiet Ambition.</h2>
          <p class="muted" style="margin-top:8px;">Default summit milestone artwork paired with left-side maple foliage, offline Python 3 (Skulpt) and sandboxed JavaScript runners, and Draft &amp; Syntax Mode for Java, C, and C++.</p>
        </div>
        ${renderMapleAnchor()}
      </div>
    </div>
  `;
}

function renderUpdateModal() {
  if (!ui.updateModal) return "";
  const { summary, pack } = ui.updateModal;
  return `
    <div class="modal-bg" role="dialog" aria-modal="true" aria-labelledby="upd-title">
      <div class="card modal-box stack">
        <h2 id="upd-title" style="font-size:20px;font-weight:800;">Dry-Run Preview: Update Pack ${esc(summary.version)}</h2>
        <p class="muted">${esc(pack.notes || "Quarterly content update pack validated successfully.")}</p>
        <div class="progress-grid" style="grid-template-columns:repeat(2,minmax(0,1fr));">
          <div class="card-soft"><strong>+${summary.newAssessments}</strong> New Assessments</div>
          <div class="card-soft"><strong>+${summary.newCoding}</strong> New Coding Problems</div>
          <div class="card-soft"><strong>+${summary.newResources}</strong> Verified Links</div>
          <div class="card-soft"><strong>+${summary.newDaily}</strong> Daily Items</div>
        </div>
        <p class="muted">Duplicates skipped: ${summary.skippedDuplicates}. Your existing streak, scores, to-dos, and code drafts will <strong>NOT</strong> be modified.</p>
        <div class="row" style="justify-content:flex-end;">
          <button type="button" class="btn btn-secondary btn-sm" data-action="cancel-pack">Cancel</button>
          <button type="button" class="btn btn-primary btn-sm" data-action="apply-pack">Apply Update Pack</button>
        </div>
      </div>
    </div>
  `;
}

function render() {
  applyTheme();
  const root = document.getElementById("app");
  if (!root) return;
  let body = "";
  if (ui.tab === "overview") body = renderOverview();
  else if (ui.tab === "practice") body = renderPractice();
  else if (ui.tab === "coding") body = renderCoding();
  else if (ui.tab === "arena") body = renderArena();
  else if (ui.tab === "streak") body = renderDailyStreak();
  else if (ui.tab === "progress") body = renderProgress();
  else if (ui.tab === "profile") body = renderProfile();

  root.innerHTML = `
    <div class="app-wrap">
      ${renderTopbar()}
      <main id="main-panel">${body}</main>
    </div>
    ${renderUpdateModal()}
    ${renderCheatDrawer()}
    ${renderExamPaperModal()}
    ${renderCalcWidget()}
  `;
  const mapleCanvas = document.getElementById("leo-maple-canvas");
  if (mapleCanvas) mountMapleCanvas(mapleCanvas, state.theme);
  renderToast();
}

function downloadJson(filename, obj) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// Local private photo compression (never leaves browser, never bundled)
function compressPhotoFile(file, callback) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    showToast("Pick a JPEG, PNG, or WebP photo.");
    return;
  }
  if (file.size > 5 * 1024 * 1024) {
    showToast("Photo must be 5 MB or smaller.");
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const maxW = 800;
      const scale = Math.min(1, maxW / img.width);
      const cw = Math.max(1, Math.round(img.width * scale));
      const ch = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = cw;
      canvas.height = ch;
      canvas.getContext("2d").drawImage(img, 0, 0, cw, ch);
      callback(canvas.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = () => showToast("Could not decode image file.");
    img.src = String(reader.result || "");
  };
  reader.readAsDataURL(file);
}

// ---------- Delegated Event Listeners ----------
document.addEventListener("click", async (e) => {
  const btn = e.target.closest("[data-action]");
  if (!btn) return;
  const act = btn.dataset.action;

  if (act === "cycle-theme") {
    const nextIdx = (THEME_ORDER.indexOf(state.theme) + 1) % THEME_ORDER.length;
    state.theme = THEME_ORDER[nextIdx];
    saveState();
    showToast(`Theme: ${THEME_LABELS[state.theme]}`);
    render();
  } else if (act === "set-theme") {
    state.theme = normalizeTheme(btn.dataset.theme);
    saveState();
    render();
  } else if (act === "maple-hide") {
    state.hideVisuals = true;
    saveState();
    render();
  } else if (act === "maple-show") {
    state.hideVisuals = false;
    saveState();
    render();
  } else if (act === "goal-photo-reset") {
    state.goalPhoto = null;
    saveState();
    showToast("Restored default Year-25 goal artwork.");
    render();
  } else if (act === "copy-example") {
    const spec = findCodingSpec(btn.dataset.scope, btn.dataset.id);
    const ex = spec?.examples?.[Number(btn.dataset.exIdx)];
    if (!ex) return;
    const field = btn.dataset.field === "output" ? "output" : "input";
    await copyExactText(ex[field], `Example ${Number(btn.dataset.exIdx) + 1} ${field}`);
  } else if (act === "load-example") {
    const spec = findCodingSpec(btn.dataset.scope, btn.dataset.id);
    const ex = spec?.examples?.[Number(btn.dataset.exIdx)];
    if (!ex) return;
    if (btn.dataset.scope === "daily") {
      state.dailyCustomInputs[`${todayKey()}:${spec.id}`] = ex.input;
      saveState();
      const box = document.getElementById(`daily-stdin-${spec.id}`);
      if (box) box.value = ex.input;
      showToast(`Example ${Number(btn.dataset.exIdx) + 1} loaded into custom input.`);
    } else {
      ui.customInput = ex.input;
      const box = document.getElementById("custom-stdin");
      if (box) box.value = ex.input;
      showToast(`Example ${Number(btn.dataset.exIdx) + 1} loaded into custom input.`);
    }
  } else if (act === "toggle-cheat") {
    ui.cheatOpen = !ui.cheatOpen;
    render();
  } else if (act === "cheat-backdrop") {
    if (e.target.classList.contains("drawer-backdrop")) { ui.cheatOpen = false; render(); }
  } else if (act === "cheat-tab") {
    ui.cheatTab = btn.dataset.ctab;
    ui.cheatSearch = "";
    render();
  } else if (act === "set-approach") {
    ui.approachMode[btn.dataset.id] = btn.dataset.mode === "brute" ? "brute" : "optimal";
    render();
  } else if (act === "start-drill") {
    const due = getDueMistakes(state.mistakeNotebook, todayKey());
    const fallback = Object.values(state.mistakeNotebook || {}).filter((m) => !m.mastered);
    ui.drillQueue = (due.length ? due : fallback).map((m) => m.id);
    ui.drillShowAnswer = false;
    render();
  } else if (act === "end-drill") {
    ui.drillQueue = null;
    ui.drillShowAnswer = false;
    render();
  } else if (act === "drill-reveal") {
    ui.drillShowAnswer = true;
    render();
  } else if (act === "drill-grade") {
    const ok = btn.dataset.ok === "1";
    state.mistakeNotebook = applySpacedReview(state.mistakeNotebook, btn.dataset.mid, ok, todayKey());
    saveState();
    ui.drillQueue = (ui.drillQueue || []).slice(1);
    ui.drillShowAnswer = false;
    showToast(ok ? "Interval advanced! Keep going." : "Reset to Day 1 review.");
    render();
  } else if (act === "arena-copy-link") {
    const built = buildShareableRoomLink(window.location.href, ui.arena);
    await copyExactText(
      built.link,
      built.isHostedUrl
        ? `Room ${ui.arena.roomCode} URL`
        : `Invite code (${ui.arena.roomCode}) — open directly from file:// or host on https:// for clickable links`,
    );
  } else if (act === "arena-new-room") {
    ui.arena.roomCode = generateRoomCode();
    showToast(`Created room ${ui.arena.roomCode}`);
    render();
  } else if (act === "arena-join") {
    const rawJoin = document.getElementById("arena-join-input")?.value || "";
    const parsed = parseRoomJoinInput(rawJoin);
    if (!parsed) {
      showToast("Enter a Room Code like LEO-4659 or paste an invite like #arena=LEO-4659|duel|15|Easy|2.");
      return;
    }
    Object.assign(ui.arena, parsed);
    ui.arena.joinInput = parsed.roomCode;
    showToast(`Loaded room ${parsed.roomCode} (${ui.arena.mode}, ${ui.arena.durationMin}m, ${ui.arena.difficulty}). Click Start Arena Round!`);
    render();
  } else if (act === "arena-toggle-adapter") {
    ui.arena.showAdapter = !ui.arena.showAdapter;
    render();
  } else if (act === "arena-save-adapter") {
    state.arenaAdapterCfg = {
      provider: document.getElementById("adapter-provider")?.value || "none",
      endpoint: (document.getElementById("adapter-url")?.value || "").trim(),
      judge0Url: (document.getElementById("adapter-judge0")?.value || "").trim(),
    };
    saveState();
    const res = await createOnlineRoomAdapter(state.arenaAdapterCfg).connectRoom(ui.arena.roomCode);
    ui.arena.adapterMsg = res.error;
    render();
  } else if (act === "arena-start") {
    ui.arena.mode = document.getElementById("arena-mode")?.value || ui.arena.mode;
    ui.arena.durationMin = Number(document.getElementById("arena-dur")?.value || ui.arena.durationMin);
    ui.arena.difficulty = document.getElementById("arena-diff")?.value || ui.arena.difficulty;
    ui.arena.opponentType = document.getElementById("arena-opp")?.value || ui.arena.opponentType;
    ui.arena.questionCount = Number(document.getElementById("arena-qcount")?.value || ui.arena.questionCount);
    const fn = document.getElementById("arena-friend");
    if (fn) ui.arena.friendName = fn.value.trim() || "Friend";
    startArenaMatch();
  } else if (act === "arena-lobby") {
    ui.arena.stage = "lobby";
    render();
  } else if (act === "arena-use-hint") {
    ui.arena.hintsUsed[ui.arena.activePlayerIdx] += 1;
    showToast("Hint recorded (−6 quality pts). Open 'Show a hint' below the examples.");
    render();
  } else if (act === "arena-run-code") {
    if (ui.arena.lang !== "python") return;
    const prob = allCoding().find((p) => p.id === ui.arena.codingProblemId) || allCoding()[0];
    const code = document.getElementById("arena-code-editor")?.value ?? "";
    ui.arena.drafts[`${ui.arena.activePlayerIdx}:python`] = code;
    ui.arena.isRunning = true;
    render();
    ui.arena.runOutput = await runPythonSkulpt(code, prob.examples?.[0]?.input ?? "", 1800);
    ui.arena.isRunning = false;
    render();
  } else if (act === "arena-pick-apt") {
    ui.arena.aptResponses[`${ui.arena.activePlayerIdx}:${btn.dataset.qid}`] = Number(btn.dataset.oi);
    render();
  } else if (act === "arena-submit-turn") {
    await submitArenaTurnAndAdvance();
  } else if (act === "arena-sort") {
    ui.arena.sortBy = btn.dataset.sort;
    render();
  } else if (act === "go-tab") {
    ui.tab = btn.dataset.tab;
    if (ui.tab === "practice") ui.practiceStage = "list";
    if (ui.tab === "streak") ui.dailyOpenedAt = Date.now();
    window.scrollTo({ top: 0 });
    render();
  } else if (act === "open-assessments") {
    ui.tab = "practice";
    ui.practiceBucket = "active";
    ui.practiceStage = "list";
    window.scrollTo({ top: 0 });
    render();
  } else if (act === "open-resources") {
    ui.tab = "practice";
    ui.practiceBucket = "resources";
    ui.practiceStage = "list";
    window.scrollTo({ top: 0 });
    render();
  } else if (act === "practice-bucket") {
    ui.practiceBucket = btn.dataset.bucket;
    ui.practiceStage = "list";
    render();
  } else if (act === "assess-company") { ui.assessCompany = btn.dataset.val; render(); }
  else if (act === "assess-diff") { ui.assessDiff = btn.dataset.val; render(); }
  else if (act === "assess-status") { ui.assessStatus = btn.dataset.val; render(); }
  else if (act === "star-assess") {
    const id = btn.dataset.id;
    state.starredAssessments = state.starredAssessments.includes(id)
      ? state.starredAssessments.filter((x) => x !== id)
      : [...state.starredAssessments, id];
    saveState();
    render();
  } else if (act === "open-gate") {
    ui.tab = "practice";
    ui.activeAssessmentId = btn.dataset.id;
    ui.gateAck = false;
    ui.practiceStage = "gate";
    window.scrollTo({ top: 0 });
    render();
  } else if (act === "back-assessments") {
    ui.practiceStage = "list";
    ui.activeAssessmentId = null;
    render();
  } else if (act === "view-result") {
    ui.practiceStage = "result";
    render();
  } else if (act === "start-assessment") {
    if (!ui.gateAck) return;
    const existing = state.attempts[ui.activeAssessmentId];
    if (existing?.status === "in-progress") {
      ui.practiceStage = "sections";
      render();
    } else {
      beginAssessment(ui.activeAssessmentId);
    }
  } else if (act === "start-section") {
    ui.questionOpenedAt = Date.now();
    startSection(ui.activeAssessmentId, btn.dataset.sid);
  } else if (act === "back-sections") {
    ui.practiceStage = "sections";
    render();
  } else if (act === "toggle-exam-paper") {
    ui.examPaperOpen = !ui.examPaperOpen;
    render();
  } else if (act === "close-exam-paper") {
    if (e.target.classList.contains("modal-bg")) { ui.examPaperOpen = false; render(); }
  } else if (act === "toggle-calc") {
    ui.calcOpen = !ui.calcOpen;
    render();
  } else if (act === "calc-key") {
    const k = btn.dataset.key;
    if (k === "C") { ui.calcExpr = ""; ui.calcResult = ""; }
    else if (k === "⌫") { ui.calcResult = ""; ui.calcExpr = ui.calcExpr.slice(0, -1); }
    else if (k === "=") { ui.calcResult = safeCalcEval(ui.calcExpr || ui.calcResult || "0"); ui.calcExpr = ui.calcResult === "Err" ? "" : ui.calcResult; }
    else { if (ui.calcResult && /\d|\./.test(k)) { ui.calcExpr = ""; ui.calcResult = ""; } ui.calcResult = ""; ui.calcExpr += k; }
    const d = document.getElementById("calc-display");
    if (d) d.textContent = ui.calcResult || ui.calcExpr || "0";
  } else if (act === "mark-next") {
    const qid = btn.dataset.qid;
    ui.flaggedQuestions[qid] = !ui.flaggedQuestions[qid];
    const assess = allAssessments().find((a) => a.id === ui.activeAssessmentId);
    const sec = assess?.sections.find((s) => s.id === ui.activeSectionId);
    if (sec && ui.activeQuestionIndex < sec.questions.length - 1) ui.activeQuestionIndex += 1;
    ui.questionOpenedAt = Date.now();
    render();
  } else if (act === "exam-run-sample") {
    const qid = btn.dataset.qid;
    const prob = allCoding().find((p) => p.id === btn.dataset.pid);
    if (!prob) return;
    const lang = ui.examCodeLang[qid] === "javascript" ? "javascript" : "python";
    const code = document.getElementById("exam-code-editor")?.value ?? "";
    state.codingDrafts[`exam:${qid}:${lang}`] = code;
    saveState();
    ui.examCodeBusy = qid;
    render();
    ui.examCodeRun[qid] = lang === "python"
      ? await runPythonSkulpt(code, prob.examples?.[0]?.input ?? "", 1800)
      : await runJsSandbox(code, prob.examples?.[0]?.input ?? "", 1500);
    ui.examCodeBusy = null;
    render();
  } else if (act === "exam-eval-code") {
    const qid = btn.dataset.qid;
    const prob = allCoding().find((p) => p.id === btn.dataset.pid);
    const att = state.attempts[ui.activeAssessmentId];
    if (!prob || !att) return;
    const lang = ui.examCodeLang[qid] === "javascript" ? "javascript" : "python";
    const code = document.getElementById("exam-code-editor")?.value ?? "";
    state.codingDrafts[`exam:${qid}:${lang}`] = code;
    ui.examCodeBusy = qid;
    render();
    const res = lang === "python"
      ? await evaluatePythonTestCases(code, prob.testCases, 1800)
      : await evaluateJsTestCases(code, prob.testCases, 1500);
    att.responses[qid] = { code, lang, passed: res.allPassed, passedTests: res.passed, totalTests: res.total };
    saveState();
    ui.examCodeBusy = null;
    showToast(`Evaluated & saved: ${res.passed} / ${res.total} tests passed.`);
    render();
  } else if (act === "jump-q") {
    ui.activeQuestionIndex = Number(btn.dataset.idx);
    ui.examPaperOpen = false;
    ui.questionOpenedAt = Date.now();
    render();
  } else if (act === "prev-q") {
    ui.activeQuestionIndex = Math.max(0, ui.activeQuestionIndex - 1);
    ui.questionOpenedAt = Date.now();
    render();
  } else if (act === "next-q") {
    ui.activeQuestionIndex += 1;
    ui.questionOpenedAt = Date.now();
    render();
  } else if (act === "flag-q") {
    const qid = btn.dataset.qid;
    ui.flaggedQuestions[qid] = !ui.flaggedQuestions[qid];
    render();
  } else if (act === "clear-q") {
    const att = state.attempts[ui.activeAssessmentId];
    if (att) {
      delete att.responses[btn.dataset.qid];
      saveState();
    }
    render();
  } else if (act === "pick-mcq") {
    const att = state.attempts[ui.activeAssessmentId];
    if (att) {
      att.responses[btn.dataset.qid] = Number(btn.dataset.idx);
      if (ui.questionOpenedAt) {
        ui.questionElapsed[btn.dataset.qid] = (ui.questionElapsed[btn.dataset.qid] || 0) + Math.max(1, Math.round((Date.now() - ui.questionOpenedAt) / 1000));
        ui.questionOpenedAt = Date.now();
      }
      saveState();
    }
    render();
  } else if (act === "pick-msq") {
    const att = state.attempts[ui.activeAssessmentId];
    if (att) {
      const qid = btn.dataset.qid;
      const idx = Number(btn.dataset.idx);
      const cur = Array.isArray(att.responses[qid]) ? [...att.responses[qid]] : [];
      att.responses[qid] = cur.includes(idx) ? cur.filter((x) => x !== idx) : [...cur, idx];
      saveState();
    }
    render();
  } else if (act === "submit-section") {
    submitSectionNow(ui.activeAssessmentId, ui.activeSectionId, false);
  } else if (act === "submit-assessment") {
    submitAssessmentNow(ui.activeAssessmentId, false);
  } else if (act === "code-diff") { ui.codeDiff = btn.dataset.val; render(); }
  else if (act === "code-status") { ui.codeStatus = btn.dataset.val; render(); }
  else if (act === "pick-problem") {
    ui.activeProblemId = btn.dataset.id;
    ui.runOutput = null;
    ui.submitOutput = null;
    ui.showComplexity = false;
    ui.customInput = "";
    render();
  } else if (act === "star-code") {
    const id = btn.dataset.id;
    state.starredCoding = state.starredCoding.includes(id)
      ? state.starredCoding.filter((x) => x !== id)
      : [...state.starredCoding, id];
    saveState();
    render();
  } else if (act === "code-lang") {
    state.codingLang = btn.dataset.lang === "java" ? "java" : "python";
    ui.runOutput = null;
    ui.submitOutput = null;
    saveState();
    render();
  } else if (act === "reset-draft") {
    const prob = allCoding().find((p) => p.id === ui.activeProblemId);
    if (prob) {
      delete state.codingDrafts[`${prob.id}:${normalizeLang(state.codingLang)}`];
      saveState();
      showToast(`Reset ${LANGUAGE_META[normalizeLang(state.codingLang)].label} draft to starter template.`);
      render();
    }
  } else if (act === "daily-reset-draft") {
    const q = getTodayDailyQuestions().find((x) => x.id === btn.dataset.qid);
    if (q) {
      const tk = todayKey();
      const dLang = normalizeLang(state.dailyCodingLang[q.id] || "python");
      delete state.dailyDrafts[`${tk}:${q.id}:${dLang}`];
      if (dLang === "python") delete state.dailyResponses[`${tk}:${q.id}`];
      saveState();
      showToast(`Reset daily ${LANGUAGE_META[dLang].label} draft.`);
      render();
    }
  } else if (act === "toggle-complexity") {
    ui.showComplexity = !ui.showComplexity;
    render();
  } else if (act === "run-code") {
    const lang = normalizeLang(state.codingLang);
    const meta = LANGUAGE_META[lang];
    if (!meta.runnable) {
      showToast(`${meta.label} is in Draft & Syntax Mode — live offline execution runs Python 3 and JavaScript.`);
      return;
    }
    const prob = allCoding().find((p) => p.id === ui.activeProblemId);
    const code = document.getElementById("code-editor")?.value ?? "";
    const stdin = document.getElementById("custom-stdin")?.value ?? "";
    state.codingDrafts[`${prob.id}:${lang}`] = code;
    ui.customInput = stdin;
    saveState();
    ui.isRunningCode = true;
    render();
    const effInput = stdin.length > 0 ? stdin : (prob.examples?.[0]?.input ?? "");
    ui.runOutput = lang === "python"
      ? await runPythonSkulpt(code, effInput, 1800)
      : await runJsSandbox(code, effInput, 1500);
    ui.isRunningCode = false;
    render();
  } else if (act === "submit-code") {
    const lang = normalizeLang(state.codingLang);
    const meta = LANGUAGE_META[lang];
    if (!meta.runnable) {
      showToast(`${meta.label} is in Draft & Syntax Mode — switch to Python 3 or JavaScript to evaluate test cases offline.`);
      return;
    }
    const prob = allCoding().find((p) => p.id === ui.activeProblemId);
    const code = document.getElementById("code-editor")?.value ?? "";
    state.codingDrafts[`${prob.id}:${lang}`] = code;
    saveState();
    ui.isRunningCode = true;
    render();
    const res = lang === "python"
      ? await evaluatePythonTestCases(code, prob.testCases, 1800)
      : await evaluateJsTestCases(code, prob.testCases, 1500);
    ui.submitOutput = res;
    if (res.allPassed) {
      state.codingSolved[prob.id] = { solvedAt: new Date().toISOString(), passed: res.passed, total: res.total, lang };
      markTodayStreakActive();
      saveState();
      showToast(`Accepted! All ${res.total} ${meta.label} tests passed.`);
    } else {
      showToast(`${res.passed} / ${res.total} tests passed. Check feedback below.`);
    }
    ui.isRunningCode = false;
    render();
  } else if (act === "daily-pick") {
    state.dailyResponses[`${todayKey()}:${btn.dataset.qid}`] = Number(btn.dataset.idx);
    saveState();
    render();
  } else if (act === "daily-check") {
    const q = getTodayDailyQuestions().find((x) => x.id === btn.dataset.qid);
    const key = `${todayKey()}:${q.id}`;
    const g = gradeQuestion(q, state.dailyResponses[key]);
    const elapsedSec = ui.dailyOpenedAt ? Math.round((Date.now() - ui.dailyOpenedAt) / 1000) : 25;
    state.dailyResults[key] = { ok: g.correct, msg: g.attempted ? (g.correct ? `Correct! ${q.explanation}` : `Not quite. ${q.explanation}`) : "Pick an option first." };
    if (g.attempted) {
      trackTopicAttempt({ id: `daily:${q.id}`, topic: q.topic, source: "Daily Streak", prompt: q.prompt, answerNote: q.explanation, ok: g.correct, elapsedSec });
    }
    if (g.correct) markTodayStreakActive();
    saveState();
    render();
  } else if (act === "daily-check-text") {
    const q = getTodayDailyQuestions().find((x) => x.id === btn.dataset.qid);
    const inp = document.getElementById(`daily-inp-${q.id}`);
    const val = inp ? inp.value : "";
    const key = `${todayKey()}:${q.id}`;
    state.dailyResponses[key] = val;
    const g = gradeQuestion(q, val);
    const elapsedSec = ui.dailyOpenedAt ? Math.round((Date.now() - ui.dailyOpenedAt) / 1000) : 25;
    state.dailyResults[key] = { ok: g.correct, msg: g.attempted ? (g.correct ? `Correct! ${q.explanation}` : `Expected ${q.answer}. ${q.explanation}`) : "Type an answer first." };
    if (g.attempted) {
      trackTopicAttempt({ id: `daily:${q.id}`, topic: q.topic, source: "Daily Streak", prompt: q.prompt, answerNote: `${q.answer} — ${q.explanation}`, ok: g.correct, elapsedSec });
    }
    if (g.correct) markTodayStreakActive();
    saveState();
    render();
  } else if (act === "daily-run-custom") {
    const q = getTodayDailyQuestions().find((x) => x.id === btn.dataset.qid);
    const dLang = normalizeLang(state.dailyCodingLang[q.id] || "python");
    const dMeta = LANGUAGE_META[dLang];
    if (!dMeta.runnable) {
      showToast(`${dMeta.label} is in Draft & Syntax Mode offline.`);
      return;
    }
    const code = document.getElementById(`daily-code-${q.id}`)?.value ?? "";
    const stdin = document.getElementById(`daily-stdin-${q.id}`)?.value ?? "";
    const key = `${todayKey()}:${q.id}`;
    state.dailyDrafts[`${key}:${dLang}`] = code;
    if (dLang === "python") state.dailyResponses[key] = code;
    state.dailyCustomInputs[key] = stdin;
    saveState();
    ui.dailyRunningId = q.id;
    render();
    const effInput = stdin.length > 0 ? stdin : (q.examples?.[0]?.input ?? "");
    ui.dailyRunOutput[q.id] = dLang === "python"
      ? await runPythonSkulpt(code, effInput, 1800)
      : await runJsSandbox(code, effInput, 1500);
    ui.dailyRunningId = null;
    render();
  } else if (act === "daily-run-code") {
    const q = getTodayDailyQuestions().find((x) => x.id === btn.dataset.qid);
    const dLang = normalizeLang(state.dailyCodingLang[q.id] || "python");
    const dMeta = LANGUAGE_META[dLang];
    if (!dMeta.runnable) {
      showToast(`${dMeta.label} is in Draft & Syntax Mode offline.`);
      return;
    }
    const code = document.getElementById(`daily-code-${q.id}`)?.value ?? "";
    const key = `${todayKey()}:${q.id}`;
    state.dailyDrafts[`${key}:${dLang}`] = code;
    if (dLang === "python") state.dailyResponses[key] = code;
    saveState();
    ui.dailyRunningId = q.id;
    render();
    const res = dLang === "python"
      ? await evaluatePythonTestCases(code, q.testCases, 1800)
      : await evaluateJsTestCases(code, q.testCases, 1500);
    const cspHit = res.details.find((d) => typeof d.error === "string" && d.error.startsWith("PreviewCSPBlocked"));
    state.dailyResults[key] = {
      ok: res.allPassed,
      msg: cspHit
        ? "Preview CSP blocked code execution (NOT a bug in your code). Open https://umavajresh.github.io/leo-prep-hub/ or double-click LEO-Prep-Hub.html in Chrome/Safari/Edge to run live Python 3 & JS."
        : `${res.passed} / ${res.total} ${dMeta.label} tests passed (${res.totalMs}ms).`,
      details: res.details,
    };
    if (res.allPassed) markTodayStreakActive();
    saveState();
    ui.dailyRunningId = null;
    render();
  } else if (act === "use-freeze") {
    const yest = addDaysKey(todayKey(), -1);
    if (state.freezesAvailable > 0 && !state.streakCompletedDays.includes(yest) && !state.streakFrozenDays.includes(yest)) {
      state.streakFrozenDays.push(yest);
      state.freezesAvailable -= 1;
      saveState();
      showToast(`Applied freeze shield to ${yest}.`);
      render();
    }
  } else if (act === "todo-filter") { ui.todoFilter = btn.dataset.filter; render(); }
  else if (act === "todo-toggle") {
    state.todos = state.todos.map((t) => (t.id === btn.dataset.id ? { ...t, done: !t.done } : t));
    saveState();
    render();
  } else if (act === "todo-delete") {
    state.todos = state.todos.filter((t) => t.id !== btn.dataset.id);
    saveState();
    render();
  } else if (act === "todo-clear-done") {
    state.todos = state.todos.filter((t) => !t.done);
    saveState();
    render();
  } else if (act === "todo-starter") {
    state.todos = [
      { id: `t-${Date.now()}-1`, title: "Complete 1 timed mock in Practice", tag: "Quiz", done: false },
      { id: `t-${Date.now()}-2`, title: "Solve Pair Sum in Python 3 Coding Studio", tag: "Coding", done: false },
      { id: `t-${Date.now()}-3`, title: "Finish today's 5-item Daily Streak", tag: "Revision", done: false },
    ];
    saveState();
    render();
  } else if (act === "export-backup") {
    downloadJson(`leo-backup-${todayKey()}.json`, { exportedAt: new Date().toISOString(), app: "LEO-Prep-Hub", state });
    showToast("Backup JSON exported.");
  } else if (act === "download-template") {
    downloadJson("leo-quarterly-update-template-v2.json", {
      schema: "leo-quarterly-pack-v2",
      version: "2027-Q1",
      releasedAt: computeNextQuarterlyReview(state.packMeta.releasedAt),
      notes: "Every coding problem must include constraints, >=2 examples (input, output, explanation), edgeCases, and matching testCases.",
      resources: [{ id: "res-example-2027", exam: "GATE CS & DA", title: "Example Quarterly Resource", type: "Official Portal", url: "https://gate2027.iitm.ac.in", notes: "Verify before publishing." }],
      assessments: [],
      codingProblems: [],
      dailyItems: [],
    });
    showToast("Downloaded v2 quarterly pack template.");
  } else if (act === "cancel-pack") {
    ui.updateModal = null;
    render();
  } else if (act === "apply-pack") {
    const { pack, summary } = ui.updateModal;
    state.importedAssessments = [...(state.importedAssessments || []), ...pack.assessments];
    state.importedCoding = [...(state.importedCoding || []), ...pack.codingProblems];
    state.importedResources = [...(state.importedResources || []), ...pack.resources];
    state.importedDaily = [...(state.importedDaily || []), ...pack.dailyItems];
    state.packMeta = { schema: pack.schema, version: pack.version, releasedAt: pack.releasedAt, notes: pack.notes };
    ui.updateModal = null;
    ui.importError = "";
    saveState();
    showToast(`Applied ${summary.version}: +${summary.newAssessments} mocks, +${summary.newCoding} coding, +${summary.newResources} links.`);
    render();
  } else if (act === "reset-all") {
    if (window.confirm("Erase all local progress, streaks, drafts, assessments, and to-dos? Export a backup first if needed.")) {
      try { window.localStorage.removeItem(STORAGE_KEY); } catch {}
      Object.assign(state, defaultState());
      ui.tab = "overview";
      ui.practiceStage = "list";
      ui.importError = "";
      ui.runOutput = null;
      ui.submitOutput = null;
      ui.dailyRunOutput = {};
      showToast("All local data reset.");
      render();
    }
  }
});

document.addEventListener("change", (e) => {
  if (e.target.id === "gate-ack-box") {
    ui.gateAck = Boolean(e.target.checked);
    const btn = document.getElementById("start-assess-btn");
    if (btn) btn.disabled = !ui.gateAck;
  } else if (e.target.id === "exam-lang-select") {
    const qid = e.target.dataset.qid;
    const ed = document.getElementById("exam-code-editor");
    if (ed) state.codingDrafts[`exam:${qid}:${ui.examCodeLang[qid] === "javascript" ? "javascript" : "python"}`] = ed.value;
    ui.examCodeLang[qid] = e.target.value === "javascript" ? "javascript" : "python";
    delete ui.examCodeRun[qid];
    saveState();
    render();
  } else if (e.target.id === "code-company") {
    ui.codeCompany = e.target.value;
    render();
  } else if (e.target.id === "arena-lang-select") {
    const ed = document.getElementById("arena-code-editor");
    if (ed) ui.arena.drafts[`${ui.arena.activePlayerIdx}:${ui.arena.lang}`] = ed.value;
    ui.arena.lang = e.target.value === "java" ? "java" : "python";
    ui.arena.runOutput = null;
    render();
  } else if (e.target.id === "code-lang-select") {
    const editor = document.getElementById("code-editor");
    if (editor) {
      state.codingDrafts[`${ui.activeProblemId}:${normalizeLang(state.codingLang)}`] = editor.value;
    }
    state.codingLang = normalizeLang(e.target.value);
    ui.runOutput = null;
    ui.submitOutput = null;
    saveState();
    render();
  } else if (e.target.dataset.dailyLang) {
    const qid = e.target.dataset.dailyLang;
    const tk = todayKey();
    const prevLang = normalizeLang(state.dailyCodingLang[qid] || "python");
    const ta = document.getElementById(`daily-code-${qid}`);
    if (ta) {
      state.dailyDrafts[`${tk}:${qid}:${prevLang}`] = ta.value;
      if (prevLang === "python") state.dailyResponses[`${tk}:${qid}`] = ta.value;
    }
    state.dailyCodingLang[qid] = normalizeLang(e.target.value);
    delete ui.dailyRunOutput[qid];
    saveState();
    render();
  } else if (e.target.id === "goal-photo-input" || e.target.id === "pref-photo-input") {
    const file = e.target.files?.[0];
    if (!file) return;
    compressPhotoFile(file, (dataUrl) => {
      state.goalPhoto = dataUrl;
      state.hideVisuals = false;
      saveState();
      showToast("Custom photo saved locally in this browser.");
      render();
    });
    e.target.value = "";
  } else if (e.target.id === "pack-import-input") {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const raw = JSON.parse(String(reader.result || ""));
        const check = validateQuarterlyPack(raw, {
          assessments: allAssessments().map((x) => x.id),
          coding: allCoding().map((x) => x.id),
          resources: allResources().map((x) => x.id),
          daily: allDailyPool().map((x) => x.id),
        });
        if (!check.ok) {
          ui.importError = check.error;
          showToast(check.error);
          render();
          return;
        }
        ui.importError = "";
        ui.updateModal = { pack: check.pack, summary: check.summary };
        render();
      } catch {
        ui.importError = "Invalid JSON file. Expected a valid leo-quarterly-pack-v2 pack.";
        showToast(ui.importError);
        render();
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  } else if (e.target.id === "backup-restore-input") {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const raw = JSON.parse(String(reader.result || ""));
        if (raw.app !== "LEO-Prep-Hub" || !raw.state) {
          showToast("That file is not a valid LEO Prep Hub backup.");
          return;
        }
        Object.assign(state, defaultState(), raw.state);
        state.theme = normalizeTheme(state.theme);
        saveState();
        showToast("Backup restored successfully.");
        render();
      } catch {
        showToast("Could not parse backup JSON.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  }
});

document.addEventListener("input", (e) => {
  if (e.target.id === "assess-search") {
    ui.assessSearch = e.target.value;
    const pos = e.target.selectionStart;
    render();
    const next = document.getElementById("assess-search");
    if (next) { next.focus(); try { next.setSelectionRange(pos, pos); } catch {} }
  } else if (e.target.id === "code-search") {
    ui.codeSearch = e.target.value;
    const pos = e.target.selectionStart;
    render();
    const next = document.getElementById("code-search");
    if (next) { next.focus(); try { next.setSelectionRange(pos, pos); } catch {} }
  } else if (e.target.id === "num-input") {
    const att = state.attempts[ui.activeAssessmentId];
    if (att) {
      att.responses[e.target.dataset.qid] = e.target.value;
      saveState();
    }
  } else if (e.target.id === "cheat-search") {
    ui.cheatSearch = e.target.value;
    const pos = e.target.selectionStart;
    render();
    const next = document.getElementById("cheat-search");
    if (next) { next.focus(); try { next.setSelectionRange(pos, pos); } catch {} }
  } else if (e.target.id === "arena-code-editor") {
    ui.arena.drafts[`${ui.arena.activePlayerIdx}:${ui.arena.lang}`] = e.target.value;
  } else if (e.target.id === "arena-join-input") {
    ui.arena.joinInput = e.target.value;
  } else if (e.target.id === "exam-code-editor") {
    const qid = e.target.dataset.qid;
    const lang = ui.examCodeLang[qid] === "javascript" ? "javascript" : "python";
    state.codingDrafts[`exam:${qid}:${lang}`] = e.target.value;
    const att = state.attempts[ui.activeAssessmentId];
    if (att) {
      const prev = typeof att.responses[qid] === "object" && att.responses[qid] ? att.responses[qid] : {};
      att.responses[qid] = { ...prev, code: e.target.value, lang };
    }
    saveState();
  } else if (e.target.id === "code-editor") {
    state.codingDrafts[`${ui.activeProblemId}:${normalizeLang(state.codingLang)}`] = e.target.value;
    saveState();
  } else if (e.target.id === "custom-stdin") {
    ui.customInput = e.target.value;
  } else if (e.target.dataset.dailyCode) {
    const qid = e.target.dataset.dailyCode;
    const tk = todayKey();
    const dLang = normalizeLang(state.dailyCodingLang[qid] || "python");
    state.dailyDrafts[`${tk}:${qid}:${dLang}`] = e.target.value;
    if (dLang === "python") state.dailyResponses[`${tk}:${qid}`] = e.target.value;
    saveState();
  } else if (e.target.dataset.dailyStdin) {
    state.dailyCustomInputs[`${todayKey()}:${e.target.dataset.dailyStdin}`] = e.target.value;
    saveState();
  }
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && ui.cheatOpen) {
    ui.cheatOpen = false;
    render();
    return;
  }
  if (e.altKey && (e.key === "c" || e.key === "C")) {
    e.preventDefault();
    ui.cheatOpen = !ui.cheatOpen;
    render();
    return;
  }
  const isCodeEl = e.target && (e.target.id === "code-editor" || e.target.id === "arena-code-editor" || e.target.id === "exam-code-editor" || Boolean(e.target.dataset?.dailyCode));
  if (!isCodeEl || e.isComposing) return;
  const el = e.target;
  const lang = normalizeLang(el.dataset?.lang || state.codingLang);

  if (e.key === "Tab") {
    e.preventDefault();
    const edit = computeTabEdit(el.value, el.selectionStart, el.selectionEnd, e.shiftKey);
    applyEditorEdit(el, edit);
  } else if (e.key === "Enter" && !e.ctrlKey && !e.metaKey && !e.altKey) {
    e.preventDefault();
    const edit = computeEnterEdit(el.value, el.selectionStart, el.selectionEnd, lang);
    applyEditorEdit(el, edit);
  }
});

document.addEventListener("paste", (e) => {
  const isCodeEl = e.target && (e.target.id === "code-editor" || e.target.id === "arena-code-editor" || e.target.id === "exam-code-editor" || Boolean(e.target.dataset?.dailyCode));
  if (!isCodeEl) return;
  const pasted = e.clipboardData ? e.clipboardData.getData("text/plain") : "";
  if (!pasted) return;
  e.preventDefault();
  const edit = computePasteEdit(e.target.value, e.target.selectionStart, e.target.selectionEnd, pasted);
  applyEditorEdit(e.target, edit);
});

document.addEventListener("submit", (e) => {
  if (e.target.id === "todo-form") {
    e.preventDefault();
    const inp = document.getElementById("todo-input");
    const tag = document.getElementById("todo-tag")?.value || "Coding";
    const title = (inp?.value || "").trim();
    if (!title) {
      ui.todoError = "Write a short task before adding it.";
      render();
      return;
    }
    ui.todoError = "";
    state.todos.unshift({ id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, title, tag, done: false });
    saveState();
    showToast("Task added.");
    render();
  } else if (e.target.id === "profile-form") {
    e.preventDefault();
    state.profile.name = (document.getElementById("prof-name")?.value || "").trim() || "Learner";
    state.profile.meta = (document.getElementById("prof-meta")?.value || "").trim();
    state.timeZone = document.getElementById("prof-tz")?.value || "Asia/Kolkata";
    saveState();
    showToast("Local profile saved.");
    ui.tab = "overview";
    render();
  }
});

// Boot: auto-prefill Arena room when opened via #arena=... shareable hash
const sharedRoom = parseRoomShareHash(window.location.hash);
if (sharedRoom) {
  Object.assign(ui.arena, sharedRoom);
  ui.tab = "arena";
}
startTimerLoop();
render();
