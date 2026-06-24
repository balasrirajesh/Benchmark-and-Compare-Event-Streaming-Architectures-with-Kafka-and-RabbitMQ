"use strict";

const { UniqueConstraintError, ValidationError } = require("sequelize");
const { Author, Post } = require("../models");
const {
  NotFoundError,
  ConflictError,
  ValidationError: AppValidationError,
} = require("../errors/AppError");

// ── Helpers ───────────────────────────────────────────────────────────────────

/**
 * Rethrow Sequelize-specific errors as domain errors so the central
 * error handler can map them to correct HTTP status codes.
 */
function rethrowSequelizeError(err) {
  if (err instanceof UniqueConstraintError) {
    throw new ConflictError("An author with that email already exists");
  }
  if (err instanceof ValidationError) {
    throw new AppValidationError(err.errors.map((e) => e.message).join("; "));
  }
  throw err;
}

// ── Service methods ───────────────────────────────────────────────────────────

/**
 * Create a new author.
 * @param {{ name: string, email: string }} data
 */
async function createAuthor(data) {
  try {
    return await Author.create(data);
  } catch (err) {
    rethrowSequelizeError(err);
  }
}

/** Return all authors. */
async function getAllAuthors() {
  return Author.findAll({ order: [["id", "ASC"]] });
}

/**
 * Return a single author by PK. Throws NotFoundError if missing.
 * @param {number|string} id
 */
async function getAuthorById(id) {
  const author = await Author.findByPk(id);
  if (!author) throw new NotFoundError("Author");
  return author;
}

/**
 * Update name and/or email. Throws NotFoundError / ConflictError.
 * @param {number|string} id
 * @param {{ name?: string, email?: string }} data
 */
async function updateAuthor(id, data) {
  const author = await getAuthorById(id);
  try {
    return await author.update(data);
  } catch (err) {
    rethrowSequelizeError(err);
  }
}

/**
 * Delete an author. Their posts are removed by DB cascade.
 * @param {number|string} id
 */
async function deleteAuthor(id) {
  const author = await getAuthorById(id);
  await author.destroy();
}

/**
 * Return all posts belonging to the given author.
 * Verifies author exists first (404 if not).
 * @param {number|string} authorId
 */
async function getPostsByAuthor(authorId) {
  const author = await getAuthorById(authorId);
  const posts = await Post.findAll({
    where: { author_id: author.id },
    order: [["id", "ASC"]],
  });
  return { author, posts };
}

module.exports = {
  createAuthor,
  getAllAuthors,
  getAuthorById,
  updateAuthor,
  deleteAuthor,
  getPostsByAuthor,
};
