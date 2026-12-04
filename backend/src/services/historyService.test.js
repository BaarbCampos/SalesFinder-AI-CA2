const { test, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const testDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "salesfinder-history-"));
process.env.SALESFINDER_HISTORY_FILE = path.join(testDirectory, "history.json");
const service = require("./historyService");

afterEach(() => {
  try { fs.unlinkSync(process.env.SALESFINDER_HISTORY_FILE); } catch {}
});

test("stores timestamped searches and keeps installations separate", () => {
  const firstUser = "installation-one";
  const secondUser = "installation-two";
  service.addSearch(firstUser, "  moisturiser  ", 4);
  service.addSearch(secondUser, "perfume", 2);

  const history = service.getHistory(firstUser);
  assert.equal(history.length, 1);
  assert.equal(history[0].query, "moisturiser");
  assert.equal(history[0].resultCount, 4);
  assert.equal(Number.isNaN(Date.parse(history[0].timestamp)), false);
  assert.equal(service.getHistory(secondUser)[0].query, "perfume");
});

test("stores product views and clears only the requested installation", () => {
  service.addProductView("installation-one", { id: "12345", name: "Cream", brand: "Brand", ingredients: "Water" });
  service.addSearch("installation-two", "lipstick", 1);

  assert.equal(service.getHistory("installation-one")[0].product.name, "Cream");
  service.clearHistory("installation-one");
  assert.deepEqual(service.getHistory("installation-one"), []);
  assert.equal(service.getHistory("installation-two").length, 1);
});

test("rejects malformed identifiers and searches", () => {
  assert.throws(() => service.getHistory("bad id"), /identifier/);
  assert.throws(() => service.addSearch("installation-one", "  ", 0), /query/);
});
