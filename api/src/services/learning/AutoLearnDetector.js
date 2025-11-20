/**
 * AUTO LEARN DETECTOR
 *
 * Automatically learns from errors without user input
 * Detects patterns and creates learnings
 *
 * Duration: 0 seconds (automatic)
 * Confidence: 0.88
 */

const { getDbConnection } = require('../../db/connection');

class AutoLearnDetector {
  constructor() {
    this.db = getDbConnection();
  }

  /**
   * Detect and learn from error automatically
   */
  async detectAndLearn(errorData) {
    try {
      // 1. Analyze error
      const analysis = this.analyzeError(errorData);

      if (!analysis.isLearnable) {
        return { learned: false, reason: 'Not learnable' };
      }

      // 2. Check if already learned (simple string matching for now)
      const existing = await this.findSimilarLearning(analysis.pain);

      if (existing) {
        // Update existing learning
        await this.db('claude_learnings')
          .where('id', existing.id)
          .increment('learned_count', 1)
          .increment('pain_occurrence_count', 1)
          .update({
            last_applied: new Date(),
            pain_last_detected: new Date()
          });

        return {
          learned: true,
          type: 'REINFORCED',
          learning_id: existing.learning_id,
          message: `Reinforced: ${existing.learning_id}`,
          occurrences: existing.learned_count + 1
        };
      }

      // 3. Save as new learning
      const learningId = await this.generateLearningId();

      const learningRecord = {
        learning_id: learningId,
        type: analysis.type,
        severity: analysis.severity,
        pain_description: analysis.pain,
        gain_description: analysis.solution,
        prevention_rule: `Auto: ${analysis.pain} → ${analysis.solution}`,
        learning_method: 'AUTO_LEARN',
        confidence_score: 0.88,
        auto_detect: true,
        warn_only: true,
        project_name: errorData.project || 'AUTO',
        situation_description: errorData.context || 'Error detected automatically',
        created_at: new Date(),
        updated_at: new Date()
      };

      const result = await this.db('claude_learnings').insert(learningRecord).returning('*');
      console.log('✅ Auto-learned:', learningRecord.learning_id);

      // Update stats
      await this.updateStats('auto_learns');

      return {
        learned: true,
        type: 'NEW',
        learning_id: learningRecord.learning_id,
        message: `Auto-learned: ${learningRecord.learning_id}`,
        pain: analysis.pain,
        solution: analysis.solution
      };
    } catch (error) {
      console.error('Auto Learn Error:', error);
      return { learned: false, error: error.message };
    }
  }

  /**
   * Simple error analysis (without AI for now)
   */
  analyzeError(errorData) {
    const error = errorData.error || errorData.error_message || '';
    const context = errorData.context || '';

    // Pattern-based detection
    const patterns = {
      PASSWORD: /password|credential|secret|access/i,
      DATABASE: /database|sql|query|connection/i,
      IMPORT: /cannot find module|import|require/i,
      NETWORK: /network|timeout|connection refused/i,
      PERMISSION: /permission|access denied|forbidden/i
    };

    let type = 'BEHAVIOR';
    let pain = error;
    let solution = 'Review and fix the error';
    let severity = 'MEDIUM';

    if (patterns.PASSWORD.test(error)) {
      type = 'SECURITY';
      pain = 'Asking for or exposing passwords/credentials';
      solution = 'Use secure authentication methods, never ask for passwords directly';
      severity = 'CRITICAL';
    } else if (patterns.DATABASE.test(error)) {
      type = 'WORKFLOW';
      pain = 'Database error or connection issue';
      solution = 'Verify database schema and connection settings';
      severity = 'HIGH';
    } else if (patterns.IMPORT.test(error)) {
      type = 'WORKFLOW';
      pain = 'Missing module or import error';
      solution = 'Install required dependencies and verify import paths';
      severity = 'MEDIUM';
    } else if (patterns.NETWORK.test(error)) {
      type = 'WORKFLOW';
      pain = 'Network connectivity issue';
      solution = 'Check network settings and service availability';
      severity = 'HIGH';
    } else if (patterns.PERMISSION.test(error)) {
      type = 'SECURITY';
      pain = 'Permission or access error';
      solution = 'Verify user permissions and access rights';
      severity = 'HIGH';
    }

    return {
      isLearnable: true,
      pain,
      solution,
      type,
      severity
    };
  }

  async findSimilarLearning(painDescription, threshold = 0.7) {
    // Simple string similarity for now (can be enhanced with ML later)
    const learnings = await this.db('claude_learnings')
      .where('learning_method', 'AUTO_LEARN')
      .select('*');

    for (const learning of learnings) {
      const similarity = this.calculateStringSimilarity(
        painDescription.toLowerCase(),
        learning.pain_description.toLowerCase()
      );

      if (similarity > threshold) {
        return learning;
      }
    }

    return null;
  }

  calculateStringSimilarity(str1, str2) {
    // Simple Jaccard similarity
    const words1 = new Set(str1.split(/\s+/));
    const words2 = new Set(str2.split(/\s+/));

    const intersection = new Set([...words1].filter(x => words2.has(x)));
    const union = new Set([...words1, ...words2]);

    return intersection.size / union.size;
  }

  async generateLearningId() {
    const result = await this.db('claude_learnings').count('* as count').first();
    const count = parseInt(result.count) || 0;
    return `LEARN-${String(count + 1).padStart(3, '0')}`;
  }

  async updateStats(field) {
    const today = new Date().toISOString().split('T')[0];

    const existing = await this.db('claude_learning_stats')
      .where('date', today)
      .first();

    if (existing) {
      await this.db('claude_learning_stats')
        .where('date', today)
        .increment(field, 1)
        .increment('total_learnings', 1)
        .increment('pains_detected', 1);
    } else {
      await this.db('claude_learning_stats').insert({
        date: today,
        total_learnings: 1,
        pains_detected: 1,
        [field]: 1
      });
    }
  }
}

module.exports = AutoLearnDetector;
