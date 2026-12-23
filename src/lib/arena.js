/* Multiplayer Friends Arena domain logic (zero DOM dependency, fully unit-testable).
 * Supports:
 * - Short room codes (LEO-XXXX) + shareable URL hash config encoding
 * - Weighted Composite Score (0-1000):
 *     50% Correctness & Test Cases (max 500)
 *     20% Complexity Efficiency & Runtime Heuristic (max 200)
 *     20% Speed / Solve Time (max 200)
 *     10% Code Quality minus Wrong-Submission / Hint Penalties (max 100)
 * - Honest heuristic Big-O estimator (explicitly labeled heuristic)
 * - Simulated rival bots (honestly labeled Bot) for offline play
 * - Clean optional Live Online Room Adapter stub (Firebase / Supabase / Judge0)
 */

const SAFE_DIGITS = "23456789";

export function generateRoomCode(rand = Math.random) {
  let code = "";
  for (let i = 0; i < 4; i++) {
    code += SAFE_DIGITS[Math.floor(rand() * SAFE_DIGITS.length)];
  }
  return `LEO-${code}`;
}

export function buildRoomShareHash(cfg) {
  const safe = [
    encodeURIComponent(String(cfg.roomCode || "LEO-4821").toUpperCase()),
    encodeURIComponent(String(cfg.mode || "duel")),
    encodeURIComponent(String(cfg.durationMin || 15)),
    encodeURIComponent(String(cfg.difficulty || "Easy")),
    encodeURIComponent(String(cfg.questionCount || 2)),
  ].join("|");
  return `#arena=${safe}`;
}

export function parseRoomShareHash(hashStr) {
  const raw = String(hashStr || "");
  const hashIdx = raw.indexOf("#arena=");
  if (hashIdx === -1) return null;
  const parts = raw.slice(hashIdx + 7).split("|").map((x) => {
    try { return decodeURIComponent(x); } catch { return ""; }
  });
  if (parts.length < 5) return null;
  const roomCode = /^LEO-[A-Z0-9]{4}$/i.test(parts[0]) ? parts[0].toUpperCase() : "LEO-4821";
  const mode = ["duel", "aptitude", "mix"].includes(parts[1]) ? parts[1] : "duel";
  const durationMin = [15, 30, 45].includes(Number(parts[2])) ? Number(parts[2]) : 15;
  const difficulty = ["Easy", "Medium", "Hard"].includes(parts[3]) ? parts[3] : "Easy";
  const questionCount = Math.max(1, Math.min(6, Number(parts[4]) || 2));
  return { roomCode, mode, durationMin, difficulty, questionCount };
}

/**
 * Parses either a bare Room Code ("LEO-4659"), a hash fragment ("#arena=LEO-4659|..."),
 * or a full pasted URL (including "about:srcdoc#arena=..." or "https://...#arena=...").
 */
export function parseRoomJoinInput(rawInput) {
  const txt = String(rawInput || "").trim();
  const parsedHash = parseRoomShareHash(txt);
  if (parsedHash) return parsedHash;
  const upper = txt.toUpperCase();
  if (/^LEO-[A-Z0-9]{4}$/.test(upper)) return { roomCode: upper };
  return null;
}

export const DEFAULT_PUBLIC_ARENA_URL = "https://umavajresh.github.io/leo-prep-hub/";

/**
 * Builds a real clickable https:// room link.
 * Uses the current hosted http(s):// URL when available; otherwise falls back to
 * DEFAULT_PUBLIC_ARENA_URL so pasting in Chrome opens LEO directly instead of Google Search
 * or a broken "about:srcdoc#..." string.
 */
export function buildShareableRoomLink(href, cfg, fallbackBaseUrl = DEFAULT_PUBLIC_ARENA_URL) {
  const hash = buildRoomShareHash(cfg);
  const base = String(href || "").split("#")[0];
  if (/^https?:\/\//i.test(base)) {
    return { link: base + hash, isHostedUrl: true, usedFallback: false, hash };
  }
  const safeFallback = String(fallbackBaseUrl || DEFAULT_PUBLIC_ARENA_URL).split("#")[0];
  return { link: safeFallback + hash, isHostedUrl: true, usedFallback: true, hash };
}

/**
 * Honest static heuristic Big-O estimator (NOT a formal asymptotic proof).
 * Scans structure after stripping comments to assign an educational complexity label.
 */
export function estimateComplexityHeuristic(code, lang = "python") {
  const raw = String(code || "");
  const stripped = lang === "python"
    ? raw.replace(/#.*$/gm, "")
    : raw.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  const lines = stripped.split("\n").filter((l) => l.trim().length > 0);
  if (lines.length === 0) return { label: "N/A", score: 0 };

  const loopCount = (stripped.match(/\b(for|while)\b/g) || []).length;
  const hasSort = /\b(sorted|sort\s*\(|Arrays\.sort|Collections\.sort)\b/.test(stripped);
  const hasHash = /\b(dict|set|Counter|defaultdict|HashMap|HashSet|Map|Set|\{\})\b/.test(stripped);
  const hasMid = /\bmid\b/.test(stripped) && /\/\/\s*2|\/\s*2|>>>\s*1/.test(stripped);

  // Detect nested loops via indentation (Python) or depth (brace languages)
  let nestedLoop = false;
  if (lang === "python") {
    let prevLoopIndent = -1;
    for (const line of lines) {
      const indent = (line.match(/^ */) || [""])[0].length;
      if (/^\s*(for|while)\b/.test(line)) {
        if (prevLoopIndent >= 0 && indent > prevLoopIndent) { nestedLoop = true; break; }
        prevLoopIndent = indent;
      } else if (prevLoopIndent >= 0 && indent <= prevLoopIndent) {
        prevLoopIndent = -1;
      }
    }
  } else {
    let depth = 0;
    const loopDepths = [];
    for (const ch of stripped.split(/\b(for|while)\b/)) {
      if (ch === "for" || ch === "while") {
        if (loopDepths.some((d) => depth > d)) { nestedLoop = true; break; }
        loopDepths.push(depth);
      } else {
        for (const c of ch) {
          if (c === "{") depth += 1;
          else if (c === "}") {
            depth = Math.max(0, depth - 1);
            while (loopDepths.length && loopDepths[loopDepths.length - 1] >= depth) loopDepths.pop();
          }
        }
      }
    }
  }

  if (nestedLoop) return { label: "O(n²)", score: 110 };
  if (hasMid && loopCount >= 1) return { label: "O(log n)", score: 200 };
  if (hasSort) return { label: "O(n log n)", score: 165 };
  if (loopCount >= 1 && hasHash) return { label: "O(n)", score: 200 };
  if (loopCount >= 1) return { label: "O(n)", score: 190 };
  return { label: "O(1)", score: 200 };
}

/**
 * Computes transparent 0–1000 Multi-Factor Composite Arena Score.
 * Correctness 50% (500) + Complexity/Efficiency 20% (200) + Speed 20% (200) + Quality 10% (100).
 */
export function computeArenaCompositeScore({
  passed = 0,
  total = 1,
  bigOLabel = "N/A",
  complexityScore = null,
  solveSec = 0,
  roundLimitSec = 900,
  wrongSubs = 0,
  hintsUsed = 0,
  runtimeMs = 20,
  codeLength = 80,
  isAptitudeOnly = false,
  aptitudeAvgSec = 45,
}) {
  const ratio = total > 0 ? Math.max(0, Math.min(1, passed / total)) : 0;
  const correctness = Math.round(ratio * 500);

  let efficiency = 0;
  if (ratio > 0) {
    if (isAptitudeOnly) {
      // Target <= 60s/question for full efficiency credit
      const effRatio = Math.max(0.25, Math.min(1, 60 / Math.max(15, aptitudeAvgSec)));
      efficiency = Math.round(effRatio * 200 * ratio);
    } else {
      const base = complexityScore !== null ? complexityScore : (
        bigOLabel === "O(1)" || bigOLabel === "O(log n)" || bigOLabel === "O(n)" ? 200
          : bigOLabel === "O(n log n)" ? 165
          : bigOLabel === "O(n²)" ? 110
          : 90
      );
      const benchBonus = runtimeMs <= 40 ? 0 : runtimeMs <= 200 ? -8 : -20;
      efficiency = Math.max(0, Math.min(200, Math.round((base + benchBonus) * ratio)));
    }
  }

  const safeLimit = Math.max(60, roundLimitSec);
  const clampedSec = Math.max(0, Math.min(safeLimit, solveSec));
  const speed = ratio > 0 ? Math.round((1 - clampedSec / safeLimit) * 200 * ratio) : 0;

  let qualityBase = 100;
  if (!isAptitudeOnly) {
    if (codeLength < 15) qualityBase -= 25;
    else if (codeLength > 1800) qualityBase -= 10;
  }
  const penalty = wrongSubs * 8 + hintsUsed * 6;
  const quality = Math.max(0, Math.min(100, qualityBase - penalty));

  return {
    total: correctness + efficiency + speed + quality,
    correctness,
    efficiency,
    speed,
    quality,
    penalty,
    bigO: isAptitudeOnly ? `${Math.round(aptitudeAvgSec)}s/q` : bigOLabel,
    passed,
    totalTests: total,
    solveSec: Math.round(clampedSec),
    wrongSubs,
    hintsUsed,
  };
}

/**
 * Generates deterministic simulated rival bots (honestly marked isBot: true).
 */
export function buildSimulatedBots({ mode, difficulty, durationMin, questionCount, totalTests, seed = 42 }) {
  const diffScale = difficulty === "Hard" ? 1.28 : difficulty === "Medium" ? 1.0 : 0.78;
  const limitSec = durationMin * 60;
  const templates = [
    {
      name: "Aarav (Bot)",
      skill: 0.92,
      speedFactor: 0.34,
      bigO: mode === "aptitude" ? "42s/q" : "O(n)",
      complexityScore: 200,
      wrongBase: 0,
      hints: 0,
      approach: "Single-pass hash map / direct formula approach.",
      edgeMissed: "None — handled negative values and ties.",
      codeSnippet: "# Simulated bot reference summary\n# Used dict/HashMap for O(1) lookup\n# Time: O(n), Space: O(n)",
    },
    {
      name: "Meera (Bot)",
      skill: 0.80,
      speedFactor: 0.48,
      bigO: mode === "aptitude" ? "58s/q" : "O(n log n)",
      complexityScore: 165,
      wrongBase: 1,
      hints: 1,
      approach: "Sort-based / structured step-by-step elimination.",
      edgeMissed: "1 wrong attempt on duplicate/boundary edge case.",
      codeSnippet: "# Simulated bot reference summary\n# Sorted copy or nested check before finalizing edge cases.",
    },
    {
      name: "Rohan (Bot)",
      skill: 0.64,
      speedFactor: 0.66,
      bigO: mode === "aptitude" ? "74s/q" : "O(n²)",
      complexityScore: 110,
      wrongBase: 2,
      hints: 1,
      approach: "Brute-force baseline loops; missed optimization step.",
      edgeMissed: "Timed pressure caused missed hidden edge test.",
      codeSnippet: "# Simulated bot reference summary\n# Brute-force baseline O(n^2) loops; consider hashing or sliding window.",
    },
  ];

  return templates.map((bot, idx) => {
    const jitter = ((seed + idx * 17) % 11) / 100;
    const total = Math.max(1, totalTests);
    const rawPassed = Math.round(total * Math.max(0.4, Math.min(1, bot.skill - (diffScale - 1) * 0.25 + (jitter - 0.05))));
    const passed = Math.max(1, Math.min(total, rawPassed));
    const solveSec = Math.round(Math.min(limitSec * 0.92, limitSec * bot.speedFactor * diffScale));
    const avgAptSec = mode === "aptitude" ? Math.round(Math.max(25, solveSec / Math.max(1, questionCount))) : 45;
    const score = computeArenaCompositeScore({
      passed,
      total,
      bigOLabel: bot.bigO,
      complexityScore: bot.complexityScore,
      solveSec,
      roundLimitSec: limitSec,
      wrongSubs: bot.wrongBase,
      hintsUsed: bot.hints,
      runtimeMs: idx === 0 ? 18 : idx === 1 ? 45 : 140,
      codeLength: 260,
      isAptitudeOnly: mode === "aptitude",
      aptitudeAvgSec: avgAptSec,
    });
    return {
      id: `bot-${idx + 1}`,
      name: bot.name,
      isBot: true,
      language: mode === "aptitude" ? "Aptitude" : "Python 3 (Simulated)",
      score,
      approach: bot.approach,
      edgeMissed: passed === total ? "None" : bot.edgeMissed,
      code: bot.codeSnippet,
    };
  });
}

export function sortLeaderboard(entries, sortBy = "total") {
  const copy = [...entries];
  const val = (e) => {
    const s = e.score || {};
    if (sortBy === "correctness") return s.correctness ?? 0;
    if (sortBy === "efficiency") return s.efficiency ?? 0;
    if (sortBy === "speed") return s.solveSec ?? 99999; // ascending!
    if (sortBy === "quality") return s.quality ?? 0;
    return s.total ?? 0;
  };
  copy.sort((a, b) => {
    if (sortBy === "speed") return val(a) - val(b);
    const diff = val(b) - val(a);
    if (diff !== 0) return diff;
    return (a.score?.solveSec ?? 99999) - (b.score?.solveSec ?? 99999);
  });
  return copy;
}

/**
 * Modular Online Room Adapter (Optional Plug-in).
 * Never fakes network sync or remote Java compilation.
 */
export function createOnlineRoomAdapter(cfg = {}) {
  const provider = cfg.provider || "none"; // "none" | "firebase" | "supabase"
  const endpoint = String(cfg.endpoint || "").trim();
  const judge0Url = String(cfg.judge0Url || "").trim();
  const configured = provider !== "none" && /^https:\/\//.test(endpoint);
  const judge0Ready = /^https:\/\//.test(judge0Url);

  return {
    provider,
    configured,
    judge0Ready,
    statusLabel: configured
      ? `Endpoint set (${provider}) — requires live CORS auth`
      : "Offline mode (optional plug-in not configured)",
    async connectRoom(roomCode) {
      if (!configured) {
        return { ok: false, error: "No HTTPS backend URL configured. See ARENA_BACKEND_SETUP.md to connect Firebase or Supabase." };
      }
      return { ok: false, error: `Stub ready for ${provider} room ${roomCode}. Wire your SDK credentials per ARENA_BACKEND_SETUP.md.` };
    },
    async executeRemote(lang, _code, _stdin) {
      if (!judge0Ready) {
        return { ok: false, error: `No Judge0 HTTPS endpoint configured for live ${lang} compilation. See ARENA_BACKEND_SETUP.md.` };
      }
      return { ok: false, error: `Judge0 plug-in configured at ${judge0Url} — enable direct fetch from your hosted proxy with API key.` };
    },
  };
}
