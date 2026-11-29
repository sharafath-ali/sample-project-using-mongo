// ============================================================
// 📁 src/concepts/level1Principles.js
// LEVEL 1: Code Design Principles
//   1. DRY, KISS, YAGNI
//   2. Separation of Concerns (SoC)
//   3. High Cohesion & Low Coupling
// ============================================================

// ────────────────────────────────────────────────────────────
// 1. DRY (Don't Repeat Yourself), KISS (Keep It Simple, Stupid),
//    YAGNI (You Aren't Gonna Need It)
// ────────────────────────────────────────────────────────────

// ✅ DRY: One shared helper instead of repeating tax/discount math in 3 routes
function calculateInvoice({ price, qty = 1, taxRate = 0.18, discountPct = 0 }) {
  const subtotal = price * qty;
  const discount = +(subtotal * (discountPct / 100)).toFixed(2);
  const taxable  = subtotal - discount;
  const tax      = +(taxable * taxRate).toFixed(2);
  const total    = +(taxable + tax).toFixed(2);
  return { subtotal, discount, tax, total };
}

// ✅ KISS: Simple, readable slugifier instead of over-engineered regex state machine
function createSlug(title) {
  return String(title)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-");
}

// ✅ YAGNI: Only build what's needed today (e.g., basic user DTO without 10 unused future fields)
function toPublicUser(user) {
  return { id: user.id, name: user.name, role: user.role || "user" };
}

// ────────────────────────────────────────────────────────────
// 2. SEPARATION OF CONCERNS (SoC)
//    Split Validation | Business Logic | Formatting
// ────────────────────────────────────────────────────────────

function validateOrderInput(input) {
  const errors = [];
  if (!input.item) errors.push("item is required");
  if (typeof input.price !== "number" || input.price <= 0) errors.push("price must be > 0");
  if (input.qty != null && input.qty < 1) errors.push("qty must be >= 1");
  return { valid: errors.length === 0, errors };
}

function computeOrderPricing(input) {
  const isVip = input.tier === "vip";
  return {
    item: input.item,
    tier: input.tier || "standard",
    ...calculateInvoice({
      price: input.price,
      qty: input.qty || 1,
      discountPct: isVip ? 15 : 0,
    }),
  };
}

function formatOrderResponse(pricing) {
  return {
    receiptId: `RCPT-${Date.now()}`,
    summary: `${pricing.item} (${pricing.tier}) → ₹${pricing.total}`,
    breakdown: pricing,
  };
}

// ────────────────────────────────────────────────────────────
// 3. HIGH COHESION & LOW COUPLING
//    Cohesion = "what's inside a class/file" (Goal: HIGH)
//    Coupling = "how dependent two classes are on each other" (Goal: LOW)
//
//    ✅ HIGH COHESION ("Related things stay together, unrelated things stay out"):
//       TokenHelper ONLY handles sign() and verify() — nothing else.
//       ❌ Low Cohesion: One giant UserManager doing JWT + emails + GST math + image resize.
//
//    ✅ LOW COUPLING ("Depend on a simple contract, not a hardcoded tool"):
//       CheckoutService expects ANY object with .send(to, msg) via constructor.
//       Tomorrow you can swap Twilio → SendGrid → WhatsApp → Test Mock without touching CheckoutService.
//       ❌ High Coupling: const twilio = require('twilio'); twilio.messages.create(...) inside CheckoutService.
// ────────────────────────────────────────────────────────────

class TokenHelper {
  sign(payload) {
    return Buffer.from(JSON.stringify({ ...payload, iat: Date.now() })).toString("base64");
  }
  verify(token) {
    try {
      return JSON.parse(Buffer.from(token, "base64").toString("utf8"));
    } catch {
      return null;
    }
  }
}

// Low Coupling: receives `notifier` (could be Email, SMS, or Mock in tests)
class CheckoutService {
  constructor(notifier) {
    this.notifier = notifier;
  }
  complete(order, recipient) {
    const receipt = formatOrderResponse(computeOrderPricing(order));
    const notification = this.notifier.send(recipient, `Order confirmed: ${receipt.summary}`);
    return { receipt, notification };
  }
}

module.exports = {
  calculateInvoice,
  createSlug,
  toPublicUser,
  validateOrderInput,
  computeOrderPricing,
  formatOrderResponse,
  TokenHelper,
  CheckoutService,
};
