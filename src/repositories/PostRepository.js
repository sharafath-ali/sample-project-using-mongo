// ============================================================
// 📁 src/repositories/PostRepository.js
// LAYER: REPOSITORY – Post-specific queries
// ============================================================

const BaseRepository = require("./BaseRepository");
const Post           = require("../models/Post");

class PostRepository extends BaseRepository {
  constructor() {
    super(Post);
  }

  /**
   * Find all published posts, populated with author info
   */
  async findPublished(page = 1, limit = 10) {
    return this.paginate(
      { status: "published" },
      page,
      limit,
      {
        sort:     { createdAt: -1 },
        populate: { path: "author", select: "name email" },
      }
    );
  }

  /**
   * Find all posts by a specific author
   */
  async findByAuthor(authorId) {
    return this.findAll(
      { author: authorId },
      {
        sort:     { createdAt: -1 },
        populate: { path: "author", select: "name email" },
      }
    );
  }

  /**
   * Find a post by ID with full population
   * (author + comment authors populated)
   */
  async findByIdPopulated(id) {
    return this.model
      .findById(id)
      .populate("author", "name email bio")
      .populate("comments.author", "name email")
      .populate("likedBy", "name");
  }

  /**
   * Full-text search across title and content
   * (requires the text index on the model)
   */
  async search(searchTerm) {
    return this.findAll(
      { $text: { $search: searchTerm }, status: "published" },
      {
        sort:     { score: { $meta: "textScore" } },
        populate: { path: "author", select: "name" },
      }
    );
  }

  /**
   * Find posts by tag name
   */
  async findByTag(tagName) {
    return this.findAll(
      { "tags.name": tagName.toLowerCase(), status: "published" },
      { populate: { path: "author", select: "name" } }
    );
  }

  /**
   * Increment view count atomically
   * (using $inc operator – safer than read-modify-write)
   */
  async incrementViews(id) {
    return this.model.findByIdAndUpdate(
      id,
      { $inc: { views: 1 } }, // atomically increment by 1
      { new: true }
    );
  }

  /**
   * Toggle like: add user to likedBy if not present, remove if present
   */
  async toggleLike(postId, userId) {
    const post = await this.findById(postId);
    if (!post) return null;

    const isLiked = post.likedBy.includes(userId);

    return this.model.findByIdAndUpdate(
      postId,
      isLiked
        ? { $pull: { likedBy: userId } }   // remove from array
        : { $addToSet: { likedBy: userId } }, // add if not already in array
      { new: true }
    );
  }

  /**
   * Aggregation: Get post stats (posts per status)
   */
  async getPostStats() {
    return this.aggregate([
      { $group: { _id: "$status", count: { $sum: 1 }, totalViews: { $sum: "$views" } } },
      { $sort: { count: -1 } },
    ]);
  }
}

module.exports = new PostRepository();
