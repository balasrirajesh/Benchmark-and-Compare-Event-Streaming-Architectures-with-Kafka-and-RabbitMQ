"use strict";

const { Router } = require("express");
const c = require("../controllers/authorController");

const router = Router();

// GET  /authors/:id/posts  — must be registered BEFORE /:id to avoid
// Express treating "posts" as an id value.
router.get("/:id/posts", c.getPostsByAuthor);

router.post("/", c.createAuthor);
router.get("/", c.getAllAuthors);
router.get("/:id", c.getAuthorById);
router.put("/:id", c.updateAuthor);
router.delete("/:id", c.deleteAuthor);

module.exports = router;
