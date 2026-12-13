// ============================================================
// 📁 src/patterns/cqrs/UserCQRS.fp.js
// PATTERN: CQRS (Functional Programming Style)
// ============================================================
//
// 🧠 WHAT IS CQRS?
//   Command Query Responsibility Segregation separates write
//   operations (Commands: validate + mutate + audit log) from
//   read operations (Queries: fast projections from readStore).
//
// 🔁 FP CONCEPTS USED:
//   - Separate handler maps (`commandHandlers` vs `queryHandlers`)
//   - Immutable updates to `writeStore`, `readStore`, and `commandLog`
//
// 🆚 CLASS vs FP:
//   Class: commandBus.execute({ type: "CREATE_USER", payload })
//   FP:    executeCommand({ type: "CREATE_USER", payload })
// ============================================================

// ── State (module-scoped, updated immutably) ─────────────────
let writeStore = [];
let readStore = [];
let commandLog = [];
let nextId = 1;

// ── Command Handlers (Mutations / Writes) ────────────────────
const commandHandlers = Object.freeze({
  CREATE_USER: {
    validate: (payload) => {
      if (!payload.name) throw new Error("name is required");
      if (!payload.email) throw new Error("email is required");
      if (writeStore.some((u) => u.email === payload.email)) {
        throw new Error(`email "${payload.email}" already exists`);
      }
    },
    handle: (payload) => {
      const user = {
        id: String(nextId++),
        name: payload.name,
        email: payload.email,
        role: payload.role || "user",
        isActive: true,
        createdAt: new Date().toISOString(),
      };
      writeStore = [...writeStore, user];
      readStore = [...readStore, { ...user, _readOptimised: true }];
      return { created: true, user };
    },
  },

  UPDATE_USER: {
    validate: (payload) => {
      if (!payload.id) throw new Error("id is required");
    },
    handle: ({ id, ...updates }) => {
      const existing = writeStore.find((u) => u.id === String(id));
      if (!existing) throw new Error(`User ${id} not found`);
      const updated = { ...existing, ...updates };
      writeStore = writeStore.map((u) => (u.id === String(id) ? updated : u));
      readStore = readStore.map((u) =>
        u.id === String(id) ? { ...updated, _readOptimised: true } : u
      );
      return { updated: true, user: updated };
    },
  },

  DELETE_USER: {
    validate: (payload) => {
      if (!payload.id) throw new Error("id is required");
    },
    handle: ({ id }) => {
      const existing = writeStore.find((u) => u.id === String(id));
      if (!existing) throw new Error(`User ${id} not found`);
      writeStore = writeStore.filter((u) => u.id !== String(id));
      readStore = readStore.filter((u) => u.id !== String(id));
      return { deleted: true, user: existing };
    },
  },
});

// ── Query Handlers (Reads / Pure Projections) ────────────────
const queryHandlers = Object.freeze({
  GET_USER: ({ id }) => {
    const user = readStore.find((u) => u.id === String(id));
    if (!user) throw new Error(`User ${id} not found`);
    return user;
  },

  LIST_USERS: ({ role, isActive } = {}) => {
    const users = readStore.filter((u) => {
      if (role && u.role !== role) return false;
      if (typeof isActive === "boolean" && u.isActive !== isActive) return false;
      return true;
    });
    return { users, count: users.length };
  },

  GET_COMMAND_LOG: () => ({
    commands: [...commandLog],
    total: commandLog.length,
  }),
});

// ── Functional Dispatchers (no `class`) ──────────────────────
const executeCommand = async ({ type, payload }) => {
  const handler = commandHandlers[type];
  if (!handler) throw new Error(`No handler for command: ${type}`);
  handler.validate(payload);
  const result = await handler.handle(payload);
  commandLog = [
    ...commandLog,
    { type, payload, result, executedAt: new Date().toISOString() },
  ];
  return result;
};

const executeQuery = async ({ type, payload = {} }) => {
  const handler = queryHandlers[type];
  if (!handler) throw new Error(`No handler for query: ${type}`);
  return handler(payload);
};

module.exports = {
  executeCommand,
  executeQuery,
  commandHandlers,
  queryHandlers,
};
