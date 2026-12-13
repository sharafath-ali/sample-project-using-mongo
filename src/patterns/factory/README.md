# 🟡 Factory Pattern

> Implemented in [`NotificationFactory.js`](./NotificationFactory.js) (Class) and [`NotificationFactory.fp.js`](./NotificationFactory.fp.js) (Functional).

## Why We Need It
Without Factory, controllers are littered with `if/else` or `switch` blocks deciding which class to instantiate (`new EmailNotification()` vs `new SMSNotification()`). Adding a new type forces you to edit every file that creates it.

## Real-World Uses
1. **Multi-Channel Notifications:** `createNotification(channel, payload)` routes to SendGrid (`email`), Twilio (`sms`), or Firebase (`push`).
2. **File Storage Drivers:** Switch between `S3Storage` (production) and `LocalDiskStorage` (dev) based on `.env`.
3. **Document / Report Exporters:** `?format=pdf|csv|xlsx` returns the matching generator with the same `.export()` method.
4. **Express & Mongoose:** `express.Router()` and `mongoose.model("User", schema)` are built-in factories.
