/**
 * Analytics Routes
 *
 * API endpoints for error analytics, similarity search, and dashboard
 *
 * Routes:
 * - GET  /errors/:error_id/similar - Find similar errors
 * - POST /errors/analyze           - Analyze error and get suggestions
 * - GET  /dashboard                - Get analytics dashboard data
 *
 * Authentication: API key required (x-api-key header)
 *
 * Created: 2025-11-16 (Phase 3 - API Updates)
 */

const express = require('express');
const router = express.Router();
const ErrorAnalyticsController = require('../../controllers/learning/ErrorAnalyticsController');
const { validateApiKey } = require('../../middleware/learning/errorValidator');

// Create controller instance
const controller = new ErrorAnalyticsController();

/**
 * GET /api/learning/analytics/errors/:error_id/similar
 * Find similar errors based on similarity scores
 *
 * @param {number} error_id - Error ID (path parameter)
 * @query {number} threshold - Similarity threshold (0-1, default: 0.85)
 * @query {number} limit - Maximum results (1-100, default: 10)
 *
 * @returns {Object} JSON with similar errors list
 *
 * Example:
 *   GET /api/learning/analytics/errors/123/similar?threshold=0.85&limit=10
 *   Header: x-api-key: <your-api-key>
 */
router.get('/errors/:error_id/similar',
  validateApiKey,
  (req, res) => controller.getSimilarErrors(req, res)
);

/**
 * POST /api/learning/analytics/errors/analyze
 * Analyze error and provide prevention suggestions
 *
 * @body {string} error_type - Error type (required)
 * @body {string} message - Error message (required)
 * @body {string} file - File where error occurred (optional)
 * @body {number} line - Line number (optional)
 * @body {Object} context - Additional context (optional)
 *
 * @returns {Object} JSON with error analysis and suggestions
 *
 * Example:
 *   POST /api/learning/analytics/errors/analyze
 *   Header: x-api-key: <your-api-key>
 *   Body: {
 *     "error_type": "VALIDATION_ERROR",
 *     "message": "Invalid email format",
 *     "file": "userValidator.js",
 *     "line": 42
 *   }
 */
router.post('/errors/analyze',
  validateApiKey,
  (req, res) => controller.analyzeError(req, res)
);

/**
 * GET /api/learning/analytics/dashboard
 * Get analytics dashboard statistics
 *
 * @query {string} period - Time period (last_7_days, last_30_days, all, default: last_30_days)
 * @query {string} tenant_id - Filter by tenant (optional)
 *
 * @returns {Object} JSON with dashboard statistics
 *
 * Example:
 *   GET /api/learning/analytics/dashboard?period=last_30_days
 *   Header: x-api-key: <your-api-key>
 */
router.get('/dashboard',
  validateApiKey,
  (req, res) => controller.getDashboardStats(req, res)
);

module.exports = router;
