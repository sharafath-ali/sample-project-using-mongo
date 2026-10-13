// ============================================================
// 📁 src/seeds/seed.js
// PURPOSE: Populate MongoDB with sample data for testing
// ============================================================
//
// Run with: node src/seeds/seed.js
// This creates sample users and posts so you can test the API.
// ============================================================

require("dotenv").config({ path: "../../.env" });
const mongoose       = require("mongoose");
const User           = require("../models/User");
const Post           = require("../models/Post");
const connectDB      = require("../config/db");

const seedData = async () => {
  await connectDB();

  // Clean existing data
  await User.deleteMany({});
  await Post.deleteMany({});
  console.log("🗑️  Cleared existing data");

  // ── Create Users ─────────────────────────────────────────
  const users = await User.insertMany([
    {
      name:     "Alice Admin",
      email:    "alice@example.com",
      password: "password123",
      role:     "admin",
      bio:      "System administrator and MongoDB enthusiast",
      address:  { city: "Chennai", country: "India" },
    },
    {
      name:     "Bob Developer",
      email:    "bob@example.com",
      password: "password123",
      role:     "user",
      bio:      "Full-stack developer learning Mongoose",
      address:  { city: "Bangalore", country: "India" },
    },
    {
      name:     "Carol Writer",
      email:    "carol@example.com",
      password: "password123",
      role:     "moderator",
      bio:      "Tech writer and educator",
    },
  ]);

  console.log(`✅ Created ${users.length} users`);

  // ── Create Posts ─────────────────────────────────────────
  const posts = await Post.insertMany([
    {
      title:   "Getting Started with Mongoose",
      content: "Mongoose is an ODM (Object Document Mapper) for MongoDB and Node.js...",
      author:  users[0]._id,
      status:  "published",
      tags:    [{ name: "mongoose" }, { name: "mongodb" }, { name: "nodejs" }],
      views:   150,
    },
    {
      title:   "MVC Pattern Explained",
      content: "The Model-View-Controller pattern separates your application into three layers...",
      author:  users[1]._id,
      status:  "published",
      tags:    [{ name: "mvc" }, { name: "architecture" }],
      views:   89,
    },
    {
      title:   "Repository Pattern in Node.js",
      content: "The repository pattern abstracts your data layer...",
      author:  users[0]._id,
      status:  "draft",
      tags:    [{ name: "patterns" }, { name: "nodejs" }],
    },
  ]);

  console.log(`✅ Created ${posts.length} posts`);
  console.log("\n📋 Sample IDs for testing:");
  console.log(`   User ID:  ${users[0]._id}`);
  console.log(`   Post ID:  ${posts[0]._id}`);
  console.log("\n🎉 Seed complete! Start the server and test the API.");

  await mongoose.disconnect();
  process.exit(0);
};

seedData().catch((err) => {
  console.error(err);
  process.exit(1);
});
