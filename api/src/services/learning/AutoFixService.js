/**
 * Auto-Fix Service
 *
 * Generates automatic fix suggestions for common error patterns.
 * Provides code snippets, configuration changes, and prevention tips.
 *
 * Strategy (Phase 4): Template-based fixes
 * - Pattern matching
 * - Pre-built fix templates
 * - Context-aware substitution
 * - Code generation
 *
 * Future (Phase 5): LLM-based fixes
 * - GPT-4 generated solutions
 * - Custom code generation
 * - Context-aware explanations
 *
 * Performance:
 * - Fix suggestion: < 20ms
 * - Code generation: < 50ms
 * - Template matching: < 10ms
 *
 * Created: 2025-11-16 (Phase 4 - ML Features)
 */

class AutoFixService {
  constructor() {
    // Fix templates by error category
    this.fixTemplates = this._initializeTemplates();

    // Code generation templates
    this.codeTemplates = this._initializeCodeTemplates();

    // Prevention tips by error type
    this.preventionTips = this._initializePreventionTips();
  }

  /**
   * Initialize fix templates
   * @private
   */
  _initializeTemplates() {
    return {
      VALIDATION_ERROR: {
        matches: ['validation', 'invalid', 'format', 'required'],
        fixes: [
          {
            title: 'Add input validation',
            description: 'Use a validation library like validator.js or Joi',
            command: 'npm install validator',
            priority: 'high'
          },
          {
            title: 'Implement server-side validation',
            description: 'Always validate user input on the server side',
            code_snippet: 'if (!validator.isEmail(email)) { throw new Error("Invalid email"); }',
            priority: 'high'
          },
          {
            title: 'Add client-side validation',
            description: 'Provide immediate feedback with HTML5 validation',
            code_snippet: '<input type="email" required pattern="[^@]+@[^@]+\\.[^@]+">',
            priority: 'medium'
          }
        ],
        prevention: [
          'Always validate inputs before processing',
          'Use TypeScript for compile-time type checking',
          'Add unit tests for validation logic'
        ]
      },

      DATABASE_CONNECTION: {
        matches: ['database', 'connection', 'timeout', 'refused', 'pool'],
        fixes: [
          {
            title: 'Check database connection string',
            description: 'Verify DATABASE_URL in .env file',
            command: 'cat .env | grep DATABASE',
            priority: 'critical'
          },
          {
            title: 'Increase connection timeout',
            description: 'Adjust timeout settings in database config',
            code_snippet: 'pool: { min: 2, max: 10, idleTimeoutMillis: 30000, connectionTimeoutMillis: 10000 }',
            priority: 'high'
          },
          {
            title: 'Implement connection pooling',
            description: 'Use connection pool to manage database connections',
            code_snippet: 'const pool = new Pool({ connectionString: process.env.DATABASE_URL });',
            priority: 'medium'
          },
          {
            title: 'Add retry logic',
            description: 'Retry failed connections with exponential backoff',
            code_snippet: 'await retry(() => db.connect(), { retries: 3, factor: 2 });',
            priority: 'medium'
          }
        ],
        prevention: [
          'Monitor connection pool metrics',
          'Set up database health checks',
          'Use connection limits appropriate for your database'
        ]
      },

      NULL_REFERENCE: {
        matches: ['null', 'undefined', 'cannot read property', 'of undefined'],
        fixes: [
          {
            title: 'Add null check',
            description: 'Check for null/undefined before accessing properties',
            code_snippet: 'if (user && user.email) { /* use user.email */ }',
            priority: 'high'
          },
          {
            title: 'Use optional chaining',
            description: 'Use ?. operator to safely access nested properties',
            code_snippet: 'const email = user?.profile?.email || "default@example.com";',
            priority: 'high'
          },
          {
            title: 'Use nullish coalescing',
            description: 'Provide default values with ?? operator',
            code_snippet: 'const name = user.name ?? "Anonymous";',
            priority: 'medium'
          }
        ],
        prevention: [
          'Enable strict null checks in TypeScript',
          'Initialize variables with default values',
          'Use defensive programming practices'
        ]
      },

      IMPORT_NOT_FOUND: {
        matches: ['cannot find module', 'module not found', 'import'],
        fixes: [
          {
            title: 'Install missing package',
            description: 'Run npm install to add the required package',
            command: 'npm install <package-name>',
            priority: 'critical'
          },
          {
            title: 'Check import path',
            description: 'Verify the import path is correct',
            code_snippet: 'import { Component } from "./components/Component"; // relative path',
            priority: 'high'
          },
          {
            title: 'Add to package.json',
            description: 'Ensure package is listed in dependencies',
            command: 'npm install --save <package-name>',
            priority: 'medium'
          }
        ],
        prevention: [
          'Commit package-lock.json to version control',
          'Use exact versions in package.json',
          'Run npm ci in CI/CD pipelines'
        ]
      },

      API_ERROR: {
        matches: ['api', 'endpoint', 'status', '404', '500', 'request failed'],
        fixes: [
          {
            title: 'Add error handling',
            description: 'Implement try-catch for API calls',
            code_snippet: 'try { const response = await fetch(url); } catch (error) { console.error(error); }',
            priority: 'high'
          },
          {
            title: 'Check API endpoint URL',
            description: 'Verify the API endpoint is correct',
            code_snippet: 'const API_URL = process.env.API_URL || "http://localhost:3001/api";',
            priority: 'high'
          },
          {
            title: 'Add retry mechanism',
            description: 'Retry failed requests with exponential backoff',
            code_snippet: 'await retryRequest(url, { maxRetries: 3, delay: 1000 });',
            priority: 'medium'
          },
          {
            title: 'Implement timeout',
            description: 'Set request timeout to prevent hanging',
            code_snippet: 'fetch(url, { timeout: 5000 })',
            priority: 'medium'
          }
        ],
        prevention: [
          'Implement comprehensive API error handling',
          'Add request/response logging',
          'Monitor API health and response times'
        ]
      },

      AUTHENTICATION: {
        matches: ['auth', 'unauthorized', '401', '403', 'token', 'permission'],
        fixes: [
          {
            title: 'Verify authentication token',
            description: 'Check if token is valid and not expired',
            code_snippet: 'const token = req.headers.authorization?.replace("Bearer ", "");',
            priority: 'critical'
          },
          {
            title: 'Refresh expired token',
            description: 'Implement token refresh logic',
            code_snippet: 'if (tokenExpired) { token = await refreshToken(); }',
            priority: 'high'
          },
          {
            title: 'Check user permissions',
            description: 'Verify user has required permissions',
            code_snippet: 'if (!user.hasPermission("admin")) { throw new ForbiddenError(); }',
            priority: 'high'
          }
        ],
        prevention: [
          'Implement proper JWT token validation',
          'Use secure token storage (httpOnly cookies)',
          'Add role-based access control (RBAC)'
        ]
      },

      RATE_LIMIT: {
        matches: ['rate limit', 'too many requests', '429', 'throttle'],
        fixes: [
          {
            title: 'Implement rate limiting',
            description: 'Add rate limiter middleware',
            command: 'npm install express-rate-limit',
            priority: 'high'
          },
          {
            title: 'Add backoff strategy',
            description: 'Respect retry-after header',
            code_snippet: 'const retryAfter = response.headers.get("Retry-After");',
            priority: 'medium'
          },
          {
            title: 'Implement request queuing',
            description: 'Queue requests to avoid hitting rate limits',
            code_snippet: 'const queue = new PQueue({ concurrency: 5, interval: 1000, intervalCap: 10 });',
            priority: 'medium'
          }
        ],
        prevention: [
          'Implement client-side rate limiting',
          'Cache API responses when possible',
          'Monitor rate limit usage'
        ]
      }
    };
  }

  /**
   * Initialize code generation templates
   * @private
   */
  _initializeCodeTemplates() {
    return {
      null_check: (varName) => `if (${varName} && ${varName}.property) {\n  // Safe to use ${varName}.property\n}`,

      optional_chaining: (varName, property) => `const value = ${varName}?.${property} || defaultValue;`,

      try_catch: (code) => `try {\n  ${code}\n} catch (error) {\n  console.error('Error:', error);\n  // Handle error\n}`,

      async_error: (asyncCode) => `try {\n  const result = await ${asyncCode};\n  return result;\n} catch (error) {\n  console.error('Async error:', error);\n  throw error;\n}`,

      validation: (field, type) => {
        const validators = {
          email: `if (!validator.isEmail(${field})) throw new Error('Invalid email');`,
          url: `if (!validator.isURL(${field})) throw new Error('Invalid URL');`,
          number: `if (isNaN(${field})) throw new Error('Must be a number');`,
          required: `if (!${field}) throw new Error('${field} is required');`
        };
        return validators[type] || `// Add validation for ${field}`;
      },

      api_call: (url) => `const response = await fetch('${url}');\nif (!response.ok) throw new Error('API call failed');\nconst data = await response.json();`,

      retry_logic: (fn, retries = 3) => `async function retryWithBackoff(fn, retries = ${retries}) {\n  for (let i = 0; i < retries; i++) {\n    try {\n      return await fn();\n    } catch (error) {\n      if (i === retries - 1) throw error;\n      await new Promise(r => setTimeout(r, Math.pow(2, i) * 1000));\n    }\n  }\n}`
    };
  }

  /**
   * Initialize prevention tips
   * @private
   */
  _initializePreventionTips() {
    return {
      CRITICAL: [
        'Implement comprehensive error handling',
        'Add monitoring and alerting',
        'Set up automated error recovery',
        'Create incident response procedures'
      ],
      HIGH: [
        'Add unit tests to prevent regression',
        'Implement input validation',
        'Use TypeScript for type safety',
        'Add integration tests'
      ],
      MEDIUM: [
        'Add code documentation',
        'Implement logging',
        'Use linting tools',
        'Add error boundaries'
      ],
      LOW: [
        'Follow coding best practices',
        'Keep dependencies updated',
        'Review code before committing',
        'Use version control'
      ]
    };
  }

  /**
   * Suggest fixes for an error pattern
   * @param {string} errorType - Error type
   * @param {string} message - Error message
   * @param {string} severity - Error severity
   * @param {Object} context - Additional context
   * @returns {Object} Fix suggestions
   */
  suggestFix(errorType, message, severity = 'MEDIUM', context = {}) {
    try {
      // Find matching template
      const template = this._findMatchingTemplate(errorType, message);

      if (!template) {
        return this._getGenericFixes(severity);
      }

      // Customize fixes with context
      const fixes = template.fixes.map(fix => ({
        ...fix,
        ...this._customizeFix(fix, context)
      }));

      return {
        success: true,
        error_type: errorType,
        severity: severity,
        fixes: fixes.sort((a, b) => this._priorityValue(b.priority) - this._priorityValue(a.priority)),
        prevention_tips: template.prevention || this.preventionTips[severity],
        template_matched: true
      };
    } catch (error) {
      console.error('Fix suggestion error:', error.message);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Find matching fix template
   * @private
   */
  _findMatchingTemplate(errorType, message) {
    const text = `${errorType} ${message}`.toLowerCase();

    for (const [category, template] of Object.entries(this.fixTemplates)) {
      if (template.matches.some(keyword => text.includes(keyword))) {
        return template;
      }
    }

    return null;
  }

  /**
   * Customize fix with context
   * @private
   */
  _customizeFix(fix, context) {
    const customized = { ...fix };

    // Replace placeholders with context values
    if (context.package_name && customized.command) {
      customized.command = customized.command.replace('<package-name>', context.package_name);
    }

    if (context.variable_name && customized.code_snippet) {
      customized.code_snippet = customized.code_snippet.replace(/user/g, context.variable_name);
    }

    return customized;
  }

  /**
   * Get generic fixes for unknown patterns
   * @private
   */
  _getGenericFixes(severity) {
    return {
      success: true,
      fixes: [
        {
          title: 'Add error handling',
          description: 'Wrap code in try-catch block',
          code_snippet: this.codeTemplates.try_catch('// your code here'),
          priority: 'high'
        },
        {
          title: 'Add logging',
          description: 'Log error details for debugging',
          code_snippet: 'console.error("Error occurred:", error);',
          priority: 'medium'
        },
        {
          title: 'Add unit tests',
          description: 'Create tests to prevent regression',
          code_snippet: 'test("should handle error", () => { /* test code */ });',
          priority: 'medium'
        }
      ],
      prevention_tips: this.preventionTips[severity],
      template_matched: false
    };
  }

  /**
   * Generate code snippet for fix
   * @param {string} fixType - Type of fix (null_check, try_catch, etc.)
   * @param {Object} params - Template parameters
   * @returns {string} Generated code
   */
  generateCode(fixType, params = {}) {
    try {
      const template = this.codeTemplates[fixType];

      if (!template) {
        return `// Unknown fix type: ${fixType}`;
      }

      // Call template function with parameters
      if (typeof template === 'function') {
        return template(...Object.values(params));
      }

      return template;
    } catch (error) {
      console.error('Code generation error:', error.message);
      return `// Error generating code: ${error.message}`;
    }
  }

  /**
   * Validate fix applicability
   * @param {Object} fix - Fix object
   * @param {Object} errorContext - Error context
   * @returns {Object} Validation result
   */
  validateFix(fix, errorContext) {
    const issues = [];

    // Check if fix is applicable
    if (fix.command && !errorContext.has_package_manager) {
      issues.push('Package manager not available');
    }

    if (fix.code_snippet && errorContext.file_type !== 'js' && errorContext.file_type !== 'ts') {
      issues.push('Code snippet only applicable to JavaScript/TypeScript files');
    }

    return {
      applicable: issues.length === 0,
      issues: issues,
      confidence: issues.length === 0 ? 0.9 : 0.3
    };
  }

  /**
   * Get priority value for sorting
   * @private
   */
  _priorityValue(priority) {
    const values = {
      critical: 4,
      high: 3,
      medium: 2,
      low: 1
    };
    return values[priority] || 0;
  }

  /**
   * Get all available fix categories
   */
  getCategories() {
    return Object.keys(this.fixTemplates);
  }

  /**
   * Get template for category
   * @param {string} category - Fix category
   */
  getTemplate(category) {
    return this.fixTemplates[category] || null;
  }

  /**
   * Health check
   */
  healthCheck() {
    return {
      healthy: true,
      categories_count: Object.keys(this.fixTemplates).length,
      code_templates_count: Object.keys(this.codeTemplates).length,
      prevention_tips_count: Object.values(this.preventionTips).flat().length
    };
  }

  /**
   * Get service statistics
   */
  getStats() {
    const totalFixes = Object.values(this.fixTemplates)
      .reduce((sum, template) => sum + template.fixes.length, 0);

    return {
      total_categories: Object.keys(this.fixTemplates).length,
      total_fixes: totalFixes,
      total_code_templates: Object.keys(this.codeTemplates).length,
      total_prevention_tips: Object.values(this.preventionTips).flat().length,
      categories: Object.keys(this.fixTemplates)
    };
  }
}

module.exports = AutoFixService;
