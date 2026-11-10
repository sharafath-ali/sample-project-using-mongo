// ============================================================
// 📁 src/routes/postRoutes.js
// ============================================================

const express = require("express");
const router = express.Router();
const postController = require("../controllers/postController");
const validate = require("../middleware/validate");

const {
  createPostSchema,
  updatePostSchema,
  addCommentSchema,
  toggleLikeSchema,
  postIdParamSchema,
  listPostsQuerySchema,
} = require("../validators/postValidator");

// ── Stats / analytics first (before /:id catches them) ──────
router.get("/stats", postController.getPostStats);
router.get("/analytics", postController.getAdvancedAnalytics);
router.get("/search/advanced", postController.advancedSearch);

// ── Standard CRUD ────────────────────────────────────────────
router.get("/", validate(listPostsQuerySchema), postController.getAllPosts);
router.get("/:id", validate(postIdParamSchema), postController.getPostById);
router.post("/", validate(createPostSchema), postController.createPost);
router.put("/:id", validate(updatePostSchema), postController.updatePost);
router.delete("/:id", validate(postIdParamSchema), postController.deletePost);

// ── Nested resources ─────────────────────────────────────────
router.post(
  "/:id/comments",
  validate(addCommentSchema),
  postController.addComment,
);
router.delete("/:id/comments/:commentId", postController.deleteComment);
router.post("/:id/like", validate(toggleLikeSchema), postController.toggleLike);

module.exports = router;
