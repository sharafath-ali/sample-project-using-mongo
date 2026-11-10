// ============================================================
// 📁 src/controllers/postController.js
// No BaseRepository – talks directly to Mongoose Model methods
// ============================================================

const Post = require("../models/Post");
const User = require("../models/User");
const mongoose = require("mongoose");

const sendSuccess = (res, data, message = "Success", statusCode = 200) => {
  res.status(statusCode).json({ success: true, message, data });
};

// ============================================================
// GET /api/posts
// ============================================================
// QUERY OPERATORS USED:
//   $text   – full-text search (needs a text index on the model)
//   $regex  – pattern match (alternative to $text for simple cases)
//   "tags.name" – dot-notation to query inside embedded sub-docs
// ============================================================
const getAllPosts = async (req, res, next) => {
  try {
    const { page = 1, limit = 10, search, tag } = req.query;
    const skip = (Number(page) - 1) * Number(limit); // how many docs to skip

    // ── Build the filter object dynamically ──────────────────
    // We always start with published posts. We MERGE extra conditions
    // into this same object — MongoDB evaluates ALL conditions (AND logic).
    const filter = { status: "published" };

    if (search) {
      // $text does full-text search across the indexed fields
      // (title + content in our model).
      // We also add { $meta: "textScore" } projection for relevance sorting.
      filter.$text = { $search: search };
    }

    if (tag) {
      // Dot-notation: query inside the embedded `tags` array.
      // MongoDB automatically loops through every element of the array.
      filter["tags.name"] = tag.toLowerCase();
    }

    // ── Build the sort object ─────────────────────────────────
    // When using $text search, sort by relevance score (highest first).
    // Otherwise sort by newest first (-1 = descending).
    const sort = search
      ? { score: { $meta: "textScore" } } // relevance sort
      : { createdAt: -1 }; // newest first

    // ── Projection (which fields to return) ──────────────────
    // When doing $text search we MUST include the textScore projection
    // so we can sort by it. Otherwise we keep it out.
    const projection = search ? { score: { $meta: "textScore" } } : {};

    // ── Execute find + count IN PARALLEL with Promise.all ────
    // .find() returns a Query object (lazy – hasn't hit DB yet).
    // We chain:
    //   .select()    – choose fields
    //   .sort()      – specify sort order
    //   .skip()      – pagination offset
    //   .limit()     – page size
    //   .populate()  – replace ObjectId with the actual document
    //   .lean()      – return plain JS objects (faster than Mongoose docs)
    const [posts, total] = await Promise.all([
      Post.find(filter, projection)
        .select("-__v") // exclude __v field
        .sort(sort)
        .skip(skip)
        .limit(Number(limit))
        .populate("author", "name email") // only return name + email from User
        .lean(), // plain JS object (no Mongoose methods)

      Post.countDocuments(filter), // count matching docs (for pagination metadata)
    ]);

    sendSuccess(
      res,
      {
        data: posts,
        total,
        page: Number(page),
        totalPages: Math.ceil(total / Number(limit)),
      },
      "Posts fetched successfully",
    );
  } catch (error) {
    next(error);
  }
};

// ============================================================
// GET /api/posts/:id
// ============================================================
// CONCEPTS USED:
//   .populate() – replace ObjectId with the referenced document
//   Chained populate – populate MULTIPLE paths in one query
//   .lean()     – plain JS object for performance
// ============================================================
const getPostById = async (req, res, next) => {
  try {
    // .findById(id) is shorthand for .findOne({ _id: id })
    // We chain TWO .populate() calls:
    //   1. author          → User document (name, email, bio)
    //   2. comments.author → nested inside the embedded comments array
    //      MongoDB walks into each comment sub-doc and replaces
    //      comment.author (ObjectId) with the User document.
    const post = await Post.findById(req.params.id)
      .populate("author", "name email bio")
      .populate("comments.author", "name email")
      .populate("likedBy", "name")
      .lean(); // plain JS → virtuals won't work, but it's faster

    if (!post) {
      const error = new Error("Post not found");
      error.statusCode = 404;
      return next(error);
    }

    // Increment views AFTER we return the response (non-blocking)
    // $inc atomically adds 1 to the views field (safe against race conditions)
    Post.findByIdAndUpdate(req.params.id, { $inc: { views: 1 } }).catch(
      console.error,
    );

    sendSuccess(res, post, "Post fetched");
  } catch (error) {
    next(error);
  }
};

// ============================================================
// POST /api/posts
// ============================================================
// CONCEPTS USED:
//   new Model(data) + .save() – create a document
//   .populate() on a document instance
// ============================================================
const createPost = async (req, res, next) => {
  try {
    const { title, content, authorId, tags, status } = req.body;

    // Check if the author exists – direct Model query, no repository
    const authorExists = await User.exists({ _id: authorId });
    // .exists() returns the doc's _id if found, null otherwise.
    // It's cheaper than .findOne() because it fetches only _id.
    if (!authorExists) {
      const error = new Error("Author not found");
      error.statusCode = 404;
      return next(error);
    }

    // Create a new Mongoose document in memory …
    const post = new Post({
      title,
      content,
      author: authorId,
      tags: tags || [],
      status: status || "draft",
    });

    // … then save it to MongoDB (triggers pre-save hooks)
    await post.save();

    // Populate the author field on this specific document instance
    await post.populate("author", "name email");

    sendSuccess(res, post, "Post created", 201);
  } catch (error) {
    next(error);
  }
};

// ============================================================
// PUT /api/posts/:id
// ============================================================
// CONCEPTS USED:
//   findByIdAndUpdate – atomic find + update in one DB round-trip
//   { new: true }     – return the UPDATED document (not the old one)
//   { runValidators } – run schema validators on the update data
// ============================================================
const updatePost = async (req, res, next) => {
  try {
    const allowed = ["title", "content", "tags", "status", "imageUrls"];
    const updates = {};
    allowed.forEach((f) => {
      if (req.body[f] !== undefined) updates[f] = req.body[f];
    });

    // findByIdAndUpdate(id, updateDoc, options)
    // updateDoc = plain object → Mongoose wraps it in $set automatically
    // { new: true }       → return document AFTER update
    // { runValidators: true } → enforce schema rules on update fields
    const post = await Post.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    }).populate("author", "name email");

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
// ============================================================
// CONCEPTS USED:
//   findByIdAndDelete – atomic find + delete, returns deleted doc
// ============================================================
const deletePost = async (req, res, next) => {
  try {
    // Returns the deleted document (or null if not found)
    const post = await Post.findByIdAndDelete(req.params.id);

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
// ============================================================
// CONCEPTS USED:
//   $push  – append to an array field
//   findByIdAndUpdate with $push – add a comment atomically
// ============================================================
const addComment = async (req, res, next) => {
  try {
    const { text, authorId } = req.body;

    // $push adds a new element to the comments array.
    // Because comments is an embedded sub-document array, MongoDB
    // validates it against commentSchema automatically.
    // The new comment object follows the commentSchema shape.
    const post = await Post.findByIdAndUpdate(
      req.params.id,
      {
        $push: {
          comments: { text, author: authorId },
        },
      },
      { new: true, runValidators: true },
    )
      .populate("author", "name email bio")
      .populate("comments.author", "name email");

    if (!post) {
      const error = new Error("Post not found");
      error.statusCode = 404;
      return next(error);
    }

    sendSuccess(res, post, "Comment added", 201);
  } catch (error) {
    next(error);
  }
};

// ============================================================
// POST /api/posts/:id/like
// ============================================================
// CONCEPTS USED:
//   $addToSet – add to array ONLY IF not already present (like a Set)
//   $pull     – remove matching element(s) from an array
//   Reading doc first to decide which operator to use (toggle logic)
// ============================================================
const toggleLike = async (req, res, next) => {
  try {
    const { userId } = req.body;
    const postId = req.params.id;

    // Step 1 – Read the post to know if the user already liked it.
    // We only fetch the likedBy field (lean for speed).
    const post = await Post.findById(postId).select("likedBy").lean();

    if (!post) {
      const error = new Error("Post not found");
      error.statusCode = 404;
      return next(error);
    }

    // .some() checks if any element matches (returns boolean)
    const alreadyLiked = post.likedBy.some(
      (id) => id.toString() === userId.toString(),
    );

    // Step 2 – Apply the correct operator
    // $pull     → remove userId from the array (unlike)
    // $addToSet → add userId only if not present (like)
    const updateOperator = alreadyLiked
      ? { $pull: { likedBy: userId } }
      : { $addToSet: { likedBy: userId } };

    const updated = await Post.findByIdAndUpdate(postId, updateOperator, {
      new: true,
    }).select("likedBy");

    sendSuccess(
      res,
      { liked: !alreadyLiked, likeCount: updated.likedBy.length },
      "Like toggled",
    );
  } catch (error) {
    next(error);
  }
};

// ============================================================
// GET /api/posts/stats
// ============================================================
// CONCEPTS USED: MongoDB Aggregation Pipeline
//
// The Aggregation Pipeline = a series of STAGES.
// Each stage transforms the stream of documents.
// Output of one stage feeds into the next (like Unix pipes).
//
// STAGES USED HERE:
//   $match   – filter documents (like WHERE in SQL)
//   $group   – group documents by a field, compute aggregates
//   $project – reshape the output document (rename, add, remove fields)
//   $sort    – sort the results
//   $limit   – take only the first N results
//   $lookup  – JOIN another collection (like SQL JOIN)
//   $unwind  – flatten an array field (one doc per array element)
//   $addFields – add computed fields to each document
// ============================================================
const getPostStats = async (req, res, next) => {
  try {
    const stats = await Post.aggregate([
      // ── STAGE 1: $match ──────────────────────────────────
      // Filter only the documents we care about BEFORE grouping.
      // Best practice: put $match EARLY to reduce docs in pipeline.
      {
        $match: {
          // createdAt >= 30 days ago (Date arithmetic in JS)
          createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
        },
      },

      // ── STAGE 2: $group ───────────────────────────────────
      // _id = the field to GROUP BY (like SQL GROUP BY)
      // Other fields = aggregation expressions:
      //   $sum:1   → count documents in each group
      //   $sum:"$views" → total views in each group
      //   $avg     → average
      //   $max/$min → extremes
      {
        $group: {
          _id: "$status", // group by status field
          postCount: { $sum: 1 }, // count docs in group
          totalViews: { $sum: "$views" }, // sum of views field
          avgViews: { $avg: "$views" }, // average views
          maxViews: { $max: "$views" }, // most-viewed post in group
        },
      },

      // ── STAGE 3: $project ─────────────────────────────────
      // Reshape the output: rename _id to status, round avgViews.
      // 1 = include, 0 = exclude, expressions = compute new values.
      {
        $project: {
          _id: 0, // exclude the _id field
          status: "$_id", // rename _id → status
          postCount: 1, // include as-is
          totalViews: 1,
          maxViews: 1,
          avgViews: { $round: ["$avgViews", 1] }, // round to 1 decimal
        },
      },

      // ── STAGE 4: $sort ────────────────────────────────────
      // Sort by postCount descending
      { $sort: { postCount: -1 } },
    ]);

    sendSuccess(res, stats, "Stats fetched");
  } catch (error) {
    next(error);
  }
};

// ============================================================
// GET /api/posts/analytics
// ============================================================
// ADVANCED AGGREGATION – teaches $lookup, $unwind, $addFields,
// $facet (multiple pipelines in one query)
// ============================================================
const getAdvancedAnalytics = async (req, res, next) => {
  try {
    const result = await Post.aggregate([
      // ── STAGE 1: Only published posts ─────────────────────
      { $match: { status: "published" } },

      // ── STAGE 2: $lookup (JOIN) ───────────────────────────
      // $lookup joins another collection into the current pipeline.
      // Like SQL: LEFT JOIN users ON posts.author = users._id
      {
        $lookup: {
          from: "users", // the collection name (NOT model name)
          localField: "author", // field in Post documents
          foreignField: "_id", // field in User documents
          as: "authorInfo", // output array field name
        },
      },

      // ── STAGE 3: $unwind ──────────────────────────────────
      // $lookup always outputs an ARRAY (even for one match).
      // $unwind flattens it: one array element → one document.
      // preserveNullAndEmpty: true → keep posts with no author
      {
        $unwind: {
          path: "$authorInfo",
          preserveNullAndEmptyArrays: true,
        },
      },

      // ── STAGE 4: $addFields ───────────────────────────────
      // Add computed fields to each document without hiding others.
      // $size returns the length of an array field.
      {
        $addFields: {
          commentCount: { $size: "$comments" }, // count embedded comments
          likeCount: { $size: "$likedBy" }, // count likes
          tagCount: { $size: "$tags" }, // count tags
          authorName: "$authorInfo.name", // lift nested field up
        },
      },

      // ── STAGE 5: $facet ───────────────────────────────────
      // $facet runs MULTIPLE sub-pipelines on the SAME input.
      // Each key becomes a separate result array.
      // Perfect for dashboard queries (one round-trip, multiple views).
      {
        $facet: {
          // Sub-pipeline A: Top 5 posts by views
          topByViews: [
            { $sort: { views: -1 } },
            { $limit: 5 },
            {
              $project: {
                title: 1,
                views: 1,
                likeCount: 1,
                commentCount: 1,
                authorName: 1,
              },
            },
          ],

          // Sub-pipeline B: Top authors by total post views
          topAuthors: [
            {
              $group: {
                _id: "$authorInfo._id",
                authorName: { $first: "$authorInfo.name" },
                totalViews: { $sum: "$views" },
                postCount: { $sum: 1 },
              },
            },
            { $sort: { totalViews: -1 } },
            { $limit: 5 },
          ],

          // Sub-pipeline C: Posts per day (last 7 days)
          postsPerDay: [
            {
              $match: {
                createdAt: {
                  $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
                },
              },
            },
            {
              // $dateToString converts a Date to a formatted string
              $group: {
                _id: {
                  $dateToString: { format: "%Y-%m-%d", date: "$createdAt" },
                },
                count: { $sum: 1 },
              },
            },
            { $sort: { _id: 1 } },
          ],

          // Sub-pipeline D: Tag popularity
          tagStats: [
            // $unwind on the tags array: each post with 3 tags
            // becomes 3 separate pipeline documents
            { $unwind: "$tags" },
            {
              $group: {
                _id: "$tags.name",
                count: { $sum: 1 },
              },
            },
            { $sort: { count: -1 } },
            { $limit: 10 },
          ],
        },
      },
    ]);

    // $facet always returns a single document with arrays as values
    sendSuccess(res, result[0], "Analytics fetched");
  } catch (error) {
    next(error);
  }
};

// ============================================================
// GET /api/posts/search/advanced
// ============================================================
// COMPLEX FILTER QUERY – teaches:
//   $and, $or, $nor      – logical operators
//   $in, $nin            – match/exclude from an array of values
//   $gt, $gte, $lt, $lte – comparison operators
//   $exists              – check if field is present
//   $regex               – pattern matching
//   $elemMatch           – match documents where AT LEAST ONE array
//                          element satisfies ALL given conditions
// ============================================================
const advancedSearch = async (req, res, next) => {
  try {
    const {
      keyword,
      minViews = 0,
      statuses = "published,draft",
      tagName,
      authorId,
    } = req.query;

    const statusList = statuses.split(",").map((s) => s.trim());

    const posts = await Post.find({
      // ── $and: ALL conditions must be true ─────────────────
      // MongoDB implicitly ANDs fields in the same object.
      // Use explicit $and when you have multiple conditions on the
      // SAME field, or for readability.
      $and: [
        // Condition 1 – status must be one of the provided list
        // $in: field value must match ANY value in the array
        { status: { $in: statusList } },

        // Condition 2 – views must be >= minViews
        // $gte = greater than or equal (like SQL >=)
        { views: { $gte: Number(minViews) } },

        // Condition 3 – $or: at least ONE sub-condition must be true
        // Here: match if keyword appears in title OR content
        ...(keyword
          ? [
              {
                $or: [
                  // $regex: JavaScript RegExp pattern
                  // $options: "i" = case-insensitive
                  { title: { $regex: keyword, $options: "i" } },
                  { content: { $regex: keyword, $options: "i" } },
                ],
              },
            ]
          : []),

        // Condition 4 – $elemMatch: at least ONE tag element must
        // satisfy ALL conditions inside $elemMatch simultaneously.
        // (Different from dot-notation which checks fields independently)
        ...(tagName
          ? [
              {
                tags: {
                  $elemMatch: {
                    name: tagName.toLowerCase(),
                    // Also require color field to exist ($exists)
                    color: { $exists: true },
                  },
                },
              },
            ]
          : []),

        // Condition 5 – filter by specific author
        ...(authorId
          ? [{ author: new mongoose.Types.ObjectId(authorId) }]
          : []),
      ],
    })
      .select("title status views tags author createdAt")
      .sort({ views: -1 })
      .limit(20)
      .populate("author", "name")
      .lean();

    sendSuccess(res, { data: posts, count: posts.length }, "Search results");
  } catch (error) {
    next(error);
  }
};

// ============================================================
// PATCH /api/posts/:id/comments/:commentId
// ============================================================
// CONCEPTS USED:
//   $set with dot-notation on array element using $ positional operator
//   $pull with condition – remove specific array element by its _id
// ============================================================
const deleteComment = async (req, res, next) => {
  try {
    const { id: postId, commentId } = req.params;

    // $pull with a condition object removes ALL array elements
    // that match the condition.
    // "comments._id" uses dot-notation to match by sub-doc _id.
    const post = await Post.findByIdAndUpdate(
      postId,
      {
        $pull: {
          comments: { _id: new mongoose.Types.ObjectId(commentId) },
        },
      },
      { new: true },
    )
      .populate("author", "name email")
      .populate("comments.author", "name email");

    if (!post) {
      const error = new Error("Post not found");
      error.statusCode = 404;
      return next(error);
    }

    sendSuccess(res, post, "Comment deleted");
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
  getAdvancedAnalytics,
  advancedSearch,
  deleteComment,
};
