/* Guided Interview & Approach Mode ("Brute Force -> Optimal") for ALL coding problems.
 * Each entry provides Intuition, Time Complexity, Space Complexity, and a crisp 2-line verbal
 * script you can literally say out loud in a campus placement or SDE interview.
 */

export const CODING_APPROACHES = {
  "two-sum": {
    brute: {
      label: "Brute Force",
      intuition: "Check every pair (i, j) with two nested loops and return when nums[i] + nums[j] equals target.",
      time: "O(n²)",
      space: "O(1)",
      verbal: "I'd first verify the brute force by testing every index pair in O(n²) time and O(1) space. That guarantees correctness, though it's too slow when N hits 10^5.",
    },
    optimal: {
      label: "Optimal (Hash Map)",
      intuition: "Store visited numbers in a dictionary mapping value → index; for each x, check if (target − x) is already seen before inserting x.",
      time: "O(n)",
      space: "O(n)",
      verbal: "By trading O(n) space for a hash map, we look up each element's complement in O(1) average time. Checking before inserting also guarantees we never pair an element with itself.",
    },
  },
  "second-largest": {
    brute: {
      label: "Brute Force",
      intuition: "Deduplicate the array, sort descending, and pick index 1 if at least two values exist.",
      time: "O(n log n)",
      space: "O(n)",
      verbal: "We can extract unique values into a set and sort them descending to grab the second item. That takes O(n log n) time and extra memory for the set.",
    },
    optimal: {
      label: "Optimal (Single Pass)",
      intuition: "Maintain first and second initialized to None; update both in one scan, ignoring values equal to first.",
      time: "O(n)",
      space: "O(1)",
      verbal: "A single linear pass tracking `first` and `second` starting at `None` handles negatives and duplicates safely. It finishes in O(n) time and constant O(1) space.",
    },
  },
  "valid-anagram": {
    brute: {
      label: "Brute Force",
      intuition: "Sort both strings alphabetically and compare whether the resulting strings match identically.",
      time: "O(n log n)",
      space: "O(n)",
      verbal: "First I compare lengths as an early exit, then sorting both strings lets us check equality cleanly. That's easy to write but costs O(n log n) time.",
    },
    optimal: {
      label: "Optimal (Frequency Array / Map)",
      intuition: "Increment character counts for s and decrement for t; every count must stay non-negative and end at zero.",
      time: "O(n)",
      space: "O(1) (26 letters)",
      verbal: "Since inputs are lowercase English letters, a 26-slot frequency table lets us count s up and t down in one pass. That runs in O(n) time with O(1) fixed space.",
    },
  },
  "array-leaders": {
    brute: {
      label: "Brute Force",
      intuition: "For each index i, scan every element to its right to check whether nums[i] is greater than or equal to all of them.",
      time: "O(n²)",
      space: "O(1)",
      verbal: "Checking every element's right suffix works cleanly for small inputs, costing O(n²) because we keep re-scanning the same tail.",
    },
    optimal: {
      label: "Optimal (Right-to-Left Sweep)",
      intuition: "Sweep from the right end tracking max_so_far; whenever x >= max_so_far, record x and update max_so_far, then reverse at the end.",
      time: "O(n)",
      space: "O(1) aux (output excluded)",
      verbal: "Scanning right-to-left keeps a running maximum so we only inspect each element once. Using `>=` ensures tied values count as leaders, then reversing preserves original order.",
    },
  },
  "sliding-window-max": {
    brute: {
      label: "Brute Force",
      intuition: "Start a window at each index i from 0 to n−k and sum k consecutive elements from scratch.",
      time: "O(n · k)",
      space: "O(1)",
      verbal: "Re-summing every length-k subarray gives the right answer but repeats k−1 additions each step, making it O(n·k).",
    },
    optimal: {
      label: "Optimal (Fixed Sliding Window)",
      intuition: "Sum the first k items once; then slide right adding the incoming item and subtracting the outgoing item.",
      time: "O(n)",
      space: "O(1)",
      verbal: "With a fixed-size sliding window, each shift takes O(1) by subtracting the left element and adding the right one. Initializing `best` to the first window keeps all-negative inputs correct.",
    },
  },
  "binary-search-first": {
    brute: {
      label: "Brute Force",
      intuition: "Scan left-to-right and return the very first index where arr[i] equals x.",
      time: "O(n)",
      space: "O(1)",
      verbal: "A linear scan finds the first match immediately and works even on unsorted arrays, though it misses the sorted guarantee and takes O(n) time.",
    },
    optimal: {
      label: "Optimal (Boundary Binary Search)",
      intuition: "Run binary search; whenever arr[mid] == x, save ans = mid and shift hi = mid − 1 to hunt for an earlier copy on the left.",
      time: "O(log n)",
      space: "O(1)",
      verbal: "Because the array is sorted, we use lower-bound binary search: instead of returning on a match, we record `ans = mid` and keep shrinking `hi = mid - 1`. That guarantees the leftmost index in O(log n).",
    },
  },
  "balanced-brackets": {
    brute: {
      label: "Brute Force",
      intuition: "Repeatedly remove substrings '()', '[]', '{}' until none remain; valid only if string becomes empty.",
      time: "O(n²)",
      space: "O(n)",
      verbal: "Repeatedly stripping matched adjacent pairs eventually verifies nesting, but recreating strings each iteration degrades to O(n²).",
    },
    optimal: {
      label: "Optimal (LIFO Stack)",
      intuition: "Push opening brackets onto a stack; on any closing bracket, verify the stack is non-empty and its top matches via a dictionary.",
      time: "O(n)",
      space: "O(n)",
      verbal: "A stack naturally mirrors nested LIFO order: every closing bracket must match the most recent opener on top. Checking the stack is empty at the end catches unclosed openers in O(n).",
    },
  },
  "kadane-max-subarray": {
    brute: {
      label: "Brute Force",
      intuition: "Try every start index i and expand end index j, tracking the maximum running subarray sum.",
      time: "O(n²)",
      space: "O(1)",
      verbal: "Enumerating all subarrays with a running sum avoids a third loop and gives O(n²), which is a clean baseline before optimizing.",
    },
    optimal: {
      label: "Optimal (Kadane's DP)",
      intuition: "Initialize cur and best to nums[0]; at each element x decide whether starting fresh (x) beats extending (cur + x).",
      time: "O(n)",
      space: "O(1)",
      verbal: "Kadane's algorithm checks at each step whether the previous prefix helps or hurts, resetting to `x` if it's negative. Initializing both trackers to `nums[0]` handles all-negative inputs in O(n) / O(1).",
    },
  },
};

export function getApproachFor(prob) {
  if (prob && CODING_APPROACHES[prob.id]) return CODING_APPROACHES[prob.id];
  return {
    brute: {
      label: "Brute Force",
      intuition: "Start by solving directly on a small example with nested loops or a copy of the input so edge cases become clear.",
      time: "O(n²) typical",
      space: "O(1)–O(n)",
      verbal: "I'd begin with a clear baseline solution to confirm input/output formatting and edge cases before optimizing redundant work.",
    },
    optimal: {
      label: "Optimal Approach",
      intuition: "Look for repeated work: hashing removes inner lookups, sliding windows reuse sums, binary search halves sorted ranges, and stacks match nested order.",
      time: prob?.complexity || "O(n)",
      space: "Minimize extra passes",
      verbal: "By caching prior work or exploiting sorted/monotonic structure, we reduce redundant scans down to a single pass or logarithmic search.",
    },
  };
}
