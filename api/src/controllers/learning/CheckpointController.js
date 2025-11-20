const CheckpointValidator = require('../../services/learning/CheckpointValidator');
const PatternQueryService = require('../../services/learning/PatternQueryService');

class CheckpointController {
  // POST /api/learning/checkpoints/validate
  async validateCheckpoint(req, res) {
    try {
      const { checkpoint_number, context } = req.body;

      if (!checkpoint_number || typeof checkpoint_number !== 'number') {
        return res.status(400).json({
          success: false,
          error: 'checkpoint_number is required and must be a number'
        });
      }

      if (checkpoint_number < 1 || checkpoint_number > 18) {
        return res.status(400).json({
          success: false,
          error: 'checkpoint_number must be between 1 and 18'
        });
      }

      const validationResult = await CheckpointValidator.validate(
        checkpoint_number,
        context || {}
      );

      return res.status(200).json({
        success: true,
        ...validationResult
      });
    } catch (error) {
      console.error('Checkpoint validation error:', error.message);
      return res.status(500).json({
        success: false,
        error: error.message
      });
    }
  }

  // GET /api/learning/patterns
  async getPatterns(req, res) {
    try {
      const {
        category,
        severity,
        sort = 'frequency',
        limit = '50',
        offset = '0',
        search
      } = req.query;

      const filters = {
        category: category || null,
        severity: severity || null,
        sort: sort,
        limit: parseInt(limit),
        offset: parseInt(offset),
        search: search || null
      };

      const patterns = await PatternQueryService.getPatterns(filters);
      return res.status(200).json(patterns);
    } catch (error) {
      console.error('Get patterns error:', error.message);
      return res.status(500).json({
        success: false,
        error: error.message
      });
    }
  }

  // GET /api/learning/patterns/:id
  async getPatternDetail(req, res) {
    try {
      const { id } = req.params;
      const detail = await PatternQueryService.getPatternDetail(id);
      return res.status(200).json({
        success: true,
        ...detail
      });
    } catch (error) {
      console.error('Get pattern detail error:', error.message);
      return res.status(404).json({
        success: false,
        error: error.message
      });
    }
  }

  // GET /api/learning/categories
  async getCategories(req, res) {
    try {
      const summary = await PatternQueryService.getCategorySummary();
      return res.status(200).json({
        success: true,
        ...summary
      });
    } catch (error) {
      console.error('Get categories error:', error.message);
      return res.status(500).json({
        success: false,
        error: error.message
      });
    }
  }
}

module.exports = new CheckpointController();
