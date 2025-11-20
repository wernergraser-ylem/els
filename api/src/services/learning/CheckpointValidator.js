const knex = require('knex')(require('../../../../../knexfile.js').error_audit);

class CheckpointValidator {
  // Load checkpoint with all rules
  async loadCheckpoint(checkpointNumber) {
    const checkpoint = await knex('checkpoint_definitions')
      .where('id', checkpointNumber)
      .first();

    if (!checkpoint) throw new Error(`CP-${checkpointNumber} not found`);

    const rules = await knex('prevention_rules')
      .where('checkpoint_id', checkpointNumber);

    return { checkpoint, rules };
  }

  // Run validation checks
  async validate(checkpointNumber, context = {}) {
    const { checkpoint, rules } = await this.loadCheckpoint(checkpointNumber);
    const violations = [];
    const rulesApplied = [];

    // Check 1: Context Requirements
    if (checkpoint.required_context) {
      const required = checkpoint.required_context.split(',').map(s => s.trim());
      for (const field of required) {
        if (!context[field]) {
          violations.push({
            code: 'MISSING_CONTEXT',
            field: field,
            severity: checkpoint.severity
          });
        }
      }
    }

    // Check 2: File/Line validation
    if (context.file && context.line) {
      if (typeof context.line !== 'number' || context.line < 1) {
        violations.push({
          code: 'INVALID_LINE_NUMBER',
          severity: 'WARNING'
        });
      }
    }

    // Check 3: Prevention Rules
    for (const rule of rules) {
      rulesApplied.push({
        id: rule.id,
        text: rule.rule_text,
        auto_fix: checkpoint.auto_fix
      });
    }

    // Check 4: Category Match
    if (context.error_type && !context.error_type.includes(checkpoint.category)) {
      violations.push({
        code: 'CATEGORY_MISMATCH',
        expected: checkpoint.category,
        provided: context.error_type
      });
    }

    // Check 5: Severity Level
    const severityLevels = ['INFO', 'WARNING', 'ERROR', 'CRITICAL', 'HIGH', 'MEDIUM'];
    if (checkpoint.severity && !severityLevels.includes(checkpoint.severity)) {
      violations.push({
        code: 'INVALID_SEVERITY',
        severity: 'WARNING'
      });
    }

    return {
      checkpoint_id: checkpointNumber,
      checkpoint_name: checkpoint.name,
      category: checkpoint.category,
      passed: violations.length === 0,
      violations_count: violations.length,
      violations: violations,
      rules_applied: rulesApplied,
      severity: checkpoint.severity,
      auto_fix: checkpoint.auto_fix,
      timestamp: new Date().toISOString()
    };
  }
}

module.exports = new CheckpointValidator();
