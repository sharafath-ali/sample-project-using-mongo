// ============================================================
// 📁 src/controllers/patternController.js
// Controllers for all 10 design pattern demo routes
// ============================================================

const Logger              = require("../patterns/singleton/Logger");
const NotificationFactory = require("../patterns/factory/NotificationFactory");
const { DataSorter, getStrategy } = require("../patterns/strategy/SortStrategy");
const { getPaymentAdapter }       = require("../patterns/adapter/PaymentAdapter");
const productRepo                 = require("../patterns/repository/ProductRepository");
const { container }               = require("../patterns/di/Container");
const { buildOrderPipeline }      = require("../patterns/middleware/Pipeline");
const { userEventBus }            = require("../patterns/observer/EventBus");
const { decoratedFetchUser, withLogging, withTiming, withRetry, fetchUserData } = require("../patterns/decorator/ResponseDecorator");
const { commandBus, queryBus }    = require("../patterns/cqrs/UserCQRS");

// ============================================================
// 1. SINGLETON — Logger
// ============================================================

exports.getSingletonInfo = (req, res) => {
  const logger1 = Logger.getInstance();
  const logger2 = Logger.getInstance();
  logger1.info("getSingletonInfo was called", { route: req.path });
  res.json({
    pattern: "Singleton",
    explanation: "No matter how many times you call Logger.getInstance(), you always get the SAME object.",
    sameInstance: logger1 === logger2,
    instanceId: logger1.instanceId,
    createdAt: logger1.createdAt,
    totalLogsSoFar: logger1.getLogs().length,
    realWorldExamples: [
      "mongoose itself (one connection shared globally)",
      "require('./db') — Node module cache = singleton!",
      "Winston/Pino logger instances",
      "express app = created once, used everywhere",
    ],
  });
};

exports.addLog = (req, res) => {
  const logger = Logger.getInstance();
  const { level = "info", message = "Hello from Singleton!", meta = {} } = req.body;
  const validLevels = ["info", "warn", "error"];
  if (!validLevels.includes(level)) {
    return res.status(400).json({ error: `level must be one of: ${validLevels.join(", ")}` });
  }
  const entry = logger[level](message, meta);
  res.status(201).json({
    pattern: "Singleton",
    explanation: "This log was stored in the SINGLE shared Logger instance.",
    instanceId: logger.instanceId,
    entry,
    totalLogs: logger.getLogs().length,
  });
};

exports.getLogs = (req, res) => {
  const logger = Logger.getInstance();
  const { level } = req.query;
  const logs = logger.getLogs(level);
  res.json({ pattern: "Singleton", instanceId: logger.instanceId, filter: level || "all", count: logs.length, logs });
};

// ============================================================
// 2. FACTORY — Notification sender
// ============================================================

exports.sendNotification = (req, res) => {
  const { channel, ...payload } = req.body;
  if (!channel) {
    return res.status(400).json({
      error: "channel is required",
      supported: NotificationFactory.supportedChannels(),
      examples: {
        email: { channel: "email", to: "user@example.com", subject: "Hi!", body: "Hello from factory" },
        sms:   { channel: "sms",   phone: "+919999999999", body: "Your OTP is 1234" },
        push:  { channel: "push",  deviceToken: "abc123", title: "Alert", body: "New message!" },
      },
    });
  }
  try {
    const notifier = NotificationFactory.create(channel, payload);
    const result   = notifier.send();
    res.json({
      pattern: "Factory",
      explanation: "NotificationFactory.create(channel) ran a switch-case internally and returned the right class.",
      instanceType: notifier.constructor.name,
      result,
      realWorldExamples: ["express.Router()", "mongoose.model('User')", "switch-case routing", "DB driver selection"],
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

// ============================================================
// 3. STRATEGY — Sorting  ("In Out Same Ayirikum")
// ============================================================

exports.sortData = (req, res) => {
  const { strategy = "name", items } = req.body;
  if (!items || !Array.isArray(items)) {
    return res.status(400).json({
      error: "items must be an array",
      strategies: ["name", "date", "score"],
      example: {
        strategy: "score",
        items: [
          { name: "Post A", score: 10, createdAt: "2024-01-01" },
          { name: "Post B", score: 55, createdAt: "2024-03-15" },
          { name: "Post C", score: 23, createdAt: "2024-02-10" },
        ],
      },
    });
  }
  try {
    const sorter = new DataSorter(getStrategy(strategy));
    const output = sorter.sort(items);
    res.json({
      pattern: "Strategy",
      explanation: "Same input/output shape. Only the internal algorithm swaps. Try 'name', 'date', 'score'.",
      input: { count: items.length, items },
      output,
      realWorldExamples: ["Array.sort() comparator", "Passport.js strategies", "mongoose .sort()", "Payment gateways"],
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

// ============================================================
// 4. ADAPTER — Payment providers
// ============================================================

exports.makePayment = (req, res) => {
  const { provider, amount, currency = "INR", description = "Demo payment" } = req.body;
  if (!provider || !amount) {
    return res.status(400).json({ error: "provider and amount are required", providers: ["stripe", "razorpay"] });
  }
  try {
    const adapter = getPaymentAdapter(provider);
    const result  = adapter.charge({ amount, currency, description });
    res.json({
      pattern: "Adapter",
      explanation: "Same .charge() interface for both Stripe and Razorpay. The adapter bridges incompatible SDKs.",
      adapterUsed: adapter.constructor.name,
      result,
      realWorldExamples: ["mongoose wraps MongoDB driver", "axios wraps http", "Zod adapts raw objects"],
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

exports.refundPayment = (req, res) => {
  const { provider, transactionId } = req.body;
  if (!provider || !transactionId) return res.status(400).json({ error: "provider and transactionId are required" });
  try {
    const adapter = getPaymentAdapter(provider);
    const result  = adapter.refund(transactionId);
    res.json({ pattern: "Adapter", adapterUsed: adapter.constructor.name, result });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

// ============================================================
// 5. REPOSITORY — Product store
// ============================================================

exports.listProducts = (req, res) => {
  const { category, maxPrice } = req.query;
  let products;
  let queryUsed;

  if (category) {
    products = productRepo.findByCategory(category);
    queryUsed = `findByCategory("${category}")`;
  } else if (maxPrice) {
    products = productRepo.findUnderPrice(Number(maxPrice));
    queryUsed = `findUnderPrice(${maxPrice})`;
  } else {
    products = productRepo.findAll();
    queryUsed = "findAll()";
  }

  res.json({
    pattern: "Repository",
    explanation: "Controller calls repository methods — never touches the data source directly. Swap DB without changing this controller.",
    queryUsed,
    count: products.length,
    products,
    realWorldExamples: [
      "Your own BaseRepository.js + UserRepository.js in this project!",
      "TypeORM Repository<User>",
      "Prisma client methods",
      "Sequelize Model.findAll()",
    ],
  });
};

exports.getProduct = (req, res) => {
  const product = productRepo.findById(req.params.id);
  if (!product) return res.status(404).json({ error: `Product ${req.params.id} not found` });
  res.json({ pattern: "Repository", product });
};

exports.createProduct = (req, res) => {
  const { name, category, price, stock } = req.body;
  if (!name || !category || price == null) {
    return res.status(400).json({ error: "name, category, price are required" });
  }
  const product = productRepo.create({ name, category, price, stock: stock ?? 0 });
  res.status(201).json({ pattern: "Repository", created: true, product });
};

exports.updateProduct = (req, res) => {
  const product = productRepo.updateById(req.params.id, req.body);
  if (!product) return res.status(404).json({ error: `Product ${req.params.id} not found` });
  res.json({ pattern: "Repository", updated: true, product });
};

exports.deleteProduct = (req, res) => {
  const product = productRepo.deleteById(req.params.id);
  if (!product) return res.status(404).json({ error: `Product ${req.params.id} not found` });
  res.json({ pattern: "Repository", deleted: true, product });
};

exports.lowStockAlert = (req, res) => {
  const threshold = Number(req.query.threshold) || 20;
  const products  = productRepo.findLowStock(threshold);
  res.json({ pattern: "Repository", queryUsed: `findLowStock(${threshold})`, count: products.length, products });
};

// ============================================================
// 6. DEPENDENCY INJECTION — IoC Container
// ============================================================

exports.getDIInfo = (req, res) => {
  const registeredServices = container.list();
  res.json({
    pattern: "Dependency Injection",
    explanation:
      "Services are registered in a Container and resolved (injected) on demand. " +
      "OrderService doesn't create EmailService — it receives it. " +
      "This makes services swappable and testable.",
    registeredServices,
    howItWorks: {
      step1: "container.register('EmailService', EmailService)",
      step2: "container.register('OrderService', () => new OrderService(container.resolve('EmailService'), ...))",
      step3: "container.resolve('OrderService') → returns singleton instance with deps injected",
    },
    realWorldExamples: [
      "NestJS @Injectable() + @Module(providers: [...])",
      "InversifyJS container.bind().to()",
      "Express app.use(middleware) — injecting middleware",
      "Jest jest.mock('./service') — injecting a test double",
    ],
  });
};

exports.placeOrder = (req, res) => {
  const { item, email, phone, id } = req.body;
  if (!item || !email || !phone) {
    return res.status(400).json({
      error: "item, email, phone are required",
      example: { id: "ORD-001", item: "MacBook Pro", email: "user@example.com", phone: "+919999999999" },
    });
  }
  try {
    // Container resolves OrderService with EmailService + SMSService already injected
    const orderService = container.resolve("OrderService");
    const result = orderService.placeOrder({ id: id || `ORD-${Date.now()}`, item, email, phone });
    res.json({
      pattern: "Dependency Injection",
      explanation: "container.resolve('OrderService') returned the singleton with EmailService and SMSService already injected.",
      resolvedFrom: orderService.name,
      result,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ============================================================
// 7. MIDDLEWARE / CHAIN OF RESPONSIBILITY — Order Pipeline
// ============================================================

exports.processOrder = async (req, res) => {
  const { item, amount } = req.body;
  if (!item && !amount) {
    return res.status(400).json({
      error: "Provide order details",
      example: { item: "MacBook Pro", amount: 120000 },
      tip: "To test failure: omit 'item' or set amount to 0",
    });
  }

  const pipeline = buildOrderPipeline();
  const context  = { order: { item, amount, requestedAt: new Date().toISOString() } };
  const result   = await pipeline.run(context);

  res.status(result.success ? 200 : 400).json({
    pattern: "Middleware / Chain of Responsibility",
    explanation:
      "The order flows through 4 middleware handlers one by one. " +
      "Each calls next() to pass forward. Any step can throw to stop the chain — just like Express.",
    pipeline: ["ValidateOrder", "EnrichOrder", "LogOrder", "FinalizeOrder"],
    result,
    realWorldExamples: [
      "Express app.use() middleware chain",
      "Axios request/response interceptors",
      "Mongoose pre/post hooks (pre('save', fn))",
      "Redux middleware (redux-thunk, redux-saga)",
    ],
  });
};

// ============================================================
// 8. OBSERVER — User Event Bus
// ============================================================

exports.getObserverInfo = (req, res) => {
  res.json({
    pattern: "Observer (Pub/Sub)",
    explanation:
      "userEventBus holds a list of listeners per event. " +
      "When you emit('user:registered', data), ALL subscribers fire independently. " +
      "The publisher doesn't know or care about listeners.",
    registeredEvents: userEventBus.listEvents(),
    realWorldExamples: [
      "Node.js EventEmitter — events.on('data', fn)",
      "mongoose schema.post('save', fn)",
      "socket.io io.on('connection', fn)",
      "Redis pub/sub (distributed observer)",
      "DOM addEventListener",
    ],
  });
};

exports.emitUserEvent = async (req, res) => {
  const { event, ...userData } = req.body;
  const supportedEvents = ["user:registered", "user:deleted"];

  if (!event || !supportedEvents.includes(event)) {
    return res.status(400).json({
      error: "event is required",
      supported: supportedEvents,
      examples: {
        register: { event: "user:registered", id: "u1", name: "Shara", email: "s@example.com", role: "user" },
        delete:   { event: "user:deleted",    id: "u1", email: "s@example.com" },
      },
    });
  }

  const result = await userEventBus.emit(event, userData);
  res.json({
    pattern: "Observer",
    explanation: `Emitting "${event}" notified ${result.listeners.length} independent subscribers.`,
    result,
    history: userEventBus.getHistory().length + " total events fired so far",
  });
};

exports.getEventHistory = (req, res) => {
  const { event } = req.query;
  res.json({
    pattern: "Observer",
    filter: event || "all",
    history: userEventBus.getHistory(event),
  });
};

// ============================================================
// 9. DECORATOR — Function wrapper layers
// ============================================================

exports.getDecoratorInfo = (req, res) => {
  res.json({
    pattern: "Decorator",
    explanation:
      "Decorators WRAP a function with added behaviour (logging, caching, timing, retry) " +
      "WITHOUT modifying the original function. They can be stacked.",
    decorators: {
      withLogging: "Logs before/after every call",
      withTiming:  "Measures execution duration, adds _timing to result",
      withCaching: "Caches result by args key (TTL-based), adds _cache to result",
      withRetry:   "Retries on failure up to N times, adds _retry to result",
    },
    stacking: "withTiming(withCaching(withLogging(fetchUserData))) — all 3 at once!",
    realWorldExamples: [
      "Express middleware — each wraps req/res with new behaviour",
      "Mongoose schema.plugin(fn) — adds methods to every model",
      "NestJS @UseGuards(), @UseInterceptors() — TypeScript decorators",
      "React HOC: withAuth(Component) — wraps with auth check",
      "try/catch wrapper around async functions",
    ],
  });
};

exports.fetchWithDecorators = async (req, res) => {
  const { userId = "user_123", demo = "all" } = req.query;

  try {
    if (demo === "plain") {
      // No decorator
      const result = await fetchUserData(userId);
      return res.json({ pattern: "Decorator", demo: "plain (no decorator)", result });
    }

    if (demo === "retry") {
      // Test retry decorator: use userId='fail' to trigger failures
      const retryFetch = withRetry(withLogging(fetchUserData, "fetchUserData"), 3, 50);
      const result = await retryFetch(userId);
      return res.json({ pattern: "Decorator", demo: "withRetry(withLogging(fn))", result });
    }

    // Default: all decorators stacked
    const result = await decoratedFetchUser(userId);
    res.json({
      pattern: "Decorator",
      demo: "withTiming(withCaching(withLogging(fetchUserData)))",
      explanation: "Call twice with same userId — second call hits cache (_cache.hit: true)!",
      result,
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

// ============================================================
// 10. CQRS — Command Query Responsibility Segregation
// ============================================================

// ── COMMAND side (writes) ────────────────────────────────────

exports.cqrsCreateUser = async (req, res) => {
  try {
    const result = await commandBus.execute({ type: "CREATE_USER", payload: req.body });
    res.status(201).json({
      pattern: "CQRS",
      side: "COMMAND",
      command: "CREATE_USER",
      explanation: "Commands go through CommandBus → handler validates + writes. Read model is synced separately.",
      result,
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

exports.cqrsUpdateUser = async (req, res) => {
  try {
    const result = await commandBus.execute({ type: "UPDATE_USER", payload: { id: req.params.id, ...req.body } });
    res.json({ pattern: "CQRS", side: "COMMAND", command: "UPDATE_USER", result });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

exports.cqrsDeleteUser = async (req, res) => {
  try {
    const result = await commandBus.execute({ type: "DELETE_USER", payload: { id: req.params.id } });
    res.json({ pattern: "CQRS", side: "COMMAND", command: "DELETE_USER", result });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

// ── QUERY side (reads) ───────────────────────────────────────

exports.cqrsGetUser = async (req, res) => {
  try {
    const result = await queryBus.execute({ type: "GET_USER", payload: { id: req.params.id } });
    res.json({
      pattern: "CQRS",
      side: "QUERY",
      query: "GET_USER",
      explanation: "Queries hit the read-optimised model, completely separate from the write model.",
      result,
    });
  } catch (err) {
    res.status(404).json({ error: err.message });
  }
};

exports.cqrsListUsers = async (req, res) => {
  try {
    const payload = {};
    if (req.query.role)     payload.role = req.query.role;
    if (req.query.isActive) payload.isActive = req.query.isActive === "true";
    const result = await queryBus.execute({ type: "LIST_USERS", payload });
    res.json({ pattern: "CQRS", side: "QUERY", query: "LIST_USERS", result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.cqrsCommandLog = async (req, res) => {
  try {
    const result = await queryBus.execute({ type: "GET_COMMAND_LOG" });
    res.json({
      pattern: "CQRS",
      side: "QUERY",
      query: "GET_COMMAND_LOG",
      explanation: "Every command is logged. This is the foundation of Event Sourcing.",
      result,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
