"use strict";

const sequelize = require("../config/database");
const Author = require("./Author");
const Post = require("./Post");

// ── Associations ─────────────────────────────────────────────────────────────

/**
 * One Author → Many Posts
 *
 * foreignKey: 'author_id'   — explicit snake_case FK column name in posts table
 * onDelete: 'CASCADE'       — deleting an author auto-deletes their posts at the DB level
 */
Author.hasMany(Post, {
  foreignKey: { name: "author_id", allowNull: false },
  onDelete: "CASCADE",
  hooks: true, // ensures Sequelize lifecycle hooks fire during cascade (SQLite fallback)
});

/**
 * Each Post → One Author
 * Adds Post.getAuthor(), Post.author (when eager-loaded)
 */
Post.belongsTo(Author, {
  foreignKey: { name: "author_id", allowNull: false },
  as: "author",
});

// ── Sync ──────────────────────────────────────────────────────────────────────

/**
 * Sync all models with the database.
 * `alter: true` updates existing tables to match model definitions without dropping data.
 * Switch to `force: true` during dev if you want a clean slate on every restart.
 */
async function syncDatabase() {
  await sequelize.sync({ alter: true });
}

module.exports = { sequelize, Author, Post, syncDatabase };
