import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import {
  computeDashboardBars,
  computeNextQuarterlyReview,
  computeProtectedStreak,
  formatClock,
  gradeQuestion,
  scoreAssessment,
  validateCodingProblemSpec,
  validateQuarterlyPack,
} from "../src/lib/core.js";
import {
  computeEnterEdit,
  computePasteEdit,
  computeTabEdit,
  LANGUAGE_META,
  LANGUAGE_ORDER,
} from "../src/lib/editor.js";
import { getStarterFor } from "../src/data/starters.js";
import { isCspEvalError } from "../src/lib/python.js";
import { getApproachFor } from "../src/data/approaches.js";
import { CHEAT_SHEETS } from "../src/data/cheatsheets.js";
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
} from "../src/lib/arena.js";
import {
  applySpacedReview,
  computePlacementAnalytics,
  getDueMistakes,
  getWeakestTopics,
  recordMistakeEntry,
  selectNonRepeatingDaily,
} from "../src/lib/placement.js";
import { ASSESSMENTS } from "../src/data/assessments.js";
import { CODING_PROBLEMS } from "../src/data/coding.js";
import { DAILY_MIXED_BANK } from "../src/data/daily.js";
import { OFFICIAL_RESOURCES } from "../src/data/resources.js";

const samplePack = JSON.parse(
  readFileSync(new URL("../scripts/sample_quarterly_pack_2027_q1.json", import.meta.url), "utf8"),
);

test("grading: MCQ, MSQ, numerical tolerance, fill-in-blank, negative marking", () => {
  const mcq = { type: "mcq", marks: 2, negativeMarks: 0.67, answer: 1 };
  assert.equal(gradeQuestion(mcq, 1).marksAwarded, 2);
  assert.equal(gradeQuestion(mcq, 0).marksAwarded, -0.67);
  assert.equal(gradeQuestion(mcq, undefined).attempted, false);

  const msq = { type: "msq", marks: 2, answer: [0, 2] };
  assert.equal(gradeQuestion(msq, [2, 0]).correct, true);
  assert.equal(gradeQuestion(msq, [0]).correct, false);
  assert.equal(gradeQuestion(msq, [0]).marksAwarded, 0);

  const nat = { type: "numerical", marks: 2, answer: 0.375, tolerance: 0.005 };
  assert.equal(gradeQuestion(nat, "0.374").correct, true);
  assert.equal(gradeQuestion(nat, "0.40").correct, false);

  const fill = { type: "fill", marks: 1, answer: "443" };
  assert.equal(gradeQuestion(fill, " 443 ").correct, true);

  const coding = { type: "coding", marks: 20 };
  assert.equal(gradeQuestion(coding, { code: "print(1)", passedTests: 3, totalTests: 5, passed: false }).marksAwarded, 12);
  assert.equal(gradeQuestion(coding, { code: "print(1)", passedTests: 5, totalTests: 5, passed: true }).marksAwarded, 20);
  assert.equal(gradeQuestion(coding, { code: "", passedTests: 0, totalTests: 5 }).attempted, false);
});

test("assessments: GATE CS half-length totals 30 Qs / 50 Marks, negative marking & blueprints", () => {
  const gate = ASSESSMENTS.find((a) => a.id === "gate-cs-sim-1");
  const resp = { "gcs-q1": 2, "gcs-q2": 0, "gcs-q3": [0, 1, 3], "gcs-q4": "3", "gcs-q5": 1, "gcs-q6": "62" };
  const sc = scoreAssessment(gate, resp);
  assert.equal(sc.correctCount, 5);
  assert.equal(sc.wrongCount, 1);
  assert.equal(sc.earned, Number((1 - 0.67 + 2 + 2 + 2 + 2).toFixed(2)));
  assert.equal(sc.totalMarks, 50);

  const codingIds = new Set(CODING_PROBLEMS.map((p) => p.id));
  const active = ASSESSMENTS.filter((a) => a.status === "active");
  assert.equal(active.length, 7);
  const seenQ = new Set();
  for (const a of active) {
    assert.ok(a.realExamRef && a.realExamRef.length > 10, `${a.id} missing realExamRef`);
    let count = 0;
    for (const s of a.sections) {
      for (const q of s.questions) {
        assert.ok(!seenQ.has(q.id), `Duplicate question id ${q.id}`);
        seenQ.add(q.id);
        count += 1;
        if (q.type === "coding") {
          assert.ok(codingIds.has(q.codingProblemId), `Missing codingProblemId ${q.codingProblemId}`);
        }
      }
    }
    assert.ok(count >= 8, `${a.id} has too few questions (${count})`);
  }
});

test("exam output-prediction snippets match declared answers via real Python 3", () => {
  const checks = [
    ["accenture-sim-1", "acc-t2"],
    ["accenture-sim-1", "acc-t3"],
    ["tcs-nqt-sim-1", "tcs-q4"],
    ["tcs-nqt-sim-1", "tcs-a5"],
    ["gate-da-sim-1", "gda-c10"],
    ["infosys-sim-1", "inf-v6"],
  ];
  for (const [aid, qid] of checks) {
    const assess = ASSESSMENTS.find((a) => a.id === aid);
    const q = assess.sections.flatMap((s) => s.questions).find((x) => x.id === qid);
    assert.ok(q && q.code, `Missing ${aid}:${qid}`);
    const run = spawnSync("python3", ["-c", q.code], { encoding: "utf8" });
    assert.equal(run.status, 0, `${qid} stderr: ${run.stderr}`);
    assert.equal(run.stdout.trim(), q.options[q.answer], `${qid} expected ${q.options[q.answer]}, got ${run.stdout.trim()}`);
  }
});

test("streak: freeze shield protects broken day and ignores future dates", () => {
  assert.deepEqual(
    computeProtectedStreak(["2026-12-20", "2026-12-22", "2099-01-01"], ["2026-12-21"], "2026-12-23"),
    { current: 2, best: 2, activeToday: false, completedCount: 2 },
  );
  assert.equal(computeProtectedStreak(["2026-12-20"], [], "2026-12-23").current, 0);
});

test("Section 4 spec: every built-in, daily Python, and sample pack coding problem passes strict validation", () => {
  assert.equal(CODING_PROBLEMS.length, 8);
  for (const p of CODING_PROBLEMS) {
    const check = validateCodingProblemSpec(p);
    assert.equal(check.ok, true, check.error);
    assert.ok(p.examples.length >= 2, `${p.id} must have >= 2 examples`);
    assert.ok(p.inputFormat && p.outputFormat, `${p.id} must define inputFormat and outputFormat`);
    assert.ok(p.starters?.python?.trim(), `${p.id} must have Python 3 starter`);
  }

  const dailyCoding = DAILY_MIXED_BANK.filter((q) => q.type === "coding");
  assert.ok(dailyCoding.length >= 2);
  for (const q of dailyCoding) {
    const check = validateCodingProblemSpec(q);
    assert.equal(check.ok, true, check.error);
    assert.ok(q.starter?.trim(), `${q.id} must have Python 3 starter`);
  }

  for (const p of samplePack.codingProblems) {
    const check = validateCodingProblemSpec(p);
    assert.equal(check.ok, true, check.error);
  }
});

test("quarterly pack v2: accepts valid sample pack, skips duplicates, rejects invalid coding specs", () => {
  assert.equal(validateQuarterlyPack("nope").ok, false);
  assert.equal(validateQuarterlyPack({ schema: "bad", version: "2027-Q1" }).ok, false);
  assert.equal(validateQuarterlyPack({ schema: "leo-quarterly-pack-v2", version: "27Q1" }).ok, false);

  const first = validateQuarterlyPack(samplePack, { resources: [], assessments: [], coding: [], daily: [] });
  assert.equal(first.ok, true, first.error);
  assert.equal(first.summary.newAssessments, 1);
  assert.equal(first.summary.newCoding, 1);
  assert.equal(first.summary.newResources, 1);
  assert.equal(first.summary.newDaily, 1);

  const dup = validateQuarterlyPack(samplePack, {
    resources: ["res-gate-2027-sample-note"],
    assessments: ["quarterly-2027q1-quick-check"],
    coding: ["reverse-words"],
    daily: ["d-mcq-2027q1"],
  });
  assert.equal(dup.summary.skippedDuplicates, 4);
  assert.equal(dup.summary.newCoding, 0);

  const baseCoding = {
    id: "bad-1",
    title: "Bad Problem",
    constraints: ["1 <= N <= 10"],
    examples: [
      { input: "1", output: "1", explanation: "same" },
      { input: "2", output: "2", explanation: "same" },
    ],
    edgeCases: ["single element"],
    testCases: [
      { input: "1", expected: "1", hidden: false },
      { input: "2", expected: "2", hidden: false },
    ],
  };

  assert.equal(
    validateQuarterlyPack({ schema: "leo-quarterly-pack-v2", version: "2027-Q1", codingProblems: [{ ...baseCoding, constraints: [] }] }).ok,
    false,
    "Must reject missing constraints",
  );
  assert.equal(
    validateQuarterlyPack({ schema: "leo-quarterly-pack-v2", version: "2027-Q1", codingProblems: [{ ...baseCoding, examples: [baseCoding.examples[0]] }] }).ok,
    false,
    "Must reject < 2 examples",
  );
  assert.equal(
    validateQuarterlyPack({
      schema: "leo-quarterly-pack-v2",
      version: "2027-Q1",
      codingProblems: [{ ...baseCoding, examples: [{ input: "1", output: "1", explanation: "" }, baseCoding.examples[1]] }],
    }).ok,
    false,
    "Must reject missing explanation",
  );
  assert.equal(
    validateQuarterlyPack({ schema: "leo-quarterly-pack-v2", version: "2027-Q1", codingProblems: [{ ...baseCoding, edgeCases: [] }] }).ok,
    false,
    "Must reject missing edgeCases",
  );
  assert.equal(
    validateQuarterlyPack({
      schema: "leo-quarterly-pack-v2",
      version: "2027-Q1",
      codingProblems: [{ ...baseCoding, examples: [{ input: "1", output: "99", explanation: "wrong" }, baseCoding.examples[1]] }],
    }).ok,
    false,
    "Must reject example output mismatched from testCases",
  );

  const insecure = validateQuarterlyPack({
    schema: "leo-quarterly-pack-v2",
    version: "2027-Q1",
    resources: [{ id: "bad", url: "http://example.com" }],
  });
  assert.equal(insecure.summary.newResources, 0);
  assert.equal(computeNextQuarterlyReview("2026-12-23"), "2027-03-23");
});

test("progress bars and clock formatting invariants", () => {
  const bars = computeDashboardBars({
    solvedCodingCount: 2,
    totalCodingCount: 8,
    completedAssessmentsCount: 1,
    totalActiveAssessments: 7,
    streakCurrent: 3,
    streakGoal: 7,
    todos: [{ done: true }, { done: false }],
  });
  assert.equal(bars.coding.pct, 25);
  assert.equal(bars.tasks.pct, 50);
  assert.equal(formatClock(3665), "1:01:05");
  assert.equal(formatClock(65), "01:05");
});

test("official links are all HTTPS and daily bank covers all 5 question types", () => {
  assert.ok(OFFICIAL_RESOURCES.length >= 10);
  for (const r of OFFICIAL_RESOURCES) assert.ok(r.url.startsWith("https://"), r.url);
  const types = new Set(DAILY_MIXED_BANK.map((q) => q.type));
  for (const req of ["mcq", "numerical", "fill", "output", "debug", "coding"]) {
    assert.ok(types.has(req), `Missing daily type ${req}`);
  }
});

test("Python 3 reference solutions pass 100% of testCases for LEO-01..LEO-09 and daily Python prompts", () => {
  const pyRefs = {
    "two-sum": `
nums = list(map(int, input().split()))
target = int(input().strip())
seen = {}
for i, x in enumerate(nums):
    need = target - x
    if need in seen:
        print(seen[need], i)
        break
    seen[x] = i
`,
    "second-largest": `
nums = list(map(int, input().split()))
first = second = None
for x in nums:
    if first is None or x > first:
        second = first
        first = x
    elif x != first and (second is None or x > second):
        second = x
print(-1 if second is None else second)
`,
    "valid-anagram": `
s = input().strip()
t = input().strip()
if len(s) != len(t):
    print("NO")
else:
    counts = {}
    for ch in s: counts[ch] = counts.get(ch, 0) + 1
    ok = True
    for ch in t:
        if not counts.get(ch):
            ok = False
            break
        counts[ch] -= 1
    print("YES" if ok else "NO")
`,
    "array-leaders": `
nums = list(map(int, input().split()))
leaders = []
best = None
for x in reversed(nums):
    if best is None or x >= best:
        leaders.append(str(x))
        best = x
leaders.reverse()
print(" ".join(leaders))
`,
    "sliding-window-max": `
nums = list(map(int, input().split()))
k = int(input().strip())
win = sum(nums[:k])
best = win
for i in range(k, len(nums)):
    win += nums[i] - nums[i - k]
    if win > best:
        best = win
print(best)
`,
    "binary-search-first": `
arr = list(map(int, input().split()))
x = int(input().strip())
lo, hi, ans = 0, len(arr) - 1, -1
while lo <= hi:
    mid = (lo + hi) // 2
    if arr[mid] == x:
        ans = mid
        hi = mid - 1
    elif arr[mid] < x:
        lo = mid + 1
    else:
        hi = mid - 1
print(ans)
`,
    "balanced-brackets": `
s = input().strip()
stack = []
pairs = {")": "(", "]": "[", "}": "{"}
ok = True
for ch in s:
    if ch in "([{":
        stack.append(ch)
    elif not stack or stack.pop() != pairs.get(ch):
        ok = False
        break
print("VALID" if ok and not stack else "INVALID")
`,
    "kadane-max-subarray": `
nums = list(map(int, input().split()))
cur = best = nums[0]
for x in nums[1:]:
    cur = x if x > cur + x else cur + x
    if cur > best:
        best = cur
print(best)
`,
    "reverse-words": `
print(" ".join(reversed(input().split())))
`,
    "d-code-1": `
s = input().lower()
print(sum(1 for ch in s if ch in "aeiou"))
`,
    "d-code-2": `
nums = list(map(int, input().split()))
print(sum(x for x in nums if x % 2 == 0))
`,
  };

  const allTargets = [
    ...CODING_PROBLEMS,
    ...samplePack.codingProblems,
    ...DAILY_MIXED_BANK.filter((q) => q.type === "coding"),
  ];

  for (const p of allTargets) {
    const code = pyRefs[p.id];
    assert.ok(code, `Missing Python 3 reference for ${p.id}`);
    for (const tc of p.testCases) {
      const res = spawnSync("python3", ["-c", code], { input: tc.input + "\n", encoding: "utf8" });
      assert.equal(res.status, 0, `${p.id} stderr: ${res.stderr}`);
      assert.equal(res.stdout.trim(), tc.expected.trim(), `${p.id} failed on ${JSON.stringify(tc.input)}`);
    }
  }
});

test("editor: Python Enter auto-indent after block headers, nested blocks, comments, and strings", () => {
  const headers = [
    "if x > 0:",
    "elif x == 0:",
    "else:",
    "for i in range(5):",
    "while True:",
    "def solve():",
    "class Node:",
    "try:",
    "except ValueError:",
    "finally:",
    "with open('a') as f:",
    "if x > 0:  # positive case",
  ];
  for (const h of headers) {
    const ed = computeEnterEdit(h, h.length, h.length, "python");
    assert.equal(ed.replacement, "\n    ", `Expected 4-space indent after: ${h}`);
  }

  // Nested indent: 4 -> 8 spaces
  const nested = "if a:\n    if b:";
  const nestedEd = computeEnterEdit(nested, nested.length, nested.length, "python");
  assert.equal(nestedEd.replacement, "\n        ");

  // Colon inside string literal must NOT add extra indent
  const strLine = 'msg = "a:b:"';
  const strEd = computeEnterEdit(strLine, strLine.length, strLine.length, "python");
  assert.equal(strEd.replacement, "\n");

  // Brace language split between { and }
  const jsLine = "if (x > 0) {}";
  const jsEd = computeEnterEdit(jsLine, jsLine.length - 1, jsLine.length - 1, "javascript");
  assert.equal(jsEd.replacement, "\n    \n");
  assert.equal(jsEd.nextStart, jsLine.length - 1 + 5);
});

test("editor: Tab inserts 4 spaces, multi-line Tab/Shift+Tab, and paste normalization", () => {
  const collapsed = computeTabEdit("x = 1", 5, 5, false);
  assert.equal(collapsed.replacement, "    ");
  assert.equal(collapsed.nextStart, 9);

  const multi = "a = 1\nb = 2\nc = 3";
  const indented = computeTabEdit(multi, 0, multi.length, false);
  assert.equal(indented.replacement, "    a = 1\n    b = 2\n    c = 3");

  const unindented = computeTabEdit(indented.replacement, 0, indented.replacement.length, true);
  assert.equal(unindented.replacement, "a = 1\nb = 2\nc = 3");

  // Shift+Tab on 2 spaces removes up to 4 (so 2), and removes 1 leading tab
  assert.equal(computeTabEdit("  x = 1", 2, 2, true).replacement, "x = 1");
  assert.equal(computeTabEdit("\tx = 1", 1, 1, true).replacement, "x = 1");

  // Paste CRLF + tabs onto an indented blank line
  const pasted = computePasteEdit("if a:\n    ", 10, 10, "\tx = 1\r\n\ty = 2");
  assert.equal(pasted.replacement, "    x = 1\n    y = 2");
  const pastedUnind = computePasteEdit("if a:\n    ", 10, 10, "x = 1\r\ny = 2");
  assert.equal(pastedUnind.replacement, "x = 1\n    y = 2");
});

test("multi-language starters and honest runtime metadata cover all 5 languages", () => {
  assert.deepEqual(LANGUAGE_ORDER, ["python", "javascript", "java", "c", "cpp"]);
  assert.equal(LANGUAGE_META.python.runnable, true);
  assert.equal(LANGUAGE_META.javascript.runnable, true);
  assert.equal(LANGUAGE_META.java.runnable, false);
  assert.equal(LANGUAGE_META.c.runnable, false);
  assert.equal(LANGUAGE_META.cpp.runnable, false);

  const targets = [...CODING_PROBLEMS, ...samplePack.codingProblems, ...DAILY_MIXED_BANK.filter((q) => q.type === "coding")];
  for (const p of targets) {
    for (const lang of LANGUAGE_ORDER) {
      const st = getStarterFor(p, lang);
      assert.ok(st && st.trim().length > 10, `Missing starter for ${p.id}:${lang}`);
    }
  }
});

test("Arena: room code, share hash round-trip, Big-O heuristic, composite score & sorting", () => {
  const code = generateRoomCode(() => 0.5);
  assert.match(code, /^LEO-[2-9]{4}$/);
  const hash = buildRoomShareHash({ roomCode: "LEO-4821", mode: "mix", durationMin: 30, difficulty: "Hard", questionCount: 3 });
  assert.deepEqual(parseRoomShareHash(hash), { roomCode: "LEO-4821", mode: "mix", durationMin: 30, difficulty: "Hard", questionCount: 3 });
  // Ensure srcdoc / file:// origins fall back to the live HTTPS GitHub Pages URL (never "about:srcdoc" or bare "#arena=...")
  const srcdocBuilt = buildShareableRoomLink("about:srcdoc", { roomCode: "LEO-4659", mode: "duel", durationMin: 15, difficulty: "Easy", questionCount: 2 });
  assert.equal(srcdocBuilt.isHostedUrl, true);
  assert.equal(srcdocBuilt.usedFallback, true);
  assert.equal(srcdocBuilt.link, "https://umavajresh.github.io/leo-prep-hub/#arena=LEO-4659|duel|15|Easy|2");
  const httpsBuilt = buildShareableRoomLink("https://example.com/LEO-Prep-Hub.html", { roomCode: "LEO-4659", mode: "duel", durationMin: 15, difficulty: "Easy", questionCount: 2 });
  assert.equal(httpsBuilt.isHostedUrl, true);
  assert.equal(httpsBuilt.usedFallback, false);
  assert.equal(httpsBuilt.link, "https://example.com/LEO-Prep-Hub.html#arena=LEO-4659|duel|15|Easy|2");
  assert.deepEqual(parseRoomJoinInput("about:srcdoc#arena=LEO-4659|duel|15|Easy|2"), { roomCode: "LEO-4659", mode: "duel", durationMin: 15, difficulty: "Easy", questionCount: 2 });
  assert.deepEqual(parseRoomJoinInput("LEO-4659"), { roomCode: "LEO-4659" });

  assert.equal(estimateComplexityHeuristic("for i in range(n):\n    for j in range(n):\n        pass", "python").label, "O(n²)");
  assert.equal(estimateComplexityHeuristic("seen = {}\nfor x in a:\n    pass", "python").label, "O(n)");
  assert.equal(estimateComplexityHeuristic("while lo <= hi:\n    mid = (lo + hi) // 2", "python").label, "O(log n)");
  assert.equal(estimateComplexityHeuristic("Arrays.sort(a);\nfor (int x : a) {}", "java").label, "O(n log n)");

  const perfect = computeArenaCompositeScore({ passed: 5, total: 5, bigOLabel: "O(n)", solveSec: 0, roundLimitSec: 900, wrongSubs: 0, hintsUsed: 0, runtimeMs: 12, codeLength: 200 });
  assert.equal(perfect.total, 1000);
  const penalized = computeArenaCompositeScore({ passed: 5, total: 5, bigOLabel: "O(n²)", solveSec: 450, roundLimitSec: 900, wrongSubs: 2, hintsUsed: 1, runtimeMs: 250, codeLength: 200 });
  assert.equal(penalized.correctness, 500);
  assert.equal(penalized.speed, 100);
  assert.equal(penalized.penalty, 22);
  assert.ok(perfect.total > penalized.total);

  const bots = buildSimulatedBots({ mode: "duel", difficulty: "Medium", durationMin: 15, questionCount: 1, totalTests: 5 });
  assert.equal(bots.length, 3);
  assert.ok(bots.every((b) => b.isBot));
  const bySpeed = sortLeaderboard(bots, "speed");
  assert.ok(bySpeed[0].score.solveSec <= bySpeed[1].score.solveSec);
});

test("Arena online adapter honestly reports unconfigured offline status", async () => {
  const off = createOnlineRoomAdapter({ provider: "none" });
  assert.equal(off.configured, false);
  const res = await off.connectRoom("LEO-4821");
  assert.equal(res.ok, false);
  const j = await off.executeRemote("java", "", "");
  assert.equal(j.ok, false);
});

test("Placement OS: non-repeating 30-day selector, spaced repetition Day 1->3->7->14, analytics", () => {
  const day1 = selectNonRepeatingDaily(DAILY_MIXED_BANK, {}, "2026-12-23");
  assert.equal(day1.length, 5);
  const day2 = selectNonRepeatingDaily(DAILY_MIXED_BANK, { "2026-12-23": day1.map((q) => q.id) }, "2026-12-24");
  const overlap = day2.filter((q) => day1.some((x) => x.id === q.id)).length;
  assert.equal(overlap, 0, "Day 2 should pick unseen items when pool has 2 per type");

  let nb = recordMistakeEntry({}, { id: "m1", topic: "DBMS", source: "Practice", reason: "wrong", prompt: "What is 3NF?", answerNote: "No transitive dep", elapsedSec: 75 }, "2026-12-23");
  assert.equal(nb.m1.nextReview, "2026-12-24");
  assert.equal(getDueMistakes(nb, "2026-12-24").length, 1);
  assert.equal(getWeakestTopics(nb)[0].topic, "DBMS");

  nb = applySpacedReview(nb, "m1", true, "2026-12-24"); // -> Day 3
  assert.equal(nb.m1.nextReview, "2026-12-27");
  nb = applySpacedReview(nb, "m1", true, "2026-12-27"); // -> Day 7
  assert.equal(nb.m1.nextReview, "2027-01-03");
  nb = applySpacedReview(nb, "m1", true, "2027-01-03"); // -> Day 14
  assert.equal(nb.m1.nextReview, "2027-01-17");
  nb = applySpacedReview(nb, "m1", true, "2027-01-17"); // -> Mastered
  assert.equal(nb.m1.mastered, true);

  const analytics = computePlacementAnalytics({
    topicStats: { DBMS: { attempts: 2, correct: 1, slow: 1, totalSec: 130 } },
    attemptHistory: [{ company: "TCS NQT", pct: 80 }],
    codingProblems: CODING_PROBLEMS,
    codingSolved: { "two-sum": { passed: 5, total: 5 } },
    mistakeNotebook: nb,
  });
  assert.equal(analytics.avgAptSec, 65);
  assert.equal(analytics.totalSlow, 1);
  assert.ok(analytics.readiness.find((r) => r.company === "TCS NQT").score > 0);
});

test("Interview Approaches and Cheat Sheets cover all problems and 5 domains", () => {
  for (const p of CODING_PROBLEMS) {
    const app = getApproachFor(p);
    assert.ok(app.brute.verbal && app.optimal.verbal, `Missing verbal script for ${p.id}`);
    assert.ok(app.brute.time && app.optimal.time);
  }
  assert.deepEqual(CHEAT_SHEETS.map((s) => s.id), ["aptitude", "python", "java", "bigo", "cs"]);
  assert.equal(isCspEvalError("EvalError: violates Content Security Policy 'unsafe-eval'"), true);
  assert.equal(isCspEvalError("SyntaxError: bad input on line 1"), false);
});
