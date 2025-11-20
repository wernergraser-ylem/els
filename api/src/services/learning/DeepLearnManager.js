/**
 * DEEP LEARN MANAGER
 *
 * 3-Question Interactive Learning Flow:
 * Q1: Pain? (Das Problem/Error)
 * Q2: Gain? (Die Lösung)
 * Q3: Context? (Wann tritt das auf?)
 *
 * Duration: ~3 minutes
 * Confidence: 0.92 (higher than Quick Learn)
 */

const { getDbConnection } = require('../../db/connection');

class DeepLearnManager {
  constructor() {
    this.db = getDbConnection();
  }

  /**
   * Start Deep Learn Flow
   */
  async startDeepLearn() {
    return {
      step: 1,
      total_steps: 3,
      question: "1️⃣ WAS IST DAS PAIN? (Das Problem/Error)",
      example: "Claude fragt nach Server-Access ohne Kontext",
      placeholder: "Beschreib das Problem...",
      help: "Was läuft falsch oder sollte vermieden werden?"
    };
  }

  /**
   * Process each step of Deep Learn
   */
  async processDeepLearnStep(step, answer, context = {}) {
    if (step === 1) {
      // Store pain answer
      context.pain = answer;
      return {
        step: 2,
        total_steps: 3,
        question: "2️⃣ WAS IST DAS GAIN? (Die Lösung)",
        example: "Frag wie ich helfen kann. Arbeite mit gegebener Info.",
        placeholder: "Was sollte stattdessen passieren?",
        help: "Welches Verhalten ist gewünscht?",
        context
      };
    }

    if (step === 2) {
      // Store gain answer
      context.gain = answer;
      return {
        step: 3,
        total_steps: 3,
        question: "3️⃣ WANN TRITT DAS AUF? (Der Context)",
        example: "Wenn ich keine Projekt-Info habe",
        placeholder: "In welcher Situation?",
        help: "Unter welchen Umständen gilt diese Regel?",
        context
      };
    }

    if (step === 3) {
      // Store context + save everything
      context.situation = answer;
      return await this.saveDeepLearn(context);
    }

    throw new Error('Invalid step number');
  }

  /**
   * Save Deep Learn with all 3 answers
   */
  async saveDeepLearn(answers) {
    try {
      const type = this.inferType(answers);
      const severity = this.inferSeverity(answers);
      const learningId = await this.generateLearningId();

      const learningRecord = {
        learning_id: learningId,
        type,
        severity,
        pain_description: answers.pain,
        gain_description: answers.gain,
        situation_description: answers.situation,
        prevention_rule: `If: ${answers.pain}, Then: ${answers.gain}`,
        learning_method: 'DEEP_LEARN',
        confidence_score: 0.92, // Deep learns have higher confidence
        project_name: answers.project || 'GLOBAL',
        auto_detect: true,
        warn_only: true,
        created_at: new Date(),
        updated_at: new Date()
      };

      // TODO: Generate embeddings using OpenAI API
      // For now, we'll skip embeddings but structure is ready
      // learningRecord.embedding_vector = JSON.stringify(embedding);

      const result = await this.db('claude_learnings').insert(learningRecord).returning('*');
      console.log('✅ Deep Learn saved:', learningRecord.learning_id);

      // Update stats
      await this.updateStats('deep_learns');

      return {
        success: true,
        learning_id: learningRecord.learning_id,
        message: '✅ GELERNT! Ich hab das jetzt!',
        pain: answers.pain,
        gain: answers.gain,
        situation: answers.situation,
        type,
        severity
      };
    } catch (error) {
      console.error('Deep Learn Error:', error);
      throw error;
    }
  }

  inferType(answers) {
    const combined = `${answers.pain} ${answers.gain} ${answers.situation}`;
    const typeMap = {
      'SECURITY': /password|credential|access|secret|auth|key|token/i,
      'TONE': /tone|friendly|polite|rude|harsh|gentle/i,
      'WORKFLOW': /workflow|process|step|order|sequence/i,
      'COMMUNICATION': /ask|tell|communicate|explain|clarify/i,
      'BEHAVIOR': /act|behave|conduct|action|react/i
    };

    for (const [type, regex] of Object.entries(typeMap)) {
      if (regex.test(combined)) return type;
    }

    return 'BEHAVIOR';
  }

  inferSeverity(answers) {
    const combined = `${answers.pain} ${answers.gain}`;
    if (combined.match(/critical|never|always|must|essential/i)) return 'CRITICAL';
    if (combined.match(/important|often|should|usually/i)) return 'HIGH';
    if (combined.match(/sometimes|consider|might/i)) return 'MEDIUM';
    return 'LOW';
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
        .increment('gains_learned', 1)
        .increment('pains_detected', 1);
    } else {
      await this.db('claude_learning_stats').insert({
        date: today,
        total_learnings: 1,
        gains_learned: 1,
        pains_detected: 1,
        [field]: 1
      });
    }
  }
}

module.exports = DeepLearnManager;
