# 🛡️ Zod Schema Validation — Complete Guide (v4)

> **Project location:** `c:\Users\sharafath\Downloads\express.js`

---

## Where Zod Fits in MVC

```
HTTP Request
     │
     ▼
┌─────────────┐
│   Routes    │
└──────┬──────┘
       │
       ▼
┌──────────────────────┐
│  validate(ZodSchema) │  ◀ ZOD RUNS HERE
│   (middleware)       │    Rejects bad data with 422
└──────┬───────────────┘    Transforms data (lowercase, parseInt…)
       │ (only reaches here if valid)
       ▼
┌─────────────┐
│ Controllers │
└──────┬──────┘
       ▼
┌─────────────┐
│Repositories │
└──────┬──────┘
       ▼
  🍃 MongoDB
```

**Key files:**

| File | Purpose |
|------|---------|
| [`validators/userValidator.js`](file:///c:/Users/sharafath/Downloads/express.js/src/validators/userValidator.js) | Zod schemas for Users |
| [`validators/postValidator.js`](file:///c:/Users/sharafath/Downloads/express.js/src/validators/postValidator.js) | Zod schemas for Posts |
| [`middleware/validate.js`](file:///c:/Users/sharafath/Downloads/express.js/src/middleware/validate.js) | Generic validate() middleware |
| [`validators/zodExamples.js`](file:///c:/Users/sharafath/Downloads/express.js/src/validators/zodExamples.js) | Runnable cheat-sheet examples |

---

## 🎯 Core Concept: parse vs safeParse

```js
const schema = z.string().email();

// parse() → throws ZodError if invalid
try {
  schema.parse("not-an-email"); // ❌ throws
} catch (err) {
  console.log(err.issues[0].message); // "Invalid email address"
}

// safeParse() → NEVER throws, returns result object ✅
const result = schema.safeParse("not-an-email");

if (result.success) {
  console.log(result.data); // the valid, parsed value
} else {
  console.log(result.error.issues); // array of validation errors
}
```

> **In middleware, always use `safeParse()`** — it never throws, giving you full control over the error response.

---

## 📘 1. Primitive Types

```js
z.string()
z.number()
z.boolean()
z.date()
z.undefined()
z.null()
z.any()      // accepts everything
z.unknown()  // accepts everything but forces you to check type before use
z.never()    // accepts nothing (for exhaustive checks)
z.void()     // undefined
```

---

## 📘 2. String Validators

> ⚠️ **Zod v4 rule**: Transforms (`.trim()`, `.toLowerCase()`) must come **BEFORE** format validators (`.email()`, `.url()`)

```js
z.string()
  .trim()           // ✅ transform FIRST
  .toLowerCase()    // ✅ transform FIRST
  .min(1, "Required")
  .max(255, "Too long")
  .email("Invalid email")

z.string().url("Invalid URL")
z.string().uuid("Must be UUID")
z.string().regex(/^\d{10}$/, "10 digits only")
z.string().startsWith("prefix_")
z.string().endsWith(".jpg")
z.string().includes("keyword")
z.string().length(6, "Must be exactly 6 chars")
```

---

## 📘 3. Number Validators

```js
z.number()
  .int("Must be integer")
  .min(0, "Cannot be negative")
  .max(120, "Too large")
  .positive("Must be > 0")
  .negative("Must be < 0")
  .multipleOf(5)

// Coerce strings → numbers (query params!)
z.coerce.number().int().min(1)
// z.coerce.number().parse("42") → 42  ✅
```

---

## 📘 4. Object Schemas

```js
const schema = z.object({
  name:  z.string().min(2),
  email: z.string().trim().toLowerCase().email(),
  age:   z.number().int().optional(),
});

// Modifier methods on objects
schema.strict()       // ❌ extra keys = error
schema.strip()        // ✅ silently drop extra keys (default)
schema.passthrough()  // ✅ keep extra keys as-is
schema.partial()      // all fields → optional
schema.required()     // all fields → required
schema.pick({ name: true })     // only include "name"
schema.omit({ age: true })      // exclude "age"
schema.merge(otherSchema)       // combine two schemas
schema.extend({ phone: z.string() }) // add fields
```

---

## 📘 5. Optional · Nullable · Default

```js
z.string().optional()       // string | undefined
z.string().nullable()       // string | null
z.string().nullish()        // string | null | undefined
z.string().default("guest") // uses "guest" when field is missing

// With default, missing field gets filled in automatically:
const s = z.string().default("hello");
s.parse(undefined); // → "hello"
s.parse("world");   // → "world"
```

---

## 📘 6. Arrays

```js
z.array(z.string())           // string[]
  .min(1, "At least 1 item")
  .max(10, "Too many items")

// Tuple: fixed-length, typed positions
z.tuple([z.string(), z.number(), z.boolean()])
// parse(["alice", 25, true]) ✅

// Array of objects
z.array(z.object({ name: z.string(), score: z.number() }))
```

---

## 📘 7. Enum

```js
// Zod enum (recommended)
const roleEnum = z.enum(["user", "admin", "moderator"]);
roleEnum.options;            // ["user", "admin", "moderator"]
roleEnum.parse("admin");     // ✅
roleEnum.parse("hacker");    // ❌ ZodError

// Native enum (from JS object)
const Status = { ACTIVE: "active", INACTIVE: "inactive" };
z.nativeEnum(Status);
```

---

## 📘 8. Union & Discriminated Union

```js
// Union: one of multiple schemas
z.union([z.string(), z.number()])
z.string().or(z.number())       // shorthand

// Discriminated Union: faster, better errors
// Use when objects share a "type" field
z.discriminatedUnion("type", [
  z.object({ type: z.literal("circle"),    radius: z.number() }),
  z.object({ type: z.literal("rectangle"), width:  z.number(), height: z.number() }),
]);
```

---

## 📘 9. Transforms

Transforms convert the parsed value into something else.

```js
// String → uppercase
z.string().transform(val => val.toUpperCase())

// Number → clamp to 0
z.number().transform(n => Math.max(0, n))

// String → number → validate  (use .pipe())
z.string()
  .transform(v => parseInt(v, 10))
  .pipe(z.number().int().min(1).max(100))
// "5" → 5 → validated ✅

// Preprocess: convert BEFORE schema runs
z.preprocess(
  val => typeof val === "string" ? new Date(val) : val,
  z.date()
)
```

---

## 📘 10. Refine & SuperRefine (Custom Validation)

```js
// .refine() — single custom check
z.number().refine(n => n % 2 === 0, { message: "Must be even" })

// .refine() with path (for objects)
z.string().refine(s => s !== "badword", {
  message: "Word not allowed",
  path: ["content"],
})

// .superRefine() — multiple errors + cross-field validation
z.object({
  password:        z.string().min(6),
  confirmPassword: z.string(),
}).superRefine((data, ctx) => {
  if (data.password !== data.confirmPassword) {
    ctx.addIssue({
      code:    z.ZodIssueCode.custom,
      path:    ["confirmPassword"],
      message: "Passwords do not match",
    });
  }
})
```

---

## 📘 11. Record (Dynamic Keys)

```js
// All values must match the schema
z.record(z.string(), z.number())
// { alice: 95, bob: 87 } ✅

z.record(z.string(), z.array(z.string()))
// { frontend: ["react","vue"], backend: ["node"] } ✅
```

---

## 📘 12. The validate() Middleware Pattern

```js
// middleware/validate.js
const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse({
    body:   req.body,
    params: req.params,
    query:  req.query,
  });

  if (result.success) {
    req.body   = result.data.body;    // transformed data
    req.params = result.data.params;
    req.query  = result.data.query;
    return next();
  }

  // Format error response
  const errors = {};
  result.error.issues.forEach(issue => {
    const key = issue.path.filter(p => !["body","params","query"].includes(p)).join(".");
    errors[key] = issue.message;
  });

  res.status(422).json({ success: false, message: "Validation failed", errors });
};
```

### Usage in routes:

```js
router.post(
  "/api/users",
  validate(createUserSchema),   // ← Zod runs here
  userController.createUser     // ← Only reaches here if valid
);
```

### Error response format:
```json
{
  "success": false,
  "message": "Validation failed",
  "errors": {
    "email":    "Please enter a valid email address",
    "password": "Password must contain at least one letter and one number",
    "name":     "Name must be at least 2 characters"
  }
}
```

---

## ⚠️ Zod v4 Gotchas

| Issue | Wrong (v3) | Correct (v4) |
|-------|-----------|-------------|
| Transforms before validators | `.email().toLowerCase()` | `.toLowerCase().email()` |
| Error property on ZodError | `err.errors` | `err.issues` |
| Array non-empty | `.nonempty()` | `.min(1)` |
| Flatten errors | `err.flatten().fieldErrors` | iterate `err.issues` |

---

## 🚀 Quick Reference Cheat Sheet

```js
// Reusable field schemas
const id       = z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid ID");
const email    = z.string().trim().toLowerCase().email();
const password = z.string().min(6).max(100).regex(/^(?=.*[a-zA-Z])(?=.*\d)/);
const page     = z.coerce.number().int().min(1).default(1);
const limit    = z.coerce.number().int().min(1).max(100).default(10);

// Object schema
z.object({ ... })

// Array schema
z.array(itemSchema).min(1).max(10)

// Enum
z.enum(["a", "b", "c"])

// Optional with default
z.string().optional().default("value")

// Custom validation
z.string().refine(val => val !== "bad", "Not allowed")

// Cross-field validation
z.object({...}).superRefine((data, ctx) => { ctx.addIssue({...}) })

// Parsing
schema.parse(data)         // throws on failure
schema.safeParse(data)     // returns { success, data } | { success, error }

// Error handling
result.error.issues        // array of { path, message, code }
result.error.issues.forEach(i => errors[i.path.join(".")] = i.message)
```

---

## 🏃 Run the Examples

```bash
node src/validators/zodExamples.js
```

All 14 Zod concepts are demonstrated with live output!
