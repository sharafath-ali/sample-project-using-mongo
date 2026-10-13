// ============================================================
// 📁 src/models/User.js
// LAYER: MODEL (The "M" in MVC)
// ============================================================
//
// WHAT IS A MODEL?
// ─────────────────
// A Model defines the SHAPE of your data and how it is
// stored in MongoDB. Mongoose models:
//   1. Define a Schema (field names, types, validations)
//   2. Create a Model class from the Schema
//   3. Provide built-in methods: .find(), .save(), .delete()…
//
// SCHEMA vs MODEL:
//   Schema  = Blueprint / template  → "what fields exist"
//   Model   = Class built on Schema → "can talk to MongoDB"
// ============================================================

const mongoose = require("mongoose");
const bcrypt   = require("bcryptjs"); // for password hashing

// ── 1. Define the Schema ────────────────────────────────────
const userSchema = new mongoose.Schema(
  {
    // String field with validation
    name: {
      type:     String,
      required: [true, "Name is required"],   // custom error message
      trim:     true,                          // strips whitespace
      minlength: [2, "Name must be at least 2 characters"],
      maxlength: [50, "Name cannot exceed 50 characters"],
    },

    // Email with regex validation + unique index
    email: {
      type:     String,
      required: [true, "Email is required"],
      unique:   true,   // MongoDB unique index
      lowercase: true,  // auto-lowercase before saving
      trim:     true,
      match: [
        /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/,
        "Please enter a valid email",
      ],
    },

    // Password (we hash it in a pre-save hook below)
    password: {
      type:     String,
      required: [true, "Password is required"],
      minlength: [6, "Password must be at least 6 characters"],
      select:   false, // NEVER returned in queries by default
    },

    // Enum field – only specific values allowed
    role: {
      type:    String,
      enum:    ["user", "admin", "moderator"],
      default: "user",
    },

    // Boolean with a default
    isActive: {
      type:    Boolean,
      default: true,
    },

    // Optional field
    bio: {
      type:    String,
      maxlength: [200, "Bio cannot exceed 200 characters"],
    },

    // Nested object (sub-document)
    address: {
      city:    String,
      country: String,
    },
  },
  {
    // ── 2. Schema Options ──────────────────────────────────
    timestamps: true, // auto-adds createdAt & updatedAt fields
    versionKey: false, // removes the __v field
  }
);

// ── 3. Indexes ──────────────────────────────────────────────
// Add compound index for common queries (performance boost)
userSchema.index({ email: 1, isActive: 1 });

// ── 4. Virtual Fields ───────────────────────────────────────
// Virtuals are computed fields – NOT stored in DB
userSchema.virtual("displayName").get(function () {
  return `${this.name} <${this.email}>`;
});

// To include virtuals in JSON output:
userSchema.set("toJSON",   { virtuals: true });
userSchema.set("toObject", { virtuals: true });

// ── 5. Pre-Save Middleware (Hooks) ──────────────────────────
// Runs BEFORE every .save() call
userSchema.pre("save", async function (next) {
  // Only hash password if it was modified
  if (!this.isModified("password")) return next();

  const salt    = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// ── 6. Instance Methods ─────────────────────────────────────
// Methods available on a single document (this = the document)
userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

userSchema.methods.toSafeObject = function () {
  const obj = this.toObject();
  delete obj.password;
  return obj;
};

// ── 7. Static Methods ───────────────────────────────────────
// Methods available on the Model class itself (this = Model)
userSchema.statics.findByEmail = function (email) {
  return this.findOne({ email: email.toLowerCase() });
};

userSchema.statics.findActiveUsers = function () {
  return this.find({ isActive: true });
};

// ── 8. Create and Export the Model ─────────────────────────
// mongoose.model("User", schema) → creates the "users" collection
const User = mongoose.model("User", userSchema);

module.exports = User;
