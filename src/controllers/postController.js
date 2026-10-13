// ============================================================
// 📁 src/controllers/postController.js
// LAYER: CONTROLLER – Post operations
// ============================================================

const postRepository = require("../repositories/PostRepository");
const userRepository = require("../repositories/UserRepository");

const sendSuccess = (res, data, message = "Success", statusCode = 200) => {
  res.status(statusCode).json({ success: true, message, data });
};

// ============================================================
// GET /api/posts
// Get paginated published posts
// ============================================================
const getAllPosts = async (req, res, next) => {
  try {
    const { page = 1, limit = 10, search, tag } = req.query;

    let result;

    if (search) {
      const posts = await postRepository.search(search);
      result = { data: posts };
    } else if (tag) {
      const posts = await postRepository.findByTag(tag);
      result = { data: posts };
    } else {
      result = await postRepository.findPublished(Number(page), Number(limit));
    }

    sendSuccess(res, result, "Posts fetched successfully");
  } catch (error) {
    next(error);
  }
};

// ============================================================
// GET /api/posts/:id
// Get a single post (and increment view count)
// ============================================================
const getPostById = async (req, res, next) => {
  try {
    const post = await postRepository.findByIdPopulated(req.params.id);

    if (!post) {
      const error = new Error("Post not found");
      error.statusCode = 404;
      return next(error);
    }

    // Increment views (non-blocking – we don't await)
    postRepository.incrementViews(req.params.id).catch(console.error);

    sendSuccess(res, post, "Post fetched");
  } catch (error) {
    next(error);
  }
};

// ============================================================
// POST /api/posts
// Create a new post
// ============================================================
const createPost = async (req, res, next) => {
  try {
    const { title, content, authorId, tags, status } = req.body;

    // Validate author exists
    const author = await userRepository.findById(authorId);
    if (!author) {
      const error = new Error("Author not found");
      error.statusCode = 404;
      return next(error);
    }

    const post = await postRepository.create({
      title,
      content,
      author: authorId,
      tags:   tags || [],
      status: status || "draft",
    });

    // Populate author before returning
    await post.populate("author", "name email");

    sendSuccess(res, post, "Post created", 201);
  } catch (error) {
    next(error);
  }
};

// ============================================================
// PUT /api/posts/:id
// Update a post
// ============================================================
const updatePost = async (req, res, next) => {
  try {
    const allowed = ["title", "content", "tags", "status", "imageUrls"];
    const updates = {};
    allowed.forEach((f) => {
      if (req.body[f] !== undefined) updates[f] = req.body[f];
    });

    const post = await postRepository.updateById(req.params.id, updates);

    if (!post) {
      const error = new Error("Post not found");
      error.statusCode = 404;
      return next(error);
    }

    sendSuccess(res, post, "Post updated");
  } catch (error) {
    next(error);
  }
};

// ============================================================
// DELETE /api/posts/:id
// Delete a post
// ============================================================
const deletePost = async (req, res, next) => {
  try {
    const post = await postRepository.deleteById(req.params.id);

    if (!post) {
      const error = new Error("Post not found");
      error.statusCode = 404;
      return next(error);
    }

    sendSuccess(res, null, "Post deleted");
  } catch (error) {
    next(error);
  }
};

// ============================================================
// POST /api/posts/:id/comments
// Add a comment to a post
// ============================================================
const addComment = async (req, res, next) => {
  try {
    const { text, authorId } = req.body;
    const post = await postRepository.findById(req.params.id);

    if (!post) {
      const error = new Error("Post not found");
      error.statusCode = 404;
      return next(error);
    }

    await post.addComment(text, authorId); // calls the instance method
    const updated = await postRepository.findByIdPopulated(req.params.id);

    sendSuccess(res, updated, "Comment added", 201);
  } catch (error) {
    next(error);
  }
};

// ============================================================
// POST /api/posts/:id/like
// Toggle like on a post
// ============================================================
const toggleLike = async (req, res, next) => {
  try {
    const { userId } = req.body;
    const post = await postRepository.toggleLike(req.params.id, userId);

    if (!post) {
      const error = new Error("Post not found");
      error.statusCode = 404;
      return next(error);
    }

    sendSuccess(res, { likeCount: post.likedBy.length }, "Like toggled");
  } catch (error) {
    next(error);
  }
};

// ============================================================
// GET /api/posts/stats
// Post statistics
// ============================================================
const getPostStats = async (req, res, next) => {
  try {
    const stats = await postRepository.getPostStats();
    sendSuccess(res, stats, "Stats fetched");
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllPosts,
  getPostById,
  createPost,
  updatePost,
  deletePost,
  addComment,
  toggleLike,
  getPostStats,
};
