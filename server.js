// ============================================================
// 📁 server.js  (Entry Point)
// PURPOSE: Start the server and connect to MongoDB
// ============================================================

require("dotenv").config(); // load .env variables FIRST

const app       = require("./src/app");
const connectDB = require("./src/config/db");

const PORT = process.env.PORT || 3000;

// Connect to DB then start listening
const startServer = async () => {
  await connectDB(); // wait for DB connection

  app.listen(PORT, () => {
    console.log(`\n🚀 Server running on http://localhost:${PORT}`);
    console.log(`📚 API Base: http://localhost:${PORT}/api`);
    console.log(`\n📋 Available endpoints:`);
    console.log(`   GET    http://localhost:${PORT}/api/users`);
    console.log(`   POST   http://localhost:${PORT}/api/users`);
    console.log(`   GET    http://localhost:${PORT}/api/users/:id`);
    console.log(`   PUT    http://localhost:${PORT}/api/users/:id`);
    console.log(`   DELETE http://localhost:${PORT}/api/users/:id`);
    console.log(`   GET    http://localhost:${PORT}/api/users/stats`);
    console.log(`   ---`);
    console.log(`   GET    http://localhost:${PORT}/api/posts`);
    console.log(`   POST   http://localhost:${PORT}/api/posts`);
    console.log(`   GET    http://localhost:${PORT}/api/posts/:id`);
    console.log(`   POST   http://localhost:${PORT}/api/posts/:id/comments`);
    console.log(`   POST   http://localhost:${PORT}/api/posts/:id/like`);
    console.log(`   GET    http://localhost:${PORT}/api/posts/stats`);
  });
};

startServer();
