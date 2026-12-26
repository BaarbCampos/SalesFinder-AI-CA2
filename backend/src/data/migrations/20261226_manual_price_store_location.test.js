const { test } = require("node:test");
const assert = require("node:assert/strict");
const { up } = require("./20261226_manual_price_store_location");

test("adds the nullable store location column when absent", async () => {
  const statements = [];
  const connection = {
    execute: async () => [[]],
    query: async statement => statements.push(statement),
  };
  await up(connection);
  assert.deepEqual(statements, ["ALTER TABLE price_observations ADD COLUMN store_location VARCHAR(255) NULL AFTER verification_status"]);
});

test("does not alter an existing store location column", async () => {
  const statements = [];
  const connection = {
    execute: async () => [[{ COLUMN_NAME: "store_location" }]],
    query: async statement => statements.push(statement),
  };
  await up(connection);
  assert.deepEqual(statements, []);
});
