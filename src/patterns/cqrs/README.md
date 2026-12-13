# ⚡ CQRS Pattern (Command Query Responsibility Segregation)

> Implemented in [`UserCQRS.js`](./UserCQRS.js) (Class) and [`UserCQRS.fp.js`](./UserCQRS.fp.js) (Functional).

## Why We Need It
In high-traffic systems, **reads (95%)** and **writes (5%)** have completely different needs. Using one bloated model for both forces slow multi-table joins on reads or compromises validation on writes.

## Real-World Uses
1. **Independent Read/Write Scaling:** Send `GET` queries to **Redis** or **MongoDB Read Replicas**, while `POST/PUT/DELETE` commands hit the **Primary DB** with strict transactions.
2. **Pre-Joined Read Models:** Avoid slow `$lookup` joins on dashboards by maintaining a flat, read-optimized summary collection.
3. **Audit Trails & Compliance:** Every write is an explicit command (`CREATE_USER`, `UPDATE_USER`), making it easy to log who changed what and when.
