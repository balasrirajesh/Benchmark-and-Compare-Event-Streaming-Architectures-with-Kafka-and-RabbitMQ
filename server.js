"use strict";

require("dotenv").config();

const express = require("express");
const { syncDatabase } = require("./models");
const authorRoutes = require("./routes/authors");
const postRoutes = require("./routes/posts");
const errorHandler = require("./middleware/errorHandler");

const app = express();
const PORT = process.env.PORT || 3000;

// ── Global middleware ─────────────────────────────────────────────────────────
app.use(express.json());

// ── Welcome ───────────────────────────────────────────────────────────────────
app.get("/", (req, res) => {
  res.json({
    message: "Blog API",
    version: "1.0.0",
    endpoints: {
      authors: {
        "POST   /authors": "Create a new author",
        "GET    /authors": "List all authors",
        "GET    /authors/:id": "Get author by ID",
        "PUT    /authors/:id": "Update author",
        "DELETE /authors/:id": "Delete author (cascades posts)",
        "GET    /authors/:id/posts": "List all posts by author",
      },
      posts: {
        "POST   /posts": "Create a new post (requires valid author_id)",
        "GET    /posts": "List all posts (optional ?author_id= filter)",
        "GET    /posts/:id": "Get post by ID (includes author details)",
        "PUT    /posts/:id": "Update post title/content",
        "DELETE /posts/:id": "Delete a post",
      },
    },
  });
});

// ── Routes ────────────────────────────────────────────────────────────────────
app.use("/authors", authorRoutes);
app.use("/posts", postRoutes);

// ── 404 for unknown routes ────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: `Route ${req.method} ${req.path} not found` });
});

// ── Central error handler (must be last) ─────────────────────────────────────
// Express 5 forwards async errors here automatically — no try/catch needed.
app.use(errorHandler);

// ── Bootstrap ─────────────────────────────────────────────────────────────────
async function start() {
  try {
    await syncDatabase();
    console.log("✓ Database synced");

    app.listen(PORT, () => {
      console.log(`✓ Blog API running → http://localhost:${PORT}`);
      console.log("  GET  / for a full endpoint map");
    });
  } catch (err) {
    console.error("✗ Failed to start:", err);
    process.exit(1);
  }
}

start();