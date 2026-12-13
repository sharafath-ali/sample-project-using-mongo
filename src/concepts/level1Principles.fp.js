// ============================================================
// 📁 src/concepts/level1Principles.fp.js
// LEVEL 1: Code Design Principles — Functional Programming (FP) Style
//
// Same principles as level1Principles.js, with NO `class`, NO `new`,
// and NO `this` — using pure functions, currying, and composition.
// Existing level1Principles.js is NOT touched.
// ============================================================

// ────────────────────────────────────────────────────────────
// 1. DRY, KISS, YAGNI (already pure functions!)
// ────────────────────────────────────────────────────────────

// DRY: Single reusable pricing calculation
const calculateInvoice = ({ price, qty = 1, taxRate = 0.18, discountPct = 0 }) => {
  const subtotal = price * qty;
  const discount = +(subtotal * (discountPct / 100)).toFixed(2);
  const taxable = subtotal - discount;
  const tax = +(taxable * taxRate).toFixed(2);
  const total = +(taxable + tax).toFixed(2);
  return Object.freeze({ subtotal, discount, tax, total });
};

// KISS: Simple, readable slugifier
const createSlug = (title) =>
  String(title)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-");

// YAGNI: Return only the fields actually needed today
const toPublicUser = ({ id, name, role = "user" }) =>
  Object.freeze({ id, name, role });

// ────────────────────────────────────────────────────────────
// 2. SEPARATION OF CONCERNS (SoC)
//    Pure pipeline: Validation → Business Logic → Formatting
// ────────────────────────────────────────────────────────────

const validateOrderInput = (input) => {
  const errors = [];
  if (!input.item) errors.push("item is required");
  if (typeof input.price !== "number" || input.price <= 0) errors.push("price must be > 0");
  if (input.qty != null && input.qty < 1) errors.push("qty must be >= 1");
  return Object.freeze({ valid: errors.length === 0, errors });
};

const computeOrderPricing = (input) => {
  const isVip = input.tier === "vip";
  return Object.freeze({
    item: input.item,
    tier: input.tier || "standard",
    ...calculateInvoice({
      price: input.price,
      qty: input.qty || 1,
      discountPct: isVip ? 15 : 0,
    }),
  });
};

const formatOrderResponse = (pricing) =>
  Object.freeze({
    receiptId: `RCPT-${Date.now()}`,
    summary: `${pricing.item} (${pricing.tier}) → ₹${pricing.total}`,
    breakdown: pricing,
  });

// ────────────────────────────────────────────────────────────
// 3. HIGH COHESION & LOW COUPLING (FP Version — NO classes!)
//
//    ✅ HIGH COHESION:
//       `signToken` & `verifyToken` only handle tokens — nothing else.
//       (Grouped in a frozen `tokenHelper` object instead of `class TokenHelper`.)
//
//    ✅ LOW COUPLING:
//       `createCheckout(notifier)` uses CURRYING to receive ANY notifier
//       with a `.send(to, msg)` function — no hardcoded Twilio/SendGrid!
//       Usage:
//         const completeCheckout = createCheckout(myNotifier);
//         completeCheckout(order, "shara@example.com");
// ────────────────────────────────────────────────────────────

const signToken = (payload) =>
  Buffer.from(JSON.stringify({ ...payload, iat: Date.now() })).toString("base64");

const verifyToken = (token) => {
  try {
    return JSON.parse(Buffer.from(token, "base64").toString("utf8"));
  } catch {
    return null;
  }
};

// Cohesive module object (no `class`, no `this`)
const tokenHelper = Object.freeze({ sign: signToken, verify: verifyToken });

// Curried checkout function — low coupling via function parameter injection
const createCheckout = (notifier) => (order, recipient) => {
  const receipt = formatOrderResponse(computeOrderPricing(order));
  const notification = notifier.send(recipient, `Order confirmed: ${receipt.summary}`);
  return Object.freeze({ receipt, notification });
};

module.exports = {
  calculateInvoice,
  createSlug,
  toPublicUser,
  validateOrderInput,
  computeOrderPricing,
  formatOrderResponse,
  signToken,
  verifyToken,
  tokenHelper,
  createCheckout,
};
