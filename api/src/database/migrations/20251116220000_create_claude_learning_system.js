/**
 * CLAUDE LEARNING SYSTEM - DATABASE SCHEMA
 *
 * 3-Level Learning:
 * - QUICK_LEARN: "LEARN: [statement]" → 30 sec
 * - DEEP_LEARN: Q1/Q2/Q3 → 3 min
 * - AUTO_LEARN: Error detected → automatic
 */

exports.up = function(knex) {
  return knex.schema
    // Main Learning Table
    .createTable('claude_learnings', table => {
      table.increments('id').primary();
      table.string('learning_id', 20).notNullable().unique();
      table.string('type', 50).notNullable(); // SECURITY, WORKFLOW, TONE, COMMUNICATION, BEHAVIOR
      table.string('severity', 20).defaultTo('MEDIUM'); // CRITICAL, HIGH, MEDIUM, LOW

      // Pain & Gain
      table.text('pain_description').notNullable();
      table.text('pain_pattern'); // Regex pattern for detection
      table.integer('pain_occurrence_count').defaultTo(1);
      table.timestamp('pain_last_detected');

      table.text('gain_description').notNullable();
      table.text('gain_action');
      table.text('prevention_rule');

      // Context
      table.string('project_name', 100);
      table.text('situation_description');
      table.text('user_input');

      // ML & Vectors
      table.text('embedding_vector'); // JSON array for Qdrant
      table.decimal('similarity_threshold', 3, 2).defaultTo(0.85);
      table.decimal('confidence_score', 3, 2);

      // Enforcement
      table.boolean('auto_detect').defaultTo(true);
      table.boolean('block_similar').defaultTo(false);
      table.boolean('warn_only').defaultTo(true);
      table.text('suggest_fix');

      // Metadata
      table.string('learning_method', 20); // QUICK_LEARN, DEEP_LEARN, AUTO_LEARN
      table.timestamps(true, true);
      table.integer('learned_count').defaultTo(1);
      table.timestamp('last_applied');
      table.uuid('tenant_id').defaultTo('00000000-0000-0000-0000-000000000001');

      // Indexes
      table.index('type');
      table.index('severity');
      table.index('project_name');
      table.index('learning_method');
    })

    // Learning Stats Table
    .createTable('claude_learning_stats', table => {
      table.increments('id').primary();
      table.date('date').defaultTo(knex.fn.now());
      table.integer('total_learnings').defaultTo(0);
      table.integer('quick_learns').defaultTo(0);
      table.integer('deep_learns').defaultTo(0);
      table.integer('auto_learns').defaultTo(0);

      table.integer('pains_detected').defaultTo(0);
      table.integer('gains_learned').defaultTo(0);
      table.integer('patterns_locked').defaultTo(0);

      table.decimal('ml_similarity_accuracy', 5, 2);
      table.decimal('false_positive_rate', 5, 2);
      table.decimal('prevention_rate', 5, 2);

      table.integer('rules_applied').defaultTo(0);
      table.integer('violations_prevented').defaultTo(0);
      table.integer('user_corrections').defaultTo(0);

      table.uuid('tenant_id').defaultTo('00000000-0000-0000-0000-000000000001');

      table.index('date');
    })

    // Related Patterns Table (for ML)
    .createTable('claude_learning_relations', table => {
      table.increments('id').primary();
      table.string('learning_id_1', 20);
      table.string('learning_id_2', 20);
      table.decimal('similarity_score', 3, 2);
      table.string('relation_type', 50); // SIMILAR, CAUSES, PREVENTS, RELATED
      table.timestamp('created_at').defaultTo(knex.fn.now());

      table.index(['learning_id_1', 'learning_id_2']);
    });
};

exports.down = function(knex) {
  return knex.schema
    .dropTableIfExists('claude_learning_relations')
    .dropTableIfExists('claude_learning_stats')
    .dropTableIfExists('claude_learnings');
};
