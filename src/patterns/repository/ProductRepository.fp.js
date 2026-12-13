// ============================================================
// 📁 src/patterns/repository/ProductRepository.fp.js
// PATTERN: Repository (Functional Programming + Real MongoDB/Mongoose)
// ============================================================
//
// 🧠 WHAT IS REPOSITORY?
//   A data-access boundary between business logic and MongoDB.
//   `createBaseRepository(Model)` provides generic Mongoose CRUD,
//   and `createProductRepository(Model)` composes domain queries
//   (`findByCategory`, `findUnderPrice`, `findLowStock`) on top.
//
//   All filtering & sorting happens INSIDE MongoDB (using indexes),
//   never in JavaScript memory.
//
// 🔁 FP CONCEPTS USED:
//   - Composition: `{ ...base, findByCategory, ... }`
//   - Higher-order factory: `createBaseRepository(Model)`
//
// 🆚 CLASS vs FP:
//   Class: class ProductRepository extends BaseRepository { ... }
//   FP:    createProductRepository(PatternProduct)
// ============================================================

const mongoose = require("mongoose");

// ── Mongoose Schema & Model ──────────────────────────────────
const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    category: { type: String, required: true, lowercase: true, index: true },
    price: { type: Number, required: true, min: 0, index: true },
    stock: { type: Number, default: 0, min: 0, index: true },
  },
  { timestamps: true }
);

// Guard against OverwriteModelError on hot-reloads
const PatternProduct =
  mongoose.models.PatternProduct ||
  mongoose.model("PatternProduct", productSchema);

// ── Generic Base Repository Factory (wraps any Mongoose Model) ──
const createBaseRepository = (Model) => ({
  findAll: (filter = {}, options = {}) => {
    let query = Model.find(filter);
    if (options.sort) query = query.sort(options.sort);
    if (options.limit) query = query.limit(Number(options.limit));
    return query.lean();
  },

  findById: (id) => Model.findById(id).lean(),

  create: (data) => Model.create(data),

  updateById: (id, data) =>
    Model.findByIdAndUpdate(id, { $set: data }, { new: true, runValidators: true }).lean(),

  deleteById: (id) => Model.findByIdAndDelete(id).lean(),

  count: (filter = {}) => Model.countDocuments(filter),
});

// ── Compose Domain-Specific Product Repository (MongoDB queries) ──
const createProductRepository = (Model = PatternProduct) => {
  const base = createBaseRepository(Model);

  return Object.freeze({
    ...base,

    // MongoDB filters by indexed `category` field
    findByCategory: (category) =>
      base.findAll({ category: category.toLowerCase() }),

    // MongoDB filters with $lte and sorts inside the DB
    findUnderPrice: (maxPrice) =>
      base.findAll({ price: { $lte: Number(maxPrice) } }, { sort: { price: 1 } }),

    // MongoDB filters low-stock items directly
    findLowStock: (threshold = 20) =>
      base.findAll({ stock: { $lte: Number(threshold) } }, { sort: { stock: 1 } }),
  });
};

const productRepository = createProductRepository(PatternProduct);

module.exports = {
  productRepository,
  createProductRepository,
  createBaseRepository,
  PatternProduct,
};
