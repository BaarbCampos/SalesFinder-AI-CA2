require("dotenv").config({ path: require("path").join(__dirname, "../../.env") });

const fs = require("node:fs");
const path = require("node:path");
const pool = require("../services/db");

const migrations = [
  {
    version: "20261226_manual_price_store_location",
    up: require("./migrations/20261226_manual_price_store_location").up,
  },
  {
    version: "20261226_roches_chtralee_retailers",
    up: require("./migrations/20261226_manual_retailers_roches_chtralee").up,
  },
];

async function migrate() {
  const schemaPath = path.join(__dirname, "schema.sql");
  const statements = fs.readFileSync(schemaPath, "utf8")
    .split(";")
    .map(statement => statement.trim())
    .filter(Boolean);
  const connection = await pool.getConnection();

  try {
    await connection.query("SELECT 1");
    for (const statement of statements) {
      await connection.query(statement);
    }
    for (const migration of migrations) {
      const [existing] = await connection.execute(
        "SELECT version FROM schema_migrations WHERE version = ? LIMIT 1",
        [migration.version]
      );
      if (existing.length) continue;
      await connection.beginTransaction();
      try {
        await migration.up(connection);
        await connection.execute("INSERT INTO schema_migrations (version) VALUES (?)", [migration.version]);
        await connection.commit();
      } catch (error) {
        await connection.rollback();
        throw error;
      }
    }
    console.log(`Applied ${statements.length} idempotent database statements.`);
  } finally {
    connection.release();
    await pool.end();
  }
}

migrate().catch(error => {
  console.error("Database migration failed:", error.message);
  process.exitCode = 1;
});
