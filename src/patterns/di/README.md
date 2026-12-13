# 🟠 Dependency Injection (DI) Pattern

> Implemented in [`Container.js`](./Container.js) (Class) and [`Container.fp.js`](./Container.fp.js) (Functional).

## Why We Need It
When a service hardcodes `new EmailService()` or `require('./db')` inside itself, it becomes **impossible to unit-test** without hitting real external services and **impossible to swap** per environment.

## Real-World Uses
1. **Offline Unit Testing:** Inject a fake `{ send: () => "ok" }` into `OrderService` so tests run in milliseconds without sending real emails or charging cards.
2. **Dev vs Prod Swapping:** Inject `LocalStorage` in development and `S3Storage` in production from one startup config.
3. **Large App Wiring:** Frameworks like **NestJS**, **Awilix**, and **Spring Boot** wire 20+ interconnected services and manage singleton vs per-request lifecycles automatically.
