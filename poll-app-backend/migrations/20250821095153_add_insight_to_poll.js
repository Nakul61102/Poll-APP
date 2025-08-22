exports.up = function (knex) {
  return knex.schema.table("poll", function (table) {
    table.string("insight").nullable();
  });
};

exports.down = function (knex) {
  return knex.schema.table("poll", function (table) {
    table.dropColumn("insight");
  });
};
