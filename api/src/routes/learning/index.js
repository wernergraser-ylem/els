/**
 * Learning Routes - Main Router
 *
 * Error Learning System API endpoints
 *
 * Routes:
 * - /api/learning/errors/* - Error logging and management
 *
 * Future routes:
 * - /api/learning/checkpoints/* - Checkpoint validation
 * - /api/learning/patterns/* - Pattern management
 * - /api/learning/statistics/* - Statistics and trends
 *
 * Created: 2025-11-08 (Phase Error Learning)
 */

const express = require('express');
const router = express.Router();

// Sub-routers
const errorsRouter = require('./errors');
const checkpointsRouter = require('./checkpoints');
const analyticsRouter = require('./analytics');
const gamificationRouter = require('./gamification');
const dashboardRouter = require('./dashboard');
const learnRouter = require('./learn'); // Claude Learning System

// Mount routes
router.use('/errors', errorsRouter);
router.use('/checkpoints', checkpointsRouter);
router.use('/analytics', analyticsRouter);
router.use('/gamification', gamificationRouter);
router.use('/dashboard', dashboardRouter);
router.use('/learn', learnRouter); // Claude Learning System routes

// Orchestrate endpoint (mounted directly on /api/learning/orchestrate)
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const { promisify } = require('util');
const execAsync = promisify(exec);

router.post('/orchestrate', async (req, res) => {
  try {
    const { project = 'ELS', manual = false } = req.body;

    console.log(`[Orchestrate] Manual trigger received for project: ${project}`);

    // Path to Smart Orchestrator
    const orchestratorPath = '/var/www/whatiris/.els/smart-orchestrator.js';

    if (!fs.existsSync(orchestratorPath)) {
      console.error('[Orchestrate] Orchestrator not found at:', orchestratorPath);
      return res.status(404).json({
        error: 'Smart Orchestrator not found',
        message: 'Check file exists: ' + orchestratorPath
      });
    }

    console.log(`[Orchestrate] Running orchestrator: ${orchestratorPath}`);

    // Run orchestrator (with 60s timeout)
    const { stdout, stderr } = await execAsync(
      `node ${orchestratorPath}`,
      { timeout: 60000 }
    );

    if (stderr) {
      console.warn('[Orchestrate] Orchestrator stderr:', stderr);
    }

    console.log('[Orchestrate] Orchestrator completed');
    console.log('[Orchestrate] Output length:', stdout.length, 'chars');

    // Load updated orchestration state
    const statePath = path.join('/var/www/whatiris', '.els', '.orchestration-state.json');
    const updatedState = JSON.parse(fs.readFileSync(statePath, 'utf-8'));

    // Return success with updated prediction
    res.json({
      status: 'success',
      message: 'Orchestrator triggered successfully',
      prediction: updatedState.prediction || {
        likelihood: 0,
        predictions: [],
        actions: []
      },
      timestamp: new Date().toISOString()
    });

    console.log('[Orchestrate] Manual trigger completed successfully');
  } catch (err) {
    console.error('[Orchestrate] Error triggering orchestrator:', err);

    // Handle timeout
    if (err.killed && err.signal === 'SIGTERM') {
      return res.status(408).json({
        error: 'Orchestrator timeout',
        message: 'Orchestrator took longer than 60 seconds'
      });
    }

    // Handle other errors
    res.status(500).json({
      error: 'Failed to trigger orchestrator',
      message: err.message,
      stderr: err.stderr || null
    });
  }
});

// Health check for learning system
router.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'Error Learning System',
    version: '1.0.0',
    endpoints: {
      errors: '/api/learning/errors/log',
      validate: '/api/learning/checkpoints/validate',
      patterns: '/api/learning/checkpoints/patterns',
      categories: '/api/learning/checkpoints/categories',
      similar_errors: '/api/learning/analytics/errors/:error_id/similar',
      analyze_error: '/api/learning/analytics/errors/analyze',
      dashboard: '/api/learning/analytics/dashboard',
      user_stats: '/api/learning/gamification/stats/:user_id',
      leaderboard: '/api/learning/gamification/leaderboard',
      achievements: '/api/learning/gamification/achievements',
      ml_dashboard_metrics: '/api/learning/dashboard/metrics',
      ml_dashboard_orchestrate: '/api/learning/orchestrate'
    },
    timestamp: new Date().toISOString()
  });
});

module.exports = router;
