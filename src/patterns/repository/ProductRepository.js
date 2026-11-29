// ============================================================
// 📁 src/patterns/repository/ProductRepository.js
// PATTERN: Repository
// ============================================================
//
// 🧠 WHAT IS REPOSITORY?
//   "A layer between business logic and the database.
//    Controllers never call the DB directly — they talk
//    to a Repository, which handles all query details."
//
// 🔁 WHERE YOU USE IT WITHOUT KNOWING:
//   - Your OWN BaseRepository.js / UserRepository.js ← already in this project!
//   - Any ORM abstraction (Sequelize, TypeORM, Prisma)
//   - mongoose.model('User').find() called from a repo class
//
// 🛠️ REAL-WORLD USE-CASE HERE:
//   ProductRepository — in-memory store (no DB needed to demo).
//   Shows: findAll, findById, create, update, delete, findByCategory.
//   The controller NEVER knows if storage is MongoDB, SQL, or memory.
//
// FLOW:
//   Controller → Repository → Data Source (DB / memory / API)
// ============================================================

// ── In-memory data store (simulates MongoDB collection) ──────
let products = [
  { id: "1", name: "MacBook Pro",   category: "electronics", price: 120000, stock: 10 },
  { id: "2", name: "iPhone 15",     category: "electronics", price: 80000,  stock: 25 },
  { id: "3", name: "Cotton T-Shirt",category: "clothing",    price: 599,    stock: 200 },
  { id: "4", name: "Running Shoes", category: "clothing",    price: 3999,   stock: 50 },
  { id: "5", name: "SQL Book",      category: "books",       price: 450,    stock: 100 },
];
let nextId = 6;

// ── Base Repository (generic CRUD) ───────────────────────────
class BaseRepository {
  constructor(store) {
    this._store = store; // the data source is INJECTED (see DI pattern!)
  }

  findAll()        { return [...this._store]; }
  findById(id)     { return this._store.find((d) => d.id === String(id)) || null; }
  create(data)     {
    const doc = { id: String(nextId++), ...data };
    this._store.push(doc);
    return doc;
  }
  updateById(id, data) {
    const idx = this._store.findIndex((d) => d.id === String(id));
    if (idx === -1) return null;
    this._store[idx] = { ...this._store[idx], ...data };
    return this._store[idx];
  }
  deleteById(id) {
    const idx = this._store.findIndex((d) => d.id === String(id));
    if (idx === -1) return null;
    return this._store.splice(idx, 1)[0];
  }
  count() { return this._store.length; }
}

// ── Concrete Repository — adds domain-specific queries ───────
class ProductRepository extends BaseRepository {
  constructor() {
    super(products); // pass the store to base
  }

  // Domain-specific: find products by category
  findByCategory(category) {
    return this._store.filter(
      (p) => p.category.toLowerCase() === category.toLowerCase()
    );
  }

  // Domain-specific: find cheap products under a price
  findUnderPrice(maxPrice) {
    return this._store.filter((p) => p.price <= maxPrice).sort((a, b) => a.price - b.price);
  }

  // Domain-specific: low-stock alert
  findLowStock(threshold = 20) {
    return this._store.filter((p) => p.stock <= threshold);
  }
}

// Export singleton (matches your project's pattern — see UserRepository.js)
module.exports = new ProductRepository();
