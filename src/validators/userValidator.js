// ============================================================
// 📁 src/validators/userValidator.js
// PURPOSE: Zod schemas for User-related request validation
// ============================================================
//
// WHAT IS ZOD?
// ─────────────
// Zod is a TypeScript-first schema declaration and validation
// library. In Node.js (JS), it lets you:
//
//   1. DECLARE a schema → describe the shape of valid data
//   2. PARSE / VALIDATE → check if incoming data matches
//   3. GET ERRORS      → detailed, field-level error messages
//
// WHY ZOD INSTEAD OF MONGOOSE VALIDATION?
//   ✅ Validates BEFORE data reaches the DB (fail fast)
//   ✅ Validates any data shape: body, params, query, headers
//   ✅ No DB round-trip on bad input
//   ✅ Rich, composable schemas (transforms, refinements)
//   ✅ Great error messages out of the box
//
// WHERE IT FITS IN THE FLOW:
//   Request → Routes → [ZOD MIDDLEWARE] → Controller → Repo → DB
//                              ↑
//                    Rejects bad data here!
// ============================================================

const { z } = require("zod");

// ── Helper: reusable field schemas ──────────────────────────
// DRY principle: define once, reuse in multiple schemas

const nameField = z
  .string({ required_error: "Name is required" })
  .trim()
  .min(2, "Name must be at least 2 characters")
  .max(50, "Name cannot exceed 50 characters");

const emailField = z
  .string({ required_error: "Email is required" })
  .trim()
  .toLowerCase()   // transform: auto-lowercase
  .email("Please enter a valid email address");

const passwordField = z
  .string({ required_error: "Password is required" })
  .min(6, "Password must be at least 6 characters")
  .max(100, "Password too long")
  .regex(
    /^(?=.*[a-zA-Z])(?=.*\d)/,
    "Password must contain at least one letter and one number"
  );

const roleField = z
  .enum(["user", "admin", "moderator"], {
    errorMap: () => ({ message: "Role must be user, admin, or moderator" }),
  })
  .optional()
  .default("user");

// ── Address sub-schema ───────────────────────────────────────
// z.object() defines an object shape
const addressSchema = z.object({
  city:    z.string().trim().optional(),
  country: z.string().trim().optional(),
});

// ============================================================
// CREATE USER SCHEMA
// Validates: POST /api/users  body
// ============================================================
const createUserSchema = z.object({
  // body = where POST data comes from
  body: z.object({
    name:     nameField,
    email:    emailField,
    password: passwordField,
    role:     roleField,

    // .optional() = field can be absent
    bio: z
      .string()
      .trim()
      .max(200, "Bio cannot exceed 200 characters")
      .optional(),

    address: addressSchema.optional(),
  }),
});

// ============================================================
// UPDATE USER SCHEMA
// Validates: PUT /api/users/:id  body + params
// ============================================================
const updateUserSchema = z.object({
  // Validate URL params too!
  params: z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid MongoDB ObjectId"),
  }),

  body: z
    .object({
      name:     nameField.optional(),
      bio:      z.string().trim().max(200).optional(),
      role:     roleField.optional(),
      isActive: z.boolean().optional(),
      address:  addressSchema.optional(),
    })
    .refine(
      // Custom refinement: at least one field must be provided
      (data) => Object.keys(data).length > 0,
      { message: "At least one field must be provided for update" }
    ),
});

// ============================================================
// LOGIN SCHEMA
// Validates: POST /api/auth/login  body
// ============================================================
const loginSchema = z.object({
  body: z.object({
    email:    emailField,
    password: z.string({ required_error: "Password is required" }),
  }),
});

// ============================================================
// GET USER BY ID SCHEMA
// Validates URL params
// ============================================================
const userIdParamSchema = z.object({
  params: z.object({
    id: z
      .string()
      .regex(/^[0-9a-fA-F]{24}$/, "Invalid MongoDB ObjectId format"),
  }),
});

// ============================================================
// LIST USERS QUERY SCHEMA
// Validates: GET /api/users?page=1&limit=10&role=admin
// ============================================================
const listUsersQuerySchema = z.object({
  query: z.object({
    page: z
      .string()
      .optional()
      .transform((val) => (val ? parseInt(val, 10) : 1))  // string → number
      .pipe(z.number().int().min(1, "Page must be >= 1")),

    limit: z
      .string()
      .optional()
      .transform((val) => (val ? parseInt(val, 10) : 10))
      .pipe(z.number().int().min(1).max(100, "Limit cannot exceed 100")),

    role:   z.enum(["user", "admin", "moderator"]).optional(),
    search: z.string().trim().min(1).optional(),
  }),
});

// ============================================================
// CHANGE PASSWORD SCHEMA
// Demonstrates: superRefine for conditional validation
// ============================================================
const changePasswordSchema = z.object({
  body: z
    .object({
      currentPassword: z.string({ required_error: "Current password required" }),
      newPassword:     passwordField,
      confirmPassword: z.string({ required_error: "Please confirm password" }),
    })
    .superRefine((data, ctx) => {
      // Cross-field validation: newPassword must match confirmPassword
      if (data.newPassword !== data.confirmPassword) {
        ctx.addIssue({
          code:    z.ZodIssueCode.custom,
          path:    ["confirmPassword"],
          message: "Passwords do not match",
        });
      }

      // New password must be different from current
      if (data.currentPassword === data.newPassword) {
        ctx.addIssue({
          code:    z.ZodIssueCode.custom,
          path:    ["newPassword"],
          message: "New password must differ from current password",
        });
      }
    }),
});

module.exports = {
  createUserSchema,
  updateUserSchema,
  loginSchema,
  userIdParamSchema,
  listUsersQuerySchema,
  changePasswordSchema,
};
