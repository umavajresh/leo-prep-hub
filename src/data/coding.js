/* Complete LEO Coding Bank (Section 4 Standard enforced on EVERY problem):
 * 1. statement + inputFormat + outputFormat + constraints
 * 2. Minimum 2 examples: [{ input, output, explanation }] matching testCases exactly
 * 3. Step-by-step beginner-friendly dry-run explanation for each example
 * 4. Progressive hints + Edge Cases to Watch
 * 5. Python 3 (Skulpt) stdin/stdout live runner + Java draft template
 */

export const CODING_PROBLEMS = [
  {
    id: "two-sum",
    code: "LEO-01",
    title: "Pair Sum Indices",
    difficulty: "Easy",
    company: "Amazon",
    tags: ["Arrays", "Hashing", "Amazon", "TCS NQT"],
    sourceLabel: "Original company-style",
    statement: "Given a list of integers and a target integer, find the two 0-based indices i and j (i < j) such that nums[i] + nums[j] equals target. Exactly one valid pair exists.",
    inputFormat: "Line 1: space-separated integers nums. Line 2: single integer target.",
    outputFormat: "Two space-separated 0-based indices: i j (with i < j).",
    constraints: ["2 ≤ N ≤ 10^5", "-10^9 ≤ nums[i], target ≤ 10^9", "Exactly one valid pair exists"],
    examples: [
      {
        input: "2 7 11 15\n9",
        output: "0 1",
        explanation: "Start with seen = {}. At i=0 (val=2), need=9-2=7 (not in seen), store seen[2]=0. At i=1 (val=7), need=9-7=2 (found at index 0!). Print 0 1.",
      },
      {
        input: "3 2 4\n6",
        output: "1 2",
        explanation: "i=0 (3): need 3 not seen → seen={3:0}. i=1 (2): need 4 not seen → seen={3:0, 2:1}. i=2 (4): need 2 FOUND at index 1 → print 1 2.",
      },
    ],
    hints: [
      "Think logic before code: as you visit nums[i], what single number would complete the pair?",
      "Keep a dictionary seen = {} mapping each value to its index so lookup target - x takes O(1) average time.",
    ],
    edgeCases: [
      "Duplicate values like [3, 3] with target 6 — check seen BEFORE inserting current element so index 0 is never paired with itself.",
      "Negative numbers and zero in the input array.",
      "Answer pair located at the very end of the list (indices N-2 and N-1).",
    ],
    complexity: "Brute Force O(n²) / O(1) → Hash Map O(n) / O(n)",
    testCases: [
      { input: "2 7 11 15\n9", expected: "0 1", hidden: false },
      { input: "3 2 4\n6", expected: "1 2", hidden: false },
      { input: "3 3\n6", expected: "0 1", hidden: true },
      { input: "-5 4 9 0\n-1", expected: "0 1", hidden: true },
      { input: "10 20 30 40\n70", expected: "2 3", hidden: true },
    ],
    starters: {
      python: "nums = list(map(int, input().split()))\ntarget = int(input().strip())\n\n# TODO: Use a dictionary (value -> index) to print 'i j'\n",
      java: "// Java draft (saved locally; live offline runner executes Python 3 via Skulpt)\nimport java.util.*;\nclass Main {\n  static int[] solve(int[] nums, int target) {\n    Map<Integer, Integer> seen = new HashMap<>();\n    return new int[]{-1, -1};\n  }\n}\n",
    },
  },
  {
    id: "second-largest",
    code: "LEO-02",
    title: "Second Largest Distinct",
    difficulty: "Easy",
    company: "TCS NQT",
    tags: ["Arrays", "Loops", "TCS NQT", "Infosys"],
    sourceLabel: "Original company-style",
    statement: "Given a list of integers, find and print the second largest DISTINCT value. If fewer than two distinct values exist, print -1.",
    inputFormat: "Single line of space-separated integers.",
    outputFormat: "Single integer: second largest distinct value, or -1.",
    constraints: ["1 ≤ N ≤ 10^5", "-10^9 ≤ nums[i] ≤ 10^9"],
    examples: [
      {
        input: "12 35 1 10 34",
        output: "34",
        explanation: "Walk left-to-right tracking (first, second): 12→(12,None), 35→(35,12), 1→unchanged, 10→unchanged, 34→(35,34). Output is 34.",
      },
      {
        input: "7 7 7 7",
        output: "-1",
        explanation: "After reading 7, first=7 and second=None. Remaining 7s equal first so they are skipped. second stays None → print -1.",
      },
    ],
    hints: [
      "Track two variables: first = None and second = None.",
      "Only update second when x != first (avoids duplicate maximum overwriting second).",
    ],
    edgeCases: [
      "Single-element input (e.g., 42) → print -1.",
      "All negative numbers (e.g., -10 -3 -20 -1) → answer is -3; do NOT initialize variables to 0.",
      "Repeated maximum values like 5 5 3 2 → answer is 3, not 5.",
    ],
    complexity: "Sort O(n log n) → Single Pass O(n) / O(1)",
    testCases: [
      { input: "12 35 1 10 34", expected: "34", hidden: false },
      { input: "7 7 7 7", expected: "-1", hidden: false },
      { input: "-10 -3 -20 -1", expected: "-3", hidden: true },
      { input: "42", expected: "-1", hidden: true },
      { input: "5 5 3 2", expected: "3", hidden: true },
    ],
    starters: {
      python: "nums = list(map(int, input().split()))\nfirst = None\nsecond = None\n\n# TODO: Update first and second in one loop, then print second or -1\n",
      java: "// Java draft (saved locally)\nclass Main {\n  static long secondLargest(long[] nums) {\n    Long first = null, second = null;\n    return second == null ? -1 : second;\n  }\n}\n",
    },
  },
  {
    id: "valid-anagram",
    code: "LEO-03",
    title: "Valid Anagram Check",
    difficulty: "Easy",
    company: "Accenture",
    tags: ["Strings", "Hashing", "Accenture", "Microsoft"],
    sourceLabel: "Original company-style",
    statement: "Given two lowercase English strings s and t, print YES if t is an anagram of s (exact same characters with identical frequencies), otherwise print NO.",
    inputFormat: "Line 1: string s. Line 2: string t.",
    outputFormat: "YES or NO.",
    constraints: ["1 ≤ |s|, |t| ≤ 10^5", "Lowercase English letters a–z"],
    examples: [
      {
        input: "listen\nsilent",
        output: "YES",
        explanation: "Lengths match (6 == 6). Frequencies in s: {l:1, i:1, s:1, t:1, e:1, n:1}. Subtracting t reduces every count to 0 → YES.",
      },
      {
        input: "code\ncodec",
        output: "NO",
        explanation: "Length of 'code' is 4, length of 'codec' is 5. Because 4 != 5, they cannot be anagrams → NO.",
      },
    ],
    hints: [
      "Check len(s) != len(t) first as an immediate exit.",
      "Use a dictionary count or 26-slot list: add +1 for s characters, subtract -1 for t characters.",
    ],
    edgeCases: [
      "Different string lengths.",
      "Same unique letters but different frequencies (e.g., 'aab' vs 'abb' → NO).",
      "Single-character strings ('a' vs 'a' → YES).",
    ],
    complexity: "Sort O(n log n) → Frequency Count O(n) / O(1)",
    testCases: [
      { input: "listen\nsilent", expected: "YES", hidden: false },
      { input: "code\ncodec", expected: "NO", hidden: false },
      { input: "aab\nabb", expected: "NO", hidden: true },
      { input: "a\na", expected: "YES", hidden: true },
    ],
    starters: {
      python: "s = input().strip()\nt = input().strip()\n\n# TODO: Check lengths and compare character frequencies; print YES or NO\n",
      java: "// Java draft (saved locally)\nclass Main {\n  static boolean isAnagram(String s, String t) {\n    return false;\n  }\n}\n",
    },
  },
  {
    id: "array-leaders",
    code: "LEO-04",
    title: "Right-Side Array Leaders",
    difficulty: "Easy",
    company: "Infosys",
    tags: ["Arrays", "Greedy", "Infosys", "TCS NQT"],
    sourceLabel: "Original company-style",
    statement: "An element is called a leader if it is greater than or equal to every element to its right. The rightmost element is always a leader. Print all leaders left-to-right separated by spaces.",
    inputFormat: "Single line of space-separated integers.",
    outputFormat: "Space-separated leader values in original left-to-right order.",
    constraints: ["1 ≤ N ≤ 10^5", "-10^9 ≤ nums[i] ≤ 10^9"],
    examples: [
      {
        input: "16 17 4 3 5 2",
        output: "17 5 2",
        explanation: "Scan right→left with max_so_far: 2>=−∞→add 2 (max=2). 5>=2→add 5 (max=5). 3<5 skip. 4<5 skip. 17>=5→add 17 (max=17). 16<17 skip. Reverse → 17 5 2.",
      },
      {
        input: "5 5 2 1",
        output: "5 5 2 1",
        explanation: "Right→left: 1>=−∞→1, 2>=1→2, 5>=2→5, 5>=5 (tie allowed!)→5. Reverse → 5 5 2 1.",
      },
    ],
    hints: [
      "Scanning left-to-right repeats comparisons (O(n²)). Try walking right-to-left instead.",
      "Keep max_so_far; append x when x >= max_so_far, then reverse the list before printing.",
    ],
    edgeCases: [
      "Strictly increasing array (e.g., 1 2 3 4) → only the last element (4) is a leader.",
      "Equal adjacent values — ties count because condition is >=.",
      "All-negative arrays (e.g., -5 -2 -9 → -2 -9).",
    ],
    complexity: "Nested Loops O(n²) → Reverse Sweep O(n)",
    testCases: [
      { input: "16 17 4 3 5 2", expected: "17 5 2", hidden: false },
      { input: "5 5 2 1", expected: "5 5 2 1", hidden: false },
      { input: "1 2 3 4", expected: "4", hidden: true },
      { input: "-5 -2 -9", expected: "-2 -9", hidden: true },
    ],
    starters: {
      python: "nums = list(map(int, input().split()))\nleaders = []\n\n# TODO: Walk reversed(nums) keeping max_so_far, reverse leaders, and print\n",
      java: "// Java draft (saved locally)\nimport java.util.*;\nclass Main {\n  static List<Integer> leaders(int[] a) { return new ArrayList<>(); }\n}\n",
    },
  },
  {
    id: "sliding-window-max",
    code: "LEO-05",
    title: "Max Sum Subarray (Size K)",
    difficulty: "Medium",
    company: "Amazon",
    tags: ["Sliding Window", "Arrays", "Amazon", "Infosys"],
    sourceLabel: "Original company-style",
    statement: "Given an integer list nums and window size k, print the maximum sum of any contiguous subarray of length exactly k.",
    inputFormat: "Line 1: space-separated integers nums. Line 2: integer k (1 ≤ k ≤ len(nums)).",
    outputFormat: "Single integer: maximum contiguous sum of size k.",
    constraints: ["1 ≤ k ≤ N ≤ 10^5", "-10^5 ≤ nums[i] ≤ 10^5"],
    examples: [
      {
        input: "2 1 5 1 3\n3",
        output: "9",
        explanation: "First window [2,1,5]=8 (best=8). Slide right: 8-2+1=7 (best=8). Slide right: 7-1+3=9 (best=9). Output 9.",
      },
      {
        input: "-5 -2 -8 -1\n2",
        output: "-7",
        explanation: "Windows: [-5,-2]=-7, [-2,-8]=-10, [-8,-1]=-9. Initializing best to first window (-7) avoids returning 0 → output -7.",
      },
    ],
    hints: [
      "Compute win = sum(nums[:k]) and best = win first.",
      "For i in range(k, len(nums)): win += nums[i] - nums[i - k], then update best.",
    ],
    edgeCases: [
      "All-negative numbers (initializing best=0 gives wrong output 0!).",
      "k == 1 (answer is max single element).",
      "k == N (answer is sum of whole list).",
    ],
    complexity: "Brute Force O(n·k) → Sliding Window O(n) / O(1)",
    testCases: [
      { input: "2 1 5 1 3\n3", expected: "9", hidden: false },
      { input: "-5 -2 -8 -1\n2", expected: "-7", hidden: false },
      { input: "4\n1", expected: "4", hidden: true },
      { input: "1 9 2 8 3\n2", expected: "11", hidden: true },
    ],
    starters: {
      python: "nums = list(map(int, input().split()))\nk = int(input().strip())\n\n# TODO: Slide window of size k in O(n) time and print max sum\n",
      java: "// Java draft (saved locally)\nclass Main {\n  static long maxSumK(int[] a, int k) { return 0; }\n}\n",
    },
  },
  {
    id: "binary-search-first",
    code: "LEO-06",
    title: "First Occurrence (Binary Search)",
    difficulty: "Medium",
    company: "Microsoft",
    tags: ["Binary Search", "GATE CS", "Microsoft", "Amazon"],
    sourceLabel: "Original company-style",
    statement: "Given a sorted non-decreasing list arr and target x, print the smallest 0-based index where arr[i] == x. Print -1 if x does not appear.",
    inputFormat: "Line 1: sorted space-separated integers. Line 2: integer target x.",
    outputFormat: "Single integer: first 0-based index of x, or -1.",
    constraints: ["1 ≤ N ≤ 10^5", "Array is sorted in non-decreasing order", "Target complexity: O(log N)"],
    examples: [
      {
        input: "1 2 2 2 3 5\n2",
        output: "1",
        explanation: "lo=0,hi=5→mid=2 (val=2): save ans=2, search LEFT hi=1. lo=0,hi=1→mid=0 (val=1<2): lo=1. lo=1,hi=1→mid=1 (val=2): save ans=1, hi=0. Loop ends → print 1.",
      },
      {
        input: "1 3 5 7\n4",
        output: "-1",
        explanation: "Binary search narrows past 3 and 5 without matching 4. ans remains -1 → print -1.",
      },
    ],
    hints: [
      "Unlike normal binary search, do NOT return immediately when arr[mid] == x.",
      "Store ans = mid and set hi = mid - 1 to check whether an earlier copy exists on the left.",
    ],
    edgeCases: [
      "All elements equal to target (e.g., 5 5 5 5, x=5 → returns 0).",
      "Target smaller than arr[0] or larger than arr[-1] → returns -1.",
      "Single element array matching or missing target.",
    ],
    complexity: "Linear O(n) → Boundary Binary Search O(log n) / O(1)",
    testCases: [
      { input: "1 2 2 2 3 5\n2", expected: "1", hidden: false },
      { input: "1 3 5 7\n4", expected: "-1", hidden: false },
      { input: "5 5 5 5\n5", expected: "0", hidden: true },
      { input: "10 20 30\n30", expected: "2", hidden: true },
    ],
    starters: {
      python: "arr = list(map(int, input().split()))\nx = int(input().strip())\n\n# TODO: Boundary binary search shifting hi = mid - 1 on match\n",
      java: "// Java draft (saved locally)\nclass Main {\n  static int firstOcc(int[] arr, int x) { return -1; }\n}\n",
    },
  },
  {
    id: "balanced-brackets",
    code: "LEO-07",
    title: "Balanced Parentheses",
    difficulty: "Medium",
    company: "Microsoft",
    tags: ["Stack", "Strings", "Microsoft", "Accenture"],
    sourceLabel: "Original company-style",
    statement: "Given a string made only of '(', ')', '[', ']', '{', '}', print VALID if every opening bracket is closed by the matching type in proper LIFO order; otherwise print INVALID.",
    inputFormat: "Single line string s containing bracket characters.",
    outputFormat: "VALID or INVALID.",
    constraints: ["1 ≤ |s| ≤ 10^5", "Characters belong to ()[]{}"],
    examples: [
      {
        input: "{[()]}",
        output: "VALID",
        explanation: "Push '{', '[', '('. Next ')' matches '('→pop. ']' matches '['→pop. '}' matches '{'→pop. Stack is empty → VALID.",
      },
      {
        input: "([)]",
        output: "INVALID",
        explanation: "Push '(', '['. Next ')' sees top '[' (mismatch!) → immediately return INVALID.",
      },
    ],
    hints: [
      "Use a Python list as a stack (append to push, pop to remove).",
      "Map closing brackets to opening ones: pairs = {')': '(', ']': '[', '}': '{'}.",
    ],
    edgeCases: [
      "Only opening brackets like '((((' → stack non-empty at end → INVALID.",
      "Closing bracket when stack is empty (e.g., ')') → INVALID without crashing.",
      "Multiple adjacent groups like '()[]{}' → VALID.",
    ],
    complexity: "Stack O(n) time / O(n) space",
    testCases: [
      { input: "{[()]}", expected: "VALID", hidden: false },
      { input: "([)]", expected: "INVALID", hidden: false },
      { input: "((((", expected: "INVALID", hidden: true },
      { input: "()[]{}", expected: "VALID", hidden: true },
    ],
    starters: {
      python: "s = input().strip()\nstack = []\npairs = {')': '(', ']': '[', '}': '{'}\n\n# TODO: Validate brackets using stack and print VALID or INVALID\n",
      java: "// Java draft (saved locally)\nimport java.util.*;\nclass Main {\n  static boolean isValid(String s) { return false; }\n}\n",
    },
  },
  {
    id: "kadane-max-subarray",
    code: "LEO-08",
    title: "Maximum Subarray Sum (Kadane)",
    difficulty: "Hard",
    company: "Amazon",
    tags: ["DP", "Arrays", "Amazon", "GATE CS"],
    sourceLabel: "Original company-style",
    statement: "Given a non-empty list of integers (possibly all negative), print the maximum possible sum of any non-empty contiguous subarray.",
    inputFormat: "Single line of space-separated integers.",
    outputFormat: "Single integer: maximum contiguous subarray sum.",
    constraints: ["1 ≤ N ≤ 10^5", "-10^5 ≤ nums[i] ≤ 10^5", "Subarray must have length ≥ 1"],
    examples: [
      {
        input: "-2 1 -3 4 -1 2 1 -5 4",
        output: "6",
        explanation: "Track cur & best starting at -2: 1→cur=1,best=1; -3→cur=-2; 4→restart cur=4,best=4; -1→cur=3; 2→cur=5,best=5; 1→cur=6,best=6 ([4,-1,2,1]); -5→cur=1; 4→cur=5. Best=6.",
      },
      {
        input: "-8 -3 -6 -2",
        output: "-2",
        explanation: "All values negative: cur=-8, best=-8; -3→restart -3, best=-3; -6→cur=-9; -2→restart -2, best=-2. Output -2.",
      },
    ],
    hints: [
      "At each element x, either start fresh (x) or extend the previous subarray (cur + x).",
      "Use cur = max(x, cur + x) and best = max(best, cur).",
    ],
    edgeCases: [
      "Single negative element (-1 → output -1).",
      "All-negative list (never initialize best = 0!).",
      "All-positive list (answer equals total sum).",
    ],
    complexity: "Brute Force O(n²) → Kadane DP O(n) / O(1)",
    testCases: [
      { input: "-2 1 -3 4 -1 2 1 -5 4", expected: "6", hidden: false },
      { input: "-8 -3 -6 -2", expected: "-2", hidden: false },
      { input: "5 4 -1 7 8", expected: "23", hidden: true },
      { input: "-1", expected: "-1", hidden: true },
    ],
    starters: {
      python: "nums = list(map(int, input().split()))\ncur = best = nums[0]\n\n# TODO: Apply Kadane's algorithm from nums[1:] and print best\n",
      java: "// Java draft (saved locally)\nclass Main {\n  static long kadane(int[] a) { return a[0]; }\n}\n",
    },
  },
];
