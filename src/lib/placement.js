/* Placement OS logic:
 * 1. Non-repeating 30-day Daily Question rotation
 * 2. Weak-Topic Mistake Notebook with Spaced Repetition (Day 1 -> Day 3 -> Day 7 -> Day 14)
 * 3. Speed & Accuracy Analytics + Placement Readiness Score per company
 */

import { addDaysKey } from "./core.js";

export const SPACED_INTERVALS_DAYS = [1, 3, 7, 14];
export const SLOW_APTITUDE_THRESHOLD_SEC = 60;

/**
 * Selects one item per required type avoiding IDs served within the last 30 days whenever possible.
 */
export function selectNonRepeatingDaily(pool, dailyHistory, todayKey) {
  const recentSet = new Set();
  for (let i = 1; i <= 30; i++) {
    const k = addDaysKey(todayKey, -i);
    const ids = dailyHistory?.[k];
    if (Array.isArray(ids)) {
      for (const id of ids) recentSet.add(id);
    }
  }
  const existingToday = dailyHistory?.[todayKey];
  if (Array.isArray(existingToday) && existingToday.length > 0) {
    const locked = existingToday.map((id) => pool.find((q) => q.id === id)).filter(Boolean);
    if (locked.length >= 4) return locked;
  }

  const seed = todayKey.split("-").reduce((a, b) => a + Number(b), 0);
  const pickFrom = (arr) => {
    if (!arr.length) return null;
    const unseen = arr.filter((q) => !recentSet.has(q.id));
    const bucket = unseen.length > 0 ? unseen : arr;
    return bucket[seed % bucket.length];
  };

  const picks = [
    pickFrom(pool.filter((q) => q.type === "mcq")),
    pickFrom(pool.filter((q) => q.type === "numerical" || q.type === "fill")),
    pickFrom(pool.filter((q) => q.type === "output")),
    pickFrom(pool.filter((q) => q.type === "debug")),
    pickFrom(pool.filter((q) => q.type === "coding")),
  ].filter(Boolean);

  return picks;
}

/**
 * Adds or updates a mistake entry in the Spaced Repetition Mistake Notebook.
 * Schedules initial review at Day +1.
 */
export function recordMistakeEntry(notebook, entry, todayKey) {
  const next = { ...(notebook || {}) };
  const key = String(entry.id || entry.topic + ":" + (entry.prompt || "").slice(0, 24));
  const prev = next[key];
  next[key] = {
    id: key,
    topic: entry.topic || "General",
    source: entry.source || "Practice",
    reason: entry.reason || "wrong", // "wrong" | "slow" | "both"
    prompt: String(entry.prompt || "").slice(0, 220),
    answerNote: String(entry.answerNote || "").slice(0, 220),
    elapsedSec: Number(entry.elapsedSec || 0),
    misses: (prev?.misses || 0) + 1,
    box: 0, // resets interval to Day 1 on fresh miss
    nextReview: addDaysKey(todayKey, SPACED_INTERVALS_DAYS[0]),
    lastSeen: todayKey,
    mastered: false,
  };
  return next;
}

/**
 * Reviews a notebook card: advancing through Day 1 -> Day 3 -> Day 7 -> Day 14 -> Mastered.
 */
export function applySpacedReview(notebook, key, gotIt, todayKey) {
  const next = { ...(notebook || {}) };
  const item = next[key];
  if (!item) return next;
  if (gotIt) {
    const nextBox = (item.box || 0) + 1;
    if (nextBox >= SPACED_INTERVALS_DAYS.length) {
      next[key] = { ...item, box: nextBox, mastered: true, nextReview: addDaysKey(todayKey, 30), lastSeen: todayKey };
    } else {
      next[key] = { ...item, box: nextBox, mastered: false, nextReview: addDaysKey(todayKey, SPACED_INTERVALS_DAYS[nextBox]), lastSeen: todayKey };
    }
  } else {
    next[key] = { ...item, box: 0, mastered: false, misses: (item.misses || 1) + 1, nextReview: addDaysKey(todayKey, SPACED_INTERVALS_DAYS[0]), lastSeen: todayKey };
  }
  return next;
}

export function getDueMistakes(notebook, todayKey) {
  return Object.values(notebook || {})
    .filter((m) => !m.mastered && (!m.nextReview || m.nextReview <= todayKey))
    .sort((a, b) => (b.misses || 0) - (a.misses || 0) || (a.nextReview || "").localeCompare(b.nextReview || ""));
}

export function getWeakestTopics(notebook) {
  const counts = {};
  for (const m of Object.values(notebook || {})) {
    if (m.mastered) continue;
    counts[m.topic] = (counts[m.topic] || 0) + (m.misses || 1);
  }
  return Object.entries(counts)
    .map(([topic, weight]) => ({ topic, weight }))
    .sort((a, b) => b.weight - a.weight);
}

/**
 * Computes Speed & Accuracy Analytics + Placement Readiness Score per company/exam.
 */
export function computePlacementAnalytics({
  topicStats = {},
  attemptHistory = [],
  codingProblems = [],
  codingSolved = {},
  mistakeNotebook = {},
}) {
  const topics = Object.entries(topicStats || {}).map(([topic, st]) => {
    const total = Number(st.attempts || 0);
    const correct = Number(st.correct || 0);
    const slow = Number(st.slow || 0);
    const avgSec = total > 0 ? Math.round((st.totalSec || 0) / total) : 0;
    const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;
    return { topic, total, correct, slow, avgSec, accuracy };
  }).sort((a, b) => a.accuracy - b.accuracy || b.slow - a.slow);

  const totalQ = topics.reduce((a, t) => a + t.total, 0);
  const totalSec = Object.values(topicStats || {}).reduce((a, t) => a + Number(t.totalSec || 0), 0);
  const totalSlow = topics.reduce((a, t) => a + t.slow, 0);
  const avgAptSec = totalQ > 0 ? Math.round(totalSec / totalQ) : 0;

  const companies = ["TCS NQT", "Infosys", "Accenture", "Amazon", "Microsoft", "GATE CS", "GATE DA"];
  const readiness = companies.map((company) => {
    const coMocks = (attemptHistory || []).filter((h) => h.company === company);
    const mockAvg = coMocks.length ? coMocks.reduce((a, h) => a + (h.pct || 0), 0) / coMocks.length : 0;

    const coCoding = (codingProblems || []).filter((p) => p.company === company || (p.tags || []).includes(company));
    const coSolved = coCoding.filter((p) => Boolean(codingSolved?.[p.id])).length;
    const codePct = coCoding.length ? (coSolved / coCoding.length) * 100 : (Object.keys(codingSolved || {}).length > 0 ? 35 : 0);

    const activeMistakes = Object.values(mistakeNotebook || {}).filter((m) => !m.mastered).length;
    const mistakePenalty = Math.min(20, activeMistakes * 3);

    const score = Math.max(0, Math.min(100, Math.round(mockAvg * 0.55 + codePct * 0.45 - (coMocks.length || coSolved ? mistakePenalty * 0.4 : 0))));
    return {
      company,
      score,
      mockAttempts: coMocks.length,
      codingSolved: coSolved,
      codingTotal: coCoding.length,
    };
  });

  return {
    avgAptSec,
    totalTimedQuestions: totalQ,
    totalSlow,
    topics,
    readiness,
  };
}
