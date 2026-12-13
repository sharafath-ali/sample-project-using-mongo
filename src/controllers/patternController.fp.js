// ============================================================
// 📁 src/controllers/patternController.fp.js
// Functional Programming (FP) controllers for all 10 patterns
//
// Mirrors src/controllers/patternController.js, but uses the
// `.fp.js` implementations (closures, pure functions, currying,
// composition, lookup maps) instead of `class` / `new` / `this`.
// Existing class-based controller & routes are NOT touched.
// ============================================================

const { logger } = require("../patterns/singleton/Logger.fp");
const { sendNotification: sendFpNotification, supportedChannels } = require("../patterns/factory/NotificationFactory.fp");
const { sortWith, getStrategy } = require("../patterns/strategy/SortStrategy.fp");
const { getPaymentAdapter } = require("../patterns/adapter/PaymentAdapter.fp");
const { productRepository: productRepo } = require("../patterns/repository/ProductRepository.fp");
const { container } = require("../patterns/di/Container.fp");
const { processOrderPipeline } = require("../patterns/middleware/Pipeline.fp");
const { userEventBus } = require("../patterns/observer/EventBus.fp");
// ResponseDecorator.js is ALREADY functional programming (higher-order functions)
const { decoratedFetchUser, withLogging, withRetry, fetchUserData } = require("../patterns/decorator/ResponseDecorator");
const { executeCommand, executeQuery } = require("../patterns/cqrs/UserCQRS.fp");

// ============================================================
// 1. SINGLETON (FP closure — Logger.fp.js)
// ============================================================

exports.getSingletonInfo = (req, res) => {
  // Module-cached closure returns the exact same frozen object every require()
  const { logger: logger2 } = require("../patterns/singleton/Logger.fp");
  logger.info("getSingletonInfo (FP) was called", { route: req.path });

  res.json({
    style: "functional",
    pattern: "Singleton",
    explanation: "Node.js caches the module export of createLogger() — no class or getInstance() needed.",
    sameInstance: logger === logger2,
    instanceId: logger.instanceId,
    createdAt: logger.createdAt,
    totalLogsSoFar: logger.getLogs().length,
  });
};

exports.addLog = (req, res) => {
  const { level = "info", message = "Hello from FP Singleton!", meta = {} } = req.body;
  const validLevels = ["info", "warn", "error"];
  if (!validLevels.includes(level)) {
    return res.status(400).json({ error: `level must be one of: ${validLevels.join(", ")}` });
  }
  const entry = logger[level](message, meta);
  res.status(201).json({
    style: "functional",
    pattern: "Singleton",
    instanceId: logger.instanceId,
    entry,
    totalLogs: logger.getLogs().length,
  });
};

exports.getLogs = (req, res) => {
  const { level } = req.query;
  const logs = logger.getLogs(level);
  res.json({
    style: "functional",
    pattern: "Singleton",
    instanceId: logger.instanceId,
    filter: level || "all",
    count: logs.length,
    logs,
  });
};

// ============================================================
// 2. FACTORY (FP lookup map — NotificationFactory.fp.js)
// ============================================================

exports.sendNotification = (req, res) => {
  const { channel, ...payload } = req.body;
  if (!channel) {
    return res.status(400).json({
      error: "channel is required",
      supported: supportedChannels(),
    });
  }
  try {
    const result = sendFpNotification(channel, payload);
    res.json({
      style: "functional",
      pattern: "Factory",
      explanation: "Uses a frozen lookup map of creator functions instead of classes + switch.",
      result,
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

// ============================================================
// 3. STRATEGY (FP higher-order fn — SortStrategy.fp.js)
// ============================================================

exports.sortData = (req, res) => {
  const { strategy = "name", items } = req.body;
  if (!items || !Array.isArray(items)) {
    return res.status(400).json({
      error: "items must be an array",
      strategies: ["name", "date", "score"],
    });
  }
  try {
    const output = sortWith(getStrategy(strategy), items);
    res.json({
      style: "functional",
      pattern: "Strategy",
      explanation: "Strategy function passed directly to higher-order sortWith(strategy, items).",
      input: { count: items.length, items },
      output,
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

// ============================================================
// 4. ADAPTER (FP adapter builders — PaymentAdapter.fp.js)
// ============================================================

exports.makePayment = (req, res) => {
  const { provider, amount, currency = "INR", description = "Demo payment" } = req.body;
  if (!provider || !amount) {
    return res.status(400).json({ error: "provider and amount are required", providers: ["stripe", "razorpay"] });
  }
  try {
    const adapter = getPaymentAdapter(provider);
    const result = adapter.charge({ amount, currency, description });
    res.json({
      style: "functional",
      pattern: "Adapter",
      provider: adapter.providerName,
      result,
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

exports.refundPayment = (req, res) => {
  const { provider, transactionId } = req.body;
  if (!provider || !transactionId) {
    return res.status(400).json({ error: "provider and transactionId are required" });
  }
  try {
    const adapter = getPaymentAdapter(provider);
    const result = adapter.refund(transactionId);
    res.json({ style: "functional", pattern: "Adapter", provider: adapter.providerName, result });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

// ============================================================
// 5. REPOSITORY (FP composition — ProductRepository.fp.js)
// ============================================================

exports.listProducts = (req, res) => {
  const { category, maxPrice } = req.query;
  const products = category
    ? productRepo.findByCategory(category)
    : maxPrice
      ? productRepo.findUnderPrice(Number(maxPrice))
      : productRepo.findAll();

  res.json({ style: "functional", pattern: "Repository", count: products.length, products });
};

exports.getProduct = (req, res) => {
  const product = productRepo.findById(req.params.id);
  if (!product) return res.status(404).json({ error: `Product ${req.params.id} not found` });
  res.json({ style: "functional", pattern: "Repository", product });
};

exports.createProduct = (req, res) => {
  const { name, category, price, stock } = req.body;
  if (!name || !category || price == null) {
    return res.status(400).json({ error: "name, category, price are required" });
  }
  const product = productRepo.create({ name, category, price, stock: stock ?? 0 });
  res.status(201).json({ style: "functional", pattern: "Repository", created: true, product });
};

exports.updateProduct = (req, res) => {
  const product = productRepo.updateById(req.params.id, req.body);
  if (!product) return res.status(404).json({ error: `Product ${req.params.id} not found` });
  res.json({ style: "functional", pattern: "Repository", updated: true, product });
};

exports.deleteProduct = (req, res) => {
  const product = productRepo.deleteById(req.params.id);
  if (!product) return res.status(404).json({ error: `Product ${req.params.id} not found` });
  res.json({ style: "functional", pattern: "Repository", deleted: true, product });
};

exports.lowStockAlert = (req, res) => {
  const threshold = Number(req.query.threshold) || 20;
  const products = productRepo.findLowStock(threshold);
  res.json({ style: "functional", pattern: "Repository", count: products.length, products });
};

// ============================================================
// 6. DEPENDENCY INJECTION (FP currying + closure — Container.fp.js)
// ============================================================

exports.getDIInfo = (req, res) => {
  res.json({
    style: "functional",
    pattern: "Dependency Injection",
    explanation: "Curried factory functions receive dependencies as arguments; closure container handles singletons.",
    registeredServices: container.list(),
  });
};

exports.placeOrder = (req, res) => {
  const { item, email, phone, id } = req.body;
  if (!item || !email || !phone) {
    return res.status(400).json({ error: "item, email, phone are required" });
  }
  try {
    const orderService = container.resolve("OrderService");
    const result = orderService.placeOrder({ id: id || `ORD-${Date.now()}`, item, email, phone });
    res.json({ style: "functional", pattern: "Dependency Injection", result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ============================================================
// 7. MIDDLEWARE (FP reduceRight composition — Pipeline.fp.js)
// ============================================================

exports.processOrder = async (req, res) => {
  const { item, amount } = req.body;
  if (!item && !amount) {
    return res.status(400).json({ error: "Provide order details: { item, amount }" });
  }
  const result = await processOrderPipeline({
    order: { item, amount, requestedAt: new Date().toISOString() },
  });
  res.status(result.success ? 200 : 400).json({
    style: "functional",
    pattern: "Middleware / Chain of Responsibility",
    result,
  });
};

// ============================================================
// 8. OBSERVER (FP closure + Promise.all — EventBus.fp.js)
// ============================================================

exports.getObserverInfo = (req, res) => {
  res.json({
    style: "functional",
    pattern: "Observer (Pub/Sub)",
    registeredEvents: userEventBus.listEvents(),
  });
};

exports.emitUserEvent = async (req, res) => {
  const { event, ...userData } = req.body;
  const supportedEvents = ["user:registered", "user:deleted"];
  if (!event || !supportedEvents.includes(event)) {
    return res.status(400).json({ error: "event is required", supported: supportedEvents });
  }
  const result = await userEventBus.emit(event, userData);
  res.json({ style: "functional", pattern: "Observer", result });
};

exports.getEventHistory = (req, res) => {
  res.json({
    style: "functional",
    pattern: "Observer",
    filter: req.query.event || "all",
    history: userEventBus.getHistory(req.query.event),
  });
};

// ============================================================
// 9. DECORATOR (Already pure FP — ResponseDecorator.js)
// ============================================================

exports.fetchWithDecorators = async (req, res) => {
  const { userId = "user_123", demo = "all" } = req.query;
  try {
    if (demo === "plain") {
      return res.json({ style: "functional", pattern: "Decorator", demo: "plain", result: await fetchUserData(userId) });
    }
    if (demo === "retry") {
      const retryFetch = withRetry(withLogging(fetchUserData, "fetchUserData"), 3, 50);
      return res.json({ style: "functional", pattern: "Decorator", demo: "retry", result: await retryFetch(userId) });
    }
    res.json({ style: "functional", pattern: "Decorator", demo: "all", result: await decoratedFetchUser(userId) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

// ============================================================
// 10. CQRS (FP pure handlers — UserCQRS.fp.js)
// ============================================================

exports.cqrsCreateUser = async (req, res) => {
  try {
    const result = await executeCommand({ type: "CREATE_USER", payload: req.body });
    res.status(201).json({ style: "functional", pattern: "CQRS", side: "COMMAND", result });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

exports.cqrsUpdateUser = async (req, res) => {
  try {
    const result = await executeCommand({ type: "UPDATE_USER", payload: { id: req.params.id, ...req.body } });
    res.json({ style: "functional", pattern: "CQRS", side: "COMMAND", result });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

exports.cqrsDeleteUser = async (req, res) => {
  try {
    const result = await executeCommand({ type: "DELETE_USER", payload: { id: req.params.id } });
    res.json({ style: "functional", pattern: "CQRS", side: "COMMAND", result });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

exports.cqrsGetUser = async (req, res) => {
  try {
    const result = await executeQuery({ type: "GET_USER", payload: { id: req.params.id } });
    res.json({ style: "functional", pattern: "CQRS", side: "QUERY", result });
  } catch (err) {
    res.status(404).json({ error: err.message });
  }
};

exports.cqrsListUsers = async (req, res) => {
  try {
    const payload = {};
    if (req.query.role) payload.role = req.query.role;
    if (req.query.isActive) payload.isActive = req.query.isActive === "true";
    const result = await executeQuery({ type: "LIST_USERS", payload });
    res.json({ style: "functional", pattern: "CQRS", side: "QUERY", result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.cqrsCommandLog = async (req, res) => {
  try {
    const result = await executeQuery({ type: "GET_COMMAND_LOG" });
    res.json({ style: "functional", pattern: "CQRS", side: "QUERY", result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
