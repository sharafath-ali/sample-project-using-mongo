// ============================================================
// 📁 src/patterns/strategy/SortStrategy.fp.js
// PATTERN: Strategy (Functional Programming Style)
// ============================================================
//
// 🧠 WHAT IS STRATEGY?
//   Define a family of interchangeable algorithms with the same
//   input/output contract, and pass the chosen one as an argument.
//   `sortWith(strategy, items)` always takes `items` and returns
//   `{ strategy, result }` — only the sorting rule swaps.
//
// 🔁 FP CONCEPTS USED:
//   - Higher-order function: `sortWith(strategy, items)`
//   - Currying: `createSorter(name)` fixes a strategy for reuse
//   - Immutability: `[...items].sort(...)` never mutates the input array
//
// 🆚 CLASS vs FP:
//   Class: new DataSorter(getStrategy("score")).sort(items)
//   FP:    sortWith(sortStrategies.score, items)
// ============================================================

// ── Concrete Strategies = Pure Functions ─────────────────────
const sortStrategies = Object.freeze({
  name: {
    describe: () => "Sorted alphabetically by name (A → Z)",
    sort: (items) =>
      [...items].sort((a, b) => (a.name || "").localeCompare(b.name || "")),
  },

  date: {
    describe: () => "Sorted by date (newest first)",
    sort: (items) =>
      [...items].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),
  },

  score: {
    describe: () => "Sorted by score (highest first)",
    sort: (items) => [...items].sort((a, b) => (b.score ?? 0) - (a.score ?? 0)),
  },
});

// ── Higher-Order Function (replaces `class DataSorter`) ──────
const sortWith = (strategy, items) => ({
  strategy: strategy.describe(),
  result: strategy.sort(items),
});

// Curried version: fix the strategy once, reuse with many arrays
const createSorter = (strategyName) => {
  const strategy = sortStrategies[strategyName];
  if (!strategy) {
    throw new Error(
      `Unknown sort strategy: "${strategyName}". Use ${Object.keys(sortStrategies).join(" | ")}`
    );
  }
  return (items) => sortWith(strategy, items);
};

// Lookup helper
const getStrategy = (name) => {
  const strategy = sortStrategies[name];
  if (!strategy) {
    throw new Error(
      `Unknown sort strategy: "${name}". Use ${Object.keys(sortStrategies).join(" | ")}`
    );
  }
  return strategy;
};

module.exports = { sortStrategies, sortWith, createSorter, getStrategy };
