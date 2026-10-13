// ============================================================
// 📁 src/routes/userRoutes.js  (UPDATED with Zod validation)
// ============================================================
//
// Pattern:
//   router.METHOD(path, validate(zodSchema), controller)
//                         ↑
//            Zod runs here — blocks bad requests before
//            they ever reach the controller!
// ============================================================

const express        = require("express");
const router         = express.Router();
const userController = require("../controllers/userController");
const validate       = require("../middleware/validate");

// Import Zod schemas
const {
  createUserSchema,
  updateUserSchema,
  userIdParamSchema,
  listUsersQuerySchema,
} = require("../validators/userValidator");

// GET /api/users/stats  (before /:id to avoid conflict)
router.get("/stats", userController.getUserStats);

// GET /api/users?page=1&limit=10&role=admin&search=john
router.get(
  "/",
  validate(listUsersQuerySchema), // ← validates query params
  userController.getAllUsers
);

// GET /api/users/:id
router.get(
  "/:id",
  validate(userIdParamSchema),   // ← validates :id is a valid ObjectId
  userController.getUserById
);

// POST /api/users
router.post(
  "/",
  validate(createUserSchema),    // ← validates body fields
  userController.createUser
);

// PUT /api/users/:id
router.put(
  "/:id",
  validate(updateUserSchema),    // ← validates params + body
  userController.updateUser
);

// DELETE /api/users/:id
router.delete(
  "/:id",
  validate(userIdParamSchema),
  userController.deleteUser
);

module.exports = router;
