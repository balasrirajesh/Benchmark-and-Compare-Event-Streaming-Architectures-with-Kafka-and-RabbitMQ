"use strict";

const authorService = require("../services/authorService");

/**
 * POST /authors
 * Body: { name, email }
 */
async function createAuthor(req, res) {
  const { name, email } = req.body;
  const author = await authorService.createAuthor({ name, email });
  res.status(201).json(author);
}

/**
 * GET /authors
 */
async function getAllAuthors(req, res) {
  const authors = await authorService.getAllAuthors();
  res.json(authors);
}

/**
 * GET /authors/:id
 */
async function getAuthorById(req, res) {
  const author = await authorService.getAuthorById(req.params.id);
  res.json(author);
}

/**
 * PUT /authors/:id
 * Body: { name?, email? }
 */
async function updateAuthor(req, res) {
  const { name, email } = req.body;
  const author = await authorService.updateAuthor(req.params.id, { name, email });
  res.json(author);
}

/**
 * DELETE /authors/:id
 * Cascade-deletes all posts for this author via DB constraint.
 */
async function deleteAuthor(req, res) {
  await authorService.deleteAuthor(req.params.id);
  res.status(204).send();
}

/**
 * GET /authors/:id/posts
 */
async function getPostsByAuthor(req, res) {
  const result = await authorService.getPostsByAuthor(req.params.id);
  res.json(result);
}

module.exports = {
  createAuthor,
  getAllAuthors,
  getAuthorById,
  updateAuthor,
  deleteAuthor,
  getPostsByAuthor,
};
