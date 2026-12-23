# Quarterly Update Workflow (Every 3 Months)

Because a standalone offline `.html` file cannot fetch external web content safely on its own, **LEO** uses a verifiable **Quarterly Update Pack (`leo-quarterly-pack-v2`) JSON workflow** (also backward-compatible with `v1`).

## Recommended Schedule (Every 3 Months)
- **Q1 (January):** Check newly announced hiring drives, TCS/Infosys schedules, and upcoming GATE admit/sample updates.
- **Q2 (April):** Add newly released GATE CS & DA master question papers & final answer key links.
- **Q3 (July):** Refresh TCS NQT, Infosys HackWithInfy, and Accenture campus simulation sets.
- **Q4 (October):** Refresh Amazon / Microsoft OA patterns and core CS fundamentals.

An optional GitHub Actions reminder workflow is included at [`.github/workflows/quarterly-update-reminder.yml`](.github/workflows/quarterly-update-reminder.yml) using cron `0 9 1 1,4,7,10 *`. Inside Antigravity, you can also invoke `/schedule` for a recurring 3-month reminder.

## Step-by-Step: How to Import a Quarterly Pack (Zero Progress Loss)
1. Open **`LEO-Prep-Hub.html`** in your browser.
2. Go to **Overview** or **Progress** and click **Export Backup** first to save a safety snapshot of your current local state.
3. Click **Import Update Pack (JSON)** and select your pack file (you can test right away with `scripts/sample_quarterly_pack_2027_q1.json`, which adds verified 2027 links, a fresh mock check, a daily MCQ, and full-format coding problem **`LEO-09`**).
4. Check the **Dry-Run Preview** modal showing exact counts of new assessments, coding problems, verified links, daily questions, and skipped duplicates.
   - If a pack is invalid (e.g., bad JSON, wrong schema, or a coding problem missing `constraints`, <2 `examples`, missing `explanation`, missing `edgeCases`, or example output mismatched from `testCases`), LEO **rejects** the import and displays a clear inline validation error banner.
5. Click **Apply Update Pack**. Your existing **streak, calendar history, freeze shields, attempt history, to-do list, starred items, theme, private maple photo, and saved code drafts remain 100% untouched**.

## Pack Schema (`leo-quarterly-pack-v2`)
Every item inside `codingProblems` and any item in `dailyItems` with `"type": "coding"` **must** satisfy the full Section 4 coding specification:

```json
{
  "schema": "leo-quarterly-pack-v2",
  "version": "2027-Q1",
  "releasedAt": "2027-03-23",
  "notes": "Summary of verified official links and original practice additions.",
  "resources": [
    {
      "id": "res-example-2027",
      "exam": "GATE CS & DA",
      "title": "Official Portal Title",
      "type": "Official Portal",
      "url": "https://gate2027.iitm.ac.in",
      "notes": "Short transparent description."
    }
  ],
  "assessments": [],
  "codingProblems": [
    {
      "id": "reverse-words",
      "code": "LEO-09",
      "title": "Reverse Words in Sentence",
      "difficulty": "Easy",
      "company": "Accenture",
      "tags": ["Strings", "Accenture"],
      "sourceLabel": "Quarterly original problem",
      "statement": "Problem statement...",
      "inputFormat": "Exact stdin format...",
      "outputFormat": "Exact stdout format...",
      "constraints": ["1 ≤ |s| ≤ 10^4"],
      "examples": [
        { "input": "hello   world", "output": "world hello", "explanation": "Step-by-step dry run..." },
        { "input": "python", "output": "python", "explanation": "Single word remains unchanged." }
      ],
      "hints": ["Hint 1", "Hint 2"],
      "edgeCases": ["Single word", "Extra spaces"],
      "complexity": "O(n) time / O(n) space",
      "testCases": [
        { "input": "hello   world", "expected": "world hello", "hidden": false },
        { "input": "python", "expected": "python", "hidden": false },
        { "input": "  a  b  ", "expected": "b a", "hidden": true }
      ],
      "starters": {
        "python": "s = input()\n# TODO\n",
        "java": "// Draft\nclass Main {}\n"
      }
    }
  ],
  "dailyItems": []
}
```

## Validation Rules Enforced Before Import
- File must be valid JSON matching schema `leo-quarterly-pack-v2` (or legacy `v1`).
- `version` must match `YYYY-Q1`..`YYYY-Q4`.
- All resource URLs must start with `https://` (`http://` links are skipped).
- Every coding problem / daily Python prompt must include:
  - Non-empty `constraints` array
  - At least **2** `examples`, each with `input`, `output`, and non-empty `explanation`
  - Non-empty `edgeCases` array
  - At least **2** `testCases`, and every example's normalized `input`/`output` must match an entry in `testCases`
- Duplicate IDs are skipped automatically so re-importing the same pack is completely idempotent.
