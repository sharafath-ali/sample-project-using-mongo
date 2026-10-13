// ============================================================
// 📁 src/validators/postValidator.js
// PURPOSE: Zod schemas for Post-related request validation
// ============================================================

const { z } = require("zod");

// ── Reusable: MongoDB ObjectId ───────────────────────────────
// We reuse this across many schemas
const objectId = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid MongoDB ObjectId");

// ── Tag sub-schema ───────────────────────────────────────────
const tagSchema = z.object({
  name: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, "Tag name is required")
    .max(30, "Tag too long"),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Color must be a hex code like #6366f1")
    .optional()
    .default("#6366f1"),
});

// ============================================================
// CREATE POST SCHEMA
// ============================================================
const createPostSchema = z.object({
  body: z.object({
    title: z
      .string({ required_error: "Title is required" })
      .trim()
      .min(3, "Title must be at least 3 characters")
      .max(100, "Title cannot exceed 100 characters"),

    content: z
      .string({ required_error: "Content is required" })
      .trim()
      .min(10, "Content must be at least 10 characters"),

    // Must be a valid ObjectId string
    authorId: objectId.describe("Valid MongoDB user ID"),

    // z.array() validates arrays
    tags: z
      .array(tagSchema)
      .max(10, "Cannot have more than 10 tags")
      .optional()
      .default([]),

    status: z
      .enum(["draft", "published", "archived"])
      .optional()
      .default("draft"),

    // Array of URL strings
    imageUrls: z
      .array(z.string().url("Each imageUrl must be a valid URL"))
      .max(5, "Cannot have more than 5 images")
      .optional()
      .default([]),
  }),
});

// ============================================================
// UPDATE POST SCHEMA
// ============================================================
const updatePostSchema = z.object({
  params: z.object({ id: objectId }),

  body: z
    .object({
      title: z.string().trim().min(3).max(100).optional(),
      content: z.string().trim().min(10).optional(),
      tags: z.array(tagSchema).max(10).optional(),
      status: z.enum(["draft", "published", "archived"]).optional(),
      imageUrls: z
        .array(z.string().url())
        .max(5)
        .optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: "At least one field is required",
    }),
});

// ============================================================
// ADD COMMENT SCHEMA
// ============================================================
const addCommentSchema = z.object({
  params: z.object({ id: objectId }),

  body: z.object({
    text: z
      .string({ required_error: "Comment text is required" })
      .trim()
      .min(1, "Comment cannot be empty")
      .max(500, "Comment too long"),

    authorId: objectId,
  }),
});

// ============================================================
// TOGGLE LIKE SCHEMA
// ============================================================
const toggleLikeSchema = z.object({
  params: z.object({ id: objectId }),
  body:   z.object({ userId: objectId }),
});

// ============================================================
// LIST POSTS QUERY SCHEMA
// Demonstrates: optional query params with defaults + coercion
// ============================================================
const listPostsQuerySchema = z.object({
  query: z.object({
    page: z
      .string()
      .optional()
      .transform((v) => (v ? parseInt(v, 10) : 1))
      .pipe(z.number().int().min(1)),

    limit: z
      .string()
      .optional()
      .transform((v) => (v ? parseInt(v, 10) : 10))
      .pipe(z.number().int().min(1).max(50)),

    search: z.string().trim().min(1).optional(),
    tag:    z.string().trim().toLowerCase().optional(),
  }),
});

// ============================================================
// POST ID PARAM SCHEMA (standalone reusable)
// ============================================================
const postIdParamSchema = z.object({
  params: z.object({ id: objectId }),
});

module.exports = {
  createPostSchema,
  updatePostSchema,
  addCommentSchema,
  toggleLikeSchema,
  listPostsQuerySchema,
  postIdParamSchema,
};
