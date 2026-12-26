const { test } = require("node:test");
const assert = require("node:assert/strict");
const { MANUAL_RETAILERS, up } = require("./20261226_manual_retailers_roches_chtralee");

test("initializes the two Irish manual retailers without affiliate-feed approval", async () => {
  const statements = [];
  const connection = { execute: async (sql, parameters) => { statements.push({ sql, parameters }); return [{}]; } };
  await up(connection);
  assert.deepEqual(MANUAL_RETAILERS.map(item => [item.name, item.websiteHost]), [
    ["Roches Pharmacy", "rochespharmacy.ie"],
    ["CH Tralee", "chtralee.com"],
  ]);
  assert.equal(statements.length, 2);
  assert.equal(statements.every(item => item.sql.includes("INSERT IGNORE INTO retailers")), true);
  assert.equal(statements.every(item => item.sql.includes("NULL, 'not_configured', TRUE")), true);
});

test("duplicate initialization keeps one retailer record and preserves existing approval fields", async () => {
  const rows = new Map([["boots_ie", { name: "Boots Ireland", access_status: "approved", affiliate_network: "awin" }]]);
  const connection = {
    async execute(_sql, [key, name, websiteHost]) {
      if (!rows.has(key)) rows.set(key, { name, websiteHost, access_status: "not_configured", affiliate_network: null });
      return [{ affectedRows: rows.has(key) ? 0 : 1 }];
    },
  };
  await up(connection);
  await up(connection);
  assert.equal(rows.size, 3);
  assert.deepEqual(rows.get("boots_ie"), { name: "Boots Ireland", access_status: "approved", affiliate_network: "awin" });
  assert.equal(rows.get("roches_pharmacy_ie").access_status, "not_configured");
  assert.equal(rows.get("ch_tralee_ie").affiliate_network, null);
});
