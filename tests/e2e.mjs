import { createRequire } from "node:module";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { fileURLToPath } from "node:url";

const req = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pwMod = process.env.PLAYWRIGHT_MODULE || "@playwright/test";
const { chromium } = req(pwMod);

const htmlPath = process.argv[2] || path.join(root, "index.html");
const shotDir = process.argv[3] || "";
const samplePack = path.join(root, "scripts", "sample_quarterly_pack_2027_q1.json");

if (shotDir) mkdirSync(shotDir, { recursive: true });

const badPackPath = "/tmp/leo-bad-pack-test.json";
writeFileSync(
  badPackPath,
  JSON.stringify({
    schema: "leo-quarterly-pack-v2",
    version: "2027-Q2",
    codingProblems: [
      {
        id: "broken-prob",
        title: "Missing Explanation",
        constraints: ["1 <= N <= 5"],
        examples: [
          { input: "1", output: "1", explanation: "" },
          { input: "2", output: "2", explanation: "ok" },
        ],
        edgeCases: ["single"],
        testCases: [
          { input: "1", expected: "1", hidden: false },
          { input: "2", expected: "2", hidden: false },
        ],
      },
    ],
  }),
  "utf8",
);

const macChrome = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const browser = await chromium.launch(existsSync(macChrome) ? { executablePath: macChrome, headless: true } : { headless: true });

const pass = (msg) => console.log("PASS:", msg);

async function snap(p, name, fullPage = true) {
  if (shotDir) {
    await p.evaluate(() => { window.scrollTo(0, 0); document.getElementById("leo-toast")?.remove(); });
    await p.waitForTimeout(180);
    await p.screenshot({ path: path.join(shotDir, name), fullPage });
  }
}

try {
  const ctx = await browser.newContext({ viewport: { width: 1360, height: 860 }, acceptDownloads: true });
  const p = await ctx.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });

  await p.goto(`file://${htmlPath}`, { waitUntil: "domcontentloaded" });
  await p.getByRole("heading", { name: /Hi, LEARNER/ }).waitFor();

  // 1. Original Sakura Morning palette + left-side maple canvas + Year-25 Goal artwork
  const sakuraVisuals = await p.evaluate(() => {
    const img = document.querySelector(".goal-anchor img");
    const cv = document.querySelector(".maple-anchor canvas");
    return {
      theme: document.documentElement.dataset.theme,
      bg: getComputedStyle(document.body).backgroundColor,
      accent: getComputedStyle(document.documentElement).getPropertyValue("--accent-primary").trim(),
      mapleW: cv?.getBoundingClientRect().width || 0,
      goalLoaded: Boolean(img && img.complete && img.naturalWidth >= 600),
      goalSrcPrefix: img?.src?.slice(0, 80) || "",
      goalLen: img?.src?.length || 0,
    };
  });
  assert.equal(sakuraVisuals.theme, "sakura");
  assert.equal(sakuraVisuals.bg, "rgb(255, 248, 243)");
  assert.equal(sakuraVisuals.accent, "#A83257");
  assert.ok(sakuraVisuals.mapleW > 180, "Maple tree canvas missing on left sidebar");
  assert.ok(sakuraVisuals.goalLoaded, "Goal-25 Sakura artwork failed to load");
  await snap(p, "hub-overview-sakura-1360.png", true);
  pass("Sakura Morning palette + left-side maple artwork + Year-25 Goal visual verified");

  // 2. Preferences -> Photo screen check
  await p.getByRole("button", { name: "Open local profile" }).click();
  await p.getByRole("heading", { name: "Preferences & Photo" }).waitFor();
  await p.getByText("Upload Custom Photo").waitFor();
  await snap(p, "hub-prefs-1360.png", true);
  await p.getByRole("button", { name: "Back to Hub" }).click();
  pass("Preferences -> Photo upload control present and accessible");

  // 3. To-Do list add -> complete -> reload persists
  await p.locator("#todo-input").fill("Finish GATE CS mock");
  await p.getByRole("button", { name: "+ Add Task" }).click();
  await p.getByText("1 of 1 tasks completed").waitFor().catch(async () => {
    await p.getByRole("button", { name: "Mark complete" }).click();
  });
  await p.getByText("1 of 1 tasks completed (100%)").waitFor();
  await p.reload({ waitUntil: "domcontentloaded" });
  await p.getByText("1 of 1 tasks completed (100%)").waitFor();
  pass("To-do list add/complete/progress bar persists across reload");

  // 4. Invalid quarterly v2 pack rejected & valid pack imported
  await p.locator("#pack-import-input").setInputFiles(badPackPath);
  await p.getByText(/Pack validation failed/).waitFor();
  await p.locator("#pack-import-input").setInputFiles(samplePack);
  await p.getByText("Dry-Run Preview: Update Pack 2027-Q1").waitFor();
  await p.getByRole("button", { name: "Apply Update Pack" }).click();
  await p.getByText("Pack 2027-Q1").waitFor();
  pass("Quarterly v2 pack validation & non-destructive import verified");

  // 5. Coding Studio: Smart Auto-Indent after `if x > 0:`, Tab, Shift+Tab, Multi-line, and focus safety
  await p.getByRole("button", { name: "Coding", exact: true }).click();
  await p.getByRole("heading", { name: "Pair Sum Indices" }).waitFor();
  const editor = p.locator("#code-editor");
  await editor.fill("if x > 0:");
  await editor.click();
  await editor.press("End");
  await editor.press("Enter");
  assert.equal(await editor.inputValue(), "if x > 0:\n    ");
  assert.equal(await p.evaluate(() => document.activeElement?.id), "code-editor");

  await editor.press("Tab");
  assert.equal(await editor.inputValue(), "if x > 0:\n        ");
  assert.equal(await p.evaluate(() => document.activeElement?.id), "code-editor");

  await editor.press("Shift+Tab");
  assert.equal(await editor.inputValue(), "if x > 0:\n    ");
  assert.equal(await p.evaluate(() => document.activeElement?.id), "code-editor");

  await editor.type("for i in range(3):");
  await editor.press("Enter");
  assert.equal(await editor.inputValue(), "if x > 0:\n    for i in range(3):\n        ");

  // Multi-line Tab / Shift+Tab block selection
  await editor.fill("a = 1\nb = 2");
  await editor.evaluate((el) => { el.focus(); el.setSelectionRange(0, el.value.length); });
  await editor.press("Tab");
  assert.equal(await editor.inputValue(), "    a = 1\n    b = 2");
  await editor.press("Shift+Tab");
  assert.equal(await editor.inputValue(), "a = 1\nb = 2");
  pass("Smart Enter auto-indent (4/8 spaces), Tab, Shift+Tab & focus retention verified");

  // 6. 5-Language Dropdown: separate localStorage drafts + honest runtime badges + live Python & JS!
  const langSel = p.locator("#code-lang-select");
  const badge = p.locator('[data-testid="coding-runtime-badge"]');
  const runBtn = p.getByRole("button", { name: "▶ Run code" });
  const subBtn = p.getByRole("button", { name: "Submit solution" });

  // Python draft + Skulpt 5/5
  await badge.filter({ hasText: "Live · Skulpt 1.2.0" }).waitFor();
  const pyTwoSum = `nums = list(map(int, input().split()))
target = int(input().strip())
seen = {}
for i, x in enumerate(nums):
    need = target - x
    if need in seen:
        print(seen[need], i)
        break
    seen[x] = i
`;
  await editor.fill(pyTwoSum);
  await p.getByRole("button", { name: "Load into Custom Input" }).first().click();
  assert.equal(await p.locator("#custom-stdin").inputValue(), "2 7 11 15\n9");
  await runBtn.click();
  await p.locator(".card .code-pre").filter({ hasText: /^0 1$/ }).first().waitFor({ timeout: 5000 });
  await subBtn.click();
  await p.getByText("5 / 5 Passed").waitFor({ timeout: 8000 });
  // Interview Approach Mode toggle (Brute Force -> Optimal)
  await p.getByText("Interview Approach (Brute Force → Optimal)").waitFor();
  await p.getByRole("button", { name: "Brute Force", exact: true }).click();
  await p.getByText("O(n²)").first().waitFor();
  await p.getByRole("button", { name: "Optimal", exact: true }).click();
  await p.getByText(/trading O\(n\) space for a hash map/i).waitFor();
  await snap(p, "hub-coding-approach-1360.png", true);
  pass("Python 3 (Skulpt) live execution passed 5 / 5 tests offline + Interview Approach toggle verified");

  // JavaScript draft + Sandboxed JS infinite loop kill + 5/5 live execution!
  await langSel.selectOption("javascript");
  await badge.filter({ hasText: "Live · Sandboxed JS" }).waitFor();
  assert.equal(await runBtn.isDisabled(), false);
  await editor.fill("while(true){}");
  await runBtn.click();
  await p.getByText(/TimeLimitError/).first().waitFor({ timeout: 5000 });

  const jsTwoSum = `const nums = input().trim().split(/\\s+/).map(Number);
const target = Number(input().trim());
const seen = new Map();
for (let i = 0; i < nums.length; i++) {
    const need = target - nums[i];
    if (seen.has(need)) {
        console.log(seen.get(need), i);
        break;
    }
    seen.set(nums[i], i);
}
`;
  await editor.fill(jsTwoSum);
  await subBtn.click();
  await p.getByText("5 / 5 Passed").waitFor({ timeout: 8000 });
  await snap(p, "hub-coding-js-1360.png", true);
  pass("JavaScript sandboxed iframe runner kills infinite loop & passes 5 / 5 tests");

  // Java / C / C++ Draft & Syntax Mode (honest disabled execution + unique saved drafts!)
  await langSel.selectOption("java");
  await badge.filter({ hasText: "Draft & Syntax Mode" }).waitFor();
  assert.equal(await runBtn.isDisabled(), true);
  assert.equal(await subBtn.isDisabled(), true);
  await editor.fill("// MY_JAVA_DRAFT_123\nclass Main {}");

  await langSel.selectOption("c");
  await badge.filter({ hasText: "Draft & Syntax Mode" }).waitFor();
  assert.equal(await runBtn.isDisabled(), true);
  await editor.fill("/* MY_C_DRAFT_456 */\nint main(void) { return 0; }");

  await langSel.selectOption("cpp");
  await badge.filter({ hasText: "Draft & Syntax Mode" }).waitFor();
  assert.equal(await runBtn.isDisabled(), true);
  await editor.fill("// MY_CPP_DRAFT_789\nint main() { return 0; }");
  await snap(p, "hub-coding-cpp-1360.png", true);

  // Reload and verify ALL 5 drafts persisted independently!
  await p.reload({ waitUntil: "domcontentloaded" });
  await p.getByRole("button", { name: "Coding", exact: true }).click();
  assert.ok((await editor.inputValue()).includes("MY_CPP_DRAFT_789"));
  await langSel.selectOption("c");
  assert.ok((await editor.inputValue()).includes("MY_C_DRAFT_456"));
  await langSel.selectOption("java");
  assert.ok((await editor.inputValue()).includes("MY_JAVA_DRAFT_123"));
  await langSel.selectOption("javascript");
  assert.ok((await editor.inputValue()).includes("new Map()"));
  await langSel.selectOption("python");
  assert.ok((await editor.inputValue()).includes("seen = {}"));
  pass("All 5 language drafts persist separately in localStorage with honest runtime badges");

  // 7. Daily Streak mini-coding box: 5-language dropdown + Enter auto-indent + live Python 3 pass
  await p.getByRole("button", { name: "Daily Streak", exact: true }).click();
  await p.getByRole("heading", { name: /Daily Streak & Mixed Challenge/ }).waitFor();
  const isVowels = (await p.getByRole("heading", { name: "Count Vowels in String" }).count()) > 0;
  const dailyId = isVowels ? "d-code-1" : "d-code-2";
  const dailyEditor = p.locator(`#daily-code-${dailyId}`);
  const dailyLangSel = p.locator(`#daily-lang-${dailyId}`);
  await dailyLangSel.selectOption("cpp");
  assert.ok((await dailyEditor.inputValue()).includes("#include"));
  await dailyLangSel.selectOption("python");
  await dailyEditor.fill("if True:");
  await dailyEditor.click();
  await dailyEditor.press("End");
  await dailyEditor.press("Enter");
  assert.equal(await dailyEditor.inputValue(), "if True:\n    ");

  const dailyCode = isVowels
    ? 's = input().lower()\nprint(sum(1 for ch in s if ch in "aeiou"))'
    : 'nums = list(map(int, input().split()))\nprint(sum(x for x in nums if x % 2 == 0))';
  await dailyEditor.fill(dailyCode);
  await p.locator(`button[data-action="daily-run-code"][data-qid="${dailyId}"]`).click();
  await p.getByText(/3 \/ 3 Python 3 tests passed/).first().waitFor({ timeout: 8000 });
  // Submit a wrong MCQ answer so Mistake Notebook auto-captures it!
  await p.locator('button[data-action="daily-pick"]').first().click();
  await p.locator('button[data-action="daily-check"]').first().click();
  await snap(p, "hub-streak-1360.png", true);
  pass(`Daily Streak mini-coding (${dailyId}) has 5-language selector, auto-indent, and passes 3 / 3 Skulpt tests`);

  // 7b. Slide-out Shortcut & Formula Cheat-Sheets Drawer
  await p.getByRole("button", { name: "Open Cheat Sheets drawer" }).click();
  await p.getByRole("heading", { name: "Cheat Sheets & Shortcuts" }).waitFor();
  await p.getByRole("button", { name: "Big-O", exact: true }).click();
  await p.locator("#cheat-search").fill("Kadane");
  await p.getByText(/Graph \/ DP Baselines/).waitFor();
  await snap(p, "hub-cheats-drawer-1360.png", false);
  await p.keyboard.press("Escape");
  assert.equal(await p.getByRole("heading", { name: "Cheat Sheets & Shortcuts" }).count(), 0);
  pass("Slide-out Cheat-Sheets drawer opens, filters formulas, and closes with Escape");

  // 7c. Multiplayer Friends Arena (Coding Duel Python 3 & Java only + Leaderboard + Breakdown!)
  await p.getByRole("button", { name: "Arena", exact: true }).click();
  await p.getByRole("heading", { name: "Multiplayer Friends Arena" }).waitFor();
  const roomCode = (await p.locator('[data-testid="arena-room-code"]').textContent()).trim();
  assert.match(roomCode, /^LEO-[A-Z0-9]{4}$/);
  // Test pasting full "about:srcdoc#arena=LEO-4659|duel|15|Easy|2" into Join input!
  await p.locator("#arena-join-input").fill("about:srcdoc#arena=LEO-4659|duel|15|Easy|2");
  await p.getByRole("button", { name: "Join", exact: true }).click();
  assert.equal((await p.locator('[data-testid="arena-room-code"]').textContent()).trim(), "LEO-4659");
  await p.getByRole("button", { name: "Configure Firebase / Judge0" }).click();
  await p.getByText("Not connected").waitFor();
  await snap(p, "hub-arena-lobby-1360.png", true);
  await p.getByRole("button", { name: "Start Arena Round →" }).click();
  await p.locator("#arena-lang-select").waitFor();
  const arenaLangCount = await p.locator("#arena-lang-select option").count();
  assert.equal(arenaLangCount, 2, "Coding Duel must offer Python 3 & Java only");
  await p.locator("#arena-code-editor").fill(pyTwoSum);
  await p.getByRole("button", { name: "Submit & View Leaderboard" }).click();
  await p.getByRole("heading", { name: "Post-Match Arena Leaderboard" }).waitFor({ timeout: 8000 });
  await p.getByText(/Post-Match Breakdown:/).waitFor();
  await p.getByText("Aarav (Bot)").first().waitFor();
  await p.getByRole("button", { name: "Speed (20%)" }).click();
  await snap(p, "hub-arena-results-1360.png", true);
  pass("Friends Arena room code, Python 3/Java duel, weighted leaderboard & bot breakdown verified");

  // 7d. Progress tab: Placement OS Readiness Score + Mistake Notebook + Drill!
  await p.getByRole("button", { name: "Progress", exact: true }).click();
  await p.getByRole("heading", { name: "Placement Readiness Score by Company" }).waitFor();
  await p.getByRole("heading", { name: "Weak-Topic Mistake Notebook" }).waitFor();
  await snap(p, "hub-progress-os-1360.png", true);
  if ((await p.getByRole("button", { name: "Drill My Weakest Topics" }).first().isEnabled())) {
    await p.getByRole("button", { name: "Drill My Weakest Topics" }).first().click();
    await p.getByRole("button", { name: "Reveal Answer & Takeaway" }).click();
    await p.getByRole("button", { name: "Got It (Advance Interval)" }).click();
    pass("Weak-Topic Mistake Notebook drill & spaced-repetition advancement verified");
  }

  // 8. Battle Mode check: Goal-25 artwork swaps cleanly to Battle dusk edition!
  await p.getByRole("button", { name: /Switch theme/ }).click(); // -> battle
  await p.getByRole("button", { name: "Overview", exact: true }).click();
  const battleVisuals = await p.evaluate(() => {
    const img = document.querySelector(".goal-anchor img");
    return {
      theme: document.documentElement.dataset.theme,
      bg: getComputedStyle(document.body).backgroundColor,
      goalLoaded: Boolean(img && img.complete && img.naturalWidth >= 600),
      goalLen: img?.src?.length || 0,
    };
  });
  assert.equal(battleVisuals.theme, "battle");
  assert.equal(battleVisuals.bg, "rgb(11, 11, 15)");
  assert.ok(battleVisuals.goalLoaded, "Goal-25 Battle artwork failed to load");
  assert.notEqual(battleVisuals.goalLen, sakuraVisuals.goalLen, "Expected distinct Battle edition Goal-25 image");
  await snap(p, "hub-overview-battle-1360.png", true);
  pass("Battle Mode swaps to matching crimson-ember Goal-25 artwork cleanly");

  // 9. Mobile 390px responsiveness in Battle + Sakura
  await p.setViewportSize({ width: 390, height: 844 });
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), "Overflow at 390px Battle");
  await snap(p, "hub-mobile-battle-390.png", false);
  await p.getByRole("button", { name: "Arena", exact: true }).click();
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), "Overflow at 390px Arena");
  await snap(p, "hub-mobile-arena-390.png", false);
  await p.getByRole("button", { name: "Overview", exact: true }).click();
  await p.getByRole("button", { name: /Switch theme/ }).click(); // -> midnight
  await p.getByRole("button", { name: /Switch theme/ }).click(); // -> sakura
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), "Overflow at 390px Sakura");
  await snap(p, "hub-mobile-390.png", false);
  pass("390px mobile responsiveness verified in Battle, Arena, and Sakura themes");

  // 10. Real CBT Exam Console check (Accenture 3-Round + Live In-Exam Coding + GATE CS Palette/Calc + 1050px single-row header!)
  await p.setViewportSize({ width: 1050, height: 760 });
  await p.getByRole("button", { name: "Practice", exact: true }).click();
  const topbarH = await p.evaluate(() => document.querySelector(".topbar")?.getBoundingClientRect().height || 999);
  assert.ok(topbarH <= 76, `Header wrapped onto 2 rows at 1050px (height=${topbarH})`);
  await snap(p, "hub-laptop-1050-header.png", false);

  await p.setViewportSize({ width: 1360, height: 860 });
  await p.getByRole("button", { name: "Start Assessment" }).first().click();
  await p.getByText("Official Pattern Blueprint").waitFor();
  assert.equal(await p.locator("#start-assess-btn").isDisabled(), true);
  await p.locator("#gate-ack-box").check();
  assert.equal(await p.locator("#start-assess-btn").isDisabled(), false);
  await p.locator("#start-assess-btn").click();
  await p.getByRole("heading", { name: "Round 3 · Live Coding Assessment" }).waitFor();
  await snap(p, "hub-exam-accenture-sections-1360.png", true);

  // Live coding inside Round 3 of Accenture exam!
  await p.getByRole("button", { name: "Start Section" }).nth(2).click();
  await p.locator("#exam-code-editor").fill('s = input().strip()\nt = input().strip()\nprint("YES" if sorted(s) == sorted(t) else "NO")');
  await p.getByRole("button", { name: "Evaluate & Save Answer" }).click();
  await p.getByText(/4 \/ 4 tests passed/).first().waitFor({ timeout: 8000 });
  await snap(p, "hub-exam-live-coding-1360.png", true);

  // GATE CS CBT Console + NTA Palette + Virtual Calculator + Question Paper
  await p.getByRole("button", { name: "Practice", exact: true }).click();
  await p.getByRole("button", { name: "GATE CS", exact: true }).click();
  await p.getByRole("button", { name: "Start Assessment" }).first().click();
  await p.locator("#gate-ack-box").check();
  await p.locator("#start-assess-btn").click();
  await p.getByRole("button", { name: "Start Section" }).first().click();
  await p.getByRole("button", { name: "Calculator", exact: true }).click();
  for (const k of ["1", "2", "*", "5", "+", "4", "="]) {
    await p.locator(`.calc-btn[data-key="${k}"]`).click();
  }
  assert.equal((await p.locator("#calc-display").textContent()).trim(), "64");
  await p.locator(".option-btn").first().click();
  await p.getByRole("button", { name: "Save & Next →" }).click();
  await p.getByText("Answered (1)").waitFor();
  await snap(p, "hub-exam-gate-cbt-1360.png", true);
  pass("Full CBT Exam Console (Accenture 3-round + Live Coding 4/4, GATE Calc 64 + NTA Palette, 1050px single-row header) verified");

  assert.deepEqual(errors, []);
  console.log("\nALL E2E CHECKS PASSED with 0 errors!");
  await ctx.close();
} finally {
  await browser.close();
}
