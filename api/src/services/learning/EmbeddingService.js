/**
 * Embedding Service
 *
 * Generates vector embeddings for error messages using TF-IDF.
 * Creates 1536-dimensional vectors for similarity matching.
 *
 * Strategy (Phase 4): TF-IDF
 * - Local processing (no external API)
 * - Fast generation (< 50ms per embedding)
 * - Deterministic results
 * - No API costs
 *
 * Future (Phase 5): OpenAI Embeddings
 * - Higher quality vectors
 * - API-based (requires key)
 * - Better semantic understanding
 *
 * Performance:
 * - Single embedding: < 50ms
 * - Batch (100 errors): < 2 seconds
 * - Cache hit: < 5ms
 *
 * Created: 2025-11-16 (Phase 4 - ML Features)
 */

const crypto = require('crypto');

class EmbeddingService {
  constructor() {
    this.vectorSize = 1536;
    this.cache = new Map(); // In-memory cache (could use Redis)
    this.cacheTTL = 3600 * 1000; // 1 hour
    this.model = 'tfidf'; // or 'openai' in future

    // TF-IDF corpus and vocabulary
    this.vocabulary = new Map();
    this.documentFrequency = new Map();
    this.totalDocuments = 0;

    // Common error-related stopwords to exclude
    this.stopwords = new Set([
      'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for',
      'of', 'with', 'by', 'from', 'as', 'is', 'was', 'are', 'were', 'been',
      'be', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could',
      'should', 'may', 'might', 'must', 'can', 'this', 'that', 'these', 'those'
    ]);
  }

  /**
   * Generate embedding for error message
   * @param {string} text - Error message or pattern text
   * @param {Object} options - Generation options
   * @returns {Promise<Object>} Embedding result
   */
  async generateEmbedding(text, options = {}) {
    const {
      useCache = true,
      model = this.model
    } = options;

    try {
      // Validate input
      if (!text || typeof text !== 'string') {
        throw new Error('Text must be a non-empty string');
      }

      // Check cache
      if (useCache) {
        const cached = this._getCached(text);
        if (cached) {
          return {
            success: true,
            vector: cached.vector,
            model: cached.model,
            cached: true,
            generated_at: cached.generated_at
          };
        }
      }

      // Generate embedding based on model
      let vector;
      if (model === 'tfidf') {
        vector = this._generateTFIDF(text);
      } else if (model === 'openai') {
        // Future implementation
        throw new Error('OpenAI embeddings not implemented yet');
      } else {
        throw new Error(`Unknown embedding model: ${model}`);
      }

      // Cache result
      if (useCache) {
        this._cacheEmbedding(text, vector, model);
      }

      return {
        success: true,
        vector: vector,
        model: model,
        cached: false,
        generated_at: new Date().toISOString()
      };
    } catch (error) {
      console.error('Embedding generation error:', error.message);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Generate embeddings for multiple texts
   * @param {Array<string>} texts - Array of error messages
   * @param {Object} options - Generation options
   * @returns {Promise<Array>} Array of embedding results
   */
  async batchGenerate(texts, options = {}) {
    const {
      parallel = true,
      batchSize = 100
    } = options;

    try {
      if (!Array.isArray(texts)) {
        throw new Error('Texts must be an array');
      }

      if (parallel) {
        // Generate all embeddings in parallel
        const promises = texts.map(text => this.generateEmbedding(text, options));
        return await Promise.all(promises);
      } else {
        // Generate sequentially (more memory efficient)
        const results = [];
        for (const text of texts) {
          const result = await this.generateEmbedding(text, options);
          results.push(result);
        }
        return results;
      }
    } catch (error) {
      console.error('Batch generation error:', error.message);
      return [];
    }
  }

  /**
   * Generate TF-IDF embedding
   * @private
   * @param {string} text - Input text
   * @returns {Array<number>} 1536-dim vector
   */
  _generateTFIDF(text) {
    // Tokenize and clean text
    const tokens = this._tokenize(text);

    // Calculate term frequency
    const termFreq = new Map();
    tokens.forEach(token => {
      termFreq.set(token, (termFreq.get(token) || 0) + 1);
    });

    // Normalize term frequency
    const maxFreq = Math.max(...termFreq.values());
    termFreq.forEach((freq, term) => {
      termFreq.set(term, freq / maxFreq);
    });

    // Calculate TF-IDF scores
    const tfidfScores = new Map();
    termFreq.forEach((tf, term) => {
      const df = this.documentFrequency.get(term) || 1;
      const idf = Math.log((this.totalDocuments + 1) / (df + 1));
      tfidfScores.set(term, tf * idf);
    });

    // Create dense vector
    const vector = this._createDenseVector(tfidfScores);

    // Normalize to unit length (for cosine similarity)
    return this._normalizeVector(vector);
  }

  /**
   * Tokenize text into terms
   * @private
   */
  _tokenize(text) {
    // Convert to lowercase
    let cleaned = text.toLowerCase();

    // Remove special characters but keep underscores
    cleaned = cleaned.replace(/[^a-z0-9_\s]/g, ' ');

    // Split into tokens
    const tokens = cleaned.split(/\s+/).filter(token => token.length > 0);

    // Remove stopwords and filter short tokens
    return tokens.filter(token =>
      token.length > 2 && !this.stopwords.has(token)
    );
  }

  /**
   * Create dense vector from TF-IDF scores
   * @private
   */
  _createDenseVector(tfidfScores) {
    const vector = new Array(this.vectorSize).fill(0);

    // Map each term to positions in the vector using hashing
    tfidfScores.forEach((score, term) => {
      // Use multiple hash functions to distribute terms
      for (let i = 0; i < 5; i++) {
        const hash = this._hashTerm(term, i);
        const index = hash % this.vectorSize;
        vector[index] += score / 5; // Distribute score across positions
      }
    });

    return vector;
  }

  /**
   * Hash term to index
   * @private
   */
  _hashTerm(term, seed = 0) {
    const hash = crypto.createHash('md5')
      .update(term + seed.toString())
      .digest();

    // Convert first 4 bytes to integer
    return hash.readUInt32BE(0);
  }

  /**
   * Normalize vector to unit length
   * @private
   */
  _normalizeVector(vector) {
    const magnitude = Math.sqrt(
      vector.reduce((sum, val) => sum + val * val, 0)
    );

    if (magnitude === 0) {
      // Return zero vector if magnitude is zero
      return vector;
    }

    return vector.map(val => val / magnitude);
  }

  /**
   * Train on corpus to build IDF
   * @param {Array<string>} documents - Training documents
   */
  trainCorpus(documents) {
    this.totalDocuments = documents.length;
    this.documentFrequency.clear();

    documents.forEach(doc => {
      const tokens = this._tokenize(doc);
      const uniqueTokens = new Set(tokens);

      uniqueTokens.forEach(token => {
        this.documentFrequency.set(
          token,
          (this.documentFrequency.get(token) || 0) + 1
        );
      });
    });

    // Build vocabulary
    this.vocabulary.clear();
    let vocabIndex = 0;
    this.documentFrequency.forEach((freq, term) => {
      this.vocabulary.set(term, vocabIndex++);
    });

    return {
      total_documents: this.totalDocuments,
      vocabulary_size: this.vocabulary.size,
      unique_terms: this.documentFrequency.size
    };
  }

  /**
   * Get cached embedding
   * @private
   */
  _getCached(text) {
    const key = this._getCacheKey(text);
    const cached = this.cache.get(key);

    if (!cached) {
      return null;
    }

    // Check if expired
    const age = Date.now() - cached.timestamp;
    if (age > this.cacheTTL) {
      this.cache.delete(key);
      return null;
    }

    return cached;
  }

  /**
   * Cache embedding
   * @private
   */
  _cacheEmbedding(text, vector, model) {
    const key = this._getCacheKey(text);
    this.cache.set(key, {
      vector: vector,
      model: model,
      generated_at: new Date().toISOString(),
      timestamp: Date.now()
    });
  }

  /**
   * Get cache key for text
   * @private
   */
  _getCacheKey(text) {
    return crypto.createHash('md5').update(text).digest('hex');
  }

  /**
   * Clear embedding cache
   */
  clearCache() {
    this.cache.clear();
    return {
      success: true,
      message: 'Cache cleared'
    };
  }

  /**
   * Get cache statistics
   */
  getCacheStats() {
    return {
      cache_size: this.cache.size,
      cache_ttl_ms: this.cacheTTL,
      vocabulary_size: this.vocabulary.size,
      total_documents: this.totalDocuments
    };
  }

  /**
   * Calculate cosine similarity between two vectors
   * @param {Array<number>} vec1 - First vector
   * @param {Array<number>} vec2 - Second vector
   * @returns {number} Similarity score (0-1)
   */
  cosineSimilarity(vec1, vec2) {
    if (vec1.length !== vec2.length) {
      throw new Error('Vectors must have same length');
    }

    let dotProduct = 0;
    let mag1 = 0;
    let mag2 = 0;

    for (let i = 0; i < vec1.length; i++) {
      dotProduct += vec1[i] * vec2[i];
      mag1 += vec1[i] * vec1[i];
      mag2 += vec2[i] * vec2[i];
    }

    mag1 = Math.sqrt(mag1);
    mag2 = Math.sqrt(mag2);

    if (mag1 === 0 || mag2 === 0) {
      return 0;
    }

    return dotProduct / (mag1 * mag2);
  }

  /**
   * Find most similar embeddings
   * @param {Array<number>} queryVector - Query vector
   * @param {Array<Object>} candidateVectors - Array of {id, vector, metadata}
   * @param {number} topK - Number of results
   * @returns {Array} Top K similar vectors
   */
  findSimilar(queryVector, candidateVectors, topK = 10) {
    const similarities = candidateVectors.map(candidate => ({
      ...candidate,
      similarity: this.cosineSimilarity(queryVector, candidate.vector)
    }));

    // Sort by similarity (descending)
    similarities.sort((a, b) => b.similarity - a.similarity);

    // Return top K
    return similarities.slice(0, topK);
  }

  /**
   * Health check for embedding service
   */
  healthCheck() {
    return {
      healthy: true,
      model: this.model,
      vector_size: this.vectorSize,
      cache_enabled: true,
      cache_size: this.cache.size,
      vocabulary_trained: this.vocabulary.size > 0,
      vocabulary_size: this.vocabulary.size
    };
  }

  /**
   * Get service statistics
   */
  getStats() {
    return {
      model: this.model,
      vector_size: this.vectorSize,
      cache_size: this.cache.size,
      cache_ttl_seconds: this.cacheTTL / 1000,
      vocabulary_size: this.vocabulary.size,
      total_documents: this.totalDocuments,
      stopwords_count: this.stopwords.size
    };
  }
}

module.exports = EmbeddingService;
