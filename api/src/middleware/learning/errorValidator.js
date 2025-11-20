/**
 * Error Validator Middleware
 *
 * Validates error logging requests:
 * - Required fields validation
 * - Checkpoint number validation (1-18)
 * - Input sanitization
 * - API key authentication
 *
 * Created: 2025-11-08 (Phase Error Learning)
 */

/**
 * Validate error input
 */
const validateErrorInput = (req, res, next) => {
  const { error_type, message, file, line, checkpoint_number, context } = req.body;

  // Required fields
  if (!error_type || !message || !checkpoint_number) {
    return res.status(400).json({
      success: false,
      error: 'Missing required fields: error_type, message, checkpoint_number'
    });
  }

  // Validate checkpoint_number (1-18)
  if (typeof checkpoint_number !== 'number' || checkpoint_number < 1 || checkpoint_number > 18) {
    return res.status(400).json({
      success: false,
      error: 'checkpoint_number must be integer between 1-18'
    });
  }

  // Validate line number
  if (line && (typeof line !== 'number' || line < 0)) {
    return res.status(400).json({
      success: false,
      error: 'line must be positive integer'
    });
  }

  // Sanitize inputs
  req.body.error_type = String(error_type).substring(0, 100).trim();
  req.body.message = String(message).substring(0, 500).trim();
  req.body.file = file ? String(file).substring(0, 255).trim() : null;
  req.body.line = line ? parseInt(line) : null;
  req.body.checkpoint_number = parseInt(checkpoint_number);

  // Context is optional JSONB
  if (context && typeof context !== 'object') {
    return res.status(400).json({
      success: false,
      error: 'context must be a JSON object'
    });
  }

  req.body.context = context || null;

  next();
};

/**
 * Validate API Key
 */
const validateApiKey = (req, res, next) => {
  const apiKey = req.headers['x-api-key'];

  if (!apiKey || apiKey !== process.env.ERRORS_API_KEY) {
    return res.status(401).json({
      success: false,
      error: 'Unauthorized: Invalid API Key'
    });
  }

  next();
};

module.exports = {
  validateErrorInput,
  validateApiKey
};
