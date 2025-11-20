const knex = require('knex')(require('../../../../../knexfile.js').error_audit);

class PatternQueryService {
  // Get all patterns with stats
  async getPatterns(filters = {}) {
    const {
      category = null,
      severity = null,
      sort = 'frequency',
      limit = 50,
      offset = 0,
      search = null
    } = filters;

    let query = knex('error_patterns as p')
      .leftJoin('error_statistics as s', 'p.id', 's.pattern_id')
      .leftJoin('error_categories as ec', 'p.category_id', 'ec.id')
      .select(
        'p.id',
        'p.name',
        'p.category_id',
        'ec.name as category_name',
        'p.solution',
        'p.prevention_rule',
        'p.created_at',
        'p.updated_at',
        's.occurrence_count',
        's.first_seen',
        's.last_seen',
        's.resolved'
      );

    // Apply filters
    if (category) {
      query = query.where('p.category_id', category);
    }

    if (search) {
      query = query.where(knex.raw('p.name ILIKE ?', [`%${search}%`]));
    }

    // Sort options
    const sortMap = {
      frequency: 's.occurrence_count DESC NULLS LAST',
      recent: 's.last_seen DESC NULLS LAST',
      oldest: 'p.created_at ASC',
      name: 'p.name ASC'
    };

    const sortClause = sortMap[sort] || sortMap.frequency;
    query = query.orderByRaw(sortClause);

    // Pagination
    query = query.limit(limit).offset(offset);

    const patterns = await query;

    // Get total count (separate query)
    let countQuery = knex('error_patterns as p');
    if (category) countQuery = countQuery.where('p.category_id', category);
    if (search) countQuery = countQuery.where(knex.raw('p.name ILIKE ?', [`%${search}%`]));

    const totalResult = await countQuery.count('* as total').first();
    const total = parseInt(totalResult.total);

    // Get categories summary
    const categories = await knex('error_categories')
      .select('id', 'name', 'description')
      .orderBy('name', 'asc');

    return {
      success: true,
      patterns: patterns,
      pagination: {
        total: total,
        limit: limit,
        offset: offset,
        pages: Math.ceil(total / limit)
      },
      categories: categories,
      timestamp: new Date().toISOString()
    };
  }

  // Get pattern details with history
  async getPatternDetail(patternId) {
    const pattern = await knex('error_patterns as p')
      .leftJoin('error_categories as ec', 'p.category_id', 'ec.id')
      .where('p.id', patternId)
      .select(
        'p.*',
        'ec.name as category_name',
        'ec.description as category_description'
      )
      .first();

    if (!pattern) {
      throw new Error(`Pattern ${patternId} not found`);
    }

    const occurrences = await knex('error_occurrences')
      .where('pattern_id', patternId)
      .orderBy('timestamp', 'desc')
      .limit(20)
      .select('id', 'error_type', 'message', 'file', 'line', 'checkpoint_number', 'timestamp', 'context');

    const stats = await knex('error_statistics')
      .where('pattern_id', patternId)
      .first();

    return {
      pattern: pattern,
      statistics: stats || { occurrence_count: 0, first_seen: null, last_seen: null, resolved: false },
      recent_occurrences: occurrences,
      timestamp: new Date().toISOString()
    };
  }

  // Get category summary
  async getCategorySummary() {
    const summary = await knex.raw(`
      SELECT
        ec.id,
        ec.name,
        ec.description,
        COUNT(DISTINCT ep.id) as pattern_count,
        COALESCE(SUM(es.occurrence_count), 0) as total_errors
      FROM error_categories ec
      LEFT JOIN error_patterns ep ON ec.id = ep.category_id
      LEFT JOIN error_statistics es ON ep.id = es.pattern_id
      GROUP BY ec.id, ec.name, ec.description
      ORDER BY total_errors DESC
    `);

    return {
      categories: summary.rows,
      total_categories: summary.rows.length,
      timestamp: new Date().toISOString()
    };
  }
}

module.exports = new PatternQueryService();
