/* Pure domain logic for LEO — zero DOM dependency, fully unit-testable. */

export function dateKeyInZone(date, timeZone = "Asia/Kolkata") {
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(date);
    const get = (t) => parts.find((p) => p.type === t)?.value || "01";
    return `${get("year")}-${get("month")}-${get("day")}`;
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

export function addDaysKey(key, delta) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!m) return key;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + delta));
  return d.toISOString().slice(0, 10);
}

export function diffDaysKey(a, b) {
  const ma = /^(\d{4})-(\d{2})-(\d{2})$/.exec(a);
  const mb = /^(\d{4})-(\d{2})-(\d{2})$/.exec(b);
  if (!ma || !mb) return null;
  return Math.round(
    (Date.UTC(Number(mb[1]), Number(mb[2]) - 1, Number(mb[3])) -
      Date.UTC(Number(ma[1]), Number(ma[2]) - 1, Number(ma[3]))) /
      86400000,
  );
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  return hrs > 0
    ? `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`
    : `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function computeNextQuarterlyReview(releaseDateKey) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(releaseDateKey);
  if (!m) return "2027-03-23";
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1 + 3, Number(m[3]))).toISOString().slice(0, 10);
}

export function computeProtectedStreak(completedKeys, frozenKeys, todayKey) {
  const valid = (k) => /^\d{4}-\d{2}-\d{2}$/.test(k) && k <= todayKey;
  const doneSet = new Set((completedKeys || []).filter(valid));
  const freezeSet = new Set((frozenKeys || []).filter((k) => valid(k) && !doneSet.has(k)));
  const all = Array.from(new Set([...doneSet, ...freezeSet])).sort();

  let best = 0;
  let run = 0;
  let prev = null;
  for (const k of all) {
    if (prev && diffDaysKey(prev, k) === 1) {
      if (doneSet.has(k)) run += 1;
    } else {
      run = doneSet.has(k) ? 1 : 0;
    }
    if (run > best) best = run;
    prev = k;
  }

  let current = 0;
  let cursor = todayKey;
  if (!doneSet.has(cursor) && !freezeSet.has(cursor)) {
    cursor = addDaysKey(cursor, -1);
    if (!doneSet.has(cursor) && !freezeSet.has(cursor)) {
      return { current: 0, best, activeToday: false, completedCount: doneSet.size };
    }
  }
  while (doneSet.has(cursor) || freezeSet.has(cursor)) {
    if (doneSet.has(cursor)) current += 1;
    cursor = addDaysKey(cursor, -1);
  }
  return { current, best, activeToday: doneSet.has(todayKey), completedCount: doneSet.size };
}

export function gradeQuestion(question, response) {
  if (response === undefined || response === null || response === "") {
    return { attempted: false, correct: false, marksAwarded: 0 };
  }
  const marks = Number(question.marks ?? 1);
  const neg = Number(question.negativeMarks ?? 0);

  if (question.type === "mcq" || question.type === "output" || question.type === "debug") {
    const ok = Number(response) === question.answer;
    return { attempted: true, correct: ok, marksAwarded: ok ? marks : -neg };
  }
  if (question.type === "msq") {
    const chosen = Array.isArray(response) ? Array.from(new Set(response.map(Number))).sort((a, b) => a - b) : [];
    if (chosen.length === 0) return { attempted: false, correct: false, marksAwarded: 0 };
    const expected = [...question.answer].sort((a, b) => a - b);
    const ok = chosen.length === expected.length && chosen.every((v, i) => v === expected[i]);
    return { attempted: true, correct: ok, marksAwarded: ok ? marks : 0 };
  }
  if (question.type === "numerical" || question.type === "fill") {
    const raw = String(response).trim();
    if (!raw) return { attempted: false, correct: false, marksAwarded: 0 };
    if (typeof question.answer === "number") {
      const val = Number(raw);
      const tol = Number(question.tolerance ?? 0.01);
      const ok = Number.isFinite(val) && Math.abs(val - question.answer) <= tol;
      return { attempted: true, correct: ok, marksAwarded: ok ? marks : 0 };
    }
    const ok = raw.toLowerCase() === String(question.answer).trim().toLowerCase();
    return { attempted: true, correct: ok, marksAwarded: ok ? marks : 0 };
  }
  if (question.type === "coding") {
    const attempted = Boolean(response && typeof response.code === "string" && response.code.trim());
    if (!attempted) return { attempted: false, correct: false, marksAwarded: 0 };
    if (Number(response.totalTests) > 0 && Number.isFinite(Number(response.passedTests))) {
      const ratio = Math.max(0, Math.min(1, Number(response.passedTests) / Number(response.totalTests)));
      const partial = Number((marks * ratio).toFixed(2));
      return { attempted: true, correct: ratio === 1, marksAwarded: partial };
    }
    const ok = Boolean(response.passed === true);
    return { attempted: true, correct: ok, marksAwarded: ok ? marks : 0 };
  }
  return { attempted: false, correct: false, marksAwarded: 0 };
}

export function scoreAssessment(assessment, responses) {
  let totalMarks = 0, earned = 0, correctCount = 0, wrongCount = 0, skippedCount = 0;
  const sections = [];
  for (const sec of assessment.sections) {
    let secTotal = 0, secEarned = 0, secCorrect = 0;
    for (const q of sec.questions) {
      secTotal += Number(q.marks ?? 1);
      const g = gradeQuestion(q, responses[q.id]);
      if (!g.attempted) skippedCount += 1;
      else if (g.correct) { correctCount += 1; secCorrect += 1; }
      else wrongCount += 1;
      earned += g.marksAwarded;
      secEarned += g.marksAwarded;
    }
    totalMarks += secTotal;
    sections.push({
      id: sec.id,
      title: sec.title,
      earned: Number(secEarned.toFixed(2)),
      total: secTotal,
      correct: secCorrect,
      questions: sec.questions.length,
    });
  }
  return {
    earned: Number(Math.max(0, earned).toFixed(2)),
    rawEarned: Number(earned.toFixed(2)),
    totalMarks,
    pct: totalMarks === 0 ? 0 : Math.round((Math.max(0, earned) / totalMarks) * 100),
    correctCount,
    wrongCount,
    skippedCount,
    sections,
  };
}

export function computeDashboardBars({
  solvedCodingCount,
  totalCodingCount,
  completedAssessmentsCount,
  totalActiveAssessments,
  streakCurrent,
  streakGoal = 7,
  todos,
}) {
  const pct = (n, d) => (d <= 0 ? 0 : Math.min(100, Math.round((n / d) * 100)));
  const todoDone = (todos || []).filter((t) => t.done).length;
  const todoTotal = (todos || []).length;
  return {
    coding: { done: solvedCodingCount, total: totalCodingCount, pct: pct(solvedCodingCount, totalCodingCount) },
    quizzes: { done: completedAssessmentsCount, total: totalActiveAssessments, pct: pct(completedAssessmentsCount, totalActiveAssessments) },
    streak: { done: Math.min(streakCurrent, streakGoal), total: streakGoal, pct: pct(Math.min(streakCurrent, streakGoal), streakGoal), raw: streakCurrent },
    tasks: { done: todoDone, total: todoTotal, pct: pct(todoDone, todoTotal) },
  };
}

function normIO(v) {
  return String(v ?? "").replace(/\r\n/g, "\n").trim();
}

/**
 * Validates coding question quality per Section 4 & Section 5:
 * Requires constraints, >= 2 examples (input, output, explanation), edgeCases,
 * AND verifies every example's input/output matches a testCase!
 */
export function validateCodingProblemSpec(problem) {
  if (!problem || typeof problem !== "object") return { ok: false, error: "Coding problem must be an object." };
  if (typeof problem.id !== "string" || !problem.id.trim()) return { ok: false, error: "Coding problem missing id." };
  if (typeof problem.title !== "string" || !problem.title.trim()) return { ok: false, error: `${problem.id}: missing title.` };
  if (!Array.isArray(problem.constraints) || problem.constraints.length === 0) {
    return { ok: false, error: `${problem.id}: must include constraints array.` };
  }
  if (!Array.isArray(problem.examples) || problem.examples.length < 2) {
    return { ok: false, error: `${problem.id}: must include at least 2 examples (input, output, explanation).` };
  }
  if (!Array.isArray(problem.edgeCases) || problem.edgeCases.length === 0) {
    return { ok: false, error: `${problem.id}: must include edgeCases array.` };
  }
  if (!Array.isArray(problem.testCases) || problem.testCases.length < 2) {
    return { ok: false, error: `${problem.id}: must include at least 2 testCases.` };
  }
  for (let i = 0; i < problem.examples.length; i++) {
    const ex = problem.examples[i];
    if (!ex || typeof ex.input !== "string" || typeof ex.output !== "string" || typeof ex.explanation !== "string" || !ex.explanation.trim()) {
      return { ok: false, error: `${problem.id}: example ${i + 1} requires input, output, and explanation.` };
    }
    const matched = problem.testCases.some(
      (tc) => normIO(tc.input) === normIO(ex.input) && normIO(tc.expected) === normIO(ex.output),
    );
    if (!matched) {
      return { ok: false, error: `${problem.id}: example ${i + 1} input/output does not match any entry in testCases.` };
    }
  }
  return { ok: true };
}

/**
 * Validates quarterly update pack JSON (`leo-quarterly-pack-v2` or `v1`).
 * Rejects packs containing invalid coding examples or mismatched test cases.
 */
export function validateQuarterlyPack(raw, existingIds = {}) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "Update pack must be a JSON object." };
  }
  if (raw.schema !== "leo-quarterly-pack-v2" && raw.schema !== "leo-quarterly-pack-v1") {
    return { ok: false, error: 'Unsupported pack schema. Expected "leo-quarterly-pack-v2".' };
  }
  if (typeof raw.version !== "string" || !/^\d{4}-Q[1-4]$/.test(raw.version)) {
    return { ok: false, error: 'Pack version must match YYYY-Q1..Q4 (e.g., "2027-Q1").' };
  }

  const exA = new Set(existingIds.assessments || []);
  const exC = new Set(existingIds.coding || []);
  const exR = new Set(existingIds.resources || []);
  const exD = new Set(existingIds.daily || []);

  const codingCandidates = Array.isArray(raw.codingProblems) ? raw.codingProblems : [];
  for (const cp of codingCandidates) {
    const check = validateCodingProblemSpec(cp);
    if (!check.ok) return { ok: false, error: `Invalid coding problem — ${check.error}` };
  }

  const dailyCandidates = Array.isArray(raw.dailyItems) ? raw.dailyItems : [];
  for (const d of dailyCandidates) {
    if (d && d.type === "coding") {
      const check = validateCodingProblemSpec(d);
      if (!check.ok) return { ok: false, error: `Invalid daily Python prompt — ${check.error}` };
    }
  }

  const assessments = Array.isArray(raw.assessments)
    ? raw.assessments.filter((a) => a && typeof a.id === "string" && typeof a.title === "string" && Array.isArray(a.sections))
    : [];
  const resources = Array.isArray(raw.resources)
    ? raw.resources.filter((r) => r && typeof r.id === "string" && typeof r.url === "string" && /^https:\/\//.test(r.url))
    : [];

  const newAssessments = assessments.filter((a) => !exA.has(a.id));
  const newCoding = codingCandidates.filter((c) => !exC.has(c.id));
  const newResources = resources.filter((r) => !exR.has(r.id));
  const newDaily = dailyCandidates.filter((d) => d && typeof d.id === "string" && typeof d.prompt === "string" && !exD.has(d.id));

  return {
    ok: true,
    pack: {
      schema: raw.schema,
      version: raw.version,
      releasedAt: typeof raw.releasedAt === "string" ? raw.releasedAt : new Date().toISOString().slice(0, 10),
      notes: typeof raw.notes === "string" ? raw.notes : "",
      assessments: newAssessments,
      codingProblems: newCoding,
      resources: newResources,
      dailyItems: newDaily,
    },
    summary: {
      version: raw.version,
      newAssessments: newAssessments.length,
      newCoding: newCoding.length,
      newResources: newResources.length,
      newDaily: newDaily.length,
      skippedDuplicates:
        assessments.length - newAssessments.length +
        (codingCandidates.length - newCoding.length) +
        (resources.length - newResources.length) +
        (dailyCandidates.length - newDaily.length),
    },
  };
}
