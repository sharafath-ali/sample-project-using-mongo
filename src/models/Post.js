// ============================================================
// 📁 src/models/Post.js
// LAYER: MODEL – demonstrates relationships between models
// ============================================================
//
// RELATIONSHIPS IN MONGOOSE:
//   1. Embedding   – store sub-documents inside the parent
//   2. Referencing – store ObjectId and use .populate()
//
// This Post model REFERENCES User (author) by ObjectId.
// ============================================================

const mongoose = require("mongoose");

// ── Comment Sub-document Schema (EMBEDDED) ──────────────────
// Comments are stored INSIDE each Post document.
// Use embedding when: data is small, always read together,
//                     doesn't need its own collection.
const commentSchema = new mongoose.Schema(
  {
    text: {
      type:     String,
      required: [true, "Comment text is required"],
      maxlength: [500, "Comment too long"],
    },
    // Reference to User model
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref:  "User",   // "User" = the model name we registered
      required: true,
    },
  },
  { timestamps: true }
);

// ── Tag Sub-document Schema (EMBEDDED array) ─────────────────
const tagSchema = new mongoose.Schema({
  name:  { type: String, required: true, trim: true, lowercase: true },
  color: { type: String, default: "#6366f1" },
});

// ── Post Schema ──────────────────────────────────────────────
const postSchema = new mongoose.Schema(
  {
    title: {
      type:     String,
      required: [true, "Post title is required"],
      trim:     true,
      maxlength: [100, "Title too long"],
    },

    content: {
      type:     String,
      required: [true, "Content is required"],
    },

    // Reference (populate-able) — stores just the _id
    author: {
      type:     mongoose.Schema.Types.ObjectId,
      ref:      "User",
      required: true,
    },

    // Array of embedded sub-documents
    comments: [commentSchema],

    // Array of embedded tag objects
    tags: [tagSchema],

    // Simple string array
    imageUrls: [{ type: String }],

    status: {
      type:    String,
      enum:    ["draft", "published", "archived"],
      default: "draft",
    },

    views: { type: Number, default: 0 },

    // Array of references (many-to-many via array)
    likedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  },
  { timestamps: true, versionKey: false }
);

// ── Text Index for search ────────────────────────────────────
postSchema.index({ title: "text", content: "text" });
// Compound index for sorting by author+date
postSchema.index({ author: 1, createdAt: -1 });

// ── Virtual: like count ──────────────────────────────────────
postSchema.virtual("likeCount").get(function () {
  return this.likedBy.length;
});

// ── Instance method: add comment ─────────────────────────────
postSchema.methods.addComment = function (text, authorId) {
  this.comments.push({ text, author: authorId });
  return this.save();
};

// ── Static: find published posts ─────────────────────────────
postSchema.statics.findPublished = function () {
  return this.find({ status: "published" }).populate("author", "name email");
};

postSchema.set("toJSON",   { virtuals: true });
postSchema.set("toObject", { virtuals: true });

const Post = mongoose.model("Post", postSchema);

module.exports = Post;
