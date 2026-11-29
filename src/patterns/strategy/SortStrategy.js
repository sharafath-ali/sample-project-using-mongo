// ============================================================
// 📁 src/patterns/strategy/SortStrategy.js
// PATTERN: Strategy
// ============================================================
//
// 🧠 WHAT IS STRATEGY?
//   "Define a FAMILY of algorithms, put each in its own class,
//    make them interchangeable. The input and output STAY THE SAME
//    — only the internal logic (strategy) swaps."
//
//   "In Out Same Ayirikum" → Input: data[], Output: sorted[]
//   What changes = HOW you sort (by name / by date / by score)
//
// 🔁 WHERE YOU USE IT WITHOUT KNOWING:
//   - Array.sort((a,b) => ...) → the comparator IS the strategy
//   - Passport.js strategies   → LocalStrategy, GoogleStrategy
//   - Mongoose query sort()    → { sort: { createdAt: -1 } }
//   - Axios interceptors       → different auth strategies
//   - Payment gateways         → Stripe / Razorpay / PayPal
//
// 🛠️ REAL-WORLD USE-CASE HERE:
//   Data sorter: same input (array of items), same output (sorted array).
//   Strategy decides HOW to sort: by name, date, or popularity.
// ============================================================

// ── Strategy Interface (conceptual — JS is duck-typed) ───────
//   Every strategy MUST implement: sort(items) → sortedItems[]

// ── Concrete Strategies ──────────────────────────────────────

class SortByName {
  sort(items) {
    return [...items].sort((a, b) =>
      (a.name || "").localeCompare(b.name || "")
    );
  }
  describe() { return "Sorted alphabetically by name (A → Z)"; }
}

class SortByDate {
  sort(items) {
    return [...items].sort(
      (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
    );
  }
  describe() { return "Sorted by date (newest first)"; }
}

class SortByScore {
  sort(items) {
    return [...items].sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
  }
  describe() { return "Sorted by score (highest first)"; }
}

// ── Context — holds and uses a strategy ─────────────────────

class DataSorter {
  constructor(strategy) {
    this._strategy = strategy;
  }

  // Swap strategy at runtime — this is the whole point!
  setStrategy(strategy) {
    this._strategy = strategy;
  }

  // Always the same interface: in → out
  sort(items) {
    return {
      strategy: this._strategy.describe(),
      result: this._strategy.sort(items),
    };
  }
}

// ── Strategy Registry (factory-like) ────────────────────────

function getStrategy(name) {
  const strategies = {
    name:  new SortByName(),
    date:  new SortByDate(),
    score: new SortByScore(),
  };
  if (!strategies[name]) {
    throw new Error(`Unknown sort strategy: "${name}". Use name | date | score`);
  }
  return strategies[name];
}

module.exports = { DataSorter, getStrategy, SortByName, SortByDate, SortByScore };
