/**
 * Qdrant Vector Database Service
 *
 * Manages vector storage and similarity search using Qdrant.
 * Handles error pattern embeddings for fast similarity matching.
 *
 * Features:
 * - Vector insertion and deletion
 * - Cosine similarity search
 * - Batch operations
 * - Database sync
 * - Collection management
 *
 * Performance:
 * - Search: < 100ms for 10k vectors
 * - Insert: < 50ms per vector
 * - Batch insert: < 500ms for 100 vectors
 *
 * Created: 2025-11-16 (Phase 4 - ML Features)
 */

const axios = require('axios');

class QdrantService {
  constructor() {
    this.baseUrl = process.env.QDRANT_URL || 'http://localhost:6333';
    this.apiKey = process.env.QDRANT_API_KEY || 'change_me_in_production';
    this.collectionName = 'error_patterns';
    this.vectorSize = parseInt(process.env.QDRANT_VECTOR_SIZE) || 1536;
    this.timeout = parseInt(process.env.QDRANT_TIMEOUT_MS) || 5000;

    this.client = axios.create({
      baseURL: this.baseUrl,
      timeout: this.timeout,
      headers: {
        'api-key': this.apiKey,
        'Content-Type': 'application/json'
      }
    });
  }

  /**
   * Test connection to Qdrant
   * @returns {Promise<boolean>} True if connected
   */
  async connect() {
    try {
      const response = await this.client.get('/');
      return response.status === 200 && response.data.status === 'ok';
    } catch (error) {
      console.error('Qdrant connection failed:', error.message);
      return false;
    }
  }

  /**
   * Check if collection exists
   * @returns {Promise<boolean>} True if collection exists
   */
  async collectionExists() {
    try {
      const response = await this.client.get(`/collections/${this.collectionName}`);
      return response.status === 200;
    } catch (error) {
      return false;
    }
  }

  /**
   * Create error_patterns collection
   * @returns {Promise<Object>} Creation result
   */
  async createCollection() {
    try {
      const response = await this.client.put(`/collections/${this.collectionName}`, {
        vectors: {
          size: this.vectorSize,
          distance: 'Cosine'
        },
        optimizers_config: {
          indexing_threshold: 10000
        },
        hnsw_config: {
          m: 16,
          ef_construct: 100
        }
      });

      return {
        success: true,
        collection: this.collectionName,
        ...response.data
      };
    } catch (error) {
      if (error.response?.status === 409) {
        // Collection already exists
        return {
          success: true,
          collection: this.collectionName,
          message: 'Collection already exists'
        };
      }
      throw error;
    }
  }

  /**
   * Get collection info
   * @returns {Promise<Object>} Collection statistics
   */
  async getCollectionInfo() {
    try {
      const response = await this.client.get(`/collections/${this.collectionName}`);
      return {
        success: true,
        ...response.data.result
      };
    } catch (error) {
      console.error('Error getting collection info:', error.message);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Add vector to collection
   * @param {number} errorId - Error occurrence ID
   * @param {Array<number>} vector - 1536-dim embedding vector
   * @param {Object} payload - Metadata (error_type, pattern_id, etc.)
   * @returns {Promise<Object>} Insert result
   */
  async addVector(errorId, vector, payload = {}) {
    try {
      // Validate vector
      if (!Array.isArray(vector) || vector.length !== this.vectorSize) {
        throw new Error(`Vector must be array of ${this.vectorSize} numbers`);
      }

      // Validate all values are numbers
      if (!vector.every(v => typeof v === 'number' && !isNaN(v))) {
        throw new Error('Vector must contain only valid numbers');
      }

      const response = await this.client.put(`/collections/${this.collectionName}/points`, {
        points: [
          {
            id: errorId,
            vector: vector,
            payload: {
              error_id: errorId,
              ...payload,
              inserted_at: new Date().toISOString()
            }
          }
        ]
      });

      return {
        success: true,
        error_id: errorId,
        operation_id: response.data.result?.operation_id,
        status: response.data.status
      };
    } catch (error) {
      console.error('Error adding vector:', error.message);
      return {
        success: false,
        error_id: errorId,
        error: error.message
      };
    }
  }

  /**
   * Add multiple vectors in batch
   * @param {Array<Object>} vectors - Array of {errorId, vector, payload}
   * @returns {Promise<Object>} Batch insert result
   */
  async addVectorsBatch(vectors) {
    try {
      const maxBatchSize = parseInt(process.env.QDRANT_MAX_BATCH_SIZE) || 1000;

      if (vectors.length > maxBatchSize) {
        // Process in chunks
        const results = [];
        for (let i = 0; i < vectors.length; i += maxBatchSize) {
          const chunk = vectors.slice(i, i + maxBatchSize);
          const result = await this._insertBatch(chunk);
          results.push(result);
        }

        return {
          success: true,
          total: vectors.length,
          batches: results.length,
          results: results
        };
      } else {
        const result = await this._insertBatch(vectors);
        return {
          success: true,
          total: vectors.length,
          batches: 1,
          ...result
        };
      }
    } catch (error) {
      console.error('Batch insert error:', error.message);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Internal method to insert a batch of vectors
   * @private
   */
  async _insertBatch(vectors) {
    const points = vectors.map(({ errorId, vector, payload }) => ({
      id: errorId,
      vector: vector,
      payload: {
        error_id: errorId,
        ...payload,
        inserted_at: new Date().toISOString()
      }
    }));

    const response = await this.client.put(`/collections/${this.collectionName}/points`, {
      points: points
    });

    return {
      operation_id: response.data.result?.operation_id,
      status: response.data.status
    };
  }

  /**
   * Search for similar vectors
   * @param {Array<number>} vector - Query vector (1536-dim)
   * @param {number} limit - Max results (default: 10)
   * @param {number} threshold - Min similarity score 0-1 (default: 0.85)
   * @param {Object} filter - Optional payload filter
   * @returns {Promise<Array>} Similar vectors with scores
   */
  async search(vector, limit = 10, threshold = 0.85, filter = null) {
    try {
      // Validate vector
      if (!Array.isArray(vector) || vector.length !== this.vectorSize) {
        throw new Error(`Query vector must be array of ${this.vectorSize} numbers`);
      }

      const searchParams = {
        vector: vector,
        limit: limit,
        with_payload: true,
        with_vector: false,
        score_threshold: threshold
      };

      if (filter) {
        searchParams.filter = filter;
      }

      const response = await this.client.post(
        `/collections/${this.collectionName}/points/search`,
        searchParams
      );

      return response.data.result.map(hit => ({
        error_id: hit.id,
        similarity_score: hit.score,
        payload: hit.payload
      }));
    } catch (error) {
      console.error('Vector search error:', error.message);
      return [];
    }
  }

  /**
   * Search with custom scoring
   * @param {Array<number>} vector - Query vector
   * @param {Object} options - Search options
   * @returns {Promise<Array>} Search results
   */
  async searchWithOptions(vector, options = {}) {
    const {
      limit = 10,
      threshold = 0.85,
      filter = null,
      withVectors = false,
      exactSearch = false
    } = options;

    try {
      const searchParams = {
        vector: vector,
        limit: limit,
        with_payload: true,
        with_vector: withVectors,
        score_threshold: threshold
      };

      if (filter) {
        searchParams.filter = filter;
      }

      if (exactSearch) {
        searchParams.exact = true;
      }

      const response = await this.client.post(
        `/collections/${this.collectionName}/points/search`,
        searchParams
      );

      return {
        success: true,
        results: response.data.result.map(hit => ({
          error_id: hit.id,
          similarity_score: hit.score,
          payload: hit.payload,
          vector: hit.vector || null
        })),
        total: response.data.result.length
      };
    } catch (error) {
      console.error('Advanced search error:', error.message);
      return {
        success: false,
        error: error.message,
        results: [],
        total: 0
      };
    }
  }

  /**
   * Get vector by ID
   * @param {number} errorId - Error ID
   * @returns {Promise<Object|null>} Vector data or null
   */
  async getVector(errorId) {
    try {
      const response = await this.client.get(
        `/collections/${this.collectionName}/points/${errorId}`
      );

      if (response.data.result) {
        return {
          error_id: response.data.result.id,
          vector: response.data.result.vector,
          payload: response.data.result.payload
        };
      }
      return null;
    } catch (error) {
      if (error.response?.status === 404) {
        return null;
      }
      console.error('Error getting vector:', error.message);
      return null;
    }
  }

  /**
   * Delete vector by ID
   * @param {number} errorId - Error ID to delete
   * @returns {Promise<Object>} Deletion result
   */
  async deleteVector(errorId) {
    try {
      const response = await this.client.post(
        `/collections/${this.collectionName}/points/delete`,
        {
          points: [errorId]
        }
      );

      return {
        success: true,
        error_id: errorId,
        operation_id: response.data.result?.operation_id,
        status: response.data.status
      };
    } catch (error) {
      console.error('Error deleting vector:', error.message);
      return {
        success: false,
        error_id: errorId,
        error: error.message
      };
    }
  }

  /**
   * Delete multiple vectors
   * @param {Array<number>} errorIds - Array of error IDs
   * @returns {Promise<Object>} Deletion result
   */
  async deleteVectorsBatch(errorIds) {
    try {
      const response = await this.client.post(
        `/collections/${this.collectionName}/points/delete`,
        {
          points: errorIds
        }
      );

      return {
        success: true,
        deleted_count: errorIds.length,
        operation_id: response.data.result?.operation_id,
        status: response.data.status
      };
    } catch (error) {
      console.error('Batch delete error:', error.message);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Sync vectors from PostgreSQL to Qdrant
   * @param {Object} knex - Knex database instance
   * @param {Object} embeddingService - Embedding generation service
   * @param {Object} options - Sync options
   * @returns {Promise<Object>} Sync result
   */
  async syncFromDatabase(knex, embeddingService, options = {}) {
    const {
      limit = 1000,
      offset = 0,
      onlyMissing = true
    } = options;

    try {
      // Get error patterns from database
      let query = knex('error_patterns')
        .select('id', 'error_type', 'pattern_hash', 'pattern_name', 'category_id', 'occurrence_count')
        .whereNotNull('pattern_name')
        .limit(limit)
        .offset(offset);

      const patterns = await query;

      let synced = 0;
      let skipped = 0;
      let errors = 0;

      for (const pattern of patterns) {
        // Check if vector already exists in Qdrant
        if (onlyMissing) {
          const existing = await this.getVector(pattern.id);
          if (existing) {
            skipped++;
            continue;
          }
        }

        // Generate embedding for pattern
        const embedding = await embeddingService.generateEmbedding(
          `${pattern.error_type} ${pattern.pattern_name}`
        );

        if (!embedding || !embedding.vector) {
          errors++;
          continue;
        }

        // Insert into Qdrant
        const result = await this.addVector(pattern.id, embedding.vector, {
          error_type: pattern.error_type,
          pattern_hash: pattern.pattern_hash,
          pattern_name: pattern.pattern_name,
          category_id: pattern.category_id,
          occurrence_count: pattern.occurrence_count
        });

        if (result.success) {
          synced++;
        } else {
          errors++;
        }
      }

      return {
        success: true,
        total_patterns: patterns.length,
        synced: synced,
        skipped: skipped,
        errors: errors
      };
    } catch (error) {
      console.error('Database sync error:', error.message);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Count vectors in collection
   * @returns {Promise<number>} Vector count
   */
  async count() {
    try {
      const info = await this.getCollectionInfo();
      return info.points_count || 0;
    } catch (error) {
      console.error('Error counting vectors:', error.message);
      return 0;
    }
  }

  /**
   * Clear all vectors from collection
   * WARNING: This deletes all data!
   * @returns {Promise<Object>} Clear result
   */
  async clearCollection() {
    try {
      const response = await this.client.delete(`/collections/${this.collectionName}`);
      await this.createCollection();

      return {
        success: true,
        message: 'Collection cleared and recreated'
      };
    } catch (error) {
      console.error('Error clearing collection:', error.message);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Get collection statistics
   * @returns {Promise<Object>} Statistics
   */
  async getStats() {
    try {
      const info = await this.getCollectionInfo();

      return {
        collection_name: this.collectionName,
        status: info.status,
        vectors_count: info.points_count || 0,
        indexed_vectors: info.indexed_vectors_count || 0,
        segments_count: info.segments_count || 0,
        optimizer_status: info.optimizer_status,
        vector_size: this.vectorSize,
        distance_metric: 'Cosine'
      };
    } catch (error) {
      console.error('Error getting stats:', error.message);
      return {
        collection_name: this.collectionName,
        error: error.message
      };
    }
  }

  /**
   * Health check for Qdrant service
   * @returns {Promise<Object>} Health status
   */
  async healthCheck() {
    try {
      const connected = await this.connect();
      if (!connected) {
        return {
          healthy: false,
          error: 'Cannot connect to Qdrant'
        };
      }

      const exists = await this.collectionExists();
      if (!exists) {
        return {
          healthy: false,
          error: 'Collection does not exist'
        };
      }

      const stats = await this.getStats();

      return {
        healthy: true,
        connected: true,
        collection_exists: true,
        ...stats
      };
    } catch (error) {
      return {
        healthy: false,
        error: error.message
      };
    }
  }
}

module.exports = QdrantService;
