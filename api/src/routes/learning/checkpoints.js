/**
 * Checkpoint & Pattern Routes
 *
 * Endpoints:
 * - POST /api/learning/checkpoints/validate - Validate checkpoint with context
 * - GET /api/learning/checkpoints/patterns - Get all error patterns
 * - GET /api/learning/checkpoints/patterns/:id - Get pattern details
 * - GET /api/learning/checkpoints/categories - Get category summary
 *
 * Created: 2025-11-08 (Phase Error Learning - P2+P3)
 */

const express = require('express');
const router = express.Router();
const CheckpointController = require('../../controllers/learning/CheckpointController');
const { validateApiKey } = require('../../middleware/learning/errorValidator');

// POST /api/learning/checkpoints/validate
router.post('/validate',
  validateApiKey,
  (req, res) => CheckpointController.validateCheckpoint(req, res)
);

// GET /api/learning/checkpoints/patterns
router.get('/patterns',
  (req, res) => CheckpointController.getPatterns(req, res)
);

// GET /api/learning/checkpoints/patterns/:id
router.get('/patterns/:id',
  (req, res) => CheckpointController.getPatternDetail(req, res)
);

// GET /api/learning/checkpoints/categories
router.get('/categories',
  (req, res) => CheckpointController.getCategories(req, res)
);

module.exports = router;
