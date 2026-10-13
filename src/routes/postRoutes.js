// ============================================================
// 📁 src/routes/postRoutes.js  (UPDATED with Zod validation)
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

// GET /api/posts/stats
router.get("/stats", postController.getPostStats);

// GET /api/posts?page=1&limit=10&search=mongoose&tag=nodejs
router.get("/", validate(listPostsQuerySchema), postController.getAllPosts);

// GET /api/posts/:id
router.get("/:id", validate(postIdParamSchema), postController.getPostById);

// POST /api/posts
router.post("/", validate(createPostSchema), postController.createPost);

// PUT /api/posts/:id
router.put("/:id", validate(updatePostSchema), postController.updatePost);

// DELETE /api/posts/:id
router.delete("/:id", validate(postIdParamSchema), postController.deletePost);

// POST /api/posts/:id/comments
router.post(
  "/:id/comments",
  validate(addCommentSchema),
  postController.addComment,
);

// POST /api/posts/:id/like
router.post("/:id/like", validate(toggleLikeSchema), postController.toggleLike);

module.exports = router;
