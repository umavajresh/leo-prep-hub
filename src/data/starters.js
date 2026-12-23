/* Per-language starter templates for ALL 5 languages: Python 3, JavaScript, Java, C, C++.
 * Keeps existing problem objects clean while guaranteeing tailored boilerplate for built-in,
 * daily streak, and quarterly imported coding questions.
 */

export const MULTI_LANG_STARTERS = {
  "two-sum": {
    javascript: `const nums = input().trim().split(/\\s+/).map(Number);\nconst target = Number(input().trim());\nconst seen = new Map();\n\n// TODO: Find indices i < j such that nums[i] + nums[j] === target\n`,
    java: `// Java — Draft & Syntax Mode (saved locally; no offline Java compiler)\nimport java.util.*;\n\nclass Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        String[] parts = sc.nextLine().trim().split("\\\\s+");\n        int target = Integer.parseInt(sc.nextLine().trim());\n        Map<Integer, Integer> seen = new HashMap<>();\n        // TODO: Print "i j"\n    }\n}\n`,
    c: `/* C — Draft & Syntax Mode (saved locally; no offline C compiler) */\n#include <stdio.h>\n\nint main(void) {\n    /* TODO: Read nums and target, then print "i j" */\n    return 0;\n}\n`,
    cpp: `// C++ — Draft & Syntax Mode (saved locally; no offline C++ compiler)\n#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    ios::sync_with_stdio(false);\n    cin.tie(nullptr);\n    // TODO: Read nums and target, use unordered_map<int, int> seen, print "i j"\n    return 0;\n}\n`,
  },
  "second-largest": {
    javascript: `const nums = input().trim().split(/\\s+/).map(Number);\nlet first = null, second = null;\n\n// TODO: Track distinct first and second largest, print second or -1\n`,
    java: `// Java — Draft & Syntax Mode\nimport java.util.*;\n\nclass Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        // TODO: Read space-separated integers and print second largest distinct or -1\n    }\n}\n`,
    c: `/* C — Draft & Syntax Mode */\n#include <stdio.h>\n\nint main(void) {\n    /* TODO: Track first and second distinct max values */\n    return 0;\n}\n`,
    cpp: `// C++ — Draft & Syntax Mode\n#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    long long x;\n    // TODO: Read until EOF and print second largest distinct or -1\n    return 0;\n}\n`,
  },
  "valid-anagram": {
    javascript: `const s = input().trim();\nconst t = input().trim();\n\n// TODO: Compare character frequencies and print YES or NO\n`,
    java: `// Java — Draft & Syntax Mode\nimport java.util.*;\n\nclass Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        String s = sc.nextLine().trim();\n        String t = sc.nextLine().trim();\n        // TODO: Print YES or NO\n    }\n}\n`,
    c: `/* C — Draft & Syntax Mode */\n#include <stdio.h>\n#include <string.h>\n\nint main(void) {\n    /* TODO: Count a-z frequencies for s and t */\n    return 0;\n}\n`,
    cpp: `// C++ — Draft & Syntax Mode\n#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    string s, t;\n    cin >> s >> t;\n    // TODO: Print YES or NO\n    return 0;\n}\n`,
  },
  "array-leaders": {
    javascript: `const nums = input().trim().split(/\\s+/).map(Number);\nconst leaders = [];\n\n// TODO: Sweep from right to left keeping maxSoFar, reverse, and print\n`,
    java: `// Java — Draft & Syntax Mode\nimport java.util.*;\n\nclass Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        // TODO: Reverse sweep to collect leaders >= maxSoFar\n    }\n}\n`,
    c: `/* C — Draft & Syntax Mode */\n#include <stdio.h>\n\nint main(void) {\n    /* TODO: Print right-side leaders left-to-right */\n    return 0;\n}\n`,
    cpp: `// C++ — Draft & Syntax Mode\n#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    // TODO: Read vector<long long>, reverse sweep leaders, print left-to-right\n    return 0;\n}\n`,
  },
  "sliding-window-max": {
    javascript: `const nums = input().trim().split(/\\s+/).map(Number);\nconst k = Number(input().trim());\n\n// TODO: Compute max sum of contiguous subarray of size k\n`,
    java: `// Java — Draft & Syntax Mode\nimport java.util.*;\n\nclass Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        // TODO: Sliding window of size k\n    }\n}\n`,
    c: `/* C — Draft & Syntax Mode */\n#include <stdio.h>\n\nint main(void) {\n    /* TODO: Maintain window sum in O(n) */\n    return 0;\n}\n`,
    cpp: `// C++ — Draft & Syntax Mode\n#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    // TODO: Sliding window of size k in O(n)\n    return 0;\n}\n`,
  },
  "binary-search-first": {
    javascript: `const arr = input().trim().split(/\\s+/).map(Number);\nconst x = Number(input().trim());\n\n// TODO: Boundary binary search shifting hi = mid - 1 on match\n`,
    java: `// Java — Draft & Syntax Mode\nimport java.util.*;\n\nclass Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        // TODO: First occurrence via binary search\n    }\n}\n`,
    c: `/* C — Draft & Syntax Mode */\n#include <stdio.h>\n\nint main(void) {\n    /* TODO: Binary search returning smallest matching index or -1 */\n    return 0;\n}\n`,
    cpp: `// C++ — Draft & Syntax Mode\n#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    // TODO: Boundary binary search returning first index or -1\n    return 0;\n}\n`,
  },
  "balanced-brackets": {
    javascript: `const s = input().trim();\nconst stack = [];\nconst pairs = { ")": "(", "]": "[", "}": "{" };\n\n// TODO: Validate brackets using stack and print VALID or INVALID\n`,
    java: `// Java — Draft & Syntax Mode\nimport java.util.*;\n\nclass Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        String s = sc.nextLine().trim();\n        Deque<Character> stack = new ArrayDeque<>();\n        // TODO: Print VALID or INVALID\n    }\n}\n`,
    c: `/* C — Draft & Syntax Mode */\n#include <stdio.h>\n\nint main(void) {\n    /* TODO: Validate brackets using char stack */\n    return 0;\n}\n`,
    cpp: `// C++ — Draft & Syntax Mode\n#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    string s;\n    cin >> s;\n    stack<char> st;\n    // TODO: Print VALID or INVALID\n    return 0;\n}\n`,
  },
  "kadane-max-subarray": {
    javascript: `const nums = input().trim().split(/\\s+/).map(Number);\nlet cur = nums[0], best = nums[0];\n\n// TODO: Run Kadane's algorithm from index 1 and print best\n`,
    java: `// Java — Draft & Syntax Mode\nimport java.util.*;\n\nclass Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        // TODO: Kadane's DP keeping cur and best\n    }\n}\n`,
    c: `/* C — Draft & Syntax Mode */\n#include <stdio.h>\n\nint main(void) {\n    /* TODO: Kadane's algorithm handling all-negative input */\n    return 0;\n}\n`,
    cpp: `// C++ — Draft & Syntax Mode\n#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    // TODO: Kadane's algorithm handling all-negative input\n    return 0;\n}\n`,
  },
  "d-code-1": {
    javascript: `const s = input().toLowerCase();\n\n// TODO: Count vowels (a, e, i, o, u) and print the count\n`,
    java: `// Java — Draft & Syntax Mode\nimport java.util.*;\n\nclass Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        String s = sc.nextLine().toLowerCase();\n        // TODO: Count vowels and print\n    }\n}\n`,
    c: `/* C — Draft & Syntax Mode */\n#include <stdio.h>\n#include <ctype.h>\n\nint main(void) {\n    /* TODO: Count vowels in line */\n    return 0;\n}\n`,
    cpp: `// C++ — Draft & Syntax Mode\n#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    string s;\n    getline(cin, s);\n    // TODO: Count vowels case-insensitively\n    return 0;\n}\n`,
  },
  "d-code-2": {
    javascript: `const nums = input().trim().split(/\\s+/).map(Number);\n\n// TODO: Sum only even numbers (x % 2 === 0) and print the total\n`,
    java: `// Java — Draft & Syntax Mode\nimport java.util.*;\n\nclass Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        // TODO: Sum only even integers and print\n    }\n}\n`,
    c: `/* C — Draft & Syntax Mode */\n#include <stdio.h>\n\nint main(void) {\n    /* TODO: Sum even integers from stdin */\n    return 0;\n}\n`,
    cpp: `// C++ — Draft & Syntax Mode\n#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    long long x, sum = 0;\n    while (cin >> x) {\n        if (x % 2 == 0) sum += x;\n    }\n    // TODO: Print sum\n    return 0;\n}\n`,
  },
};

export function getStarterFor(problem, lang = "python") {
  const pid = problem?.id || "";
  if (lang === "python") {
    return (problem?.starters && problem.starters.python) || problem?.starter || `data = input()\nprint(data)\n`;
  }
  if (MULTI_LANG_STARTERS[pid] && MULTI_LANG_STARTERS[pid][lang]) {
    return MULTI_LANG_STARTERS[pid][lang];
  }
  if (problem?.starters && problem.starters[lang] && lang !== "java") {
    return problem.starters[lang];
  }
  const title = problem?.title || "Problem";
  if (lang === "javascript") {
    return `const line = input().trim();\n// TODO (${title}): Read stdin with input() / readAll() and print with console.log()\n`;
  }
  if (lang === "java") {
    return (problem?.starters && problem.starters.java && /main\s*\(/.test(problem.starters.java))
      ? problem.starters.java
      : `// Java — Draft & Syntax Mode (${title})\nimport java.util.*;\n\nclass Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        // TODO: Solve and print result\n    }\n}\n`;
  }
  if (lang === "c") {
    return `/* C — Draft & Syntax Mode (${title}) */\n#include <stdio.h>\n\nint main(void) {\n    /* TODO: Solve and print result */\n    return 0;\n}\n`;
  }
  return `// C++ — Draft & Syntax Mode (${title})\n#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    ios::sync_with_stdio(false);\n    cin.tie(nullptr);\n    // TODO: Solve and print result\n    return 0;\n}\n`;
}
