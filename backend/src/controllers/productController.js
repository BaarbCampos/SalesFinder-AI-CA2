const pool = require("../services/db");

const getAllProducts = async (req, res) => {
  const { category, search } = req.query;
  let query = "SELECT id, barcode, brand, product_name AS name, variant_description, size_amount, size_unit, size_label, product_data_source, created_at, updated_at FROM beauty_products WHERE 1=1";
  const params = [];

  if (search) {
    query += " AND (product_name LIKE ? OR brand LIKE ? OR variant_description LIKE ?)";
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }

  const [rows] = await pool.execute(query, params);
  const products = category
    ? rows.filter(product => `${product.name} ${product.brand} ${product.variant_description}`.toLowerCase().includes(String(category).toLowerCase()))
    : rows;
  res.json({ success: true, total: products.length, products });
};

const getProductById = async (req, res) => {
  const [rows] = await pool.execute(
    "SELECT id, barcode, brand, product_name AS name, variant_description, size_amount, size_unit, size_label, product_data_source, created_at, updated_at FROM beauty_products WHERE id = ?",
    [req.params.id]
  );
  if (rows.length === 0)
    return res.status(404).json({ success: false, message: "Product not found" });
  res.json({ success: true, product: rows[0] });
};

module.exports = { getAllProducts, getProductById };
