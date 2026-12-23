/* Real in-browser Python 3 execution via MIT-licensed Skulpt 1.2.0 (bundled offline!).
 * Supports stdin (input(), sys.stdin.read()), print(), lists/dicts/sets/tuples/f-strings,
 * Python 3 division (/ vs //), math, collections, etc.
 * Enforces Sk.execLimit = 1800ms to terminate infinite loops cleanly.
 */

export function isSkulptReady() {
  return typeof window !== "undefined" && typeof window.Sk !== "undefined" && typeof window.Sk.importMainWithBody === "function";
}

export function isCspEvalError(errOrStr) {
  const raw = errOrStr && errOrStr.toString ? errOrStr.toString() : String(errOrStr || "");
  return /EvalError|unsafe-eval|Content Security Policy/i.test(raw);
}

function formatSkError(err, lineOffset = 0) {
  const rawOriginal = err && err.toString ? err.toString() : String(err || "Unknown Python error");
  if (isCspEvalError(rawOriginal)) {
    return {
      errorType: "PreviewCSPBlocked",
      error:
        "This is NOT a bug in your Python code. Your embedded preview pane blocks 'unsafe-eval' (required by Skulpt 1.2.0). Open https://umavajresh.github.io/leo-prep-hub/ or double-click LEO-Prep-Hub.html directly in Chrome/Safari/Edge to run all tests live.",
    };
  }
  const raw = lineOffset > 0
    ? rawOriginal.replace(/\bon line (\d+)\b/gi, (_, num) => {
        const adj = Math.max(1, Number(num) - lineOffset);
        return `on line ${adj}`;
      })
    : rawOriginal;
  if (/TimeLimitError/i.test(raw)) {
    return { errorType: "TimeLimitError", error: "Execution stopped after 1800ms (possible infinite loop)." };
  }
  const colonIdx = raw.indexOf(":");
  if (colonIdx > 0 && colonIdx < 32) {
    return { errorType: raw.slice(0, colonIdx).trim(), error: raw.slice(colonIdx + 1).trim() };
  }
  return { errorType: "PythonError", error: raw };
}

/**
 * Runs Python 3 source code using Skulpt with exact stdin string preservation.
 * Note: sys.stdin.read() and input() both draw from inputStr.
 */
export async function runPythonSkulpt(code, inputStr = "", execLimitMs = 1800) {
  const start = performance.now();
  if (!isSkulptReady()) {
    return {
      ok: false,
      errorType: "RuntimeUnavailable",
      error: "Skulpt Python 3 runtime did not load. Rebuild using node build.mjs.",
      stdout: "",
      ms: 0,
    };
  }

  const Sk = window.Sk;
  const stdoutChunks = [];
  const normalizedInput = String(inputStr ?? "").replace(/\r\n/g, "\n");
  const lines = normalizedInput.split("\n");
  let lineCursor = 0;

  Sk.configure({
    output: (text) => stdoutChunks.push(text),
    read: (filename) => {
      if (Sk.builtinFiles && Sk.builtinFiles.files && Sk.builtinFiles.files[filename] !== undefined) {
        return Sk.builtinFiles.files[filename];
      }
      throw new Error(`Module not available offline in Skulpt: "${filename}"`);
    },
    inputfun: () => {
      if (lineCursor >= lines.length) {
        throw new Sk.builtin.EOFError("EOF when reading a line");
      }
      const next = lines[lineCursor];
      lineCursor += 1;
      return next;
    },
    inputfunTakesPrompt: false,
    __future__: Sk.python3,
    execLimit: execLimitMs,
    killableWhile: true,
    killableFor: true,
  });

  // Expose exact stdin buffer for scripts using sys.stdin.read() cleanly
  const safeStdinLiteral = JSON.stringify(normalizedInput);
  const prelude =
    `import sys as _leo_sys\n` +
    `class _LeoStdin:\n` +
    `    def __init__(self, data):\n` +
    `        self._data = data\n` +
    `        self._pos = 0\n` +
    `    def read(self, n=-1):\n` +
    `        if n is None or n < 0:\n` +
    `            out = self._data[self._pos:]\n` +
    `            self._pos = len(self._data)\n` +
    `            return out\n` +
    `        out = self._data[self._pos:self._pos+n]\n` +
    `        self._pos += n\n` +
    `        return out\n` +
    `    def readline(self):\n` +
    `        if self._pos >= len(self._data): return ""\n` +
    `        idx = self._data.find("\\n", self._pos)\n` +
    `        if idx == -1:\n` +
    `            out = self._data[self._pos:]\n` +
    `            self._pos = len(self._data)\n` +
    `            return out\n` +
    `        out = self._data[self._pos:idx+1]\n` +
    `        self._pos = idx + 1\n` +
    `        return out\n` +
    `    def readlines(self):\n` +
    `        rest = self.read()\n` +
    `        return rest.splitlines(True)\n` +
    `_leo_sys.stdin = _LeoStdin(${safeStdinLiteral})\n`;

  const preludeLineOffset = prelude.split("\n").length;
  try {
    await Sk.misceval.asyncToPromise(() =>
      Sk.importMainWithBody("<stdin>", false, prelude + "\n" + String(code || ""), true),
    );
    return {
      ok: true,
      stdout: stdoutChunks.join("").replace(/\r\n/g, "\n"),
      errorType: null,
      error: null,
      ms: Math.max(1, Math.round(performance.now() - start)),
    };
  } catch (err) {
    const info = formatSkError(err, preludeLineOffset);
    return {
      ok: false,
      stdout: stdoutChunks.join("").replace(/\r\n/g, "\n"),
      errorType: info.errorType,
      error: info.error,
      ms: Math.max(1, Math.round(performance.now() - start)),
    };
  }
}

function normalizeOut(s) {
  return String(s ?? "")
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t]+$/, ""))
    .join("\n")
    .trim();
}

export async function evaluatePythonTestCases(code, testCases, execLimitMs = 1800) {
  const details = [];
  let passed = 0;
  let totalMs = 0;

  for (let i = 0; i < testCases.length; i++) {
    const tc = testCases[i];
    const run = await runPythonSkulpt(code, tc.input, execLimitMs);
    totalMs += run.ms;
    const actual = normalizeOut(run.stdout);
    const expected = normalizeOut(tc.expected);
    const ok = run.ok && actual === expected;
    if (ok) passed += 1;
    details.push({
      index: i + 1,
      hidden: Boolean(tc.hidden),
      ok,
      ms: run.ms,
      input: tc.hidden ? "(hidden test)" : tc.input,
      expected: tc.hidden ? "(hidden)" : expected,
      actual: tc.hidden
        ? ok ? "Matched" : run.ok ? "Mismatch" : run.errorType
        : run.ok ? actual : `${run.errorType}: ${run.error}`,
      error: run.ok ? null : `${run.errorType}: ${run.error}`,
    });
    if (!run.ok && (run.errorType === "SyntaxError" || run.errorType === "PreviewCSPBlocked")) break;
  }

  return {
    allPassed: passed === testCases.length && details.length === testCases.length,
    passed,
    total: testCases.length,
    totalMs,
    details,
  };
}
