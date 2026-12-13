// ============================================================
// 📁 src/patterns/factory/NotificationFactory.fp.js
// PATTERN: Factory (Functional Programming Style)
// ============================================================
//
// 🧠 WHAT IS FACTORY?
//   A central creator function builds and returns the right object
//   based on a `channel` type, so callers never hardcode creation logic.
//   Adding a new channel (e.g. WhatsApp) only requires adding one key
//   to `notificationCreators` (Open/Closed Principle).
//
// 🔁 FP CONCEPTS USED:
//   - Lookup map of pure creator functions (`notificationCreators`)
//   - Frozen data objects (`Object.freeze`)
//
// 🆚 CLASS vs FP:
//   Class: NotificationFactory.create("sms", payload).send()
//   FP:    createNotification("sms", payload).send()
// ============================================================

// ── Pure Creator Functions per Channel ───────────────────────
const notificationCreators = Object.freeze({
  email: ({ to, subject = "Notification", body }) => ({
    channel: "email",
    to,
    subject,
    body,
    send: () => ({
      channel: "email",
      status: "sent",
      to,
      subject,
      preview: `📧 Email sent to ${to}: "${body}"`,
    }),
  }),

  sms: ({ phone, body }) => ({
    channel: "sms",
    phone,
    body,
    send: () => ({
      channel: "sms",
      status: "sent",
      phone,
      preview: `📱 SMS sent to ${phone}: "${body}"`,
    }),
  }),

  push: ({ deviceToken, title = "Alert", body }) => ({
    channel: "push",
    deviceToken,
    title,
    body,
    send: () => ({
      channel: "push",
      status: "sent",
      deviceToken,
      preview: `🔔 Push sent [${deviceToken}]: "${title} — ${body}"`,
    }),
  }),
});

// ── Factory Function (replaces switch-case class) ────────────
const createNotification = (channel, payload) => {
  const creator = notificationCreators[channel];
  if (!creator) {
    throw new Error(
      `Unknown notification channel: "${channel}". Use ${Object.keys(notificationCreators).join(" | ")}`,
    );
  }
  return Object.freeze(creator(payload));
};

// Convenience helper: create + send in one step
//
// 💡 REAL-WORLD NOTE ON .send():
//   In this demo, .send() returns a fake preview object so it works without API keys.
//   In production, .send() is `async` and calls the real provider SDK (or a queue like BullMQ/SQS):
//     - email → await transporter.sendMail(...)  (Nodemailer / Resend / SendGrid)
//     - sms   → await twilioClient.messages.create(...)
//     - push  → await firebaseAdmin.messaging().send(...)
//   The Factory call itself stays identical: await createNotification(channel, payload).send()
const sendNotification = (channel, payload) =>
  createNotification(channel, payload).send();

const supportedChannels = () => Object.keys(notificationCreators);

module.exports = {
  createNotification,
  sendNotification,
  supportedChannels,
  notificationCreators,
};
