/**
 * Gamification Service
 *
 * Manages gamification features for the Error Learning System:
 * - Streak tracking
 * - Points and levels
 * - Achievement badges
 * - Team leaderboard
 *
 * Motivates teams to consistently document and prevent errors.
 *
 * Created: 2025-11-16 (Phase 5 - Gamification)
 */

class GamificationService {
  constructor(knex) {
    this.knex = knex;

    // Achievement definitions
    this.achievements = {
      FIRST_LOCK: {
        name: 'First Steps',
        description: 'Locked your first error',
        points: 10,
        icon: '🎯'
      },
      STREAK_7: {
        name: 'Week Warrior',
        description: '7 consecutive days of documentation',
        points: 50,
        icon: '🔥'
      },
      STREAK_30: {
        name: 'Month Master',
        description: '30 consecutive days streak',
        points: 200,
        icon: '⭐'
      },
      FIFTY_LOCKED: {
        name: 'Error Expert',
        description: 'Documented 50 errors',
        points: 100,
        icon: '📚'
      },
      HUNDRED_PREVENTED: {
        name: 'Prevention Hero',
        description: 'Prevented 100 errors',
        points: 300,
        icon: '🦸'
      }
    };
  }

  /**
   * Record error documentation activity
   * @param {string} userId - User UUID
   * @param {Object} options - Activity options
   * @returns {Promise<Object>} Activity result
   */
  async recordActivity(userId, options = {}) {
    const {
      errorLocked = false,
      errorPrevented = false,
      points = 0
    } = options;

    try {
      // Update streak
      const streakResult = await this.updateStreak(userId);

      // Update error counts
      if (errorLocked || errorPrevented) {
        await this.knex('user_streaks')
          .where('user_id', userId)
          .increment({
            total_errors_locked: errorLocked ? 1 : 0,
            total_errors_prevented: errorPrevented ? 1 : 0
          });
      }

      // Add points if provided
      let pointsResult = null;
      if (points > 0) {
        pointsResult = await this.addPoints(userId, points, 'Error activity');
      }

      // Check for new achievements
      const newAchievements = await this.checkAchievements(userId);

      return {
        success: true,
        streak: streakResult,
        points: pointsResult,
        new_achievements: newAchievements
      };
    } catch (error) {
      console.error('Record activity error:', error.message);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Update user streak
   * @param {string} userId - User UUID
   * @param {Date} activityDate - Activity date (default: today)
   * @returns {Promise<Object>} Streak result
   */
  async updateStreak(userId, activityDate = new Date()) {
    try {
      const dateStr = activityDate.toISOString().split('T')[0];

      const result = await this.knex.raw(
        'SELECT * FROM update_user_streak(?, ?)',
        [userId, dateStr]
      );

      const row = result.rows[0];

      return {
        success: true,
        current_streak: row.current_streak,
        max_streak: row.max_streak,
        streak_broken: row.streak_broken,
        streak_maintained: !row.streak_broken && row.current_streak > 1
      };
    } catch (error) {
      console.error('Update streak error:', error.message);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Add points to user
   * @param {string} userId - User UUID
   * @param {number} points - Points to add
   * @param {string} reason - Reason for points
   * @returns {Promise<Object>} Points result
   */
  async addPoints(userId, points, reason = '') {
    try {
      const result = await this.knex.raw(
        'SELECT * FROM add_user_points(?, ?, ?)',
        [userId, points, reason]
      );

      const row = result.rows[0];

      return {
        success: true,
        total_points: row.total_points,
        level: row.new_level,
        rank: row.new_rank,
        level_up: row.level_up,
        points_added: points
      };
    } catch (error) {
      console.error('Add points error:', error.message);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Check and award achievements
   * @param {string} userId - User UUID
   * @returns {Promise<Array>} New achievements
   */
  async checkAchievements(userId) {
    try {
      const result = await this.knex.raw(
        'SELECT * FROM check_achievements(?)',
        [userId]
      );

      const newAchievements = result.rows
        .filter(row => row.newly_unlocked)
        .map(row => ({
          type: row.achievement_type,
          name: row.achievement_name,
          points: row.points_earned,
          ...this.achievements[row.achievement_type]
        }));

      // Add points for new achievements
      for (const achievement of newAchievements) {
        await this.addPoints(userId, achievement.points, `Achievement: ${achievement.name}`);
      }

      return newAchievements;
    } catch (error) {
      console.error('Check achievements error:', error.message);
      return [];
    }
  }

  /**
   * Get user statistics
   * @param {string} userId - User UUID
   * @returns {Promise<Object>} User stats
   */
  async getUserStats(userId) {
    try {
      // Get streak data
      const streak = await this.knex('user_streaks')
        .where('user_id', userId)
        .first();

      // Get points data
      const points = await this.knex('user_points')
        .where('user_id', userId)
        .first();

      // Get achievements
      const achievements = await this.knex('user_achievements')
        .where('user_id', userId)
        .orderBy('achieved_at', 'desc');

      // Get leaderboard rank
      const leaderboard = await this.knex('team_leaderboard')
        .where('user_id', userId)
        .first();

      // Calculate prevention rate
      const preventionRate = streak && streak.total_errors_locked > 0
        ? (streak.total_errors_prevented / streak.total_errors_locked) * 100
        : 0;

      return {
        success: true,
        user_id: userId,
        streak: {
          current: streak?.current_streak || 0,
          max: streak?.max_streak || 0,
          last_activity: streak?.last_activity_date
        },
        errors: {
          locked: streak?.total_errors_locked || 0,
          prevented: streak?.total_errors_prevented || 0,
          prevention_rate: parseFloat(preventionRate.toFixed(2))
        },
        points: {
          total: points?.total_points || 0,
          level: points?.level || 1,
          rank: points?.rank || 'Novice',
          this_week: points?.points_this_week || 0,
          this_month: points?.points_this_month || 0
        },
        achievements: {
          total: achievements.length,
          unlocked: achievements.map(a => ({
            type: a.achievement_type,
            name: a.achievement_name,
            points: a.points_earned,
            achieved_at: a.achieved_at,
            ...this.achievements[a.achievement_type]
          }))
        },
        leaderboard: {
          rank: leaderboard?.leaderboard_rank || null,
          prevention_rate: leaderboard?.prevention_rate || 0
        }
      };
    } catch (error) {
      console.error('Get user stats error:', error.message);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Get team leaderboard
   * @param {number} limit - Number of users (default: 10)
   * @param {string} sortBy - Sort field (points|streak|prevention_rate)
   * @returns {Promise<Array>} Leaderboard
   */
  async getLeaderboard(limit = 10, sortBy = 'points') {
    try {
      let query = this.knex('team_leaderboard');

      // Apply sorting
      switch (sortBy) {
        case 'streak':
          query = query.orderBy('current_streak', 'desc');
          break;
        case 'prevention_rate':
          query = query.orderBy('prevention_rate', 'desc');
          break;
        case 'points':
        default:
          query = query.orderBy('total_points', 'desc');
      }

      const leaders = await query.limit(limit);

      return {
        success: true,
        leaderboard: leaders.map((user, index) => ({
          rank: index + 1,
          user_id: user.user_id,
          points: user.total_points,
          level: user.level,
          rank_name: user.rank,
          streak: {
            current: user.current_streak,
            max: user.max_streak
          },
          errors: {
            locked: user.total_errors_locked,
            prevented: user.total_errors_prevented,
            prevention_rate: parseFloat(user.prevention_rate || 0)
          }
        })),
        total_users: leaders.length,
        sort_by: sortBy
      };
    } catch (error) {
      console.error('Get leaderboard error:', error.message);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Get available achievements
   * @returns {Object} Achievement definitions
   */
  getAchievementDefinitions() {
    return Object.entries(this.achievements).map(([type, details]) => ({
      type: type,
      ...details
    }));
  }

  /**
   * Calculate points for error activity
   * @param {string} activityType - Activity type
   * @returns {number} Points to award
   */
  calculatePoints(activityType) {
    const pointsMap = {
      error_locked: 10,
      error_prevented: 5,
      similar_found: 3,
      fix_applied: 15,
      pattern_created: 20
    };

    return pointsMap[activityType] || 0;
  }

  /**
   * Reset weekly/monthly points (for cron jobs)
   * @param {string} period - 'week' or 'month'
   * @returns {Promise<Object>} Reset result
   */
  async resetPeriodPoints(period = 'week') {
    try {
      const field = period === 'week' ? 'points_this_week' : 'points_this_month';

      await this.knex('user_points')
        .update({
          [field]: 0,
          updated_at: this.knex.fn.now()
        });

      return {
        success: true,
        period: period,
        reset_at: new Date().toISOString()
      };
    } catch (error) {
      console.error('Reset period points error:', error.message);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Get team summary statistics
   * @returns {Promise<Object>} Team summary
   */
  async getTeamSummary() {
    try {
      const summary = await this.knex('team_leaderboard')
        .select(
          this.knex.raw('COUNT(*) as total_users'),
          this.knex.raw('SUM(total_errors_locked) as total_locked'),
          this.knex.raw('SUM(total_errors_prevented) as total_prevented'),
          this.knex.raw('AVG(prevention_rate) as avg_prevention_rate'),
          this.knex.raw('MAX(current_streak) as max_current_streak'),
          this.knex.raw('SUM(total_points) as total_points')
        )
        .first();

      return {
        success: true,
        team: {
          total_users: parseInt(summary.total_users),
          total_errors_locked: parseInt(summary.total_locked || 0),
          total_errors_prevented: parseInt(summary.total_prevented || 0),
          avg_prevention_rate: parseFloat((summary.avg_prevention_rate || 0).toFixed(2)),
          max_current_streak: parseInt(summary.max_current_streak || 0),
          total_points: parseInt(summary.total_points || 0)
        }
      };
    } catch (error) {
      console.error('Get team summary error:', error.message);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Health check
   */
  async healthCheck() {
    try {
      // Check if tables exist
      const tables = await this.knex.raw(`
        SELECT table_name
        FROM information_schema.tables
        WHERE table_schema = 'public'
        AND table_name IN ('user_streaks', 'user_points', 'user_achievements')
      `);

      return {
        healthy: tables.rows.length === 3,
        tables_created: tables.rows.length,
        achievements_available: Object.keys(this.achievements).length
      };
    } catch (error) {
      return {
        healthy: false,
        error: error.message
      };
    }
  }
}

module.exports = GamificationService;
