/**
 * Pattern ML Service
 *
 * Machine Learning features for error pattern analysis:
 * - Severity prediction
 * - Error clustering
 * - Trend prediction
 * - Anomaly detection
 *
 * Strategy (Phase 4): Rule-based + Statistical
 * - Severity: Keyword matching + occurrence thresholds
 * - Clustering: K-means on embeddings
 * - Trends: Time-series analysis
 * - Anomalies: Z-score detection
 *
 * Future (Phase 5): Advanced ML Models
 * - Neural networks for severity
 * - DBSCAN for clustering
 * - ARIMA for trend prediction
 * - Isolation Forest for anomalies
 *
 * Performance:
 * - Severity prediction: < 10ms
 * - Clustering (1000 patterns): < 500ms
 * - Trend calculation: < 100ms
 * - Anomaly detection: < 50ms
 *
 * Created: 2025-11-16 (Phase 4 - ML Features)
 */

class PatternMLService {
  constructor() {
    // Severity prediction keywords
    this.severityKeywords = {
      CRITICAL: [
        'fatal', 'crash', 'data_loss', 'corruption', 'security_breach',
        'unauthorized', 'injection', 'exploit', 'breach', 'critical'
      ],
      HIGH: [
        'error', 'failure', 'exception', 'broken', 'unavailable',
        'timeout', 'refused', 'denied', 'failed', 'cannot'
      ],
      MEDIUM: [
        'warning', 'warn', 'invalid', 'missing', 'unexpected',
        'deprecated', 'retry', 'slow', 'degraded'
      ],
      LOW: [
        'info', 'notice', 'debug', 'trace', 'verbose'
      ]
    };

    // Occurrence thresholds for severity
    this.occurrenceThresholds = {
      CRITICAL: 100,
      HIGH: 50,
      MEDIUM: 10,
      LOW: 0
    };

    // Trend thresholds
    this.trendThresholds = {
      significant_increase: 0.5, // 50% increase
      significant_decrease: -0.3, // 30% decrease
      spike_multiplier: 3 // 3x average
    };
  }

  /**
   * Predict error severity
   * @param {string} errorType - Error type
   * @param {string} message - Error message
   * @param {number} occurrenceCount - Times occurred
   * @param {Object} context - Additional context
   * @returns {Object} Severity prediction
   */
  predictSeverity(errorType, message, occurrenceCount = 0, context = {}) {
    try {
      const text = `${errorType} ${message}`.toLowerCase();

      // Check keywords for each severity level
      const scores = {
        CRITICAL: 0,
        HIGH: 0,
        MEDIUM: 0,
        LOW: 0
      };

      // Score based on keywords
      Object.keys(this.severityKeywords).forEach(level => {
        const keywords = this.severityKeywords[level];
        keywords.forEach(keyword => {
          if (text.includes(keyword)) {
            scores[level]++;
          }
        });
      });

      // Boost score based on occurrence count
      if (occurrenceCount >= this.occurrenceThresholds.CRITICAL) {
        scores.CRITICAL += 2;
      } else if (occurrenceCount >= this.occurrenceThresholds.HIGH) {
        scores.HIGH += 2;
      } else if (occurrenceCount >= this.occurrenceThresholds.MEDIUM) {
        scores.MEDIUM += 1;
      }

      // Find highest scoring severity
      let maxScore = 0;
      let predictedSeverity = 'LOW';

      ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].forEach(level => {
        if (scores[level] > maxScore) {
          maxScore = scores[level];
          predictedSeverity = level;
        }
      });

      // Calculate confidence (0-1)
      const totalScore = Object.values(scores).reduce((a, b) => a + b, 0);
      const confidence = totalScore > 0 ? maxScore / totalScore : 0.5;

      return {
        success: true,
        severity: predictedSeverity,
        confidence: parseFloat(confidence.toFixed(4)),
        scores: scores,
        factors: {
          keyword_matches: maxScore,
          occurrence_count: occurrenceCount,
          occurrence_threshold: this.occurrenceThresholds[predictedSeverity]
        }
      };
    } catch (error) {
      console.error('Severity prediction error:', error.message);
      return {
        success: false,
        severity: 'MEDIUM',
        confidence: 0.5,
        error: error.message
      };
    }
  }

  /**
   * Cluster error patterns using K-means
   * @param {Array<Object>} patterns - Array of {id, embedding, metadata}
   * @param {number} k - Number of clusters (default: 10)
   * @param {number} maxIterations - Max K-means iterations
   * @returns {Object} Clustering result
   */
  clusterPatterns(patterns, k = 10, maxIterations = 50) {
    try {
      if (patterns.length < k) {
        k = Math.max(1, Math.floor(patterns.length / 2));
      }

      // Initialize centroids randomly
      const centroids = this._initializeCentroids(patterns, k);

      let assignments = new Array(patterns.length).fill(0);
      let iterations = 0;
      let changed = true;

      // K-means iterations
      while (changed && iterations < maxIterations) {
        changed = false;

        // Assign each pattern to nearest centroid
        patterns.forEach((pattern, idx) => {
          const nearest = this._findNearestCentroid(pattern.embedding, centroids);
          if (assignments[idx] !== nearest) {
            assignments[idx] = nearest;
            changed = true;
          }
        });

        // Update centroids
        this._updateCentroids(patterns, assignments, centroids, k);

        iterations++;
      }

      // Build cluster results
      const clusters = Array.from({ length: k }, () => []);
      patterns.forEach((pattern, idx) => {
        clusters[assignments[idx]].push({
          id: pattern.id,
          ...pattern.metadata
        });
      });

      // Calculate cluster statistics
      const clusterStats = clusters.map((cluster, idx) => ({
        cluster_id: idx,
        size: cluster.length,
        patterns: cluster,
        centroid: centroids[idx]
      }));

      return {
        success: true,
        num_clusters: k,
        iterations: iterations,
        clusters: clusterStats,
        assignments: assignments
      };
    } catch (error) {
      console.error('Clustering error:', error.message);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Initialize K-means centroids
   * @private
   */
  _initializeCentroids(patterns, k) {
    // Use K-means++ initialization for better results
    const centroids = [];

    // Pick first centroid randomly
    const firstIdx = Math.floor(Math.random() * patterns.length);
    centroids.push([...patterns[firstIdx].embedding]);

    // Pick remaining centroids based on distance from existing ones
    while (centroids.length < k) {
      const distances = patterns.map(pattern => {
        const minDist = Math.min(...centroids.map(centroid =>
          this._euclideanDistance(pattern.embedding, centroid)
        ));
        return minDist;
      });

      // Weighted random selection (prefer farther points)
      const totalDist = distances.reduce((a, b) => a + b, 0);
      let random = Math.random() * totalDist;
      let nextIdx = 0;

      for (let i = 0; i < distances.length; i++) {
        random -= distances[i];
        if (random <= 0) {
          nextIdx = i;
          break;
        }
      }

      centroids.push([...patterns[nextIdx].embedding]);
    }

    return centroids;
  }

  /**
   * Find nearest centroid for a point
   * @private
   */
  _findNearestCentroid(point, centroids) {
    let nearest = 0;
    let minDist = Infinity;

    centroids.forEach((centroid, idx) => {
      const dist = this._euclideanDistance(point, centroid);
      if (dist < minDist) {
        minDist = dist;
        nearest = idx;
      }
    });

    return nearest;
  }

  /**
   * Update centroids based on current assignments
   * @private
   */
  _updateCentroids(patterns, assignments, centroids, k) {
    // Reset centroids
    for (let i = 0; i < k; i++) {
      centroids[i] = new Array(centroids[i].length).fill(0);
    }

    // Sum all points in each cluster
    const counts = new Array(k).fill(0);
    patterns.forEach((pattern, idx) => {
      const cluster = assignments[idx];
      counts[cluster]++;

      pattern.embedding.forEach((val, dim) => {
        centroids[cluster][dim] += val;
      });
    });

    // Average to get new centroids
    for (let i = 0; i < k; i++) {
      if (counts[i] > 0) {
        centroids[i] = centroids[i].map(val => val / counts[i]);
      }
    }
  }

  /**
   * Calculate Euclidean distance between two vectors
   * @private
   */
  _euclideanDistance(vec1, vec2) {
    let sum = 0;
    for (let i = 0; i < vec1.length; i++) {
      const diff = vec1[i] - vec2[i];
      sum += diff * diff;
    }
    return Math.sqrt(sum);
  }

  /**
   * Predict error trend
   * @param {Array<Object>} timeSeries - Array of {date, count}
   * @param {number} forecastDays - Days to forecast
   * @returns {Object} Trend prediction
   */
  predictTrend(timeSeries, forecastDays = 7) {
    try {
      if (timeSeries.length < 2) {
        return {
          success: false,
          error: 'Insufficient data for trend analysis'
        };
      }

      // Calculate basic statistics
      const counts = timeSeries.map(point => point.count);
      const avgCount = counts.reduce((a, b) => a + b, 0) / counts.length;

      // Calculate linear regression
      const regression = this._linearRegression(timeSeries);

      // Determine trend direction
      let trendDirection = 'stable';
      const changeRate = regression.slope / avgCount;

      if (changeRate > this.trendThresholds.significant_increase) {
        trendDirection = 'increasing';
      } else if (changeRate < this.trendThresholds.significant_decrease) {
        trendDirection = 'decreasing';
      }

      // Forecast future values
      const lastDate = new Date(timeSeries[timeSeries.length - 1].date);
      const forecast = [];

      for (let i = 1; i <= forecastDays; i++) {
        const futureDate = new Date(lastDate);
        futureDate.setDate(futureDate.getDate() + i);

        const predictedCount = Math.max(0, Math.round(
          regression.slope * (timeSeries.length + i) + regression.intercept
        ));

        forecast.push({
          date: futureDate.toISOString().split('T')[0],
          predicted_count: predictedCount
        });
      }

      return {
        success: true,
        trend_direction: trendDirection,
        change_rate: parseFloat(changeRate.toFixed(4)),
        current_average: Math.round(avgCount),
        regression: {
          slope: parseFloat(regression.slope.toFixed(4)),
          intercept: parseFloat(regression.intercept.toFixed(4)),
          r_squared: parseFloat(regression.rSquared.toFixed(4))
        },
        forecast: forecast
      };
    } catch (error) {
      console.error('Trend prediction error:', error.message);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Linear regression calculation
   * @private
   */
  _linearRegression(data) {
    const n = data.length;
    let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;

    data.forEach((point, idx) => {
      const x = idx;
      const y = point.count;

      sumX += x;
      sumY += y;
      sumXY += x * y;
      sumXX += x * x;
    });

    const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
    const intercept = (sumY - slope * sumX) / n;

    // Calculate R-squared
    const yMean = sumY / n;
    let ssTotal = 0, ssResidual = 0;

    data.forEach((point, idx) => {
      const predicted = slope * idx + intercept;
      ssTotal += Math.pow(point.count - yMean, 2);
      ssResidual += Math.pow(point.count - predicted, 2);
    });

    const rSquared = 1 - (ssResidual / ssTotal);

    return {
      slope: slope,
      intercept: intercept,
      rSquared: isNaN(rSquared) ? 0 : rSquared
    };
  }

  /**
   * Detect anomalies in error occurrences
   * @param {Array<number>} values - Time series values
   * @param {number} threshold - Z-score threshold (default: 3)
   * @returns {Object} Anomaly detection result
   */
  detectAnomalies(values, threshold = 3) {
    try {
      if (values.length < 3) {
        return {
          success: false,
          error: 'Insufficient data for anomaly detection'
        };
      }

      // Calculate mean and standard deviation
      const mean = values.reduce((a, b) => a + b, 0) / values.length;
      const variance = values.reduce((sum, val) =>
        sum + Math.pow(val - mean, 2), 0
      ) / values.length;
      const stdDev = Math.sqrt(variance);

      // Calculate Z-scores
      const zScores = values.map(val => {
        if (stdDev === 0) return 0;
        return (val - mean) / stdDev;
      });

      // Identify anomalies
      const anomalies = [];
      zScores.forEach((zScore, idx) => {
        if (Math.abs(zScore) > threshold) {
          anomalies.push({
            index: idx,
            value: values[idx],
            z_score: parseFloat(zScore.toFixed(4)),
            deviation: values[idx] - mean,
            severity: Math.abs(zScore) > 5 ? 'high' : 'medium'
          });
        }
      });

      // Check for spikes (current value >> recent average)
      if (values.length >= 5) {
        const recentAvg = values.slice(-5, -1).reduce((a, b) => a + b, 0) / 4;
        const current = values[values.length - 1];

        if (current > recentAvg * this.trendThresholds.spike_multiplier) {
          anomalies.push({
            index: values.length - 1,
            value: current,
            type: 'spike',
            multiplier: current / recentAvg,
            severity: 'high'
          });
        }
      }

      return {
        success: true,
        has_anomalies: anomalies.length > 0,
        anomaly_count: anomalies.length,
        anomalies: anomalies,
        statistics: {
          mean: parseFloat(mean.toFixed(2)),
          std_dev: parseFloat(stdDev.toFixed(2)),
          min: Math.min(...values),
          max: Math.max(...values)
        }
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
   * Calculate pattern similarity score
   * @param {Object} pattern1 - First pattern
   * @param {Object} pattern2 - Second pattern
   * @returns {number} Similarity score (0-1)
   */
  calculatePatternSimilarity(pattern1, pattern2) {
    let score = 0;
    let factors = 0;

    // Same error type
    if (pattern1.error_type === pattern2.error_type) {
      score += 0.3;
    }
    factors++;

    // Same category
    if (pattern1.category_id === pattern2.category_id) {
      score += 0.2;
    }
    factors++;

    // Similar occurrence count
    const occurrenceDiff = Math.abs(
      pattern1.occurrence_count - pattern2.occurrence_count
    );
    const maxOccurrence = Math.max(
      pattern1.occurrence_count, pattern2.occurrence_count
    );

    if (maxOccurrence > 0) {
      score += (1 - occurrenceDiff / maxOccurrence) * 0.3;
    }
    factors++;

    // Message similarity (simple Jaccard)
    if (pattern1.pattern_name && pattern2.pattern_name) {
      const words1 = new Set(pattern1.pattern_name.toLowerCase().split(/\s+/));
      const words2 = new Set(pattern2.pattern_name.toLowerCase().split(/\s+/));

      const intersection = new Set([...words1].filter(x => words2.has(x)));
      const union = new Set([...words1, ...words2]);

      score += (intersection.size / union.size) * 0.2;
      factors++;
    }

    return score / factors;
  }

  /**
   * Health check for ML service
   */
  healthCheck() {
    return {
      healthy: true,
      features: [
        'severity_prediction',
        'error_clustering',
        'trend_prediction',
        'anomaly_detection'
      ],
      algorithms: {
        clustering: 'k-means',
        regression: 'linear',
        anomaly: 'z-score'
      }
    };
  }

  /**
   * Get service statistics
   */
  getStats() {
    return {
      severity_levels: Object.keys(this.severityKeywords),
      severity_keywords_total: Object.values(this.severityKeywords)
        .reduce((sum, arr) => sum + arr.length, 0),
      occurrence_thresholds: this.occurrenceThresholds,
      trend_thresholds: this.trendThresholds
    };
  }
}

module.exports = PatternMLService;
