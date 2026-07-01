exports.up = function (knex) {
  return knex.schema.createTable("posts", (table) => {
    table.increments("id").primary();
    table.string("title").notNullable();
    table.text("postContent").notNullable();
    table
      .integer("categoryId")
      .unsigned()
      .references("id")
      .inTable("categories")
      .onDelete("SET NULL");
    table.integer("likes").notNullable().defaultTo(0);
    table.timestamps(true, true); // created_at, updated_at
  });
};

exports.down = function (knex) {
  return knex.schema.dropTableIfExists("posts");
};
