exports.up = function (knex) {
  return knex.schema
    .createTable("poll", (table) => {
      table.uuid("id").primary();
      table.string("question", 120).notNullable();
      table.timestamp("expires_at").notNullable();
      table.boolean("hide_results_until_vote").defaultTo(false);
      table.integer("total_votes_cache").defaultTo(0);
      table.timestamps(true, true);
    })
    .createTable("poll_option", (table) => {
      table.uuid("id").primary();
      table.uuid("poll_id").references("poll.id").onDelete("CASCADE");
      table.string("text", 60).notNullable();
      table.integer("ordinal").notNullable();
      table.integer("votes_cache").defaultTo(0);
    })
    .createTable("vote", (table) => {
      table.uuid("id").primary();
      table.uuid("poll_id").references("poll.id").onDelete("CASCADE");
      table.uuid("option_id").references("poll_option.id").onDelete("CASCADE");
      table.string("ip_hash").notNullable();
      table.string("idempotency_key").notNullable();
      table.string("fingerprint").notNullable(); // ✅ Added here
      table.timestamps(true, true);
      table.unique(["poll_id", "ip_hash"]);
      table.unique(["poll_id", "idempotency_key"]);
    });
};

exports.down = function (knex) {
  return knex.schema
    .dropTableIfExists("vote")
    .dropTableIfExists("poll_option")
    .dropTableIfExists("poll");
};
