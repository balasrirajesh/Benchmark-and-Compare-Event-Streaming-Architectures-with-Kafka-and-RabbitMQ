"use strict";

const {
  AppError,
  NotFoundError,
  ValidationError,
  ConflictError,
} = require("../errors/AppError");

// Sequelize error class names (avoids importing Sequelize into middleware)
const SEQUELIZE_UNIQUE = "SequelizeUniqueConstraintError";
const SEQUELIZE_VALIDATION = "SequelizeValidationError";
const SEQUELIZE_FK = "SequelizeForeignKeyConstraintError";

/**
 * Central Express error handler.
 *
 * Must have 4 parameters so Express recognises it as an error handler.
 * In Express 5 async route errors are forwarded here automatically.
 *
 * Maps errors → HTTP responses:
 *   NotFoundError              → 404
 *   ValidationError            → 400
 *   ConflictError              → 409
 *   SequelizeUniqueConstraint  → 409
 *   SequelizeValidation        → 422
 *   SequelizeForeignKey        → 400
 *   Everything else            → 500
 */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  // Already a typed domain error
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({ error: err.message });
  }

  // Sequelize-specific errors (checked by constructor name for loose coupling)
  if (err.name === SEQUELIZE_UNIQUE) {
    return res.status(409).json({
      error: "A record with those unique fields already exists",
    });
  }

  if (err.name === SEQUELIZE_VALIDATION) {
    return res.status(422).json({
      error: err.errors ? err.errors.map((e) => e.message).join("; ") : err.message,
    });
  }

  if (err.name === SEQUELIZE_FK) {
    return res.status(400).json({
      error: "Foreign key constraint violation: the referenced record does not exist",
    });
  }

  // Fallback — unexpected errors
  console.error("[Unhandled Error]", err);
  res.status(500).json({ error: "An unexpected error occurred" });
}

module.exports = errorHandler;
