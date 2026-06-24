"use strict";

const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

/**
 * Author model
 *
 * Table: authors
 * Columns: id, name, email, created_at, updated_at
 */
const Author = sequelize.define(
  "Author",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: {
        notEmpty: { msg: "name cannot be blank" },
      },
    },
    email: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: {
        name: "authors_email_unique",
        msg: "An author with that email already exists",
      },
      validate: {
        isEmail: { msg: "email must be a valid email address" },
        notEmpty: { msg: "email cannot be blank" },
      },
    },
  },
  {
    tableName: "authors",
    underscored: true, // snake_case column names (created_at, updated_at)
    indexes: [
      {
        unique: true,
        fields: ["email"],
        name: "authors_email_unique",
      },
    ],
  }
);

module.exports = Author;
