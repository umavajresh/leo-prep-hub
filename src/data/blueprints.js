/* Official 2025-2026 Exam Pattern Blueprints (researched via live web search 2026-12-23)
 * Clearly separates official real-exam specs from LEO's scaled original practice sets.
 * Note: Exact TCS/Accenture/Infosys/Amazon/Microsoft counts vary by drive/email invite.
 */

export const EXAM_BLUEPRINTS = {
  Accenture: {
    label: "Accenture ASE (Classic / Revised Pattern)",
    totalSummary: "Classic: 90 MCQs + 2 Coding (~135m) · Revised: Behavioral 54 + 3 Games + 45 Tech + 2–3 Coding (~175m)",
    negativeMarking: "No negative marking on MCQs",
    sectionsSummary: "Cognitive (50 Qs / 50m) · Technical & Pseudocode (40 Qs / 40m) · Coding (2 Qs / 45m) · Communication (~20–25 Qs)",
  },
  "TCS NQT": {
    label: "TCS NQT Integrated (Ninja / Digital / Prime)",
    totalSummary: "Part A Foundation (~65 Qs / 75m) + Part B Advanced (~15 Qs / 25m + 2–3 Coding / 90m) = ~190m",
    negativeMarking: "No negative marking · Sequential section lock",
    sectionsSummary: "Numerical (~20) · Verbal (~25) · Reasoning (~20) · Adv Quant/Logic (~15) · Adv Coding (2–3 Qs / 90m)",
  },
  "GATE CS": {
    label: "GATE CS (Official IIT Pattern)",
    totalSummary: "65 Questions · 100 Marks · 180 Minutes (GA 15 + Eng Math 13 + Core CS 72)",
    negativeMarking: "MCQ: −1/3 (1m), −2/3 (2m) · MSQ & NAT: 0 negative, no partial credit",
    sectionsSummary: "General Aptitude (10 Qs / 15m) · Engineering Math & Core CS (55 Qs / 85m) · Virtual Calculator allowed",
  },
  "GATE DA": {
    label: "GATE DA (Official IIT Pattern)",
    totalSummary: "65 Questions · 100 Marks · 180 Minutes (GA 15 + DA Core 85)",
    negativeMarking: "MCQ: −1/3 (1m), −2/3 (2m) · MSQ & NAT: 0 negative, no partial credit",
    sectionsSummary: "General Aptitude (10 Qs / 15m) · Probability, LA, Calc, DSA, DBMS/SQL, ML & AI (55 Qs / 85m)",
  },
  Infosys: {
    label: "Infosys SE & SP/DSE (HackWithInfy)",
    totalSummary: "SE: ~54–57 Qs / 100m (section-locked) · SP/DSE/HackWithInfy: 3 Coding / 180m",
    negativeMarking: "No negative marking · Sectional cut-offs apply",
    sectionsSummary: "Reasoning (15) · Quant (10) · Verbal (20) · Pseudocode (5) · Puzzles (4) + Coding Track (3 DSA Qs)",
  },
  Amazon: {
    label: "Amazon SDE / University OA",
    totalSummary: "90–120 Minutes on HackerRank (2 Coding + Debugging/Work Sim + Work Styles)",
    negativeMarking: "Automated hidden test cases · Leadership Principles alignment",
    sectionsSummary: "2 Medium–Hard DSA Coding (40–70m) · Work Sim / Debugging (20–45m) · Work Styles Survey (10–15m)",
  },
  Microsoft: {
    label: "Microsoft University SWE OA",
    totalSummary: "60–90 Minutes on HackerRank / Codility (2 Algorithmic Coding Problems)",
    negativeMarking: "Hidden test cases test correctness & O(n) / O(n log n) efficiency",
    sectionsSummary: "Pure Coding (2 Medium–Hard DSA Qs) — Arrays, Strings, Binary Search, Hash Maps, Trees/Graphs",
  },
};
