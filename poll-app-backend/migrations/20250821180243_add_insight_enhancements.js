// migrations/20231201000000_add_insight_enhancements.js (timestamp will vary)
exports.up = function(knex) {
  return knex.schema.alterTable('poll', (table) => {
    table.timestamp('insight_generated_at').nullable();
    table.string('insight_type').defaultTo('rules'); // 'ai' or 'rules'
  });
};

exports.down = function(knex) {
  return knex.schema.alterTable('poll', (table) => {
    table.dropColumn('insight_generated_at');
    table.dropColumn('insight_type');
  });
};