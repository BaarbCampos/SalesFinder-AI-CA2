const MANUAL_RETAILERS = [
  {
    retailerKey: "roches_pharmacy_ie",
    name: "Roches Pharmacy",
    websiteHost: "rochespharmacy.ie",
  },
  {
    retailerKey: "ch_tralee_ie",
    name: "CH Tralee",
    websiteHost: "chtralee.com",
  },
];

async function up(connection) {
  for (const retailer of MANUAL_RETAILERS) {
    await connection.execute(
      `INSERT IGNORE INTO retailers
        (retailer_key, name, market_country_code, delivery_country_code, default_currency,
         website_host, affiliate_network, access_status, is_active)
       VALUES (?, ?, 'IE', NULL, 'EUR', ?, NULL, 'not_configured', TRUE)`,
      [retailer.retailerKey, retailer.name, retailer.websiteHost]
    );
  }
}

module.exports = { MANUAL_RETAILERS, up };
