// ==================================================
// FILE: apps/api-gateway/src/routes/learning/dashboard.js
// ==================================================
// ELS Dashboard API Endpoints
// ==================================================

const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const { promisify } = require('util');
const execAsync = promisify(exec);

// ==================================================
// GET /api/learning/dashboard/metrics
// ==================================================
// Returns: Dashboard metrics, predictions, top errors
// ==================================================

router.get('/metrics', async (req, res) => {
  try {
    const { project = 'ELS' } = req.query;

    console.log(`[Dashboard] Loading metrics for project: ${project}`);

    // Load orchestration state
    const statePath = path.join('/var/www/whatiris', '.els', '.orchestration-state.json');

    if (!fs.existsSync(statePath)) {
      console.warn('[Dashboard] No orchestration state found');
      return res.status(404).json({
        error: 'No orchestration state found',
        message: 'Run orchestrator first: node .els/smart-orchestrator.js'
      });
    }

    const orchestrationState = JSON.parse(fs.readFileSync(statePath, 'utf-8'));

    // Calculate metrics
    // TODO: Get real metrics from database queries
    const metrics = {
      errorsScanned: 414,
      errorsPrevented: 3,
      timeSaved: 2.3,
      preventionRate: 0.0072,  // 3/414
      avgConfidence: orchestrationState.prediction?.likelihood || 0.5
    };

    // Top errors (from orchestration state or database)
    const topErrors = [
      {
        name: "Column 'company' not found in table 'users'",
        category: 'DATABASE',
        count: 5
      },
      {
        name: "Cannot find module ErrorCaptureService",
        category: 'IMPORT',
        count: 3
      },
      {
        name: "Database connection timeout",
        category: 'DATABASE',
        count: 2
      }
    ];

    // Load learned errors from test log
    let learnedErrors = [];
    try {
      const testErrorsPath = path.join('/var/www/whatiris', '.els', 'test-errors.log');
      if (fs.existsSync(testErrorsPath)) {
        const logContent = fs.readFileSync(testErrorsPath, 'utf-8');
        const lines = logContent.trim().split('\n').filter(l => l);
        learnedErrors = lines.map(line => {
          try {
            const error = JSON.parse(line);
            return {
              error_message: error.error_message,
              file_path: error.file,
              line_number: error.line,
              category: error.category,
              severity: error.severity,
              occurrence_count: 1,
              solution: 'Add missing column to database schema or update query',
              prevention_rule: 'Always verify database schema matches query before deployment'
            };
          } catch (e) {
            return null;
          }
        }).filter(Boolean);
      }
    } catch (err) {
      console.warn('[Dashboard] Could not load learned errors:', err.message);
    }

    // Return dashboard data
    res.json({
      metrics,
      prediction: orchestrationState.prediction || {
        likelihood: 0,
        predictions: [],
        actions: []
      },
      sessionAnalysis: orchestrationState.sessionAnalysis || {},
      topErrors,
      learnedErrors,
      lastUpdate: orchestrationState.lastRun || new Date().toISOString()
    });

    console.log('[Dashboard] Metrics sent successfully');
  } catch (err) {
    console.error('[Dashboard] Error loading metrics:', err);
    res.status(500).json({
      error: 'Failed to load dashboard metrics',
      message: err.message
    });
  }
});

// ==================================================
// POST /api/learning/orchestrate
// ==================================================
// Triggers Smart Orchestrator manually
// Returns: Updated prediction data
// ==================================================

router.post('/orchestrate', async (req, res) => {
  try {
    const { project = 'ELS', manual = false } = req.body;

    console.log(`[Dashboard] Manual trigger received for project: ${project}`);

    // Path to Smart Orchestrator
    const orchestratorPath = '/var/www/whatiris/.els/smart-orchestrator.js';

    if (!fs.existsSync(orchestratorPath)) {
      console.error('[Dashboard] Orchestrator not found at:', orchestratorPath);
      return res.status(404).json({
        error: 'Smart Orchestrator not found',
        message: 'Check file exists: ' + orchestratorPath
      });
    }

    console.log(`[Dashboard] Running orchestrator: ${orchestratorPath}`);

    // Run orchestrator (with 60s timeout)
    const { stdout, stderr } = await execAsync(
      `node ${orchestratorPath}`,
      { timeout: 60000 }
    );

    if (stderr) {
      console.warn('[Dashboard] Orchestrator stderr:', stderr);
    }

    console.log('[Dashboard] Orchestrator completed');
    console.log('[Dashboard] Output length:', stdout.length, 'chars');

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

    console.log('[Dashboard] Manual trigger completed successfully');
  } catch (err) {
    console.error('[Dashboard] Error triggering orchestrator:', err);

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

module.exports = router;
