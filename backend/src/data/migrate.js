require("dotenv").config({ path: require("path").join(__dirname, "../../.env") });

const fs = require("node:fs");
const path = require("node:path");
const pool = require("../services/db");

async function migrate() {
  const schemaPath = path.join(__dirname, "schema.sql");
  const statements = fs.readFileSync(schemaPath, "utf8")
    .split(";")
    .map(statement => statement.trim())
    .filter(Boolean);
  const connection = await pool.getConnection();

  try {
    for (const statement of statements) {
      await connection.query(statement);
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
