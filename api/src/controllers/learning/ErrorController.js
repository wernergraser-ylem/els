/**
 * Error Controller
 *
 * Handles error logging requests through the complete workflow:
 * 1. Load checkpoint definition
 * 2. Capture error in database
 * 3. Detect similar patterns
 * 4. Load prevention rule
 * 5. Apply prevention rule if auto_fix enabled
 * 6. Send async n8n webhook
 * 7. Return comprehensive response
 *
 * Created: 2025-11-08 (Phase Error Learning)
 */

const ErrorCaptureService = require('../../services/learning/ErrorCaptureService');

class ErrorController {
  /**
   * POST /api/learning/errors/log
   * Log an error with checkpoint validation and prevention rule application
   */
  async logError(req, res) {
    const startTime = Date.now();

    try {
      const errorData = req.body;

      // CHECKPOINT 1: Load checkpoint definition
      const checkpoint = await ErrorCaptureService.loadCheckpoint(
        errorData.checkpoint_number
      );

      // CHECKPOINT 3: Capture error (calls stored procedure)
      const captureResult = await ErrorCaptureService.captureError(errorData);
      const errorId = captureResult.error_id;

      // CHECKPOINT 4: Detect similar patterns
      const patternResult = await ErrorCaptureService.detectPattern(
        errorData.error_type
      );

      // CHECKPOINT 5: Load prevention rule
      const preventionRule = await ErrorCaptureService.loadPreventionRule(
        errorData.checkpoint_number
      );

      // CHECKPOINT 6 & 16: Apply prevention rule if auto_fix
      let preventionResult = { applied: false, reason: 'No rule available' };
      if (preventionRule) {
        preventionResult = await ErrorCaptureService.applyPreventionRule(
          checkpoint,
          preventionRule
        );
      }

      // CHECKPOINT 13: Send async n8n webhook (don't wait!)
      ErrorCaptureService.sendN8nWebhook(
        errorId,
        errorData.checkpoint_number,
        patternResult.pattern !== null
      );

      // CHECKPOINT 12: Measure response time
      const responseTime = Date.now() - startTime;

      // Build comprehensive response
      return res.status(201).json({
        success: true,
        error_id: errorId,
        checkpoint: {
          id: checkpoint.id,
          name: checkpoint.name,
          category: checkpoint.category,
          severity: checkpoint.severity,
          rule_type: checkpoint.rule_type
        },
        pattern: {
          is_new: patternResult.is_new,
          name: patternResult.pattern?.name || null,
          similar_errors: patternResult.stats?.occurrence_count || 0,
          last_occurrence: patternResult.stats?.last_seen || null,
          resolved: patternResult.stats?.resolved || false
        },
        prevention: {
          rule: preventionRule?.rule_text || null,
          rule_type: checkpoint.rule_type,
          auto_fix: checkpoint.auto_fix,
          applied: preventionResult.applied,
          reason: preventionResult.reason
        },
        performance: {
          response_time_ms: responseTime,
          checkpoint_12_passed: responseTime < 100
        },
        message: preventionResult.applied
          ? '✓ Error logged. Prevention Rule applied automatically!'
          : '✓ Error logged. Prevention Rule ready for next occurrence!'
      });

    } catch (error) {
      console.error('❌ Error in logError:', error.message);

      // Determine error type for appropriate status code
      if (error.message.includes('not found')) {
        return res.status(404).json({
          success: false,
          error: error.message
        });
      }

      if (error.message.includes('Invalid') || error.message.includes('validation')) {
        return res.status(400).json({
          success: false,
          error: error.message
        });
      }

      return res.status(500).json({
        success: false,
        error: 'Internal Server Error: ' + error.message,
        timestamp: new Date().toISOString()
      });
    }
  }
}

module.exports = new ErrorController();
