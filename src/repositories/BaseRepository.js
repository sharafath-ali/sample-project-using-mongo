// ============================================================
// 📁 src/repositories/BaseRepository.js
// LAYER: REPOSITORY PATTERN
// ============================================================
//
// WHAT IS THE REPOSITORY PATTERN?
// ─────────────────────────────────
// The Repository Pattern is an abstraction layer that sits
// between your business logic (services/controllers) and the
// database (Mongoose models).
//
// WHY USE IT?
//   ✅ Hides Mongoose-specific code from controllers/services
//   ✅ Easy to swap DB (MongoDB → PostgreSQL) without changing logic
//   ✅ Makes unit testing easy (mock the repository, not Mongoose)
//   ✅ Centralizes all query logic in one place
//   ✅ Avoids duplicating .find(), .save() calls everywhere
//
// FLOW:
//   Controller → Repository → Mongoose Model → MongoDB
//
// BaseRepository provides GENERIC CRUD for any Mongoose model.
// Child repositories extend it and add model-specific queries.
// ============================================================

class BaseRepository {
  /**
   * @param {mongoose.Model} model - The Mongoose model this repo wraps
   */
  constructor(model) {
    this.model = model;
  }

  // ──────────────────────────────────────────────────────────
  // CREATE
  // ──────────────────────────────────────────────────────────

  /**
   * Create a single document
   * @param {Object} data - Field values for the new document
   * @returns {Promise<Document>}
   */
  async create(data) {
    const doc = new this.model(data);
    return doc.save(); // triggers pre-save hooks
  }

  /**
   * Create multiple documents at once (bulk insert)
   * @param {Object[]} dataArray
   * @returns {Promise<Document[]>}
   */
  async createMany(dataArray) {
    return this.model.insertMany(dataArray);
  }

  // ──────────────────────────────────────────────────────────
  // READ
  // ──────────────────────────────────────────────────────────

  /**
   * Find all documents matching a filter
   * @param {Object} filter    - MongoDB query filter (default: all)
   * @param {Object} options   - { select, sort, populate, limit, skip }
   * @returns {Promise<Document[]>}
   */
  async findAll(filter = {}, options = {}) {
    let query = this.model.find(filter);

    // Apply optional query modifiers
    if (options.select)   query = query.select(options.select);
    if (options.sort)     query = query.sort(options.sort);
    if (options.populate) query = query.populate(options.populate);
    if (options.limit)    query = query.limit(Number(options.limit));
    if (options.skip)     query = query.skip(Number(options.skip));

    return query.exec();
  }

  /**
   * Find a single document by its _id
   * @param {string} id
   * @param {Object} options - { select, populate }
   * @returns {Promise<Document|null>}
   */
  async findById(id, options = {}) {
    let query = this.model.findById(id);
    if (options.select)   query = query.select(options.select);
    if (options.populate) query = query.populate(options.populate);
    return query.exec();
  }

  /**
   * Find first document matching filter
   * @param {Object} filter
   * @param {Object} options
   */
  async findOne(filter, options = {}) {
    let query = this.model.findOne(filter);
    if (options.select)   query = query.select(options.select);
    if (options.populate) query = query.populate(options.populate);
    return query.exec();
  }

  /**
   * Paginate documents
   * @param {Object} filter
   * @param {number} page  - 1-indexed page number
   * @param {number} limit - items per page
   * @param {Object} options
   */
  async paginate(filter = {}, page = 1, limit = 10, options = {}) {
    const skip  = (page - 1) * limit;
    const total = await this.model.countDocuments(filter);

    const data = await this.findAll(filter, {
      ...options,
      skip,
      limit,
    });

    return {
      data,
      pagination: {
        total,
        page,
        limit,
        pages: Math.ceil(total / limit),
        hasNext: page < Math.ceil(total / limit),
        hasPrev: page > 1,
      },
    };
  }

  /**
   * Count documents matching a filter
   */
  async count(filter = {}) {
    return this.model.countDocuments(filter);
  }

  // ──────────────────────────────────────────────────────────
  // UPDATE
  // ──────────────────────────────────────────────────────────

  /**
   * Find by ID and update
   * @param {string} id
   * @param {Object} data - Fields to update
   * @returns {Promise<Document|null>} - Updated document
   */
  async updateById(id, data) {
    return this.model.findByIdAndUpdate(
      id,
      { $set: data },          // $set only updates provided fields
      { new: true, runValidators: true } // return updated doc + run schema validators
    );
  }

  /**
   * Update many documents matching filter
   */
  async updateMany(filter, data) {
    return this.model.updateMany(filter, { $set: data }, { runValidators: true });
  }

  // ──────────────────────────────────────────────────────────
  // DELETE
  // ──────────────────────────────────────────────────────────

  /**
   * Delete a document by ID
   */
  async deleteById(id) {
    return this.model.findByIdAndDelete(id);
  }

  /**
   * Delete many documents matching filter
   */
  async deleteMany(filter) {
    return this.model.deleteMany(filter);
  }

  // ──────────────────────────────────────────────────────────
  // ADVANCED
  // ──────────────────────────────────────────────────────────

  /**
   * Run an aggregation pipeline
   * Used for complex queries: grouping, counting, joining
   */
  async aggregate(pipeline) {
    return this.model.aggregate(pipeline);
  }

  /**
   * Check if a document exists
   */
  async exists(filter) {
    return this.model.exists(filter);
  }
}

module.exports = BaseRepository;
