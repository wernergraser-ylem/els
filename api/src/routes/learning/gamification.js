/**
 * Gamification Routes
 *
 * API endpoints for gamification features:
 * - User statistics
 * - Activity recording
 * - Leaderboard
 * - Achievements
 * - Team summary
 *
 * Created: 2025-11-16 (Phase 5 - Gamification)
 */

const express = require('express');
const router = express.Router();
const GamificationController = require('../../controllers/learning/GamificationController');
const { validateApiKey } = require('../../middleware/learning/errorValidator');

const controller = new GamificationController();

/**
 * GET /api/learning/gamification/stats/:user_id
 * Get user gamification statistics
 *
 * @param {string} user_id - User UUID (path parameter)
 * @returns {Object} User stats (streak, points, achievements, leaderboard rank)
 */
router.get('/stats/:user_id',
  validateApiKey,
  (req, res) => controller.getUserStats(req, res)
);

/**
 * POST /api/learning/gamification/activity
 * Record user activity
 *
 * @body {string} user_id - User UUID
 * @body {boolean} error_locked - Error was locked
 * @body {boolean} error_prevented - Error was prevented
 * @body {number} points - Bonus points to add
 * @returns {Object} Activity result with streak, points, achievements
 */
router.post('/activity',
  validateApiKey,
  (req, res) => controller.recordActivity(req, res)
);

/**
 * GET /api/learning/gamification/leaderboard
 * Get team leaderboard
 *
 * @query {number} limit - Number of users (1-100, default: 10)
 * @query {string} sort_by - Sort field (points|streak|prevention_rate)
 * @returns {Object} Leaderboard with top users
 */
router.get('/leaderboard',
  validateApiKey,
  (req, res) => controller.getLeaderboard(req, res)
);

/**
 * GET /api/learning/gamification/achievements
 * Get all achievement definitions
 *
 * @returns {Object} Available achievements
 */
router.get('/achievements',
  validateApiKey,
  (req, res) => controller.getAchievements(req, res)
);

/**
 * GET /api/learning/gamification/team-summary
 * Get team summary statistics
 *
 * @returns {Object} Team-wide stats
 */
router.get('/team-summary',
  validateApiKey,
  (req, res) => controller.getTeamSummary(req, res)
);

module.exports = router;
