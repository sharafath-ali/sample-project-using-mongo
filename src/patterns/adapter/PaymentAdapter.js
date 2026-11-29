// ============================================================
// 📁 src/patterns/adapter/PaymentAdapter.js
// PATTERN: Adapter
// ============================================================
//
// 🧠 WHAT IS ADAPTER?
//   "Convert the interface of a class into another interface that
//    clients expect. Adapter lets classes work together that
//    couldn't otherwise because of incompatible interfaces."
//
//   Think of it like a plug adapter: your laptop charger (US plug)
//   works in India because the ADAPTER converts the interface.
//   Your laptop doesn't change, the socket doesn't change —
//   only the adapter bridges them.
//
// 🔁 WHERE YOU USE IT WITHOUT KNOWING:
//   - mongoose models wrap raw MongoDB driver (adapter!)
//   - axios wraps XMLHttpRequest / http module
//   - express.Router wraps Node's http.IncomingMessage
//   - Zod / Joi: wraps raw JS types with a validation interface
//   - Payment SDKs: Stripe, Razorpay have different APIs — 
//     you write an adapter so your code calls ONE unified interface
//
// 🛠️ REAL-WORLD USE-CASE HERE:
//   Two payment providers (Stripe-like, Razorpay-like) have
//   COMPLETELY different method names and payloads.
//   The Adapter gives both a SINGLE common interface:
//     adapter.charge({ amount, currency, description })
//   Your app calls ONE method — doesn't matter which provider is under the hood.
// ============================================================

// ── Adaptee 1: Stripe-like SDK (incompatible raw interface) ──

class StripeSDK {
  // Stripe's real method signature is completely different
  createPaymentIntent(amountInCents, curr, desc) {
    // In real life: Stripe API call here
    return {
      id: `pi_stripe_${Date.now()}`,
      object: "payment_intent",
      amount: amountInCents,
      currency: curr,
      description: desc,
      status: "succeeded",
      provider: "stripe",
    };
  }
  refundPaymentIntent(paymentIntentId) {
    return { refundId: `re_stripe_${Date.now()}`, status: "refunded", original: paymentIntentId };
  }
}

// ── Adaptee 2: Razorpay-like SDK (different incompatible interface) ──

class RazorpaySDK {
  // Razorpay uses rupees (paise), different field names
  orders_create(options) {
    return {
      id: `order_rzp_${Date.now()}`,
      entity: "order",
      amount: options.amount,     // in paise
      currency: options.currency,
      notes: options.notes,
      status: "created",
      provider: "razorpay",
    };
  }
  payments_refund(paymentId, amount) {
    return { id: `rfnd_rzp_${Date.now()}`, status: "processed", paymentId, amount };
  }
}

// ── Target Interface (what YOUR app expects) ─────────────────
// charge({ amount, currency, description }) → { success, transactionId, provider, raw }
// refund(transactionId)                    → { success, refundId, provider, raw }

// ── Adapter for Stripe ───────────────────────────────────────

class StripeAdapter {
  constructor() {
    this.sdk = new StripeSDK();
    this.providerName = "stripe";
  }

  // YOUR unified interface:
  charge({ amount, currency, description }) {
    // Bridge: convert your format → Stripe's format
    const amountInCents = Math.round(amount * 100);
    const raw = this.sdk.createPaymentIntent(amountInCents, currency, description);
    return {
      success: raw.status === "succeeded",
      transactionId: raw.id,
      provider: this.providerName,
      amount,
      currency,
      raw,
    };
  }

  refund(transactionId) {
    const raw = this.sdk.refundPaymentIntent(transactionId);
    return {
      success: raw.status === "refunded",
      refundId: raw.refundId,
      provider: this.providerName,
      raw,
    };
  }
}

// ── Adapter for Razorpay ─────────────────────────────────────

class RazorpayAdapter {
  constructor() {
    this.sdk = new RazorpaySDK();
    this.providerName = "razorpay";
  }

  // YOUR unified interface (SAME as StripeAdapter!):
  charge({ amount, currency, description }) {
    // Bridge: convert your format → Razorpay's format
    const amountInPaise = Math.round(amount * 100);
    const raw = this.sdk.orders_create({
      amount: amountInPaise,
      currency: currency.toUpperCase(),
      notes: { description },
    });
    return {
      success: raw.status === "created",
      transactionId: raw.id,
      provider: this.providerName,
      amount,
      currency,
      raw,
    };
  }

  refund(transactionId) {
    const raw = this.sdk.payments_refund(transactionId, 0);
    return {
      success: raw.status === "processed",
      refundId: raw.id,
      provider: this.providerName,
      raw,
    };
  }
}

// ── Provider Registry ────────────────────────────────────────

function getPaymentAdapter(provider) {
  switch (provider) {
    case "stripe":   return new StripeAdapter();
    case "razorpay": return new RazorpayAdapter();
    default:
      throw new Error(`Unknown payment provider: "${provider}". Use stripe | razorpay`);
  }
}

module.exports = { getPaymentAdapter, StripeAdapter, RazorpayAdapter };
