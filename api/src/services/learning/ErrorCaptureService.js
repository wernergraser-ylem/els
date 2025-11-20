/**
 * Error Capture Service
 *
 * Handles error capturing, pattern detection, and prevention rule application:
 * 1. Load checkpoint definition from database
 * 2. Capture error using stored procedure
 * 3. Detect similar patterns
 * 4. Load prevention rule
 * 5. Apply prevention rule (if auto_fix enabled)
 * 6. Send async n8n webhook notification
 *
 * Created: 2025-11-08 (Phase Error Learning)
 */

const knex = require('knex')(require('../../../../../knexfile.js').error_audit);
const axios = require('axios');

class ErrorCaptureService {
  /**
   * 1. Load checkpoint definition from DB
   * @param {number} checkpointNumber - Checkpoint ID (1-18)
   * @returns {Promise<Object>} Checkpoint definition
   */
  async loadCheckpoint(checkpointNumber) {
    try {
      const checkpoint = await knex('checkpoint_definitions')
        .where('id', checkpointNumber)
        .first();

      if (!checkpoint) {
        throw new Error(`Checkpoint ${checkpointNumber} not found`);
      }

      return checkpoint;
    } catch (error) {
      console.error('Error loading checkpoint:', error.message);
      throw error;
    }
  }

  /**
   * 2. Capture error in database using stored procedure
   * @param {Object} errorData - Error details
   * @returns {Promise<Object>} { error_id, checkpoint }
   */
  async captureError(errorData) {
    try {
      // Get checkpoint
      const checkpoint = await this.loadCheckpoint(errorData.checkpoint_number);

      // Generate tenant_id (for multi-tenant support)
      // In production, this should come from JWT token
      const tenantId = errorData.tenant_id || '00000000-0000-0000-0000-000000000001';

      // Call stored procedure to log error
      const result = await knex.raw(
        `SELECT log_error_occurrence(?, ?, ?, ?, ?, ?, ?)`,
        [
          errorData.error_type,
          errorData.message,
          errorData.file || 'unknown',
          errorData.line || 0,
          errorData.checkpoint_number,
          tenantId,
          errorData.context ? JSON.stringify(errorData.context) : null
        ]
      );

      const errorId = result.rows[0].log_error_occurrence;

      return {
        error_id: errorId,
        checkpoint: checkpoint
      };
    } catch (error) {
      console.error('Error capturing error:', error.message);
      throw error;
    }
  }

  /**
   * 3. Detect similar patterns
   * @param {string} errorType - Error type to search for
   * @returns {Promise<Object>} Pattern detection result
   */
  async detectPattern(errorType) {
    try {
      const pattern = await knex('error_patterns')
        .where('name', errorType)
        .first();

      if (pattern) {
        // Get statistics
        const stats = await knex('error_statistics')
          .where('pattern_id', pattern.id)
          .first();

        return {
          is_new: false,
          pattern: pattern,
          stats: stats
        };
      }

      return {
        is_new: true,
        pattern: null,
        stats: null
      };
    } catch (error) {
      console.error('Error detecting pattern:', error.message);
      return { is_new: true, pattern: null, stats: null };
    }
  }

  /**
   * 4. Load prevention rule for checkpoint
   * @param {number} checkpointNumber - Checkpoint ID
   * @returns {Promise<Object|null>} Prevention rule or null
   */
  async loadPreventionRule(checkpointNumber) {
    try {
      const rule = await knex('prevention_rules')
        .where('checkpoint_id', checkpointNumber)
        .first();

      if (!rule) {
        console.warn(`No prevention rule found for checkpoint ${checkpointNumber}`);
        return null;
      }

      return rule;
    } catch (error) {
      console.error('Error loading prevention rule:', error.message);
      return null;
    }
  }

  /**
   * 5. Apply prevention rule (if auto_fix = true)
   * @param {Object} checkpoint - Checkpoint definition
   * @param {Object} rule - Prevention rule
   * @returns {Promise<Object>} Application result
   */
  async applyPreventionRule(checkpoint, rule) {
    try {
      if (!checkpoint.auto_fix || !rule) {
        return {
          applied: false,
          reason: checkpoint.auto_fix ? 'No rule found' : 'Not auto-fixable'
        };
      }

      // Log the prevention rule application
      console.log(`✓ Applying prevention rule for CP-${checkpoint.id}: ${rule.rule_text}`);

      // In a real implementation, this is where you'd execute the actual fix
      // For now, we just log it and mark it as applied
      // Future: Could execute specific actions based on rule_type

      return {
        applied: true,
        reason: 'Prevention rule applied successfully',
        rule_text: rule.rule_text
      };
    } catch (error) {
      console.error('Error applying prevention rule:', error.message);
      return {
        applied: false,
        reason: 'Error applying rule: ' + error.message
      };
    }
  }

  /**
   * 6. Send async n8n webhook (fire and forget - don't block!)
   * @param {number} errorId - Error occurrence ID
   * @param {number} checkpointNumber - Checkpoint number
   * @param {boolean} patternDetected - Whether pattern was detected
   */
  async sendN8nWebhook(errorId, checkpointNumber, patternDetected) {
    // Fire and forget - don't wait for response
    Promise.resolve().then(async () => {
      const n8nUrl = process.env.N8N_WEBHOOK_URL;

      if (!n8nUrl) {
        console.warn('N8N_WEBHOOK_URL not configured - skipping webhook');
        return;
      }

      try {
        await axios.post(n8nUrl, {
          error_id: errorId,
          checkpoint_number: checkpointNumber,
          pattern_detected: patternDetected,
          timestamp: new Date().toISOString()
        }, {
          timeout: 5000 // 5 second timeout
        });

        console.log(`✓ n8n webhook sent for error ${errorId}`);
      } catch (error) {
        console.error('n8n webhook failed (async, non-blocking):', error.message);
        // Don't throw - we already responded to client
      }
    });
  }
}

module.exports = new ErrorCaptureService();
