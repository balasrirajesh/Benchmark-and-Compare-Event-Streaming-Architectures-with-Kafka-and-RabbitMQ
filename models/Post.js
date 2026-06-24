"use strict";

const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

/**
 * Post model
 *
 * Table: posts
 * Columns: id, title, content, author_id (FK → authors.id), created_at, updated_at
 *
 * The FK + ON DELETE CASCADE is declared in models/index.js via the association.
 */
const Post = sequelize.define(
  "Post",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    title: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: {
        notEmpty: { msg: "title cannot be blank" },
      },
    },
    content: {
      type: DataTypes.TEXT,
      allowNull: false,
      validate: {
        notEmpty: { msg: "content cannot be blank" },
      },
    },
    // author_id FK column — defined here so Sequelize knows the column name.
    // The actual constraint is attached in models/index.js via .hasMany / .belongsTo.
    author_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
  },
  {
    tableName: "posts",
    underscored: true,
  }
);

module.exports = Post;
