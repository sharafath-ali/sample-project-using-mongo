// ============================================================
// 📁 src/middleware/validate.js
// PURPOSE: Generic Zod validation middleware factory
// ============================================================
//
// HOW IT WORKS:
// ─────────────
// validate(schema) returns an Express middleware function.
// That middleware:
//   1. Calls schema.safeParse({ body, params, query })
//   2. If VALID   → replaces req.body/params/query with
//                   the PARSED (transformed) data, calls next()
//   3. If INVALID → formats errors and sends 422 response
//
// USAGE IN ROUTES:
//   router.post("/", validate(createUserSchema), userController.createUser)
//                     ↑ runs first, blocks bad requests
//
// WHY safeParse vs parse?
//   parse()     → throws ZodError on failure (need try/catch)
//   safeParse() → returns { success, data } or { success, error }
//                  never throws → cleaner to handle
// ============================================================

const { ZodError } = require("zod");

/**
 * validate(schema)
 * Factory function that returns an Express middleware.
 *
 * @param {ZodSchema} schema - The Zod schema to validate against
 * @returns {Function} Express middleware (req, res, next)
 */
const validate = (schema) => (req, res, next) => {
  // safeParse: never throws, returns result object
  const result = schema.safeParse({
    body: req.body,
    params: req.params,
    query: req.query,
  });

  if (result.success) {
    // ✅ Valid — replace req fields with parsed/transformed data
    // This means transforms (toLowerCase, parseInt…) are applied!
    if (result.data.body) req.body = result.data.body;
    if (result.data.params) req.params = result.data.params;
    if (result.data.query) req.query = result.data.query;

    return next(); // proceed to controller
  }

  // ❌ Invalid — format Zod errors into a clean response
  const errors = formatZodErrors(result.error);

  return res.status(422).json({
    success: false,
    message: "Validation failed",
    errors,
  });
};

/**
 * formatZodErrors(zodError)
 * Converts Zod's flat issues array into a structured object.
 *
 * Input (Zod issues):
 *   [
 *     { path: ["body", "email"], message: "Invalid email" },
 *     { path: ["body", "name"],  message: "Required" }
 *   ]
 *
 * Output:
 *   { email: "Invalid email", name: "Required" }
 */
const formatZodErrors = (zodError) => {
  const errors = {};

  zodError.issues.forEach((issue) => {
    // path = ["body", "email"] → we want just "email"
    // path = ["body", "address", "city"] → "address.city"
    // path = ["body", "password","confirmPassword"] → "body.password.confirmPassword"
    // path = ["_root"] → "_error"

    const pathParts = issue.path.filter(
      (p) => p !== "body" && p !== "params" && p !== "query",
    );
    const key = pathParts.join(".") || "_error";
    errors[key] = issue.message;
  });

  return errors;
};

module.exports = validate;
