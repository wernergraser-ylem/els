/**
 * ML Pipeline Service
 *
 * Orchestrates the complete machine learning workflow for error analysis.
 * Integrates all ML services into a unified pipeline.
 *
 * Pipeline Flow:
 * 1. Error captured → 2. Embedding generated → 3. Similar errors found
 * 4. Severity predicted → 5. Clustering applied → 6. Trends updated
 * 7. Anomalies detected → 8. Fix suggested → 9. Results returned
 *
 * Features:
 * - End-to-end error processing
 * - Service orchestration
 * - Performance monitoring
 * - Error handling
 * - Result caching
 *
 * Performance:
 * - Total pipeline: < 500ms
 * - Embedding: < 50ms
 * - Similarity search: < 100ms
 * - Prediction & fixes: < 100ms
 * - Database updates: < 250ms
 *
 * Created: 2025-11-16 (Phase 4 - ML Features)
 */

const QdrantService = require('./QdrantService');
const EmbeddingService = require('./EmbeddingService');
const PatternMLService = require('./PatternMLService');
const AutoFixService = require('./AutoFixService');

class MLPipeline {
  constructor() {
    this.qdrantService = new QdrantService();
    this.embeddingService = new EmbeddingService();
    this.patternMLService = new PatternMLService();
    this.autoFixService = new AutoFixService();

    this.enabled = process.env.ML_ENABLED !== 'false';
    this.performanceMetrics = {
      total_runs: 0,
      total_time_ms: 0,
      avg_time_ms: 0,
      successful_runs: 0,
      failed_runs: 0
    };
  }

  /**
   * Process error through complete ML pipeline
   * @param {Object} error - Error object {error_type, message, file, line, context}
   * @param {Object} options - Pipeline options
   * @returns {Promise<Object>} Comprehensive ML analysis result
   */
  async processError(error, options = {}) {
    if (!this.enabled) {
      return {
        success: false,
        message: 'ML pipeline disabled',
        error: error
      };
    }

    const startTime = Date.now();

    try {
      const {
        findSimilar = true,
        predictSeverity = true,
        suggestFix = true,
        storeVector = true
      } = options;

      const result = {
        error: {
          error_type: error.error_type,
          message: error.message,
          file: error.file,
          line: error.line
        },
        pipeline: {
          started_at: new Date().toISOString()
        }
      };

      // Step 1: Generate embedding
      const embeddingStart = Date.now();
      const embeddingResult = await this.embeddingService.generateEmbedding(
        `${error.error_type} ${error.message}`
      );

      if (!embeddingResult.success) {
        throw new Error(`Embedding generation failed: ${embeddingResult.error}`);
      }

      result.embedding = {
        success: true,
        model: embeddingResult.model,
        cached: embeddingResult.cached,
        time_ms: Date.now() - embeddingStart
      };

      // Step 2: Find similar errors
      if (findSimilar) {
        const similarStart = Date.now();
        const similarErrors = await this.qdrantService.search(
          embeddingResult.vector,
          10, // limit
          0.85 // threshold
        );

        result.similar_errors = {
          found: similarErrors.length,
          errors: similarErrors,
          time_ms: Date.now() - similarStart
        };
      }

      // Step 3: Predict severity
      if (predictSeverity) {
        const severityStart = Date.now();
        const severityPrediction = this.patternMLService.predictSeverity(
          error.error_type,
          error.message,
          error.occurrence_count || 0,
          error.context
        );

        result.severity_prediction = {
          ...severityPrediction,
          time_ms: Date.now() - severityStart
        };
      }

      // Step 4: Suggest fixes
      if (suggestFix) {
        const fixStart = Date.now();
        const fixes = this.autoFixService.suggestFix(
          error.error_type,
          error.message,
          result.severity_prediction?.severity || 'MEDIUM',
          error.context
        );

        result.fix_suggestions = {
          ...fixes,
          time_ms: Date.now() - fixStart
        };
      }

      // Step 5: Store vector in Qdrant
      if (storeVector && error.error_id) {
        const storeStart = Date.now();
        const storeResult = await this.qdrantService.addVector(
          error.error_id,
          embeddingResult.vector,
          {
            error_type: error.error_type,
            message: error.message.substring(0, 200),
            severity: result.severity_prediction?.severity,
            pattern_id: error.pattern_id,
            category_id: error.category_id
          }
        );

        result.vector_storage = {
          ...storeResult,
          time_ms: Date.now() - storeStart
        };
      }

      // Pipeline completion
      const totalTime = Date.now() - startTime;
      result.pipeline.completed_at = new Date().toISOString();
      result.pipeline.total_time_ms = totalTime;
      result.pipeline.success = true;

      // Update metrics
      this._updateMetrics(totalTime, true);

      return result;
    } catch (error) {
      const totalTime = Date.now() - startTime;
      this._updateMetrics(totalTime, false);

      console.error('ML Pipeline error:', error.message);
      return {
        success: false,
        error: error.message,
        pipeline: {
          failed_at: new Date().toISOString(),
          total_time_ms: totalTime
        }
      };
    }
  }

  /**
   * Batch process multiple errors
   * @param {Array<Object>} errors - Array of error objects
   * @param {Object} options - Processing options
   * @returns {Promise<Array>} Array of results
   */
  async batchProcess(errors, options = {}) {
    const {
      parallel = true,
      maxConcurrency = 10
    } = options;

    try {
      if (parallel) {
        // Process in chunks to avoid overwhelming services
        const results = [];
        for (let i = 0; i < errors.length; i += maxConcurrency) {
          const chunk = errors.slice(i, i + maxConcurrency);
          const chunkResults = await Promise.all(
            chunk.map(error => this.processError(error, options))
          );
          results.push(...chunkResults);
        }
        return results;
      } else {
        // Process sequentially
        const results = [];
        for (const error of errors) {
          const result = await this.processError(error, options);
          results.push(result);
        }
        return results;
      }
    } catch (error) {
      console.error('Batch processing error:', error.message);
      return [];
    }
  }

  /**
   * Train embedding corpus from existing errors
   * @param {Object} knex - Database connection
   * @param {number} limit - Max errors to train on
   * @returns {Promise<Object>} Training result
   */
  async trainEmbeddingCorpus(knex, limit = 1000) {
    try {
      // Fetch error patterns
      const patterns = await knex('error_patterns')
        .select('error_type', 'pattern_name')
        .whereNotNull('pattern_name')
        .limit(limit);

      // Create training corpus
      const documents = patterns.map(p =>
        `${p.error_type} ${p.pattern_name}`
      );

      // Train TF-IDF model
      const stats = this.embeddingService.trainCorpus(documents);

      return {
        success: true,
        ...stats,
        trained_at: new Date().toISOString()
      };
    } catch (error) {
      console.error('Corpus training error:', error.message);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Sync database patterns to Qdrant
   * @param {Object} knex - Database connection
   * @param {Object} options - Sync options
   * @returns {Promise<Object>} Sync result
   */
  async syncToQdrant(knex, options = {}) {
    try {
      const syncResult = await this.qdrantService.syncFromDatabase(
        knex,
        this.embeddingService,
        options
      );

      return syncResult;
    } catch (error) {
      console.error('Qdrant sync error:', error.message);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Analyze error trends for a pattern
   * @param {Object} knex - Database connection
   * @param {number} patternId - Pattern ID
   * @param {number} days - Days of history
   * @returns {Promise<Object>} Trend analysis
   */
  async analyzeTrends(knex, patternId, days = 30) {
    try {
      // Get time series data
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);

      const timeSeries = await knex('error_occurrences')
        .select(knex.raw('DATE(created_at) as date'))
        .count('* as count')
        .where('pattern_id', patternId)
        .where('created_at', '>=', startDate)
        .groupBy(knex.raw('DATE(created_at)'))
        .orderBy('date', 'asc');

      // Predict trend
      const trend = this.patternMLService.predictTrend(
        timeSeries,
        7 // forecast 7 days
      );

      return {
        success: true,
        pattern_id: patternId,
        ...trend
      };
    } catch (error) {
      console.error('Trend analysis error:', error.message);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Detect anomalies in error occurrences
   * @param {Object} knex - Database connection
   * @param {number} patternId - Pattern ID (optional)
   * @param {number} days - Days of history
   * @returns {Promise<Object>} Anomaly detection result
   */
  async detectAnomalies(knex, patternId = null, days = 30) {
    try {
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);

      let query = knex('error_occurrences')
        .select(knex.raw('DATE(created_at) as date'))
        .count('* as count')
        .where('created_at', '>=', startDate)
        .groupBy(knex.raw('DATE(created_at)'))
        .orderBy('date', 'asc');

      if (patternId) {
        query = query.where('pattern_id', patternId);
      }

      const data = await query;
      const values = data.map(d => parseInt(d.count));

      const anomalies = this.patternMLService.detectAnomalies(values);

      // Enrich anomalies with dates
      if (anomalies.success && anomalies.anomalies) {
        anomalies.anomalies = anomalies.anomalies.map(anomaly => ({
          ...anomaly,
          date: data[anomaly.index]?.date
        }));
      }

      return {
        success: true,
        pattern_id: patternId,
        ...anomalies
      };
    } catch (error) {
      console.error('Anomaly detection error:', error.message);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Update performance metrics
   * @private
   */
  _updateMetrics(timeMs, success) {
    this.performanceMetrics.total_runs++;
    this.performanceMetrics.total_time_ms += timeMs;
    this.performanceMetrics.avg_time_ms =
      this.performanceMetrics.total_time_ms / this.performanceMetrics.total_runs;

    if (success) {
      this.performanceMetrics.successful_runs++;
    } else {
      this.performanceMetrics.failed_runs++;
    }
  }

  /**
   * Get performance metrics
   */
  getMetrics() {
    return {
      ...this.performanceMetrics,
      success_rate: this.performanceMetrics.total_runs > 0
        ? (this.performanceMetrics.successful_runs / this.performanceMetrics.total_runs).toFixed(4)
        : 0
    };
  }

  /**
   * Reset performance metrics
   */
  resetMetrics() {
    this.performanceMetrics = {
      total_runs: 0,
      total_time_ms: 0,
      avg_time_ms: 0,
      successful_runs: 0,
      failed_runs: 0
    };
  }

  /**
   * Health check for entire ML pipeline
   */
  async healthCheck() {
    const checks = {
      pipeline_enabled: this.enabled,
      qdrant: await this.qdrantService.healthCheck(),
      embedding: this.embeddingService.healthCheck(),
      pattern_ml: this.patternMLService.healthCheck(),
      auto_fix: this.autoFixService.healthCheck(),
      metrics: this.getMetrics()
    };

    const healthy = checks.qdrant.healthy &&
                     checks.embedding.healthy &&
                     checks.pattern_ml.healthy &&
                     checks.auto_fix.healthy;

    return {
      healthy: healthy,
      ...checks
    };
  }

  /**
   * Get pipeline statistics
   */
  async getStats() {
    return {
      enabled: this.enabled,
      services: {
        qdrant: await this.qdrantService.getStats(),
        embedding: this.embeddingService.getStats(),
        pattern_ml: this.patternMLService.getStats(),
        auto_fix: this.autoFixService.getStats()
      },
      performance: this.getMetrics()
    };
  }
}

module.exports = MLPipeline;
