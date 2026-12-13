// ============================================================
// 📁 src/patterns/adapter/PaymentAdapter.fp.js
// PATTERN: Adapter (Functional Programming Style)
// ============================================================
//
// 🧠 WHAT IS ADAPTER?
//   Bridge incompatible external APIs/SDKs into one unified interface
//   that your application expects: `{ charge(req), refund(txId) }`.
//   Stripe and Razorpay have completely different method names and
//   payloads; each adapter translates them into the same contract.
//
// 🔁 FP CONCEPTS USED:
//   - Pure data transformation (App Format → SDK Format → Unified Format)
//   - Registry map (`paymentAdapters`) for provider lookup
//
// 🆚 CLASS vs FP:
//   Class: new StripeAdapter().charge({ amount, currency, description })
//   FP:    getPaymentAdapter("stripe").charge({ amount, currency, description })
// ============================================================

// ── Incompatible External SDKs (represented as plain function objects) ──
const stripeSdk = {
  createPaymentIntent: (amountInCents, curr, desc) => ({
    id: `pi_stripe_${Date.now()}`,
    object: "payment_intent",
    amount: amountInCents,
    currency: curr,
    description: desc,
    status: "succeeded",
    provider: "stripe",
  }),
  refundPaymentIntent: (paymentIntentId) => ({
    refundId: `re_stripe_${Date.now()}`,
    status: "refunded",
    original: paymentIntentId,
  }),
};

const razorpaySdk = {
  orders_create: (options) => ({
    id: `order_rzp_${Date.now()}`,
    entity: "order",
    amount: options.amount, // paise
    currency: options.currency,
    notes: options.notes,
    status: "created",
    provider: "razorpay",
  }),
  payments_refund: (paymentId, amount) => ({
    id: `rfnd_rzp_${Date.now()}`,
    status: "processed",
    paymentId,
    amount,
  }),
};

// ── Functional Adapters (translate incompatible APIs → unified contract) ──
const createStripeAdapter = (sdk = stripeSdk) =>
  Object.freeze({
    providerName: "stripe",
    charge: ({ amount, currency, description }) => {
      const amountInCents = Math.round(amount * 100);
      const raw = sdk.createPaymentIntent(amountInCents, currency, description);
      return {
        success: raw.status === "succeeded",
        transactionId: raw.id,
        provider: "stripe",
        amount,
        currency,
        raw,
      };
    },
    refund: (transactionId) => {
      const raw = sdk.refundPaymentIntent(transactionId);
      return {
        success: raw.status === "refunded",
        refundId: raw.refundId,
        provider: "stripe",
        raw,
      };
    },
  });

const createRazorpayAdapter = (sdk = razorpaySdk) =>
  Object.freeze({
    providerName: "razorpay",
    charge: ({ amount, currency, description }) => {
      const amountInPaise = Math.round(amount * 100);
      const raw = sdk.orders_create({
        amount: amountInPaise,
        currency: currency.toUpperCase(),
        notes: { description },
      });
      return {
        success: raw.status === "created",
        transactionId: raw.id,
        provider: "razorpay",
        amount,
        currency,
        raw,
      };
    },
    refund: (transactionId) => {
      const raw = sdk.payments_refund(transactionId, 0);
      return {
        success: raw.status === "processed",
        refundId: raw.id,
        provider: "razorpay",
        raw,
      };
    },
  });

// ── Registry Map (replaces switch statement) ─────────────────
const paymentAdapters = Object.freeze({
  stripe: createStripeAdapter,
  razorpay: createRazorpayAdapter,
});

const getPaymentAdapter = (provider) => {
  const build = paymentAdapters[provider];
  if (!build) {
    throw new Error(
      `Unknown payment provider: "${provider}". Use ${Object.keys(paymentAdapters).join(" | ")}`,
    );
  }
  return build();
};

module.exports = {
  getPaymentAdapter,
  createStripeAdapter,
  createRazorpayAdapter,
};
