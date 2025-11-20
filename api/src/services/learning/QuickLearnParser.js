/**
 * QUICK LEARN PARSER
 *
 * Parse "LEARN: [statement]" in 30 seconds
 * Auto-extract Pain & Gain
 *
 * Example: "LEARN: Never ask for passwords"
 * → Pain: "Asking for passwords"
 * → Gain: "Work with provided information"
 */

const { getDbConnection } = require('../../db/connection');

class QuickLearnParser {
  constructor() {
    this.db = getDbConnection();
  }

  /**
   * Parse "LEARN: [description]"
   * Auto-extract Pain & Gain
   */
  async parseQuickLearn(userInput, context = {}) {
    try {
      // Extract: "LEARN: Never ask for passwords"
      const match = userInput.match(/LEARN:\s*(.+)/i);
      if (!match) {
        throw new Error('Invalid LEARN format. Use: LEARN: [statement]');
      }

      const statement = match[1].trim();

      // Simple NLP: Extract pain/gain
      const pain = this.extractPain(statement);
      const gain = this.extractGain(statement, pain);
      const type = this.inferType(statement);
      const severity = this.inferSeverity(statement);

      const learningId = await this.generateLearningId();

      const learningRecord = {
        learning_id: learningId,
        type,
        severity,
        pain_description: pain,
        gain_description: gain,
        prevention_rule: this.generatePreventionRule(pain, gain),
        project_name: context.project || 'GLOBAL',
        situation_description: context.situation || 'Interactive Learning',
        user_input: statement,
        learning_method: 'QUICK_LEARN',
        confidence_score: 0.75, // Quick learns have lower confidence
        created_at: new Date(),
        updated_at: new Date()
      };

      // Save to database
      const result = await this.db('claude_learnings').insert(learningRecord).returning('*');
      console.log('✅ Quick Learn saved:', learningRecord.learning_id);

      // Update stats
      await this.updateStats('quick_learns');

      return result[0];
    } catch (error) {
      console.error('Quick Learn Error:', error);
      throw error;
    }
  }

  extractPain(statement) {
    // Simple heuristics for pain detection
    if (statement.match(/never|don't|shouldn't|avoid|stop/i)) {
      const parts = statement.split(/never|don't|shouldn't|avoid|stop/i);
      return (parts[1]?.trim() || statement).replace(/^(asking|doing|using|creating)\s+/i, '');
    }

    return `Avoid: ${statement}`;
  }

  extractGain(statement, pain) {
    // Opposite of pain or use context
    if (statement.match(/instead|should|better|use|prefer/i)) {
      const parts = statement.split(/instead|should|better|use|prefer/i);
      return parts[1]?.trim() || `Alternative to: ${pain}`;
    }

    // Default gain based on pain
    if (pain.includes('ask')) {
      return 'Work with provided information';
    }
    if (pain.includes('password') || pain.includes('credential')) {
      return 'Use existing authentication methods';
    }

    return `Do not: ${pain}`;
  }

  inferType(statement) {
    const typeMap = {
      'SECURITY': /password|credential|access|secret|key|auth|token/i,
      'TONE': /tone|friendly|rude|abrupt|polite|harsh|gentle/i,
      'WORKFLOW': /workflow|process|step|order|sequence|procedure/i,
      'COMMUNICATION': /ask|tell|communicate|explain|clarify|question/i,
      'BEHAVIOR': /act|behave|conduct|action|react|respond/i
    };

    for (const [type, regex] of Object.entries(typeMap)) {
      if (regex.test(statement)) return type;
    }

    return 'BEHAVIOR';
  }

  inferSeverity(statement) {
    if (statement.match(/critical|never|always|important|essential|must/i)) return 'CRITICAL';
    if (statement.match(/important|often|usually|should/i)) return 'HIGH';
    if (statement.match(/maybe|consider|could|might/i)) return 'MEDIUM';
    return 'LOW';
  }

  generatePreventionRule(pain, gain) {
    return `RULE: Do not ${pain}. Instead: ${gain}`;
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
        .increment('total_learnings', 1);
    } else {
      await this.db('claude_learning_stats').insert({
        date: today,
        total_learnings: 1,
        [field]: 1
      });
    }
  }
}

module.exports = QuickLearnParser;
