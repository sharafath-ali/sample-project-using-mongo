# 🔵 Singleton Pattern

> Implemented in [`Logger.js`](./Logger.js) (Class) and [`Logger.fp.js`](./Logger.fp.js) (Functional).

## Why We Need It
Without Singleton, every file that imports a database client, logger, or config would create a **brand-new instance** — opening thousands of duplicate DB connections or scattering logs across separate objects.

## Real-World Uses
1. **Database Connection Pools (MongoDB / PostgreSQL):** One shared pool created at startup and reused across all requests.
2. **Redis / Cache Clients:** One shared client manages sockets, retries, and pub/sub across the entire app.
3. **App-Wide Logger & Config:** Winston/Pino loggers or `.env` config initialized once so every module writes to the same stream.
4. **Node.js `require()` Cache:** Node automatically caches module exports, making `module.exports = new UserRepository()` a singleton.
