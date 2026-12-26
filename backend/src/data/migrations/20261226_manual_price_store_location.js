async function up(connection) {
  const [columns] = await connection.execute(
    `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'price_observations' AND COLUMN_NAME = 'store_location'`
  );
  if (!columns.length) {
    await connection.query("ALTER TABLE price_observations ADD COLUMN store_location VARCHAR(255) NULL AFTER verification_status");
  }
}

module.exports = { up };
