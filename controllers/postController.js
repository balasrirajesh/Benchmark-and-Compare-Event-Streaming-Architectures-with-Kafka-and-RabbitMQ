"use strict";

const postService = require("../services/postService");

/**
 * POST /posts
 * Body: { title, content, author_id }
 */
async function createPost(req, res) {
  const { title, content, author_id } = req.body;
  const post = await postService.createPost({ title, content, author_id });
  res.status(201).json(post);
}

/**
 * GET /posts
 * Query: ?author_id=<id>  (optional filter)
 */
async function getAllPosts(req, res) {
  const posts = await postService.getAllPosts({ author_id: req.query.author_id });
  res.json(posts);
}

/**
 * GET /posts/:id
 * Response includes nested author object { id, name, email }
 */
async function getPostById(req, res) {
  const post = await postService.getPostById(req.params.id);
  res.json(post);
}

/**
 * PUT /posts/:id
 * Body: { title?, content? }
 */
async function updatePost(req, res) {
  const { title, content } = req.body;
  const post = await postService.updatePost(req.params.id, { title, content });
  res.json(post);
}

/**
 * DELETE /posts/:id
 */
async function deletePost(req, res) {
  await postService.deletePost(req.params.id);
  res.status(204).send();
}

module.exports = {
  createPost,
  getAllPosts,
  getPostById,
  updatePost,
  deletePost,
};
