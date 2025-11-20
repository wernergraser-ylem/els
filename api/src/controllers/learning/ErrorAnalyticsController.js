/**
 * Error Analytics Controller
 *
 * Handles similarity search, error analysis, and analytics dashboard queries
 *
 * Endpoints:
 * - GET /api/learning/analytics/errors/:error_id/similar - Find similar errors
 * - POST /api/learning/analytics/errors/analyze - Analyze error and provide suggestions
 * - GET /api/learning/analytics/dashboard - Get analytics dashboard data
 *
 * Created: 2025-11-16 (Phase 3 - API Updates)
 */

const knex = require('knex')(require('../../../../../knexfile.js').error_audit);

class ErrorAnalyticsController {
  /**
   * GET /api/learning/analytics/errors/:error_id/similar
   * Find similar errors based on similarity scores
   *
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   * @returns {Object} JSON response with similar errors
   */
  async getSimilarErrors(req, res) {
    const startTime = Date.now();

    try {
      const { error_id } = req.params;
      const { threshold = 0.85, limit = 10 } = req.query;

      // Validate error_id
      if (!error_id || isNaN(error_id)) {
        return res.status(400).json({
          success: false,
          error: 'Invalid error_id parameter',
          message: 'error_id must be a positive integer'
        });
      }

      // Validate threshold
      const thresholdNum = parseFloat(threshold);
      if (isNaN(thresholdNum) || thresholdNum < 0 || thresholdNum > 1) {
        return res.status(400).json({
          success: false,
          error: 'Invalid threshold parameter',
          message: 'threshold must be between 0 and 1'
        });
      }

      // Validate limit
      const limitNum = parseInt(limit);
      if (isNaN(limitNum) || limitNum < 1 || limitNum > 100) {
        return res.status(400).json({
          success: false,
          error: 'Invalid limit parameter',
          message: 'limit must be between 1 and 100'
        });
      }

      // Check if error exists
      const errorExists = await knex('error_occurrences')
        .where('id', error_id)
        .first();

      if (!errorExists) {
        return res.status(404).json({
          success: false,
          error: 'Error not found',
          error_id: parseInt(error_id),
          message: `Error with ID ${error_id} does not exist`
        });
      }

      // Call stored procedure to find similar errors
      const result = await knex.raw(
        'SELECT * FROM find_similar_errors(?, ?, ?)',
        [parseInt(error_id), thresholdNum, limitNum]
      );

      const similarErrors = result.rows;

      // If no similar errors found, return empty array
      if (!similarErrors.length) {
        return res.status(200).json({
          success: true,
          error_id: parseInt(error_id),
          similar_errors: [],
          total_found: 0,
          threshold: thresholdNum,
          response_time_ms: Date.now() - startTime,
          timestamp: new Date().toISOString()
        });
      }

      // Enrich results with pattern details
      const enrichedResults = await Promise.all(
        similarErrors.map(async (sim) => {
          // Get error occurrence details
          const errorOccurrence = await knex('error_occurrences')
            .select('pattern_id', 'file', 'line', 'checkpoint_number', 'context')
            .where('id', sim.similar_error_id)
            .first();

          // Get pattern details if exists
          let pattern = null;
          if (errorOccurrence && errorOccurrence.pattern_id) {
            pattern = await knex('error_patterns')
              .select('id', 'name', 'category_id', 'solution', 'prevention_rule')
              .where('id', errorOccurrence.pattern_id)
              .first();

            // Get category name
            if (pattern && pattern.category_id) {
              const category = await knex('error_categories')
                .select('name')
                .where('id', pattern.category_id)
                .first();
              pattern.category = category?.name || 'UNKNOWN';
            }
          }

          return {
            error_id: sim.similar_error_id,
            similarity_score: parseFloat(sim.similarity_score),
            error_type: sim.error_type,
            message: sim.message,
            file: errorOccurrence?.file,
            line: errorOccurrence?.line,
            occurrence_count: sim.occurrence_count,
            resolved: sim.resolved,
            pattern: pattern
          };
        })
      );

      // Calculate response time
      const responseTime = Date.now() - startTime;

      return res.status(200).json({
        success: true,
        error_id: parseInt(error_id),
        similar_errors: enrichedResults,
        total_found: enrichedResults.length,
        threshold: thresholdNum,
        response_time_ms: responseTime,
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      console.error('❌ getSimilarErrors error:', error.message);
      console.error(error.stack);

      return res.status(500).json({
        success: false,
        error: 'Internal server error',
        message: 'Failed to fetch similar errors',
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * POST /api/learning/analytics/errors/analyze
   * Analyze error and provide prevention suggestions
   *
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   * @returns {Object} JSON response with error analysis
   */
  async analyzeError(req, res) {
    const startTime = Date.now();

    try {
      const { error_type, message, file, line, context } = req.body;

      // Validate required fields
      if (!error_type || !message) {
        return res.status(400).json({
          success: false,
          error: 'Missing required fields',
          message: 'error_type and message are required'
        });
      }

      // Find if this is a known pattern
      const pattern = await knex('error_patterns')
        .select('error_patterns.*', 'error_categories.name as category_name')
        .leftJoin('error_categories', 'error_patterns.category_id', 'error_categories.id')
        .where('error_patterns.name', error_type)
        .first();

      // Get statistics if pattern exists
      let stats = null;
      if (pattern) {
        stats = await knex('error_statistics')
          .where('pattern_id', pattern.id)
          .first();
      }

      // Determine severity (basic logic - can be enhanced with ML in Phase 4)
      const severity = this._calculateSeverity(message, error_type, context);

      // Get prevention rules for this error type
      const preventionRules = await knex('prevention_rules')
        .select('prevention_rules.*', 'checkpoint_definitions.name as checkpoint_name')
        .leftJoin('checkpoint_definitions', 'prevention_rules.checkpoint_id', 'checkpoint_definitions.id')
        .where('prevention_rules.applies_to', 'like', `%${error_type}%`)
        .limit(5);

      // Get similar error count
      let similarErrorsCount = 0;
      if (pattern) {
        const similarCount = await knex('error_similarities')
          .where('similarity_score', '>=', 0.85)
          .count('* as count');
        similarErrorsCount = parseInt(similarCount[0]?.count || 0);
      }

      // Generate suggested solutions
      const suggestedSolutions = this._generateSolutions(pattern, error_type, message);

      // Generate prevention tips
      const preventionTips = this._generatePreventionTips(error_type, severity);

      // Calculate confidence (higher for known patterns with many occurrences)
      const confidence = pattern && stats ?
        Math.min(0.95, 0.5 + (stats.occurrence_count * 0.05)) : 0.5;

      // Calculate response time
      const responseTime = Date.now() - startTime;

      return res.status(200).json({
        success: true,
        analysis: {
          is_known_pattern: !!pattern,
          pattern_id: pattern?.id || null,
          pattern_name: pattern?.name || null,
          category: pattern?.category_name || null,
          occurrence_count: stats?.occurrence_count || 0,
          similar_errors_count: similarErrorsCount,
          last_occurrence: stats?.last_seen || null,
          resolved: stats?.resolved || false,
          severity: severity,
          confidence: confidence,
          prevention_rules: preventionRules.map(rule => ({
            rule_text: rule.rule_text,
            checkpoint_id: rule.checkpoint_id,
            checkpoint_name: rule.checkpoint_name,
            applies_to: rule.applies_to
          })),
          suggested_solutions: suggestedSolutions,
          prevention_tips: preventionTips
        },
        response_time_ms: responseTime,
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      console.error('❌ analyzeError error:', error.message);
      console.error(error.stack);

      return res.status(500).json({
        success: false,
        error: 'Internal server error',
        message: 'Failed to analyze error',
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * GET /api/learning/analytics/dashboard
   * Get analytics dashboard data
   *
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   * @returns {Object} JSON response with dashboard statistics
   */
  async getDashboardStats(req, res) {
    const startTime = Date.now();

    try {
      const { period = 'last_30_days', tenant_id } = req.query;

      // Calculate date range based on period
      const dateFrom = this._calculateDateFrom(period);

      // Build base query with optional tenant filter
      let baseQuery = knex('error_occurrences')
        .where('timestamp', '>=', dateFrom);

      if (tenant_id) {
        baseQuery = baseQuery.where('tenant_id', tenant_id);
      }

      // Get summary statistics
      const summaryResult = await baseQuery.clone()
        .select(
          knex.raw('COUNT(*) as total_errors'),
          knex.raw('COUNT(DISTINCT pattern_id) as unique_patterns'),
          knex.raw('COUNT(DISTINCT tenant_id) as tenants_affected')
        )
        .first();

      // Get resolved patterns count
      const resolvedResult = await knex('error_statistics')
        .where('resolved', true)
        .count('* as count')
        .first();

      // Calculate error rate (errors per day)
      const daysInPeriod = Math.max(1, Math.ceil((Date.now() - dateFrom.getTime()) / (1000 * 60 * 60 * 24)));
      const errorRate = summaryResult.total_errors / daysInPeriod;

      // Get weekly trends from view
      const trends = await knex('error_trends_weekly')
        .where('week', '>=', dateFrom)
        .orderBy('week', 'desc')
        .limit(8);

      // Get top patterns
      const topPatterns = await knex('error_patterns')
        .select(
          'error_patterns.id as pattern_id',
          'error_patterns.name',
          'error_categories.name as category',
          'error_statistics.occurrence_count',
          'error_statistics.resolved',
          'error_statistics.last_seen'
        )
        .leftJoin('error_categories', 'error_patterns.category_id', 'error_categories.id')
        .leftJoin('error_statistics', 'error_patterns.id', 'error_statistics.pattern_id')
        .whereNotNull('error_statistics.occurrence_count')
        .orderBy('error_statistics.occurrence_count', 'desc')
        .limit(10);

      // Get checkpoint compliance
      const compliance = await knex('checkpoint_compliance')
        .select('*')
        .orderBy('checkpoint_number');

      // Calculate prevention metrics (placeholder - can be enhanced)
      const preventionMetrics = {
        errors_prevented_today: 0, // TODO: Calculate from actual data
        time_saved_hours: 0,
        prevention_rate: 0
      };

      // Calculate response time
      const responseTime = Date.now() - startTime;

      return res.status(200).json({
        success: true,
        period: period,
        summary: {
          total_errors: parseInt(summaryResult.total_errors || 0),
          unique_patterns: parseInt(summaryResult.unique_patterns || 0),
          resolved_patterns: parseInt(resolvedResult.count || 0),
          active_patterns: parseInt(summaryResult.unique_patterns || 0) - parseInt(resolvedResult.count || 0),
          tenants_affected: parseInt(summaryResult.tenants_affected || 0),
          error_rate: parseFloat(errorRate.toFixed(2))
        },
        trends: {
          weekly: trends.map(t => ({
            week: t.week,
            error_count: parseInt(t.error_count),
            category: t.category,
            unique_tenants: parseInt(t.unique_tenants),
            trending: this._calculateTrending(parseInt(t.error_count))
          }))
        },
        top_patterns: topPatterns.map(p => ({
          pattern_id: p.pattern_id,
          name: p.name,
          occurrence_count: parseInt(p.occurrence_count || 0),
          category: p.category,
          resolved: p.resolved,
          last_seen: p.last_seen
        })),
        checkpoint_compliance: compliance.map(c => ({
          checkpoint_number: c.checkpoint_number,
          total_checks: parseInt(c.total_checks),
          passed: parseInt(c.passed),
          failed: parseInt(c.failed),
          pass_rate: parseFloat(c.pass_rate)
        })),
        prevention_metrics: preventionMetrics,
        response_time_ms: responseTime,
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      console.error('❌ getDashboardStats error:', error.message);
      console.error(error.stack);

      return res.status(500).json({
        success: false,
        error: 'Internal server error',
        message: 'Failed to fetch dashboard statistics',
        timestamp: new Date().toISOString()
      });
    }
  }

  // ====================================================================
  // PRIVATE HELPER METHODS
  // ====================================================================

  /**
   * Calculate severity based on error message and type
   * @private
   */
  _calculateSeverity(message, errorType, context) {
    // Check for critical keywords
    const criticalKeywords = ['CRITICAL', 'FATAL', 'SECURITY', 'BREACH', 'CRASH'];
    const highKeywords = ['ERROR', 'FAILURE', 'FAILED', 'EXCEPTION'];
    const mediumKeywords = ['WARNING', 'INVALID', 'VALIDATION'];

    const upperMessage = message.toUpperCase();
    const upperType = errorType.toUpperCase();

    if (criticalKeywords.some(kw => upperMessage.includes(kw) || upperType.includes(kw))) {
      return 'CRITICAL';
    }

    if (highKeywords.some(kw => upperMessage.includes(kw) || upperType.includes(kw))) {
      return 'HIGH';
    }

    if (mediumKeywords.some(kw => upperMessage.includes(kw) || upperType.includes(kw))) {
      return 'MEDIUM';
    }

    return 'LOW';
  }

  /**
   * Generate suggested solutions based on pattern
   * @private
   */
  _generateSolutions(pattern, errorType, message) {
    const solutions = [];

    if (pattern && pattern.solution) {
      // Split solution text by semicolons or newlines
      const patternSolutions = pattern.solution.split(/[;\n]/).filter(s => s.trim());
      solutions.push(...patternSolutions);
    } else {
      // Generic suggestions based on error type
      if (errorType.includes('VALIDATION')) {
        solutions.push('Implement input validation using a validation library (e.g., Joi, validator.js)');
        solutions.push('Add frontend validation before submitting data');
        solutions.push('Write comprehensive test cases for edge cases');
      } else if (errorType.includes('DATABASE')) {
        solutions.push('Check database connection and credentials');
        solutions.push('Verify SQL query syntax');
        solutions.push('Add proper error handling for database operations');
      } else {
        solutions.push('Review error message and stack trace');
        solutions.push('Check recent code changes that might have introduced the issue');
        solutions.push('Add logging to identify the root cause');
      }
    }

    return solutions.slice(0, 5); // Limit to 5 solutions
  }

  /**
   * Generate prevention tips based on error type and severity
   * @private
   */
  _generatePreventionTips(errorType, severity) {
    const tips = [];

    // Severity-based tips
    if (severity === 'CRITICAL' || severity === 'HIGH') {
      tips.push('Implement monitoring and alerting for this error type');
      tips.push('Add automated tests to catch this issue before production');
    }

    // Error type-based tips
    if (errorType.includes('VALIDATION')) {
      tips.push('Always validate input on both frontend and backend');
      tips.push('Use schema validation libraries for consistent validation');
    } else if (errorType.includes('DATABASE')) {
      tips.push('Use connection pooling and retry logic');
      tips.push('Implement proper error handling and transaction management');
    } else if (errorType.includes('SECURITY')) {
      tips.push('Follow security best practices (OWASP guidelines)');
      tips.push('Conduct regular security audits');
    }

    // Generic tips
    tips.push('Write defensive code and handle edge cases');
    tips.push('Add comprehensive logging for debugging');
    tips.push('Implement proper error boundaries in your application');

    return tips.slice(0, 5); // Limit to 5 tips
  }

  /**
   * Calculate date from based on period
   * @private
   */
  _calculateDateFrom(period) {
    const now = new Date();

    switch (period) {
      case 'last_7_days':
        return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      case 'last_30_days':
        return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      case 'last_90_days':
        return new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
      case 'all':
        return new Date(2000, 0, 1); // Far in the past
      default:
        return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000); // Default to 30 days
    }
  }

  /**
   * Calculate trending indicator
   * @private
   */
  _calculateTrending(errorCount) {
    if (errorCount > 10) return '↑'; // Trending up
    if (errorCount < 5) return '↓'; // Trending down
    return '→'; // Stable
  }
}

module.exports = ErrorAnalyticsController;
