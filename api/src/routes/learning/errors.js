/**
 * Error Routes
 *
 * Endpoints for error logging and management
 *
 * POST /api/learning/errors/log - Log an error with checkpoint validation
 *
 * Created: 2025-11-08 (Phase Error Learning)
 */

const express = require('express');
const router = express.Router();
const ErrorController = require('../../controllers/learning/ErrorController');
const {
  validateErrorInput,
  validateApiKey
} = require('../../middleware/learning/errorValidator');

/**
 * POST /api/learning/errors/log
 * Log an error with checkpoint validation and prevention rule application
 *
 * Headers:
 *   x-api-key: API key for authentication
 *
 * Body:
 *   error_type: string (required) - Type of error
 *   message: string (required) - Error message
 *   file: string (optional) - File where error occurred
 *   line: number (optional) - Line number
 *   checkpoint_number: number (required) - Checkpoint ID (1-18)
 *   context: object (optional) - Additional context (JSONB)
 */
router.post('/log',
  validateApiKey,
  validateErrorInput,
  (req, res) => ErrorController.logError(req, res)
);

module.exports = router;
