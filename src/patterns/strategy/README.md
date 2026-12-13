# 🟢 Strategy Pattern

> Implemented in [`SortStrategy.js`](./SortStrategy.js) (Class) and [`SortStrategy.fp.js`](./SortStrategy.fp.js) (Functional).

## Why We Need It
Without Strategy, a single function grows massive `if/else` chains for every variation of an algorithm (sorting, pricing, auth). Strategy keeps the **input and output identical** and lets you swap the internal rule cleanly.

### Without Strategy (Giant `if/else` chain)
```js
function calculatePrice(cartTotal, type) {
  if (type === "vip") {
    return cartTotal * 0.8;       // 20% off
  } else if (type === "festival") {
    return cartTotal - 200;       // ₹200 flat off
  } else if (type === "student") {
    return cartTotal * 0.9;       // 10% off
  } else {
    return cartTotal;
  }
  // Every new offer = edit this same function (risking breaking old offers!)
}
```

### With Strategy (Same input & output, swappable rule)
Every rule has the **exact same contract**: `(cartTotal) => finalPrice`:

```js
// Each rule is isolated in its own small function
const vipDiscount      = (total) => total * 0.8;
const festivalDiscount = (total) => total - 200;
const studentDiscount  = (total) => total * 0.9;

// Same input (total) & same output (number) — just swap the rule!
const applyDiscount = (strategy, total) => strategy(total);

applyDiscount(vipDiscount, 1000);      // → 800
applyDiscount(festivalDiscount, 1000); // → 800
applyDiscount(studentDiscount, 1000);  // → 900
```

## Real-World Uses
1. **E-commerce Discounts & Pricing:** Swap `FlatDiscount`, `PercentageDiscount`, or `VIPDiscount` at checkout without changing checkout code.
2. **Shipping Calculators:** Same `{ weight, distance }` input; swap `Standard`, `Express`, or `SameDay` rules.
3. **Authentication (`Passport.js`):** Swap `LocalStrategy`, `GoogleOAuthStrategy`, or `JWTStrategy`.
4. **API Rate Limiting:** Swap `FixedWindow`, `SlidingWindow`, or `TokenBucket` algorithms.
