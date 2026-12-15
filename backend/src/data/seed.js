require("dotenv").config({ path: require("path").join(__dirname, "../../.env") });
const pool = require("../services/db");
const products = require("./products");

async function seed() {
  const conn = await pool.getConnection();
  try {
    await conn.execute(`
      CREATE TABLE IF NOT EXISTS products (
        id VARCHAR(36) PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        brand VARCHAR(255) NOT NULL,
        category VARCHAR(100) NOT NULL,
        price DECIMAL(10,2) NOT NULL,
        description TEXT,
        rating DECIMAL(3,1),
        tags JSON
      )
    `);

    for (const p of products) {
      await conn.execute(
        `INSERT INTO products (id, name, brand, category, price, description, rating, tags)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           name=VALUES(name), brand=VALUES(brand), category=VALUES(category),
           price=VALUES(price), description=VALUES(description),
           rating=VALUES(rating), tags=VALUES(tags)`,
        [p.id, p.name, p.brand, p.category, p.price, p.description, p.rating, JSON.stringify(p.tags)]
      );
    }
    console.log(`Seeded ${products.length} products successfully.`);
  } finally {
    conn.release();
    await pool.end();
  }
}

seed().catch(err => {
  console.error("Seed failed:", err.message);
  process.exit(1);
});
