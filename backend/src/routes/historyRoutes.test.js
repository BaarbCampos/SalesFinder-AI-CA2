const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const http = require("node:http");

test("history HTTP API records and clears data for one installation", async t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "salesfinder-api-"));
  process.env.SALESFINDER_HISTORY_FILE = path.join(directory, "history.json");
  const app = require("../../server");
  const server = http.createServer(app);
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => {
    server.close();
    fs.rmSync(directory, { recursive: true, force: true });
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}/api/history`;
  const headers = { "Content-Type": "application/json", "X-User-Id": "test-installation-1" };

  const saved = await fetch(`${baseUrl}/search`, { method: "POST", headers, body: JSON.stringify({ query: "cleanser", resultCount: 3 }) });
  assert.equal(saved.status, 201);
  const listed = await fetch(baseUrl, { headers });
  const listedBody = await listed.json();
  assert.equal(listedBody.history[0].query, "cleanser");

  const removed = await fetch(baseUrl, { method: "DELETE", headers });
  assert.equal(removed.status, 200);
  assert.deepEqual((await (await fetch(baseUrl, { headers })).json()).history, []);
});
