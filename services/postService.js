"use strict";

const { ValidationError } = require("sequelize");
const { Post, Author } = require("../models");
const {
  NotFoundError,
  ValidationError: AppValidationError,
} = require("../errors/AppError");

// ── Helpers ───────────────────────────────────────────────────────────────────

/**
 * Shared eager-load options.
 *
 * Using `include` on every query that returns posts ensures Sequelize
 * executes a single JOIN query instead of N+1 individual lookups:
 *
 *   SELECT posts.*, authors.id, authors.name, authors.email
 *   FROM posts
 *   LEFT OUTER JOIN authors ON posts.author_id = authors.id
 *   [WHERE ...]
 */
const AUTHOR_INCLUDE = {
  model: Author,
  as: "author",
  attributes: ["id", "name", "email"],
};

function rethrowSequelizeError(err) {
  if (err instanceof ValidationError) {
    throw new AppValidationError(err.errors.map((e) => e.message).join("; "));
  }
  throw err;
}

// ── Service methods ───────────────────────────────────────────────────────────

/**
 * Create a new post.
 * Validates that the referenced author actually exists.
 *
 * @param {{ title: string, content: string, author_id: number }} data
 */
async function createPost(data) {
  const { title, content, author_id } = data;

  if (!title || !content || !author_id) {
    throw new AppValidationError("title, content and author_id are required");
  }

  // Verify author exists — return 400 if not (per spec)
  const author = await Author.findByPk(author_id);
  if (!author) {
    throw new AppValidationError(
      `No author found with id ${author_id}. Post cannot be created without a valid author.`
    );
  }

  try {
    const post = await Post.create({ title, content, author_id });
    // Return the post with its author already attached (single query via findOne)
    return getPostById(post.id);
  } catch (err) {
    rethrowSequelizeError(err);
  }
}

/**
 * Return all posts, optionally filtered by author_id.
 * A single LEFT JOIN query prevents N+1.
 *
 * @param {{ author_id?: number }} [filter]
 */
async function getAllPosts(filter = {}) {
  const where = {};
  if (filter.author_id) {
    where.author_id = Number(filter.author_id);
  }

  return Post.findAll({
    where,
    include: [AUTHOR_INCLUDE],
    order: [["id", "ASC"]],
  });
}

/**
 * Return a single post by PK with its author.
 * Uses a single JOIN query. Throws NotFoundError if missing.
 *
 * @param {number|string} id
 */
async function getPostById(id) {
  const post = await Post.findByPk(id, { include: [AUTHOR_INCLUDE] });
  if (!post) throw new NotFoundError("Post");
  return post;
}

/**
 * Update a post's title and/or content. Returns updated post with author.
 *
 * @param {number|string} id
 * @param {{ title?: string, content?: string }} data
 */
async function updatePost(id, data) {
  const post = await Post.findByPk(id);
  if (!post) throw new NotFoundError("Post");

  const { title, content } = data;
  try {
    await post.update({ title, content });
    return getPostById(id);
  } catch (err) {
    rethrowSequelizeError(err);
  }
}

/**
 * Delete a post by PK.
 * @param {number|string} id
 */
async function deletePost(id) {
  const post = await Post.findByPk(id);
  if (!post) throw new NotFoundError("Post");
  await post.destroy();
}

module.exports = {
  createPost,
  getAllPosts,
  getPostById,
  updatePost,
  deletePost,
};
