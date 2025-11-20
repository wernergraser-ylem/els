/**
 * Qdrant Vector Database Service
 * Phase 2A: Self-hosted VectorDB for VIA
 */
const axios = require('axios');

const QDRANT_URL = process.env.QDRANT_URL || 'http://localhost:6333';
const TIMEOUT = parseInt(process.env.QDRANT_TIMEOUT_MS || '5000');

const client = axios.create({
  baseURL: QDRANT_URL,
  timeout: TIMEOUT
});

/**
 * Initialize Qdrant connection and verify health
 */
async function initQdrant() {
  try {
    const response = await client.get('/health');
    console.log('[Qdrant] Connected successfully:', response.data?.version || 'unknown');
    return { status: 'ok', version: response.data?.version };
  } catch (error) {
    console.error('[Qdrant] Connection failed:', error.message);
    throw new Error(`Failed to connect to Qdrant: ${error.message}`);
  }
}

/**
 * Upsert vectors into a collection with tenant isolation
 * @param {string} collection - Collection name
 * @param {Array} vectors - Array of {id, values, metadata} objects
 * @returns {Object} Result with upserted count and errors
 */
async function upsertVectors(collection, vectors) {
  if (!collection || !Array.isArray(vectors) || vectors.length === 0) {
    throw new Error('Invalid collection or vectors');
  }

  // Validate tenant_id presence for multi-tenant isolation
  const validVectors = vectors.filter(v => {
    if (!v.metadata?.tenant_id) {
      console.warn('[Qdrant] Vector missing tenant_id:', v.id);
      return false;
    }
    return true;
  });

  if (validVectors.length === 0) {
    throw new Error('No valid vectors (all missing tenant_id)');
  }

  try {
    const response = await client.put(
      `/collections/${collection}/points?wait=true`,
      {
        points: validVectors.map(v => ({
          id: v.id,
          vector: v.values,
          payload: v.metadata
        }))
      }
    );

    console.log(`[Qdrant] Upserted ${validVectors.length} vectors to ${collection}`);
    return {
      upserted: validVectors.length,
      errors: vectors.length - validVectors.length,
      status: response.data?.status || 'ok'
    };
  } catch (error) {
    console.error('[Qdrant] Upsert failed:', error.message);
    throw error;
  }
}

/**
 * Search vectors with tenant isolation
 * @param {string} collection - Collection name
 * @param {string} tenantId - Tenant ID for isolation
 * @param {Array} queryVector - Query embedding vector
 * @param {number} topK - Number of results to return
 * @returns {Array} Search results
 */
async function searchVectors(collection, tenantId, queryVector, topK = 5) {
  if (!collection || !tenantId || !Array.isArray(queryVector)) {
    throw new Error('Invalid parameters');
  }

  try {
    const response = await client.post(
      `/collections/${collection}/points/search`,
      {
        vector: queryVector,
        limit: topK,
        filter: {
          must: [
            {
              key: 'tenant_id',
              match: { value: tenantId }
            }
          ]
        },
        with_payload: true,
        with_vector: false
      }
    );

    const results = response.data?.result || [];
    console.log(`[Qdrant] Search returned ${results.length} results for tenant ${tenantId}`);
    return results;
  } catch (error) {
    console.error('[Qdrant] Search failed:', error.message);
    throw error;
  }
}

/**
 * Create a new collection
 * @param {string} collection - Collection name
 * @param {number} vectorSize - Dimension of vectors (default 1536 for OpenAI embeddings)
 */
async function createCollection(collection, vectorSize = 1536) {
  try {
    const response = await client.put(`/collections/${collection}`, {
      vectors: {
        size: vectorSize,
        distance: 'Cosine'
      }
    });
    console.log(`[Qdrant] Collection ${collection} created`);
    return response.data;
  } catch (error) {
    if (error.response?.status === 409) {
      console.log(`[Qdrant] Collection ${collection} already exists`);
      return { status: 'exists' };
    }
    console.error('[Qdrant] Collection creation failed:', error.message);
    throw error;
  }
}

/**
 * Delete vectors by filter (e.g., by tenant_id)
 * @param {string} collection - Collection name
 * @param {Object} filter - Filter object
 */
async function deleteVectors(collection, filter) {
  try {
    const response = await client.post(
      `/collections/${collection}/points/delete`,
      { filter }
    );
    console.log(`[Qdrant] Deleted vectors from ${collection}`);
    return response.data;
  } catch (error) {
    console.error('[Qdrant] Delete failed:', error.message);
    throw error;
  }
}

/**
 * Health check
 */
async function healthCheck() {
  try {
    const response = await client.get('/health');
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      version: response.data?.version
    };
  } catch (error) {
    return {
      status: 'error',
      error: error.message,
      timestamp: new Date().toISOString()
    };
  }
}

module.exports = {
  initQdrant,
  upsertVectors,
  searchVectors,
  createCollection,
  deleteVectors,
  healthCheck
};
