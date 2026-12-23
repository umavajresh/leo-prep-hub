/* Pure editor indentation & multi-language metadata utilities (zero DOM requirement for transforms).
 * Supports:
 * - Python 3 auto-indent (+4 spaces) after block headers ending with ":" (ignoring # comments & strings)
 * - Brace-language auto-indent (+4 spaces) after "{" and split-line indent between "{" and "}"
 * - Manual Tab (4 spaces; multi-line block indent) without leaving textarea focus
 * - Manual Shift+Tab (unindent up to 4 spaces or 1 tab across current line or selected block)
 * - Undo/redo-preserving text replacement via document.execCommand("insertText") with safe fallback
 */

export const INDENT_UNIT = "    "; // 4 spaces

export const LANGUAGE_ORDER = ["python", "javascript", "java", "c", "cpp"];

export const LANGUAGE_META = {
  python: {
    id: "python",
    label: "Python 3",
    badge: "Live · Skulpt 1.2.0",
    runnable: true,
    notice: "Read stdin with input() or sys.stdin.read() and output with print(). Runs 100% offline in Skulpt 1.2.0 (1800ms limit).",
    draftOnly: false,
  },
  javascript: {
    id: "javascript",
    label: "JavaScript",
    badge: "Live · Sandboxed JS",
    runnable: true,
    notice: "Read stdin with input() / readAll() and output with console.log() or print(). Runs 100% offline inside a strict sandboxed iframe (1500ms limit).",
    draftOnly: false,
  },
  java: {
    id: "java",
    label: "Java",
    badge: "Draft & Syntax Mode",
    runnable: false,
    notice: "Draft & Syntax Mode only — Java drafts save separately in localStorage with brace auto-indent, but live Java compilation is unavailable offline in a standalone HTML file (no fake output).",
    draftOnly: true,
  },
  c: {
    id: "c",
    label: "C",
    badge: "Draft & Syntax Mode",
    runnable: false,
    notice: "Draft & Syntax Mode only — C drafts save separately in localStorage with brace auto-indent, but live C compilation is unavailable offline in a standalone HTML file (no fake output).",
    draftOnly: true,
  },
  cpp: {
    id: "cpp",
    label: "C++",
    badge: "Draft & Syntax Mode",
    runnable: false,
    notice: "Draft & Syntax Mode only — C++ drafts save separately in localStorage with brace auto-indent, but live C++ compilation is unavailable offline in a standalone HTML file (no fake output).",
    draftOnly: true,
  },
};

export function normalizeLang(lang) {
  return LANGUAGE_ORDER.includes(lang) ? lang : "python";
}

function stripPythonComment(line) {
  let quote = null;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quote) {
      if (ch === "\\" && i + 1 < line.length) {
        i += 1;
      } else if (ch === quote) {
        quote = null;
      }
    } else if (ch === "'" || ch === '"') {
      quote = ch;
    } else if (ch === "#") {
      return line.slice(0, i);
    }
  }
  return line;
}

function stripSlashComment(line) {
  let quote = null;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quote) {
      if (ch === "\\" && i + 1 < line.length) {
        i += 1;
      } else if (ch === quote) {
        quote = null;
      }
    } else if (ch === "'" || ch === '"') {
      quote = ch;
    } else if (ch === "/" && line[i + 1] === "/") {
      return line.slice(0, i);
    }
  }
  return line;
}

function expandLeadingTabs(ws) {
  return ws.replace(/\t/g, INDENT_UNIT);
}

/**
 * Computes replacement edit when pressing Enter inside the editor.
 */
export function computeEnterEdit(value, selStart, selEnd, lang = "python") {
  const src = String(value ?? "");
  const lineStart = src.lastIndexOf("\n", Math.max(0, selStart - 1)) + 1;
  const beforeCursor = src.slice(lineStart, selStart);
  const afterCursorOnLine = src.slice(selEnd, src.indexOf("\n", selEnd) === -1 ? src.length : src.indexOf("\n", selEnd));
  const rawIndent = (beforeCursor.match(/^[ \t]*/) || [""])[0];
  const baseIndent = expandLeadingTabs(rawIndent);
  const norm = normalizeLang(lang);

  if (norm === "python") {
    const codePart = stripPythonComment(beforeCursor).trimEnd();
    const opensBlock = codePart.endsWith(":");
    const nextIndent = opensBlock ? baseIndent + INDENT_UNIT : baseIndent;
    const insert = "\n" + nextIndent;
    return { start: selStart, end: selEnd, replacement: insert, nextStart: selStart + insert.length, nextEnd: selStart + insert.length };
  }

  // Brace languages (JavaScript, Java, C, C++)
  const codePart = stripSlashComment(beforeCursor).trimEnd();
  const opensBrace = codePart.endsWith("{");
  const nextCharIsClose = afterCursorOnLine.trimStart().startsWith("}");
  if (opensBrace && nextCharIsClose) {
    const inner = baseIndent + INDENT_UNIT;
    const insert = "\n" + inner + "\n" + baseIndent;
    const cursorPos = selStart + 1 + inner.length;
    return { start: selStart, end: selEnd, replacement: insert, nextStart: cursorPos, nextEnd: cursorPos };
  }
  const nextIndent = opensBrace ? baseIndent + INDENT_UNIT : baseIndent;
  const insert = "\n" + nextIndent;
  return { start: selStart, end: selEnd, replacement: insert, nextStart: selStart + insert.length, nextEnd: selStart + insert.length };
}

/**
 * Computes replacement edit for Tab (4 spaces) or Shift+Tab (unindent up to 4 spaces).
 */
export function computeTabEdit(value, selStart, selEnd, shiftKey = false) {
  const src = String(value ?? "");

  if (!shiftKey) {
    // Collapsed cursor or single-line selection without newline: insert 4 spaces at selection
    const selected = src.slice(selStart, selEnd);
    if (selStart === selEnd || !selected.includes("\n")) {
      return {
        start: selStart,
        end: selEnd,
        replacement: INDENT_UNIT,
        nextStart: selStart + INDENT_UNIT.length,
        nextEnd: selStart + INDENT_UNIT.length,
      };
    }
    // Multi-line selection: indent every line touched by selection
    const blockStart = src.lastIndexOf("\n", Math.max(0, selStart - 1)) + 1;
    const adjustedEnd = selEnd > selStart && src[selEnd - 1] === "\n" ? selEnd - 1 : selEnd;
    const nextNl = src.indexOf("\n", adjustedEnd);
    const blockEnd = nextNl === -1 ? src.length : nextNl;
    const lines = src.slice(blockStart, blockEnd).split("\n");
    const indented = lines.map((line) => INDENT_UNIT + line).join("\n");
    return {
      start: blockStart,
      end: blockEnd,
      replacement: indented,
      nextStart: selStart + INDENT_UNIT.length,
      nextEnd: selEnd + lines.length * INDENT_UNIT.length,
    };
  }

  // Shift+Tab: unindent current line or all touched lines by up to 4 spaces (or 1 leading tab)
  const blockStart = src.lastIndexOf("\n", Math.max(0, selStart - 1)) + 1;
  const adjustedEnd = selEnd > selStart && src[selEnd - 1] === "\n" ? selEnd - 1 : selEnd;
  const nextNl = src.indexOf("\n", adjustedEnd);
  const blockEnd = nextNl === -1 ? src.length : nextNl;
  const lines = src.slice(blockStart, blockEnd).split("\n");

  let removedFirst = 0;
  let removedTotal = 0;
  const outLines = lines.map((line, i) => {
    let remove = 0;
    if (line.startsWith("\t")) {
      remove = 1;
    } else {
      const sp = (line.match(/^ {1,4}/) || [""])[0];
      remove = sp.length;
    }
    if (i === 0) removedFirst = remove;
    removedTotal += remove;
    return line.slice(remove);
  });

  const nextStart = Math.max(blockStart, selStart - removedFirst);
  const nextEnd = Math.max(nextStart, selEnd - removedTotal);
  return {
    start: blockStart,
    end: blockEnd,
    replacement: outLines.join("\n"),
    nextStart,
    nextEnd,
  };
}

/**
 * Cleans pasted snippets: normalizes CRLF -> LF, expands leading tabs to 4 spaces,
 * and aligns subsequent lines to the cursor's current indent when pasting onto an indented blank line.
 */
export function computePasteEdit(value, selStart, selEnd, pastedText) {
  const src = String(value ?? "");
  const normalized = String(pastedText ?? "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((line) => {
      const m = line.match(/^([ \t]*)(.*)$/);
      return m ? expandLeadingTabs(m[1]) + m[2] : line;
    })
    .join("\n");

  if (!normalized.includes("\n")) {
    return {
      start: selStart,
      end: selEnd,
      replacement: normalized,
      nextStart: selStart + normalized.length,
      nextEnd: selStart + normalized.length,
    };
  }

  const lineStart = src.lastIndexOf("\n", Math.max(0, selStart - 1)) + 1;
  const beforeCursor = src.slice(lineStart, selStart);
  const baseIndent = /^[ \t]+$/.test(beforeCursor) ? expandLeadingTabs(beforeCursor) : "";
  const lines = normalized.split("\n");
  // If cursor sits on an indented blank line and pasted block starts unindented, preserve block indentation relative to cursor
  if (baseIndent && !/^[ ]/.test(lines[0])) {
    const aligned = [lines[0], ...lines.slice(1).map((l) => (l.length ? baseIndent + l : l))].join("\n");
    return {
      start: selStart,
      end: selEnd,
      replacement: aligned,
      nextStart: selStart + aligned.length,
      nextEnd: selStart + aligned.length,
    };
  }
  return {
    start: selStart,
    end: selEnd,
    replacement: normalized,
    nextStart: selStart + normalized.length,
    nextEnd: selStart + normalized.length,
  };
}

/**
 * Applies an edit inside a <textarea> while preserving browser Undo/Redo history (Cmd+Z / Ctrl+Z).
 */
export function applyEditorEdit(el, edit) {
  if (!el || !edit) return;
  el.focus();
  el.setSelectionRange(edit.start, edit.end);
  let ok = false;
  try {
    if (typeof document.execCommand === "function") {
      ok = document.execCommand("insertText", false, edit.replacement);
    }
  } catch {
    ok = false;
  }
  if (!ok) {
    if (typeof el.setRangeText === "function") {
      el.setRangeText(edit.replacement, edit.start, edit.end, "end");
    } else {
      el.value = el.value.slice(0, edit.start) + edit.replacement + el.value.slice(edit.end);
    }
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }
  try {
    el.setSelectionRange(edit.nextStart, edit.nextEnd);
  } catch {}
}
