// ============================================================
// 📁 src/repositories/UserRepository.js
// LAYER: REPOSITORY – User-specific queries
// ============================================================
//
// UserRepository EXTENDS BaseRepository.
// It inherits all generic CRUD methods AND adds methods that
// are specific to User queries.
//
// This is where ALL User-related DB queries live.
// Controllers/Services should NEVER call User model directly.
// ============================================================

const BaseRepository = require("./BaseRepository");
const User           = require("../models/User");

class UserRepository extends BaseRepository {
  constructor() {
    super(User); // pass the User model to BaseRepository
  }

  // ── User-specific query methods ─────────────────────────

  /**
   * Find a user by email (password excluded by default)
   */
  async findByEmail(email) {
    return this.model.findOne({ email: email.toLowerCase() });
  }

  /**
   * Find a user by email AND include the password field
   * (needed for login – password is select:false by default)
   */
  async findByEmailWithPassword(email) {
    return this.model
      .findOne({ email: email.toLowerCase() })
      .select("+password"); // explicitly include hidden field
  }

  /**
   * Find all active users, sorted by creation date
   */
  async findAllActive() {
    return this.findAll(
      { isActive: true },
      { sort: { createdAt: -1 }, select: "-password" }
    );
  }

  /**
   * Find users by role
   */
  async findByRole(role) {
    return this.findAll({ role }, { select: "-password" });
  }

  /**
   * Deactivate a user (soft delete – keeps data but flags inactive)
   */
  async deactivate(id) {
    return this.updateById(id, { isActive: false });
  }

  /**
   * Search users by name (case-insensitive partial match)
   */
  async searchByName(name) {
    return this.findAll(
      { name: { $regex: name, $options: "i" } },
      { select: "-password", sort: { name: 1 } }
    );
  }

  /**
   * Get user with admin stats using aggregation
   */
  async getUserStats() {
    return this.aggregate([
      {
        $group: {
          _id:    "$role",
          count:  { $sum: 1 },
          active: { $sum: { $cond: ["$isActive", 1, 0] } },
        },
      },
      { $sort: { count: -1 } },
    ]);
  }
}

// Export a SINGLETON instance
// (one shared instance throughout the app)
module.exports = new UserRepository();
