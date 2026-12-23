/* Isolated offline JavaScript runner using <iframe sandbox="allow-scripts"> with strict CSP.
 * Zero access to parent DOM, localStorage, cookies, fetch, or external network.
 * Enforces a hard timeout (default 1500ms) by removing the iframe so infinite loops stop cleanly.
 * Exposes competitive-programming stdin/stdout helpers matching Python 3 Skulpt:
 *   input() / readline() -> next stdin line
 *   readAll() / INPUT    -> complete stdin string
 *   print(...) / console.log(...) -> space-joined output + "\n"
 */

export function runJsSandbox(code, inputStr = "", timeoutMs = 1500) {
  const start = performance.now();
  return new Promise((resolve) => {
    const iframe = document.createElement("iframe");
    iframe.setAttribute("sandbox", "allow-scripts");
    iframe.style.display = "none";

    let settled = false;
    const token = `leo-js-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    const cleanup = () => {
      window.removeEventListener("message", onMessage);
      window.clearTimeout(timer);
      iframe.remove();
    };

    const finish = (payload) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve({ ...payload, ms: Math.max(1, Math.round(performance.now() - start)) });
    };

    const onMessage = (ev) => {
      if (ev.source !== iframe.contentWindow) return;
      if (!ev.data || ev.data.token !== token) return;
      finish(ev.data.payload);
    };

    const timer = window.setTimeout(() => {
      finish({
        ok: false,
        stdout: "",
        errorType: "TimeLimitError",
        error: `Execution stopped after ${timeoutMs}ms (possible infinite loop).`,
      });
    }, timeoutMs);

    window.addEventListener("message", onMessage);

    // Serialize user code & stdin safely as JSON inside the isolated script tag.
    const payloadJson = JSON.stringify({
      token,
      code: String(code ?? ""),
      input: String(inputStr ?? "").replace(/\r\n/g, "\n"),
    }).replace(/</g, "\\u003c");

    const srcdoc = `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval';"></head><body><script>
(function(){
  const cfg = ${payloadJson};
  const out = [];
  const lines = cfg.input.split("\\n");
  let cursor = 0;
  const INPUT = cfg.input;
  const readAll = () => INPUT;
  const readline = () => {
    if (cursor >= lines.length) return "";
    return lines[cursor++];
  };
  const input = readline;
  const fmt = (a) => {
    if (typeof a === "string") return a;
    if (a === undefined) return "undefined";
    try { return typeof a === "object" ? JSON.stringify(a) : String(a); } catch { return String(a); }
  };
  const print = (...args) => out.push(args.map(fmt).join(" ") + "\\n");
  const safeConsole = {
    log: print,
    warn: print,
    error: print,
    info: print,
  };
  try {
    const fn = new Function("input", "readline", "readAll", "INPUT", "print", "console", '"use strict";\\n' + cfg.code);
    const ret = fn(input, readline, readAll, INPUT, print, safeConsole);
    if (out.length === 0 && ret !== undefined) {
      out.push(fmt(ret) + "\\n");
    }
    parent.postMessage({ token: cfg.token, payload: { ok: true, stdout: out.join(""), errorType: null, error: null } }, "*");
  } catch (err) {
    const name = err && err.name ? String(err.name) : "Error";
    const msg = err && err.message ? String(err.message) : String(err);
    const isCsp = /EvalError|unsafe-eval|Content Security Policy/i.test(name + " " + msg);
    parent.postMessage({
      token: cfg.token,
      payload: {
        ok: false,
        stdout: out.join(""),
        errorType: isCsp ? "PreviewCSPBlocked" : name,
        error: isCsp
          ? "This is NOT a bug in your JS code. This embedded preview blocks 'unsafe-eval'. Open https://umavajresh.github.io/leo-prep-hub/ or double-click LEO-Prep-Hub.html directly in Chrome/Safari/Edge."
          : msg,
      },
    }, "*");
  }
})();
<\/script></body></html>`;

    iframe.srcdoc = srcdoc;
    document.body.appendChild(iframe);
  });
}

function normalizeJsOut(s) {
  return String(s ?? "")
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t]+$/, ""))
    .join("\n")
    .trim();
}

export async function evaluateJsTestCases(code, testCases, timeoutMs = 1500) {
  const details = [];
  let passed = 0;
  let totalMs = 0;

  for (let i = 0; i < testCases.length; i++) {
    const tc = testCases[i];
    const run = await runJsSandbox(code, tc.input, timeoutMs);
    totalMs += run.ms;
    const actual = normalizeJsOut(run.stdout);
    const expected = normalizeJsOut(tc.expected);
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
