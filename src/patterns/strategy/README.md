# 🟢 Strategy Pattern

> Implemented in [`SortStrategy.js`](./SortStrategy.js) (Class) and [`SortStrategy.fp.js`](./SortStrategy.fp.js) (Functional).

## Why We Need It
Without Strategy, a single function grows massive `if/else` chains for every variation of an algorithm (sorting, pricing, auth). Strategy keeps the **input and output identical** and lets you swap the internal rule cleanly.

## Real-World Uses
1. **E-commerce Discounts & Pricing:** Swap `FlatDiscount`, `PercentageDiscount`, or `VIPDiscount` at checkout without changing checkout code.
2. **Shipping Calculators:** Same `{ weight, distance }` input; swap `Standard`, `Express`, or `SameDay` rules.
3. **Authentication (`Passport.js`):** Swap `LocalStrategy`, `GoogleOAuthStrategy`, or `JWTStrategy`.
4. **API Rate Limiting:** Swap `FixedWindow`, `SlidingWindow`, or `TokenBucket` algorithms.
