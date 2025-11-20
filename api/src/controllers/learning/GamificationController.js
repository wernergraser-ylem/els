/**
 * Gamification Controller
 *
 * API endpoints for gamification features
 *
 * Created: 2025-11-16 (Phase 5 - Gamification)
 */

const knex = require('knex')(require('../../../../../knexfile').error_audit);
const GamificationService = require('../../services/learning/GamificationService');

class GamificationController {
  constructor() {
    this.service = new GamificationService(knex);
  }

  /**
   * GET /api/learning/gamification/stats/:user_id
   * Get user gamification statistics
   */
  async getUserStats(req, res) {
    const startTime = Date.now();

    try {
      const { user_id } = req.params;

      if (!user_id) {
        return res.status(400).json({
          success: false,
          error: 'user_id is required',
          timestamp: new Date().toISOString(),
          response_time_ms: Date.now() - startTime
        });
      }

      const stats = await this.service.getUserStats(user_id);

      res.json({
        ...stats,
        timestamp: new Date().toISOString(),
        response_time_ms: Date.now() - startTime
      });
    } catch (error) {
      console.error('Get user stats error:', error);
      res.status(500).json({
        success: false,
        error: error.message,
        timestamp: new Date().toISOString(),
        response_time_ms: Date.now() - startTime
      });
    }
  }

  /**
   * POST /api/learning/gamification/activity
   * Record user activity (error locked/prevented)
   */
  async recordActivity(req, res) {
    const startTime = Date.now();

    try {
      const { user_id, error_locked, error_prevented, points } = req.body;

      if (!user_id) {
        return res.status(400).json({
          success: false,
          error: 'user_id is required',
          timestamp: new Date().toISOString(),
          response_time_ms: Date.now() - startTime
        });
      }

      const result = await this.service.recordActivity(user_id, {
        errorLocked: error_locked,
        errorPrevented: error_prevented,
        points: points || 0
      });

      res.json({
        ...result,
        timestamp: new Date().toISOString(),
        response_time_ms: Date.now() - startTime
      });
    } catch (error) {
      console.error('Record activity error:', error);
      res.status(500).json({
        success: false,
        error: error.message,
        timestamp: new Date().toISOString(),
        response_time_ms: Date.now() - startTime
      });
    }
  }

  /**
   * GET /api/learning/gamification/leaderboard
   * Get team leaderboard
   */
  async getLeaderboard(req, res) {
    const startTime = Date.now();

    try {
      const limit = parseInt(req.query.limit) || 10;
      const sortBy = req.query.sort_by || 'points';

      if (limit < 1 || limit > 100) {
        return res.status(400).json({
          success: false,
          error: 'Limit must be between 1 and 100',
          timestamp: new Date().toISOString(),
          response_time_ms: Date.now() - startTime
        });
      }

      const leaderboard = await this.service.getLeaderboard(limit, sortBy);

      res.json({
        ...leaderboard,
        timestamp: new Date().toISOString(),
        response_time_ms: Date.now() - startTime
      });
    } catch (error) {
      console.error('Get leaderboard error:', error);
      res.status(500).json({
        success: false,
        error: error.message,
        timestamp: new Date().toISOString(),
        response_time_ms: Date.now() - startTime
      });
    }
  }

  /**
   * GET /api/learning/gamification/achievements
   * Get achievement definitions
   */
  async getAchievements(req, res) {
    const startTime = Date.now();

    try {
      const achievements = this.service.getAchievementDefinitions();

      res.json({
        success: true,
        achievements: achievements,
        total: achievements.length,
        timestamp: new Date().toISOString(),
        response_time_ms: Date.now() - startTime
      });
    } catch (error) {
      console.error('Get achievements error:', error);
      res.status(500).json({
        success: false,
        error: error.message,
        timestamp: new Date().toISOString(),
        response_time_ms: Date.now() - startTime
      });
    }
  }

  /**
   * GET /api/learning/gamification/team-summary
   * Get team summary statistics
   */
  async getTeamSummary(req, res) {
    const startTime = Date.now();

    try {
      const summary = await this.service.getTeamSummary();

      res.json({
        ...summary,
        timestamp: new Date().toISOString(),
        response_time_ms: Date.now() - startTime
      });
    } catch (error) {
      console.error('Get team summary error:', error);
      res.status(500).json({
        success: false,
        error: error.message,
        timestamp: new Date().toISOString(),
        response_time_ms: Date.now() - startTime
      });
    }
  }
}

module.exports = GamificationController;
