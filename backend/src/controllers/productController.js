const pool = require("../services/db");

const getAllProducts = async (req, res) => {
  const { category, search } = req.query;
  let query = "SELECT * FROM products WHERE 1=1";
  const params = [];

  if (category) {
    query += " AND LOWER(category) = LOWER(?)";
    params.push(category);
  }
  if (search) {
    query += " AND (name LIKE ? OR brand LIKE ? OR category LIKE ?)";
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }

  const [rows] = await pool.execute(query, params);
  res.json({ success: true, total: rows.length, products: rows });
};

const getProductById = async (req, res) => {
  const [rows] = await pool.execute("SELECT * FROM products WHERE id = ?", [req.params.id]);
  if (rows.length === 0)
    return res.status(404).json({ success: false, message: "Product not found" });
  res.json({ success: true, product: rows[0] });
};

module.exports = { getAllProducts, getProductById };
