# 🍃 Mongoose + MVC + Repository Pattern — Complete Guide

> **Project location:** `c:\Users\sharafath\Downloads\express.js`

---

## 🗂️ Project Structure

```
express.js/
├── server.js                      ← Entry point
├── .env                           ← Environment variables
├── src/
│   ├── app.js                     ← Express app setup
│   ├── config/
│   │   └── db.js                  ← MongoDB connection
│   ├── models/                    ◀ M — MODEL layer
│   │   ├── User.js
│   │   └── Post.js
│   ├── repositories/              ◀ DATA ACCESS layer
│   │   ├── BaseRepository.js      ← Generic CRUD
│   │   ├── UserRepository.js      ← User-specific queries
│   │   └── PostRepository.js      ← Post-specific queries
│   ├── controllers/               ◀ C — CONTROLLER layer
│   │   ├── userController.js
│   │   └── postController.js
│   ├── routes/                    ◀ V — VIEW / Routes layer
│   │   ├── userRoutes.js
│   │   └── postRoutes.js
│   ├── middleware/
│   │   └── errorHandler.js        ← Global error handler
│   └── seeds/
│       └── seed.js                ← Sample data seeder
```

---

## 🏗️ Architecture Overview

```
HTTP Request
     │
     ▼
┌─────────────┐
│   Routes    │  ← Defines URL + HTTP verb
└──────┬──────┘
       │
       ▼
┌─────────────┐
│ Controllers │  ← Reads req, calls repo, sends res
└──────┬──────┘
       │
       ▼
┌─────────────┐
│Repositories │  ← All DB query logic lives here
└──────┬──────┘
       │
       ▼
┌─────────────┐
│   Models    │  ← Schema + Mongoose model (talks to MongoDB)
└──────┬──────┘
       │
       ▼
  🍃 MongoDB
```

---

## 📘 Layer 1 — MODEL

**File:** [User.js](file:///c:/Users/sharafath/Downloads/express.js/src/models/User.js)

A Model = **Schema** + **mongoose.model()**

### Schema Field Types

| Type | Example |
|------|---------|
| `String` | name, email |
| `Number` | views, age |
| `Boolean` | isActive |
| `Date` | createdAt |
| `ObjectId` | author (reference) |
| `[String]` | imageUrls |
| `[SubSchema]` | comments |

### Key Schema Concepts

```js
// Validation
name: { type: String, required: true, minlength: 2 }

// Unique index (no duplicates)
email: { type: String, unique: true }

// Hidden from queries by default
password: { type: String, select: false }

// Enum — only specific values allowed
role: { type: String, enum: ["user", "admin"] }

// Auto timestamps
{ timestamps: true }  // adds createdAt + updatedAt
```

### Virtuals (computed, not stored)
```js
userSchema.virtual("displayName").get(function () {
  return `${this.name} <${this.email}>`;
});
```

### Pre-save Hooks (middleware)
```js
userSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});
```

### Instance vs Static Methods
```js
// Instance method → called on a document
userSchema.methods.comparePassword = async function(pass) { ... }
const user = await User.findById(id);
user.comparePassword("secret"); // ✅

// Static method → called on the Model
userSchema.statics.findByEmail = function(email) { ... }
User.findByEmail("bob@example.com"); // ✅
```

### Relationships
```js
// REFERENCE (store ObjectId, use .populate())
author: { type: mongoose.Schema.Types.ObjectId, ref: "User" }

// EMBEDDING (sub-document stored inside parent)
comments: [commentSchema]
```

---

## 📗 Layer 2 — REPOSITORY PATTERN

**File:** [BaseRepository.js](file:///c:/Users/sharafath/Downloads/express.js/src/repositories/BaseRepository.js)

> **Why?** Hides Mongoose from controllers. Easy to test. Centralized queries.

### BaseRepository provides:

| Method | Description |
|--------|-------------|
| `create(data)` | Insert a document |
| `createMany(arr)` | Bulk insert |
| `findAll(filter, opts)` | Find all matching |
| `findById(id, opts)` | Find by `_id` |
| `findOne(filter, opts)` | Find first match |
| `paginate(filter, page, limit)` | Paginated results |
| `count(filter)` | Count documents |
| `updateById(id, data)` | Update by `_id` |
| `updateMany(filter, data)` | Bulk update |
| `deleteById(id)` | Delete one |
| `deleteMany(filter)` | Bulk delete |
| `aggregate(pipeline)` | Aggregation pipeline |
| `exists(filter)` | Boolean existence check |

### Child repositories extend it:

```js
class UserRepository extends BaseRepository {
  constructor() {
    super(User); // pass the model
  }

  // Add custom query methods
  async findByEmail(email) {
    return this.model.findOne({ email });
  }
}
module.exports = new UserRepository(); // singleton
```

---

## 📙 Layer 3 — CONTROLLER

**File:** [userController.js](file:///c:/Users/sharafath/Downloads/express.js/src/controllers/userController.js)

> Handles HTTP in → calls repo → sends HTTP out

### Rules:
- ✅ Read from `req.body`, `req.params`, `req.query`
- ✅ Call repository methods for data
- ✅ Send `res.json()` response
- ✅ Pass errors to `next(error)`
- ❌ Never write raw Mongoose queries
- ❌ Never put business logic here

```js
const getAllUsers = async (req, res, next) => {
  try {
    const users = await userRepository.findAllActive();
    res.json({ success: true, data: users });
  } catch (error) {
    next(error); // → goes to errorHandler middleware
  }
};
```

### Custom Errors with Status Codes:
```js
const error = new Error("User not found");
error.statusCode = 404;
next(error); // errorHandler reads statusCode
```

---

## 📕 Layer 4 — ROUTES

**File:** [userRoutes.js](file:///c:/Users/sharafath/Downloads/express.js/src/routes/userRoutes.js)

```js
router.get("/",        userController.getAllUsers);
router.get("/:id",     userController.getUserById);
router.post("/",       userController.createUser);
router.put("/:id",     userController.updateUser);
router.delete("/:id",  userController.deleteUser);
```

> ⚠️ Put specific routes like `/stats` **before** `/:id` routes, otherwise Express will treat "stats" as an ID!

---

## 🔧 Mongoose Query Cheat Sheet

```js
// Basic CRUD
Model.find({})                        // all
Model.find({ role: "admin" })         // filter
Model.findById(id)                    // by ID
Model.findOne({ email })              // first match
Model.create({ name, email })         // create
Model.findByIdAndUpdate(id, data, { new: true }) // update + return new
Model.findByIdAndDelete(id)           // delete

// Field selection
.select("name email -password")       // include/exclude fields

// Sorting
.sort({ createdAt: -1 })              // -1 = descending

// Pagination
.skip(20).limit(10)                   // page 3 of 10

// Population (join references)
.populate("author", "name email")

// Operators
{ age: { $gt: 18 } }                  // greater than
{ role: { $in: ["admin", "mod"] } }   // in array
{ name: { $regex: /john/i } }         // regex search
{ $text: { $search: "mongoose" } }    // text search
{ $inc: { views: 1 } }                // atomic increment
{ $set: { name: "New" } }             // update fields
{ $push: { tags: "nodejs" } }         // append to array
{ $pull: { likedBy: userId } }        // remove from array
{ $addToSet: { likedBy: userId } }    // add if not exists
```

---

## 🚀 How to Run

### Prerequisites
- MongoDB running locally (`mongod`)
- Node.js installed

### Steps

```bash
# 1. Install dependencies
cd "c:\Users\sharafath\Downloads\express.js"
npm install

# 2. Start MongoDB (if not running)
mongod

# 3. Seed sample data
npm run seed

# 4. Start the server
npm start
# → http://localhost:3000
```

### Test with curl / Postman

```bash
# Create a user
curl -X POST http://localhost:3000/api/users \
  -H "Content-Type: application/json" \
  -d '{"name":"John","email":"john@example.com","password":"secret123"}'

# Get all users
curl http://localhost:3000/api/users

# Get with pagination
curl "http://localhost:3000/api/users?page=1&limit=5"

# Search by name
curl "http://localhost:3000/api/users?search=john"

# Create a post
curl -X POST http://localhost:3000/api/posts \
  -H "Content-Type: application/json" \
  -d '{"title":"My Post","content":"Hello!","authorId":"<USER_ID>","status":"published"}'

# Add a comment
curl -X POST http://localhost:3000/api/posts/<POST_ID>/comments \
  -H "Content-Type: application/json" \
  -d '{"text":"Great post!","authorId":"<USER_ID>"}'
```

---

## 🎯 Key Concepts Summary

| Concept | What it does | Where |
|---------|-------------|-------|
| **Schema** | Defines shape + rules of data | `models/` |
| **Model** | Class to talk to MongoDB | `models/` |
| **Virtual** | Computed field (not in DB) | Schema |
| **Hook** | Code that runs before/after save | Schema |
| **Instance method** | Method on a document | Schema |
| **Static method** | Method on the Model | Schema |
| **populate()** | Join referenced documents | Query |
| **Repository** | Abstraction over Mongoose | `repositories/` |
| **Controller** | HTTP request/response handler | `controllers/` |
| **Route** | URL → Controller mapping | `routes/` |
| **ErrorHandler** | Global error middleware | `middleware/` |
