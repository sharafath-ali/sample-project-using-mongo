// ============================================================
// 📁 src/patterns/factory/NotificationFactory.js
// PATTERN: Factory
// ============================================================
//
// 🧠 WHAT IS FACTORY?
//   "Let a factory function/class CREATE the right object for you
//    based on a TYPE — the caller doesn't know (or care) which
//    exact class is instantiated."
//
// 🔁 WHERE YOU USE IT WITHOUT KNOWING:
//   - express.Router()         → Router factory
//   - mongoose.model('User')   → Model factory
//   - new Error(msg)           → Error objects are factory-ish
//   - switch-case routing      → Different handlers based on type
//
// 🛠️ REAL-WORLD USE-CASE HERE:
//   Notification system: based on `channel` (email/sms/push),
//   the factory creates the right notifier class.
//   The controller just calls factory.create('email') — done!
// ============================================================

// ── Concrete Notification Classes ───────────────────────────

class EmailNotification {
  constructor(payload) {
    this.channel = "email";
    this.to = payload.to;
    this.subject = payload.subject || "Notification";
    this.body = payload.body;
  }

  send() {
    // In real life: call nodemailer / SendGrid here
    return {
      channel: this.channel,
      status: "sent",
      to: this.to,
      subject: this.subject,
      preview: `📧 Email sent to ${this.to}: "${this.body}"`,
    };
  }
}

class SMSNotification {
  constructor(payload) {
    this.channel = "sms";
    this.phone = payload.phone;
    this.body = payload.body;
  }

  send() {
    // In real life: call Twilio here
    return {
      channel: this.channel,
      status: "sent",
      phone: this.phone,
      preview: `📱 SMS sent to ${this.phone}: "${this.body}"`,
    };
  }
}

class PushNotification {
  constructor(payload) {
    this.channel = "push";
    this.deviceToken = payload.deviceToken;
    this.title = payload.title || "Alert";
    this.body = payload.body;
  }

  send() {
    // In real life: call Firebase FCM here
    return {
      channel: this.channel,
      status: "sent",
      deviceToken: this.deviceToken,
      preview: `🔔 Push sent [${this.deviceToken}]: "${this.title} — ${this.body}"`,
    };
  }
}

// ── The Factory ──────────────────────────────────────────────

class NotificationFactory {
  /**
   * create(channel, payload)
   *   channel: 'email' | 'sms' | 'push'
   *   payload: channel-specific data
   *
   *  → Returns the correct notification object (switch routing!)
   */
  static create(channel, payload) {
    switch (channel) {
      case "email": return new EmailNotification(payload);
      case "sms":   return new SMSNotification(payload);
      case "push":  return new PushNotification(payload);
      default:
        throw new Error(`Unknown notification channel: "${channel}". Use email | sms | push`);
    }
  }

  static supportedChannels() {
    return ["email", "sms", "push"];
  }
}

module.exports = NotificationFactory;
