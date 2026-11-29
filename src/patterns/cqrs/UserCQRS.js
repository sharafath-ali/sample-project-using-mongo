// ============================================================
// 📁 src/patterns/cqrs/UserCQRS.js
// PATTERN: CQRS (Command Query Responsibility Segregation)
// ============================================================
//
// 🧠 WHAT IS CQRS?
//   "Separate the READ model from the WRITE model."
//
//   Traditional approach (problem):
//     UserService.getUser(id)        // read
//     UserService.createUser(data)   // write
//     UserService.updateUser(...)    // write
//     → ONE service does everything → gets bloated, hard to optimise
//
//   CQRS approach:
//     QueryHandler  → handles all READS  (optimised for speed, projections)
//     CommandHandler→ handles all WRITES (optimised for consistency, validation)
//
//   Commands: CREATE_USER, UPDATE_USER, DELETE_USER
//   Queries:  GET_USER, LIST_USERS, SEARCH_USERS
//
// 🔁 WHERE YOU USE IT WITHOUT KNOWING:
//   - Mongoose: .find() (query) vs .save() (command) — separation exists!
//   - REST API: GET endpoints vs POST/PUT/DELETE
//   - Redux: Selectors (query) vs Actions/Reducers (command)
//   - Event Sourcing — usually paired with CQRS
//   - Microservices: read service vs write service
//
// 🛠️ REAL-WORLD USE-CASE HERE:
//   In-memory CQRS: Commands go through validation + command bus,
//   Queries go through a read-optimised query handler.
//   Command execution emits events (links to Observer pattern!).
// ============================================================

// ── In-memory data store (read model + write model) ──────────
let writeStore = []; // write side: source of truth
let readStore  = []; // read side: optimised projection (denormalised)
let nextId = 1;
const commandLog = []; // audit log of all commands

// ═══════════════════════════════════════════════════════════
//  COMMAND SIDE — handles all mutations (CUD)
// ═══════════════════════════════════════════════════════════

class CommandBus {
  constructor() {
    this._handlers = new Map();
  }

  register(commandType, handler) {
    this._handlers.set(commandType, handler);
    return this;
  }

  async execute(command) {
    const handler = this._handlers.get(command.type);
    if (!handler) throw new Error(`No handler for command: ${command.type}`);

    // Validate
    handler.validate(command.payload);

    // Execute
    const result = await handler.handle(command.payload);

    // Log the command (audit trail)
    commandLog.push({
      type:      command.type,
      payload:   command.payload,
      result,
      executedAt: new Date().toISOString(),
    });

    return result;
  }
}

// ── Command Handlers ─────────────────────────────────────────

const CreateUserHandler = {
  validate(payload) {
    if (!payload.name)  throw new Error("name is required");
    if (!payload.email) throw new Error("email is required");
    if (writeStore.find((u) => u.email === payload.email)) {
      throw new Error(`email "${payload.email}" already exists`);
    }
  },
  handle(payload) {
    const user = {
      id:        String(nextId++),
      name:      payload.name,
      email:     payload.email,
      role:      payload.role || "user",
      isActive:  true,
      createdAt: new Date().toISOString(),
    };
    writeStore.push(user);
    // Sync read model (in real CQRS this is done via events asynchronously)
    readStore.push({ ...user, _readOptimised: true });
    return { created: true, user };
  },
};

const UpdateUserHandler = {
  validate(payload) {
    if (!payload.id) throw new Error("id is required");
  },
  handle(payload) {
    const idx = writeStore.findIndex((u) => u.id === String(payload.id));
    if (idx === -1) throw new Error(`User ${payload.id} not found`);
    const { id, ...updates } = payload;
    writeStore[idx] = { ...writeStore[idx], ...updates };
    // Sync read model
    const rIdx = readStore.findIndex((u) => u.id === String(id));
    if (rIdx !== -1) readStore[rIdx] = { ...writeStore[idx], _readOptimised: true };
    return { updated: true, user: writeStore[idx] };
  },
};

const DeleteUserHandler = {
  validate(payload) {
    if (!payload.id) throw new Error("id is required");
  },
  handle(payload) {
    const idx = writeStore.findIndex((u) => u.id === String(payload.id));
    if (idx === -1) throw new Error(`User ${payload.id} not found`);
    const removed = writeStore.splice(idx, 1)[0];
    readStore = readStore.filter((u) => u.id !== String(payload.id));
    return { deleted: true, user: removed };
  },
};

// ═══════════════════════════════════════════════════════════
//  QUERY SIDE — handles all reads (R) — optimised for reads
// ═══════════════════════════════════════════════════════════

class QueryBus {
  constructor() {
    this._handlers = new Map();
  }

  register(queryType, handler) {
    this._handlers.set(queryType, handler);
    return this;
  }

  async execute(query) {
    const handler = this._handlers.get(query.type);
    if (!handler) throw new Error(`No handler for query: ${query.type}`);
    return handler.handle(query.payload || {});
  }
}

const GetUserQuery = {
  handle({ id }) {
    const user = readStore.find((u) => u.id === String(id));
    if (!user) throw new Error(`User ${id} not found`);
    return user;
  },
};

const ListUsersQuery = {
  handle({ role, isActive } = {}) {
    let users = [...readStore];
    if (role)     users = users.filter((u) => u.role === role);
    if (typeof isActive === "boolean") users = users.filter((u) => u.isActive === isActive);
    return { users, count: users.length };
  },
};

const GetCommandLogQuery = {
  handle() {
    return { commands: commandLog, total: commandLog.length };
  },
};

// ── Wire up the buses ─────────────────────────────────────────
const commandBus = new CommandBus()
  .register("CREATE_USER", CreateUserHandler)
  .register("UPDATE_USER", UpdateUserHandler)
  .register("DELETE_USER", DeleteUserHandler);

const queryBus = new QueryBus()
  .register("GET_USER",        GetUserQuery)
  .register("LIST_USERS",      ListUsersQuery)
  .register("GET_COMMAND_LOG", GetCommandLogQuery);

module.exports = { commandBus, queryBus };
