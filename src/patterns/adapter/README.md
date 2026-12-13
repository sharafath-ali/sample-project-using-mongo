# 🔴 Adapter Pattern

> Implemented in [`PaymentAdapter.js`](./PaymentAdapter.js) (Class) and [`PaymentAdapter.fp.js`](./PaymentAdapter.fp.js) (Functional).

## Why We Need It
External SDKs and 3rd-party APIs never match your app's data format or method names. Without an Adapter, your business logic becomes tightly coupled to Stripe's or Razorpay's exact API — making provider switches painful.

## Real-World Uses
1. **Payment Gateways (Stripe vs Razorpay):** Wrap `createPaymentIntent()` and `orders.create()` behind one `.charge()` and `.refund()` contract.
2. **Normalizing 3rd-Party `GET` APIs:** Convert different weather, maps, or flight API JSON responses into one consistent shape for your frontend.
3. **Provider Migrations:** Switch SMS (Twilio → AWS SNS) or Email (SendGrid → Resend) by writing one new adapter with zero controller changes.
4. **ORMs & HTTP Clients:** `mongoose` adapts the raw MongoDB driver; `axios` adapts Node's `http` module.
