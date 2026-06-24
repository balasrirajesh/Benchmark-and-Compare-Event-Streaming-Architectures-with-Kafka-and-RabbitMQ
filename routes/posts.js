"use strict";

const { Router } = require("express");
const c = require("../controllers/postController");

const router = Router();

router.post("/", c.createPost);
router.get("/", c.getAllPosts);
router.get("/:id", c.getPostById);
router.put("/:id", c.updatePost);
router.delete("/:id", c.deletePost);

module.exports = router;
