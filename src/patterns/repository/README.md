# 🟣 Repository Pattern

> Implemented in [`ProductRepository.js`](./ProductRepository.js) (Class) and [`ProductRepository.fp.js`](./ProductRepository.fp.js) (Functional + MongoDB).

## Why We Need It
Without Repository, Mongoose/SQL queries are copy-pasted directly inside controllers. Changing a query or migrating databases forces you to hunt through dozens of controller files.

## Real-World Uses
1. **Centralizing Queries:** Complex queries, `.populate()`, `.lean()`, and MongoDB aggregations live in one place.
2. **Database / ORM Migration:** Moving from Mongoose (MongoDB) to Prisma (PostgreSQL) only requires updating the repository — controllers stay untouched.
3. **Clean Unit Testing:** Controllers/services can be tested with a mock repository without spinning up a real MongoDB instance.
4. **Query Optimization:** Ensures filtering and sorting happen inside MongoDB (using indexes) rather than in JavaScript memory.
