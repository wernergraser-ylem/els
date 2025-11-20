/**
 * Vector API Routes
 * Phase 2A: Qdrant Vector Database Integration
 */
const express = require('express');
const {
  upsertVectors,
  searchVectors,
  createCollection,
  deleteVectors,
  healthCheck
} = require('../services/qdrant.service');

const router = express.Router();

/**
 * GET /api/vectors/health
 * Health check endpoint for Qdrant
 */
router.get('/health', async (req, res) => {
  try {
    const health = await healthCheck();
    res.status(health.status === 'ok' ? 200 : 503).json(health);
  } catch (error) {
    res.status(500).json({
      status: 'error',
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

/**
 * POST /api/vectors/collections/:collection
 * Create a new collection
 */
router.post('/collections/:collection', async (req, res) => {
  try {
    const { collection } = req.params;
    const { vector_size = 1536 } = req.body;

    // Require authentication (assumes auth middleware sets req.user)
    if (!req.user?.tenant_id) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const result = await createCollection(collection, vector_size);
    res.json({
      success: true,
      collection,
      result
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/vectors/upsert
 * Upsert vectors into a collection with tenant isolation
 */
router.post('/upsert', async (req, res) => {
  try {
    const { collection, vectors } = req.body;
    const tenantId = req.user?.tenant_id;

    // Validation
    if (!collection || !Array.isArray(vectors)) {
      return res.status(400).json({
        error: 'Invalid request: collection and vectors array required'
      });
    }

    if (!tenantId) {
      return res.status(403).json({
        error: 'tenant_id required - authentication missing or invalid'
      });
    }

    // Force tenant_id into all vector metadata for security
    const validatedVectors = vectors.map(v => ({
      ...v,
      metadata: {
        ...v.metadata,
        tenant_id: tenantId
      }
    }));

    const result = await upsertVectors(collection, validatedVectors);
    res.json({
      success: true,
      collection,
      ...result
    });
  } catch (error) {
    res.status(500).json({
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

/**
 * POST /api/vectors/search
 * Search vectors with tenant isolation
 */
router.post('/search', async (req, res) => {
  try {
    const { collection, query_vector, top_k = 5 } = req.body;
    const tenantId = req.user?.tenant_id;

    // Validation
    if (!collection || !Array.isArray(query_vector)) {
      return res.status(400).json({
        error: 'Invalid request: collection and query_vector required'
      });
    }

    if (!tenantId) {
      return res.status(403).json({
        error: 'tenant_id required - authentication missing or invalid'
      });
    }

    const results = await searchVectors(collection, tenantId, query_vector, top_k);
    res.json({
      success: true,
      collection,
      results,
      count: results.length,
      tenant_id: tenantId
    });
  } catch (error) {
    res.status(500).json({
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

/**
 * DELETE /api/vectors/:collection
 * Delete vectors by tenant (admin endpoint)
 */
router.delete('/:collection', async (req, res) => {
  try {
    const { collection } = req.params;
    const tenantId = req.user?.tenant_id;

    if (!tenantId) {
      return res.status(403).json({ error: 'tenant_id required' });
    }

    // Optional: Add admin role check here
    // if (req.user?.role !== 'admin') {
    //   return res.status(403).json({ error: 'Admin access required' });
    // }

    const filter = {
      must: [
        {
          key: 'tenant_id',
          match: { value: tenantId }
        }
      ]
    };

    const result = await deleteVectors(collection, filter);
    res.json({
      success: true,
      collection,
      tenant_id: tenantId,
      result
    });
  } catch (error) {
    res.status(500).json({
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

module.exports = router;
