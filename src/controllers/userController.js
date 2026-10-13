// ============================================================
// 📁 src/controllers/userController.js
// LAYER: CONTROLLER (The "C" in MVC)
// ============================================================
//
// WHAT IS A CONTROLLER?
// ──────────────────────
// A Controller handles incoming HTTP requests and returns
// HTTP responses. It acts as the "traffic cop":
//
//   1. Reads data from req (body, params, query)
//   2. Calls the Repository to perform DB operations
//   3. Sends back a JSON response (or passes error to next())
//
// RULES FOR CONTROLLERS:
//   ✅ Handle HTTP request/response only
//   ✅ Call repositories for data access
//   ✅ Call next(error) to delegate error handling
//   ❌ Never write raw Mongoose queries here
//   ❌ Never put business logic here (put it in a Service layer)
//
// FLOW:
//   HTTP Request → Router → Controller → Repository → DB
//                        ↗ (response)
// ============================================================

const userRepository = require("../repositories/UserRepository");

// ── Helper: Send success response ──────────────────────────
const sendSuccess = (res, data, message = "Success", statusCode = 200) => {
  res.status(statusCode).json({ success: true, message, data });
};

// ============================================================
// GET /api/users
// Get all users (with optional pagination)
// ============================================================
const getAllUsers = async (req, res, next) => {
  try {
    const { page = 1, limit = 10, role, search } = req.query;

    let result;

    if (search) {
      // Search by name
      const users = await userRepository.searchByName(search);
      result = { data: users };
    } else if (role) {
      // Filter by role
      const users = await userRepository.findByRole(role);
      result = { data: users };
    } else {
      // Paginated list of all active users
      result = await userRepository.paginate(
        { isActive: true },
        Number(page),
        Number(limit),
        { select: "-password", sort: { createdAt: -1 } }
      );
    }

    sendSuccess(res, result, "Users fetched successfully");
  } catch (error) {
    next(error); // pass error to global error handler
  }
};

// ============================================================
// GET /api/users/:id
// Get a single user by ID
// ============================================================
const getUserById = async (req, res, next) => {
  try {
    const user = await userRepository.findById(req.params.id, {
      select: "-password",
    });

    if (!user) {
      // Create a proper error object with status code
      const error = new Error("User not found");
      error.statusCode = 404;
      return next(error);
    }

    sendSuccess(res, user, "User fetched successfully");
  } catch (error) {
    next(error);
  }
};

// ============================================================
// POST /api/users
// Create a new user
// ============================================================
const createUser = async (req, res, next) => {
  try {
    const { name, email, password, role, bio, address } = req.body;

    // Check if email already exists (business logic check)
    const existing = await userRepository.findByEmail(email);
    if (existing) {
      const error = new Error("Email already registered");
      error.statusCode = 409;
      return next(error);
    }

    const user = await userRepository.create({
      name,
      email,
      password,
      role,
      bio,
      address,
    });

    // Don't send password in response
    const safeUser = user.toSafeObject();

    sendSuccess(res, safeUser, "User created successfully", 201);
  } catch (error) {
    next(error); // Mongoose ValidationError will be handled here
  }
};

// ============================================================
// PUT /api/users/:id
// Update a user
// ============================================================
const updateUser = async (req, res, next) => {
  try {
    // Fields allowed to be updated
    const allowed = ["name", "bio", "address", "role", "isActive"];
    const updates = {};
    allowed.forEach((field) => {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    });

    const user = await userRepository.updateById(req.params.id, updates);

    if (!user) {
      const error = new Error("User not found");
      error.statusCode = 404;
      return next(error);
    }

    sendSuccess(res, user, "User updated successfully");
  } catch (error) {
    next(error);
  }
};

// ============================================================
// DELETE /api/users/:id
// Soft delete (deactivate) a user
// ============================================================
const deleteUser = async (req, res, next) => {
  try {
    const user = await userRepository.deactivate(req.params.id);

    if (!user) {
      const error = new Error("User not found");
      error.statusCode = 404;
      return next(error);
    }

    sendSuccess(res, null, "User deactivated successfully");
  } catch (error) {
    next(error);
  }
};

// ============================================================
// GET /api/users/stats
// Aggregation stats by role
// ============================================================
const getUserStats = async (req, res, next) => {
  try {
    const stats = await userRepository.getUserStats();
    sendSuccess(res, stats, "Stats fetched");
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllUsers,
  getUserById,
  createUser,
  updateUser,
  deleteUser,
  getUserStats,
};
