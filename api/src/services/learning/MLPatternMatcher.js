/**
 * ML PATTERN MATCHER
 *
 * Check if current action violates any learned pattern
 * Pattern matching using simple text similarity (can be enhanced with Qdrant later)
 */

const { getDbConnection } = require('../../db/connection');

class MLPatternMatcher {
  constructor() {
    this.db = getDbConnection();
  }

  /**
   * Check if action violates any learned pattern
   */
  async checkViolations(actionText, context = {}) {
    try {
      // Get all active learnings
      const learnings = await this.db('claude_learnings')
        .where('auto_detect', true)
        .orderBy('severity', 'desc')
        .select('*');

      const violations = [];

      for (const learning of learnings) {
        const similarity = this.calculateTextSimilarity(
          actionText.toLowerCase(),
          learning.pain_description.toLowerCase()
        );

        const threshold = learning.similarity_threshold || 0.80;

        if (similarity > threshold) {
          violations.push({
            learning_id: learning.learning_id,
            pain: learning.pain_description,
            gain: learning.gain_description,
            suggestion: learning.suggest_fix || learning.gain_description,
            prevention_rule: learning.prevention_rule,
            similarity: Math.round(similarity * 100) / 100,
            severity: learning.severity,
            should_block: learning.block_similar && similarity > 0.90
          });

          // Record violation detection
          await this.recordViolationDetection(learning.learning_id);
        }
      }

      return {
        has_violations: violations.length > 0,
        violations,
        should_block: violations.some(v => v.should_block)
      };
    } catch (error) {
      console.error('Pattern Matching Error:', error);
      return { has_violations: false, violations: [], error: error.message };
    }
  }

  /**
   * Get all learnings for a specific type
   */
  async getLearningsByType(type) {
    return await this.db('claude_learnings')
      .where('type', type)
      .orderBy('severity', 'desc')
      .select('*');
  }

  /**
   * Get learning statistics
   */
  async getStats() {
    const today = new Date().toISOString().split('T')[0];

    const todayStats = await this.db('claude_learning_stats')
      .where('date', today)
      .first();

    const totalLearnings = await this.db('claude_learnings')
      .count('* as count')
      .first();

    const byMethod = await this.db('claude_learnings')
      .select('learning_method')
      .count('* as count')
      .sum('learned_count as reinforced')
      .groupBy('learning_method');

    const bySeverity = await this.db('claude_learnings')
      .select('severity')
      .count('* as count')
      .groupBy('severity')
      .orderByRaw("CASE severity WHEN 'CRITICAL' THEN 1 WHEN 'HIGH' THEN 2 WHEN 'MEDIUM' THEN 3 ELSE 4 END");

    const byType = await this.db('claude_learnings')
      .select('type')
      .count('* as count')
      .groupBy('type')
      .orderBy('count', 'desc');

    return {
      today: todayStats || {
        total_learnings: 0,
        quick_learns: 0,
        deep_learns: 0,
        auto_learns: 0
      },
      total: parseInt(totalLearnings.count) || 0,
      by_method: byMethod,
      by_severity: bySeverity,
      by_type: byType
    };
  }

  async recordViolationDetection(learningId) {
    // Update learning stats
    await this.db('claude_learnings')
      .where('learning_id', learningId)
      .update({
        last_applied: new Date(),
        pain_last_detected: new Date()
      })
      .increment('pain_occurrence_count', 1);

    // Update daily stats
    const today = new Date().toISOString().split('T')[0];
    const existing = await this.db('claude_learning_stats')
      .where('date', today)
      .first();

    if (existing) {
      await this.db('claude_learning_stats')
        .where('date', today)
        .increment('violations_prevented', 1)
        .increment('rules_applied', 1);
    } else {
      await this.db('claude_learning_stats').insert({
        date: today,
        violations_prevented: 1,
        rules_applied: 1
      });
    }
  }

  /**
   * Calculate text similarity using Jaccard + word overlap
   */
  calculateTextSimilarity(text1, text2) {
    const words1 = new Set(text1.split(/\s+/).filter(w => w.length > 2));
    const words2 = new Set(text2.split(/\s+/).filter(w => w.length > 2));

    if (words1.size === 0 || words2.size === 0) return 0;

    const intersection = new Set([...words1].filter(x => words2.has(x)));
    const union = new Set([...words1, ...words2]);

    const jaccard = intersection.size / union.size;

    // Bonus for exact phrase matches
    const phraseBonus = text1.includes(text2) || text2.includes(text1) ? 0.2 : 0;

    return Math.min(jaccard + phraseBonus, 1.0);
  }
}

module.exports = MLPatternMatcher;
