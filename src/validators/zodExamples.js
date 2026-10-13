// ============================================================
// 📁 src/validators/zodExamples.js
// PURPOSE: Comprehensive Zod cheat-sheet with runnable examples
// ============================================================
//
// Run this file to see Zod in action:
//   node src/validators/zodExamples.js
// ============================================================

const { z } = require("zod");

// ── Utility: print section header ───────────────────────────
const section = (title) =>
  console.log(`\n${"=".repeat(50)}\n📘 ${title}\n${"=".repeat(50)}`);
const show = (label, val) =>
  console.log(`\n${label}:`, JSON.stringify(val, null, 2));

// ════════════════════════════════════════════════════════════
// 1. PRIMITIVE TYPES
// ════════════════════════════════════════════════════════════
section("1. Primitive Types");

const stringSchema = z.string();
const numberSchema = z.number();
const booleanSchema = z.boolean();
const dateSchema = z.date();
const undefinedSch = z.undefined();
const nullSchema = z.null();
const anySchema = z.any(); // accepts anything
const unknownSchema = z.unknown(); // accepts anything but forces type check before use

show("string parse", stringSchema.parse("hello"));
show("number parse", numberSchema.parse(11));
show("boolean parse", booleanSchema.parse(true));

// ════════════════════════════════════════════════════════════
// 2. STRING VALIDATORS
// ════════════════════════════════════════════════════════════
section("2. String Validators");

// In Zod v4: transforms (toLowerCase, trim) must come BEFORE format validators (email/url)
const emailSchema = z
  .string()
  .trim() // transform first
  .toLowerCase() // then lowercase
  .min(1, "Cannot be empty")
  .max(255)
  .email("Must be a valid email");

const urlSchema = z.string().url("Must be a valid URL");
const uuidSchema = z.string().uuid("Must be a UUID");
const regexSchema = z.string().regex(/^\d{10}$/, "Must be a 10-digit number");

show("email", emailSchema.parse("  ALICE@EXAMPLE.COM  ")); // → alice@example.com
show("url", urlSchema.parse("https://example.com"));

// ════════════════════════════════════════════════════════════
// 3. NUMBER VALIDATORS
// ════════════════════════════════════════════════════════════
section("3. Number Validators");

const ageSchema = z
  .number()
  .int("Must be an integer")
  .min(0, "Age cannot be negative")
  .max(120, "Age seems too high");

const priceSchema = z
  .number()
  .positive("Must be positive")
  .multipleOf(0.01, "Max 2 decimal places");

// z.coerce: converts strings → numbers (useful for query params)
const coercedNum = z.coerce.number().int().min(1);
show("coerce string to number", coercedNum.parse("42")); // → 42

// ════════════════════════════════════════════════════════════
// 4. OBJECT SCHEMAS
// ════════════════════════════════════════════════════════════
section("4. Object Schemas");

const userSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  age: z.number().int().optional(),
});

// .parse() → returns parsed data OR throws ZodError
const parsed = userSchema.parse({ name: "Alice", email: "alice@example.com" });
show("parsed object", parsed);

// Unknown keys behavior:
const strictSchema = userSchema.strict(); // ❌ throws if extra keys
const stripSchema = userSchema.strip(); // ✅ silently drops extra keys (default)
const passthroughSchema = userSchema.passthrough(); // ✅ keeps extra keys

// Merging schemas
const addressSchema = z.object({ city: z.string(), country: z.string() });
const fullSchema = userSchema.merge(addressSchema);

// Picking / Omitting fields
const nameOnly = userSchema.pick({ name: true });
const noAge = userSchema.omit({ age: true });
const partial = userSchema.partial(); // all fields become optional
const required = userSchema.required(); // all fields become required

// ════════════════════════════════════════════════════════════
// 5. OPTIONAL, NULLABLE, DEFAULT
// ════════════════════════════════════════════════════════════
section("5. Optional, Nullable, Default");

const optionalStr = z.string().optional(); // string | undefined
const nullableStr = z.string().nullable(); // string | null
const nullishStr = z.string().nullish(); // string | null | undefined
const withDefault = z.string().default("guest"); // uses "guest" if field missing

show("optional (missing)", optionalStr.parse(undefined)); // → undefined
show("nullable", nullableStr.parse(null)); // → null
show("default (missing)", withDefault.parse(undefined)); // → "guest"
show("default (provided)", withDefault.parse("bob")); // → "bob"

// ════════════════════════════════════════════════════════════
// 6. ARRAYS
// ════════════════════════════════════════════════════════════
section("6. Arrays");

const tagsArray = z
  .array(z.string().trim().toLowerCase())
  .min(1, "At least one tag required")
  .max(5, "Too many tags");

show("array parse", tagsArray.parse(["  MongoDB  ", "NODEJS"])); // → ["mongodb","nodejs"]

// Tuple: fixed-length array with specific types per position
const coordTuple = z.tuple([
  z.number().describe("latitude"),
  z.number().describe("longitude"),
]);
show("tuple", coordTuple.parse([12.97, 77.59]));

// ════════════════════════════════════════════════════════════
// 7. ENUM
// ════════════════════════════════════════════════════════════
section("7. Enum");

const roleEnum = z.enum(["user", "admin", "moderator"]);
show("enum values", roleEnum.options); // ["user","admin","moderator"]
show("enum parse", roleEnum.parse("admin"));

// Native enum (from a JS object)
const Direction = { UP: "UP", DOWN: "DOWN", LEFT: "LEFT", RIGHT: "RIGHT" };
const directionSchema = z.nativeEnum(Direction);
show("native enum", directionSchema.parse("UP"));

// ════════════════════════════════════════════════════════════
// 8. UNION & DISCRIMINATED UNION
// ════════════════════════════════════════════════════════════
section("8. Union & Discriminated Union");

// Union: value can be one of multiple types
const stringOrNumber = z.union([z.string(), z.number()]);
show("union string", stringOrNumber.parse("hello"));
show("union number", stringOrNumber.parse(42));

// Shorthand for union
const strOrNum2 = z.string().or(z.number());

// Discriminated union: faster, better errors, uses a shared "type" field
const shapeSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("circle"), radius: z.number() }),
  z.object({
    type: z.literal("rectangle"),
    width: z.number(),
    height: z.number(),
  }),
]);
show("disc union circle", shapeSchema.parse({ type: "circle", radius: 5 }));
show("disc union rect", shapeSchema.parse({ type: "rectangle", width: 5, height: 10 }));

// ════════════════════════════════════════════════════════════
// 9. TRANSFORMS
// ════════════════════════════════════════════════════════════
section("9. Transforms");

// .transform() converts the parsed value to something else
const trimmedName = z.string().transform((val) => val.trim().toUpperCase());
show("transform", trimmedName.parse("  alice  ")); // → "ALICE"

// Chain: validate → transform
const positiveOrZero = z.number().transform((n) => Math.max(0, n));
show("clamp to 0", positiveOrZero.parse(-5)); // → 0

// .transform() changes the OUTPUT type — use z.preprocess for INPUT coercion
const stringToDate = z.preprocess(
  (val) => (typeof val === "string" ? new Date(val) : val),
  z.date(),
);
show("preprocess string to Date", stringToDate.parse("2024-01-18")); // → Date

// ════════════════════════════════════════════════════════════
// 10. REFINE & SUPERREFINE (custom validation)
// ════════════════════════════════════════════════════════════
section("10. Refine & SuperRefine");

// .refine() – single custom check
const evenNumber = z
  .number()
  .refine((n) => n % 2 === 0, { message: "Must be an even number" });

// .superRefine() – multiple checks, cross-field validation
const passwordForm = z
  .object({
    password: z.string().min(6),
    confirmPassword: z.string(),
  })
  .superRefine((data, ctx) => {
    if (data.password !== data.confirmPassword) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom, // "custom"
        path: ["confirmPassword"],
        message: "Passwords do not match",
      });
    }
  });

const pr = passwordForm.safeParse({
  password: "hello1",
  confirmPassword: "hello2",
});
if (!pr.success) {
  // In Zod v4, use .issues instead of .flatten()
  const fieldErrors = {};
  pr.error.issues.forEach((i) => {
    fieldErrors[i.path.join(".")] = i.message;
  });
  show("superRefine error", fieldErrors);
}

// ════════════════════════════════════════════════════════════
// 11. SAFEPPARSE vs PARSE
// ════════════════════════════════════════════════════════════
section("11. safeParse vs parse");

const schema = z.string().email();

// parse() → throws on failure
try {
  schema.parse("not-an-email");
} catch (err) {
  // Zod v4: use err.issues (not err.errors)
  console.log("\nparse() threw ZodError:", err.issues[0].message);
}

// safeParse() → never throws, returns result object
const result = schema.safeParse("not-an-email");
if (!result.success) {
  // result.error is a ZodError with .issues array
  console.log(
    "\nsafeParse() failed gracefully:",
    result.error.issues[0].message,
  );
  // Map issues to field errors
  const fieldErrors = {};
  result.error.issues.forEach((i) => {
    fieldErrors[i.path.join(".") || "_root"] = i.message;
  });
  console.log("field errors:", fieldErrors);
}

const ok = schema.safeParse("alice@example.com");
if (ok.success) {
  console.log("\nsafeParse() success data:", ok.data);
}

// ════════════════════════════════════════════════════════════
// 12. PIPE — chain schemas together
// ════════════════════════════════════════════════════════════
section("12. Pipe (chain schemas)");

// Useful for: coerce string → number → validate number range
const pageParam = z
  .string()
  .transform((v) => parseInt(v, 10))
  .pipe(z.number().int().min(1).max(100));

show("pipe: '5' → 5 (validated)", pageParam.parse("5"));

// ════════════════════════════════════════════════════════════
// 13. RECORD — object with dynamic keys
// ════════════════════════════════════════════════════════════
section("13. Record (dynamic keys)");

// All keys must be strings, all values must be numbers
const scoreRecord = z.record(z.string(), z.number());
show("record", scoreRecord.parse({ alice: 95, bob: 87, carol: 91 }));

// ════════════════════════════════════════════════════════════
// 14. INFER — extract TypeScript type (great to know!)
// ════════════════════════════════════════════════════════════
section("14. z.infer (TypeScript type extraction)");

// In TypeScript:
// type User = z.infer<typeof userSchema>;
// → { name: string; email: string; age?: number }
// In JS you can just console.log the schema shape:
console.log("\nUser schema keys:", Object.keys(userSchema.shape));

console.log("\n✅ All Zod examples ran successfully!\n");
