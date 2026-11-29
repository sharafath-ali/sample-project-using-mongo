// ============================================================
// 📁 src/routes/conceptRoutes.js
// New route — Level 1 Backend Design Principles
// EXISTING routes (/api/users, /api/posts, /api/patterns) are NOT touched.
// ============================================================

const express = require("express");
const router  = express.Router();
const ctrl    = require("../controllers/conceptController");

// ── Overview ─────────────────────────────────────────────────
router.get("/", (req, res) => {
  res.json({
    message: "🚀 Backend Design Principles — Level 1",
    routes: {
      "POST /api/concepts/l1/dry-kiss-yagni":    "DRY, KISS, YAGNI demo",
      "POST /api/concepts/l1/soc":               "Separation of Concerns",
      "POST /api/concepts/l1/cohesion-coupling": "High Cohesion & Low Coupling",
    },
  });
});

// ── Level 1: Principles ──────────────────────────────────────
router.post("/l1/dry-kiss-yagni",    ctrl.dryKissYagni);
router.post("/l1/soc",               ctrl.separationOfConcerns);
router.post("/l1/cohesion-coupling", ctrl.cohesionAndCoupling);

module.exports = router;
