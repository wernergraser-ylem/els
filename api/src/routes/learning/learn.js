/**
 * CLAUDE LEARNING SYSTEM - API ROUTES
 *
 * Endpoints:
 * - POST /api/learning/learn/quick - Quick Learn (30 sec)
 * - POST /api/learning/learn/deep/start - Start Deep Learn
 * - POST /api/learning/learn/deep/answer - Answer Deep Learn question
 * - POST /api/learning/learn/auto - Auto Learn from error
 * - POST /api/learning/learn/check - Check for violations
 * - GET /api/learning/learn/stats - Get statistics
 * - GET /api/learning/learn/all - Get all learnings
 */

const express = require('express');
const router = express.Router();

const QuickLearnParser = require('../../services/learning/QuickLearnParser');
const DeepLearnManager = require('../../services/learning/DeepLearnManager');
const AutoLearnDetector = require('../../services/learning/AutoLearnDetector');
const MLPatternMatcher = require('../../services/learning/MLPatternMatcher');

/**
 * POST /api/learning/learn/quick
 * Quick Learn: "LEARN: Never ask for passwords"
 */
router.post('/quick', async (req, res) => {
  try {
    const { statement, context } = req.body;

    if (!statement) {
      return res.status(400).json({
        success: false,
        error: 'Statement is required. Use: LEARN: [your statement]'
      });
    }

    const parser = new QuickLearnParser();
    const result = await parser.parseQuickLearn(statement, context || {});

    res.json({
      success: true,
      learning_method: 'QUICK_LEARN',
      learning_id: result.learning_id,
      pain: result.pain_description,
      gain: result.gain_description,
      type: result.type,
      severity: result.severity,
      message: '✅ Gelernt! (Quick Learn in 30 Sekunden)'
    });
  } catch (error) {
    console.error('Quick Learn Error:', error);
    res.status(400).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/learning/learn/deep/start
 * Start Deep Learn flow
 */
router.post('/deep/start', async (req, res) => {
  try {
    const manager = new DeepLearnManager();
    const firstQuestion = await manager.startDeepLearn();

    res.json({
      success: true,
      learning_method: 'DEEP_LEARN',
      ...firstQuestion
    });
  } catch (error) {
    console.error('Deep Learn Start Error:', error);
    res.status(400).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/learning/learn/deep/answer
 * Answer Deep Learn questions
 * Body: { step, answer, context }
 */
router.post('/deep/answer', async (req, res) => {
  try {
    const { step, answer, context } = req.body;

    if (!step || !answer) {
      return res.status(400).json({
        success: false,
        error: 'Step and answer are required'
      });
    }

    const manager = new DeepLearnManager();
    const result = await manager.processDeepLearnStep(
      parseInt(step),
      answer,
      context || {}
    );

    if (result.success) {
      // Deep learn complete
      res.json({
        success: true,
        complete: true,
        learning_id: result.learning_id,
        message: result.message,
        pain: result.pain,
        gain: result.gain,
        type: result.type,
        severity: result.severity
      });
    } else {
      // Next question
      res.json({
        success: true,
        complete: false,
        ...result
      });
    }
  } catch (error) {
    console.error('Deep Learn Answer Error:', error);
    res.status(400).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/learning/learn/auto
 * Auto Learn from error
 * Body: { error, context, project }
 */
router.post('/auto', async (req, res) => {
  try {
    const { error, context, project } = req.body;

    if (!error) {
      return res.status(400).json({
        success: false,
        error: 'Error is required'
      });
    }

    const detector = new AutoLearnDetector();
    const result = await detector.detectAndLearn({
      error,
      context,
      project
    });

    if (result.learned) {
      res.json({
        success: true,
        ...result,
        message: result.message || '✅ Auto-learned from error'
      });
    } else {
      res.json({
        success: false,
        reason: result.reason || 'Not learnable',
        error: result.error
      });
    }
  } catch (error) {
    console.error('Auto Learn Error:', error);
    res.status(400).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/learning/learn/check
 * Check if action violates any learned pattern
 * Body: { action, context }
 */
router.post('/check', async (req, res) => {
  try {
    const { action, context } = req.body;

    if (!action) {
      return res.status(400).json({
        success: false,
        error: 'Action text is required'
      });
    }

    const matcher = new MLPatternMatcher();
    const result = await matcher.checkViolations(action, context || {});

    res.json({
      success: true,
      ...result
    });
  } catch (error) {
    console.error('Violation Check Error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/learning/learn/stats
 * Get learning statistics
 */
router.get('/stats', async (req, res) => {
  try {
    const matcher = new MLPatternMatcher();
    const stats = await matcher.getStats();

    res.json({
      success: true,
      stats
    });
  } catch (error) {
    console.error('Stats Error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/learning/learn/all
 * Get all learnings (paginated)
 */
router.get('/all', async (req, res) => {
  try {
    const { page = 1, limit = 20, type, severity } = req.query;
    const { getDbConnection } = require('../../db/connection');
    const db = getDbConnection();

    let query = db('claude_learnings').orderBy('created_at', 'desc');

    if (type) query = query.where('type', type);
    if (severity) query = query.where('severity', severity);

    const offset = (parseInt(page) - 1) * parseInt(limit);
    const learnings = await query.limit(parseInt(limit)).offset(offset);

    const total = await db('claude_learnings').count('* as count').first();

    res.json({
      success: true,
      learnings,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: parseInt(total.count),
        pages: Math.ceil(parseInt(total.count) / parseInt(limit))
      }
    });
  } catch (error) {
    console.error('Get All Learnings Error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;
