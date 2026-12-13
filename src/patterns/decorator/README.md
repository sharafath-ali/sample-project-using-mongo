# 🎁 Decorator Pattern

> Implemented in [`ResponseDecorator.js`](./ResponseDecorator.js) (Functional Higher-Order Functions).

## Why We Need It
Without Decorator, cross-cutting features like caching, timing, logging, and retries get mixed directly into business logic. Decorator lets you **wrap** a function with extra behavior without modifying the original function.

## Real-World Uses
1. **Caching, Timing & Retries:** Stack `withTiming(withCaching(withRetry(fetchUserData)))` around any data fetcher or flaky 3rd-party API call.
2. **Express `asyncHandler`:** Wrap async route handlers so thrown errors automatically forward to `next(err)` without repeating `try/catch`.
3. **NestJS / TypeScript Decorators:** `@UseGuards(AuthGuard)` and `@UseInterceptors(CacheInterceptor)` attach auth and caching dynamically.
4. **Mongoose Plugins:** `schema.plugin(fn)` adds reusable fields or methods across multiple schemas.
