# Error Learning System - Migration Planning Document

**Project:** VIA - Error Learning System (ELS)
**Database:** error_audit
**Plan Date:** 2025-11-16
**Phase:** Phase 1 - Documentation & Planning
**Planning Horizon:** Phases 2-5 (Weeks 3-14, 135 hours)
**Strategy:** Non-Breaking, Incremental, Tested

---

## Table of Contents

1. [Overview](#1-overview)
2. [Migration Strategy](#2-migration-strategy)
3. [Phase 2: Database Modifications](#3-phase-2-database-modifications-weeks-3-6)
4. [Phase 3: API Updates](#4-phase-3-api-updates-weeks-7-8)
5. [Phase 4: New Features](#5-phase-4-new-features-weeks-9-12)
6. [Phase 5: Deployment](#6-phase-5-deployment-weeks-13-14)
7. [Risk Mitigation](#7-risk-mitigation)
8. [Rollback Strategy](#8-rollback-strategy)
9. [Testing Strategy](#9-testing-strategy)
10. [Timeline & Resources](#10-timeline--resources)

---

## 1. Overview

### 1.1 Current State

**Database:** error_audit
- 10 tables (6 core + 2 support + 2 system)
- 3 views (active_errors_unresolved, error_trends_weekly, checkpoint_compliance)
- 5 stored procedures
- 1 trigger (auto-update statistics)
- 18 checkpoints + 18 prevention rules

**Assessment:** 🟢 OPERATIONAL (92/100 health score)

**Strengths:**
- ✅ Robust schema design
- ✅ Multi-tenant ready
- ✅ Efficient indexing
- ✅ Working API integration
- ✅ Excellent documentation

**Gaps:**
- ⚠️ No test coverage
- ⚠️ Basic pattern detection (string matching only)
- ⚠️ No vector-based similarity search
- ⚠️ Qdrant not integrated
- ⚠️ Git integration unused
- ⚠️ No error analytics dashboard

---

### 1.2 Migration Goals

**Phase 2-5 Objectives:**

1. **Enhanced Pattern Detection** (Phase 2)
   - Add vector embeddings for similarity search
   - Integrate Qdrant vector database
   - Implement TF-IDF + cosine similarity

2. **Advanced Features** (Phase 4)
   - ML-based error prediction
   - Auto-fix code generation
   - Cross-tenant error learning
   - Real-time prevention rules

3. **Production Readiness** (Phase 5)
   - Comprehensive test suite
   - Performance optimization
   - Monitoring & alerting
   - Documentation updates

---

## 2. Migration Strategy

### 2.1 Guiding Principles

1. **Non-Breaking Changes Only**
   - Existing API endpoints continue working
   - No data loss during migrations
   - Backward compatibility maintained

2. **Incremental Rollout**
   - One phase at a time
   - Test each change thoroughly
   - Rollback plan for each migration

3. **Zero Downtime**
   - Migrations run during low-traffic hours
   - Blue-green deployment for API changes
   - Database migrations with version checks

4. **Data Integrity First**
   - All migrations tested on staging
   - Backup before every change
   - Foreign key constraints preserved

---

### 2.2 Migration Methodology

**Step-by-Step Approach:**

```
1. Plan → Document migration in detail
2. Test → Apply on local/staging database
3. Review → Code review + approval
4. Backup → Full database backup
5. Apply → Run migration on production
6. Verify → Check all systems operational
7. Monitor → Watch for issues 24-48 hours
8. Document → Update documentation
```

---

## 3. Phase 2: Database Modifications (Weeks 3-6)

**Duration:** 4 weeks (32 hours)
**Focus:** Add vector embeddings, enhance pattern detection

---

### 3.1 Migration 005: Add Vector Embeddings

**File:** `005_add_vector_embeddings.js`

**Purpose:** Add embedding columns for similarity search

**Changes:**

```javascript
exports.up = function(knex) {
  return knex.schema.table('error_patterns', function(table) {
    // Add vector embedding column (1536 dimensions for OpenAI)
    table.specificType('embedding', 'vector(1536)');
    table.string('embedding_model', 50).defaultTo('text-embedding-ada-002');
    table.timestamp('embedding_generated_at');

    // Index for vector similarity search (if using pgvector)
    // Note: This requires pgvector extension
  }).then(() => {
    // Install pgvector extension (if not already installed)
    return knex.raw('CREATE EXTENSION IF NOT EXISTS vector;');
  });
};

exports.down = function(knex) {
  return knex.schema.table('error_patterns', function(table) {
    table.dropColumn('embedding');
    table.dropColumn('embedding_model');
    table.dropColumn('embedding_generated_at');
  });
};
```

**Impact:**
- ✅ Non-breaking (new columns, nullable)
- ✅ Enables vector similarity search
- ✅ Compatible with Qdrant integration

**Testing:**
```bash
# Test migration
npx knex migrate:latest --env error_audit

# Verify columns added
psql -d error_audit -c "\d error_patterns"

# Rollback test
npx knex migrate:rollback --env error_audit
```

**Estimated Time:** 4 hours

---

### 3.2 Migration 006: Add Error Context Indexing

**File:** `006_add_error_context_indexing.js`

**Purpose:** Add GIN index on JSONB context for faster searches

**Changes:**

```javascript
exports.up = function(knex) {
  return knex.raw(`
    -- Add GIN index for JSONB context searches
    CREATE INDEX IF NOT EXISTS error_occurrences_context_gin_index
    ON error_occurrences USING GIN (context);

    -- Add index for error_type + tenant_id (common query pattern)
    CREATE INDEX IF NOT EXISTS error_occurrences_type_tenant_index
    ON error_occurrences (error_type, tenant_id);
  `);
};

exports.down = function(knex) {
  return knex.raw(`
    DROP INDEX IF EXISTS error_occurrences_context_gin_index;
    DROP INDEX IF EXISTS error_occurrences_type_tenant_index;
  `);
};
```

**Impact:**
- ✅ Performance improvement for JSONB queries
- ✅ Non-breaking (index only)
- ✅ Enables advanced context filtering

**Testing:**
```sql
-- Test GIN index usage
EXPLAIN ANALYZE
SELECT * FROM error_occurrences
WHERE context @> '{"severity": "high"}'::jsonb;

-- Should use: Index Scan using error_occurrences_context_gin_index
```

**Estimated Time:** 2 hours

---

### 3.3 Migration 007: Add Similarity Scores

**File:** `007_add_similarity_scores.js`

**Purpose:** Track similarity scores between errors

**Changes:**

```javascript
exports.up = function(knex) {
  return knex.schema.createTable('error_similarities', function(table) {
    table.bigIncrements('id').primary();
    table.bigInteger('error_id_1').references('id').inTable('error_occurrences').onDelete('CASCADE');
    table.bigInteger('error_id_2').references('id').inTable('error_occurrences').onDelete('CASCADE');
    table.decimal('similarity_score', 5, 4); // 0.0000 to 1.0000
    table.string('similarity_method', 50); // 'cosine', 'jaccard', 'levenshtein'
    table.timestamp('calculated_at').defaultTo(knex.fn.now());

    // Indexes
    table.index(['error_id_1', 'similarity_score']);
    table.index(['similarity_score']);

    // Unique constraint (prevent duplicates)
    table.unique(['error_id_1', 'error_id_2']);
  });
};

exports.down = function(knex) {
  return knex.schema.dropTableIfExists('error_similarities');
};
```

**Impact:**
- ✅ New table (non-breaking)
- ✅ Enables similarity tracking
- ✅ Supports multiple similarity algorithms

**Estimated Time:** 3 hours

---

### 3.4 Migration 008: Enhance Stored Procedures

**File:** `008_enhance_stored_procedures.js`

**Purpose:** Add vector similarity search procedure

**Changes:**

```sql
-- New Procedure: find_similar_errors
CREATE OR REPLACE FUNCTION find_similar_errors(
  p_error_id BIGINT,
  p_threshold DECIMAL DEFAULT 0.85,
  p_limit INT DEFAULT 10
) RETURNS TABLE (
  similar_error_id BIGINT,
  similarity_score DECIMAL,
  error_type VARCHAR,
  message TEXT,
  occurrence_count INT
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    es.error_id_2 as similar_error_id,
    es.similarity_score,
    eo.error_type,
    eo.message,
    COALESCE(stats.occurrence_count, 0) as occurrence_count
  FROM error_similarities es
  JOIN error_occurrences eo ON es.error_id_2 = eo.id
  LEFT JOIN error_statistics stats ON eo.pattern_id = stats.pattern_id
  WHERE es.error_id_1 = p_error_id
    AND es.similarity_score >= p_threshold
  ORDER BY es.similarity_score DESC
  LIMIT p_limit;
END;
$$ LANGUAGE plpgsql;
```

**Impact:**
- ✅ New procedure (non-breaking)
- ✅ Enables similarity search
- ✅ Integrates with error_similarities table

**Estimated Time:** 4 hours

---

### 3.5 Migration 009: Add Qdrant Integration Table

**File:** `009_add_qdrant_integration.js`

**Purpose:** Track Qdrant vector IDs

**Changes:**

```javascript
exports.up = function(knex) {
  return knex.schema.createTable('qdrant_vectors', function(table) {
    table.bigIncrements('id').primary();
    table.bigInteger('error_id').references('id').inTable('error_occurrences').onDelete('CASCADE');
    table.string('qdrant_collection', 100).notNullable(); // 'error_patterns'
    table.uuid('qdrant_vector_id').notNullable(); // UUID in Qdrant
    table.string('embedding_model', 50).defaultTo('text-embedding-ada-002');
    table.timestamp('synced_at').defaultTo(knex.fn.now());
    table.timestamps(true, true);

    // Indexes
    table.index(['error_id']);
    table.index(['qdrant_vector_id']);
    table.index(['qdrant_collection']);

    // Unique constraint
    table.unique(['error_id', 'qdrant_collection']);
  });
};

exports.down = function(knex) {
  return knex.schema.dropTableIfExists('qdrant_vectors');
};
```

**Impact:**
- ✅ New table (non-breaking)
- ✅ Enables Qdrant sync tracking
- ✅ Supports multiple collections

**Estimated Time:** 3 hours

---

### 3.6 Phase 2 Summary

**Total Migrations:** 5 (005-009)
**Total Time:** 16 hours
**Tables Added:** 2 (error_similarities, qdrant_vectors)
**Columns Added:** 3 (embedding, embedding_model, embedding_generated_at)
**Indexes Added:** 4
**Procedures Added:** 1 (find_similar_errors)

**Risk:** 🟢 LOW (all non-breaking changes)

---

## 4. Phase 3: API Updates (Weeks 7-8)

**Duration:** 2 weeks (16 hours)
**Focus:** API enhancements for new features

---

### 4.1 New API Endpoints

#### Endpoint 1: `GET /api/learning/errors/:error_id/similar`

**Purpose:** Find similar errors

**Request:**
```http
GET /api/learning/errors/123/similar?threshold=0.85&limit=10
Authorization: Bearer <token>
```

**Response:**
```json
{
  "success": true,
  "error_id": 123,
  "similar_errors": [
    {
      "error_id": 456,
      "similarity_score": 0.92,
      "error_type": "VALIDATION_ERROR",
      "message": "Phone number format invalid",
      "occurrence_count": 5,
      "pattern": {
        "id": 3,
        "name": "VALIDATION_ERROR",
        "solution": "Use libphonenumber for validation",
        "resolved": false
      }
    }
  ],
  "total_found": 5,
  "threshold_used": 0.85
}
```

**Implementation:**
- New controller: `ErrorAnalyticsController.js`
- New route: `/api/learning/errors/:error_id/similar`
- Uses: `find_similar_errors()` stored procedure

**Estimated Time:** 4 hours

---

#### Endpoint 2: `POST /api/learning/errors/analyze`

**Purpose:** Analyze error and get prevention suggestions

**Request:**
```json
{
  "error_type": "VALIDATION_ERROR",
  "message": "Invalid email format",
  "file": "userValidator.js",
  "line": 42,
  "context": {
    "email": "user@invalid"
  }
}
```

**Response:**
```json
{
  "success": true,
  "analysis": {
    "is_known_pattern": true,
    "pattern_id": 5,
    "occurrence_count": 12,
    "similar_errors": 8,
    "prevention_rules": [
      {
        "rule_text": "Use Joi schema validation for email fields",
        "checkpoint_id": 7,
        "auto_fix": false
      }
    ],
    "suggested_solutions": [
      "Implement email validation using validator.js library",
      "Add regex pattern validation before database save"
    ],
    "severity": "MEDIUM",
    "confidence": 0.95
  }
}
```

**Implementation:**
- New controller method: `analyzeError()`
- Integration with Qdrant similarity search
- ML-based severity prediction (Phase 4)

**Estimated Time:** 6 hours

---

#### Endpoint 3: `GET /api/learning/analytics/dashboard`

**Purpose:** Error analytics dashboard data

**Response:**
```json
{
  "success": true,
  "period": "last_30_days",
  "summary": {
    "total_errors": 127,
    "unique_patterns": 18,
    "resolved_patterns": 5,
    "active_patterns": 13,
    "tenants_affected": 8
  },
  "trends": {
    "weekly": [
      {
        "week": "2025-11-11",
        "error_count": 23,
        "category": "DATABASE",
        "unique_tenants": 3
      }
    ]
  },
  "top_patterns": [
    {
      "pattern_id": 3,
      "name": "VALIDATION_ERROR",
      "occurrence_count": 42,
      "category": "BACKEND",
      "resolved": false
    }
  ],
  "checkpoint_compliance": [
    {
      "checkpoint_number": 1,
      "total_checks": 50,
      "passed": 48,
      "failed": 2,
      "pass_rate": 96.0
    }
  ]
}
```

**Implementation:**
- New controller: `ErrorAnalyticsController.js`
- Uses views: error_trends_weekly, checkpoint_compliance
- Caching layer for performance

**Estimated Time:** 6 hours

---

### 4.2 Phase 3 Summary

**New Endpoints:** 3
**New Controllers:** 1 (ErrorAnalyticsController)
**Total Time:** 16 hours
**Risk:** 🟡 MEDIUM (new API surface)

---

## 5. Phase 4: New Features (Weeks 9-12)

**Duration:** 4 weeks (32 hours)
**Focus:** Qdrant integration, ML features, auto-fix

---

### 5.1 Qdrant Vector Database Integration

**Components:**

1. **QdrantService.js** (new service)
   - Connect to Qdrant
   - Create collections
   - Insert/update/search vectors
   - Sync with PostgreSQL

2. **EmbeddingService.js** (new service)
   - Generate embeddings (TF-IDF or OpenAI)
   - Batch processing
   - Caching layer

3. **Migration: Sync existing errors**
   - Backfill embeddings for existing patterns
   - Sync to Qdrant
   - Update qdrant_vectors table

**Estimated Time:** 12 hours

---

### 5.2 ML-Based Pattern Detection

**Features:**

1. **Severity Prediction**
   - Train model on historical data
   - Predict severity (LOW/MEDIUM/HIGH/CRITICAL)
   - Confidence scoring

2. **Error Clustering**
   - Group similar errors automatically
   - Suggest new categories
   - Pattern evolution tracking

3. **Trend Prediction**
   - Forecast error frequency
   - Anomaly detection
   - Early warning system

**Estimated Time:** 10 hours

---

### 5.3 Enhanced Auto-Fix

**Features:**

1. **Code Generation**
   - Generate fix suggestions
   - Template-based solutions
   - Context-aware fixes

2. **Testing Integration**
   - Auto-run tests after fix
   - Rollback if tests fail
   - Safety checks

**Estimated Time:** 10 hours

---

### 5.4 Phase 4 Summary

**New Services:** 2 (QdrantService, EmbeddingService)
**ML Models:** 3 (Severity, Clustering, Trend)
**Total Time:** 32 hours
**Risk:** 🟡 MEDIUM (new integrations)

---

## 6. Phase 5: Deployment (Weeks 13-14)

**Duration:** 2 weeks (16 hours)
**Focus:** Testing, optimization, deployment

---

### 6.1 Testing Suite

**Unit Tests:**
- Services (ErrorCaptureService, QdrantService, EmbeddingService)
- Controllers (ErrorController, ErrorAnalyticsController)
- Stored procedures

**Integration Tests:**
- API endpoints
- Database migrations
- Qdrant sync
- n8n webhooks

**Performance Tests:**
- Load testing (1000 errors/minute)
- Vector search performance
- API response times

**Estimated Time:** 8 hours

---

### 6.2 Documentation Updates

**Files to Update:**
- ERROR_AUDIT_README.md
- API documentation
- Migration guides
- Deployment procedures

**Estimated Time:** 4 hours

---

### 6.3 Production Deployment

**Steps:**
1. Backup production database
2. Run migrations (005-009)
3. Deploy API updates
4. Start Qdrant sync
5. Monitor for 48 hours
6. Full rollout

**Estimated Time:** 4 hours

---

### 6.4 Phase 5 Summary

**Test Coverage Target:** 80%+
**Documentation:** Complete
**Total Time:** 16 hours
**Risk:** 🟢 LOW (well-tested)

---

## 7. Risk Mitigation

### 7.1 Database Risks

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| Migration failure | Low | High | Test on staging, backup before migration |
| Data loss | Very Low | Critical | Backup + rollback plan |
| Performance degradation | Medium | Medium | Index optimization, query analysis |
| Schema conflicts | Low | Medium | Version checks, non-breaking changes |

---

### 7.2 API Risks

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| Breaking changes | Low | High | Backward compatibility, versioning |
| Performance issues | Medium | Medium | Load testing, caching |
| Security vulnerabilities | Low | Critical | Security audit, input validation |
| Integration failures | Medium | Medium | Comprehensive integration tests |

---

### 7.3 Integration Risks

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| Qdrant connection failure | Medium | Medium | Fallback to PostgreSQL search |
| Embedding service downtime | Low | Medium | Queue + retry mechanism |
| n8n webhook failures | Low | Low | Fire-and-forget, async |

---

## 8. Rollback Strategy

### 8.1 Database Rollback

**Immediate Rollback (< 1 hour):**
```bash
# Rollback last migration
npx knex migrate:rollback --env error_audit

# Verify rollback
npx knex migrate:status --env error_audit
```

**Full Rollback (< 4 hours):**
```bash
# Restore from backup
pg_restore -d error_audit backup_20251116.dump

# Verify data integrity
node verify-error-audit-setup.js
```

---

### 8.2 API Rollback

**Immediate Rollback:**
```bash
# Revert to previous release
git checkout tags/v1.0.0

# Restart API
pm2 restart api-gateway
```

**Partial Rollback:**
- Keep database changes
- Revert API code only
- Use feature flags to disable new endpoints

---

## 9. Testing Strategy

### 9.1 Pre-Migration Testing

**Local Testing:**
```bash
# 1. Create test database
createdb error_audit_test

# 2. Run migrations
DATABASE_URL=postgres://localhost/error_audit_test npx knex migrate:latest --env error_audit

# 3. Run seeds
npx knex seed:run --env error_audit

# 4. Verify
node verify-error-audit-setup.js
```

**Staging Testing:**
- Apply migrations to staging database
- Run full integration test suite
- Performance benchmarking
- Security audit

---

### 9.2 Post-Migration Testing

**Verification Checklist:**
- [ ] All tables exist
- [ ] All views queryable
- [ ] All procedures callable
- [ ] All triggers active
- [ ] All indexes present
- [ ] All foreign keys intact
- [ ] API endpoints responding
- [ ] Performance targets met

**Monitoring (48 hours):**
- Error rates
- Response times
- Database query performance
- Vector search accuracy
- n8n webhook success rate

---

## 10. Timeline & Resources

### 10.1 Phase Overview

| Phase | Weeks | Hours | Focus | Risk |
|-------|-------|-------|-------|------|
| Phase 1 | 1-2 | 8h | Documentation + Planning | 🟢 LOW |
| Phase 2 | 3-6 | 32h | Database Modifications | 🟢 LOW |
| Phase 3 | 7-8 | 16h | API Updates | 🟡 MEDIUM |
| Phase 4 | 9-12 | 32h | New Features (Qdrant, ML) | 🟡 MEDIUM |
| Phase 5 | 13-14 | 16h | Testing + Deployment | 🟢 LOW |
| **Total** | **14 weeks** | **104h** | **Full Implementation** | **🟡 MEDIUM** |

---

### 10.2 Detailed Timeline

**Phase 1 (Current):**
- Week 1: Database audit, migration planning ✅
- Week 2: Procedure review, test setup, documentation

**Phase 2:**
- Week 3: Migrations 005-006 (vector embeddings, indexing)
- Week 4: Migration 007 (similarity scores)
- Week 5: Migration 008 (enhanced procedures)
- Week 6: Migration 009 (Qdrant integration table)

**Phase 3:**
- Week 7: New API endpoints (similar errors, analyze)
- Week 8: Analytics dashboard endpoint, testing

**Phase 4:**
- Week 9: Qdrant integration
- Week 10: Embedding service
- Week 11: ML-based pattern detection
- Week 12: Enhanced auto-fix

**Phase 5:**
- Week 13: Testing suite, documentation
- Week 14: Production deployment, monitoring

---

### 10.3 Resource Requirements

**Development:**
- 1 Backend Developer (full-time, 14 weeks)
- 1 Database Engineer (part-time, 6 weeks)
- 1 ML Engineer (part-time, 4 weeks)

**Infrastructure:**
- PostgreSQL 16+ (existing)
- Qdrant (Docker container, 2GB RAM)
- n8n (existing)
- Redis (caching, optional)

**Testing:**
- Staging environment
- Test database
- Load testing tools

---

## 11. Success Criteria

### 11.1 Phase 2 Success

- ✅ All 5 migrations applied successfully
- ✅ Vector embeddings working
- ✅ Similarity search functional
- ✅ No performance degradation
- ✅ All tests passing

### 11.2 Phase 3 Success

- ✅ 3 new API endpoints operational
- ✅ Response times < 200ms
- ✅ Analytics dashboard functional
- ✅ API documentation complete

### 11.3 Phase 4 Success

- ✅ Qdrant integration working
- ✅ ML models trained and deployed
- ✅ Auto-fix enhancement complete
- ✅ Pattern detection accuracy > 85%

### 11.4 Phase 5 Success

- ✅ Test coverage > 80%
- ✅ Production deployment successful
- ✅ No critical issues in 48 hours
- ✅ Documentation complete
- ✅ Team trained

---

## 12. Conclusion

### 12.1 Migration Summary

This migration plan outlines a **14-week, 5-phase approach** to enhance the Error Learning System from its current operational state to a **production-ready, ML-powered error prevention platform**.

**Key Highlights:**

1. **Non-Breaking Strategy:** All changes maintain backward compatibility
2. **Incremental Rollout:** One phase at a time with full testing
3. **Risk Mitigation:** Comprehensive rollback plans and testing
4. **Production Ready:** Phase 5 ensures deployment readiness

**Total Effort:** 104 hours (13 person-days)

---

### 12.2 Next Steps

**Immediate (Phase 1 - Current Week):**
1. ✅ Complete database audit (DONE)
2. ✅ Create migration plan (DONE)
3. 📋 Review stored procedures (IN PROGRESS)
4. 📋 Set up Jest testing framework
5. 📋 Generate Phase 1 completion report

**Week 3 (Phase 2 Kickoff):**
1. Schedule Phase 2 kickoff meeting
2. Review migration plan with team
3. Set up staging environment
4. Begin Migration 005 (vector embeddings)

---

### 12.3 Approval Required

**Before Proceeding:**
- [ ] Review migration plan with Werner & Liv
- [ ] Approve timeline and resource allocation
- [ ] Confirm infrastructure requirements
- [ ] Schedule Phase 2 kickoff

**Approval Date:** __________________
**Approved By:** __________________

---

**Plan Status:** ✅ COMPLETE
**Generated:** 2025-11-16
**Next Review:** Week 3 (Phase 2 Kickoff)
**Plan Version:** 1.0.0

---

*This migration plan provides a comprehensive roadmap for enhancing the Error Learning System across 5 phases, with detailed migrations, risk mitigation, and success criteria.*
