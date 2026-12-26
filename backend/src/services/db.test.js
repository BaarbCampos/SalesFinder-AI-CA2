const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const pool = require("./db");

const buildPoolConfig = pool.buildPoolConfig;

test("enables public key retrieval only when explicitly requested for a local host", () => {
  assert.equal(buildPoolConfig({ DB_HOST: "localhost", DB_ALLOW_PUBLIC_KEY_RETRIEVAL: "true" }).allowPublicKeyRetrieval, true);
  assert.equal(buildPoolConfig({ DB_HOST: "127.0.0.1", DB_ALLOW_PUBLIC_KEY_RETRIEVAL: "true" }).allowPublicKeyRetrieval, true);
  assert.equal(buildPoolConfig({ DB_HOST: "localhost" }).allowPublicKeyRetrieval, undefined);
});

test("refuses unencrypted retrieval for remote hosts", () => {
  assert.throws(
    () => buildPoolConfig({ DB_HOST: "db.example.test", DB_ALLOW_PUBLIC_KEY_RETRIEVAL: "true" }),
    /restricted to DB_HOST=localhost or 127\.0\.0\.1/
  );
});

test("uses verified TLS for remote hosts and does not enable public key retrieval", () => {
  const config = buildPoolConfig({ DB_HOST: "db.example.test", DB_SSL: "true", DB_ALLOW_PUBLIC_KEY_RETRIEVAL: "true" });
  assert.equal(config.ssl.rejectUnauthorized, true);
  assert.equal(config.ssl.verifyIdentity, true);
  assert.equal(config.allowPublicKeyRetrieval, undefined);
});

test("loads a trusted server public key without enabling retrieval", () => {
  const keyPath = path.join(os.tmpdir(), `salesfinder-mysql-key-${process.pid}.pem`);
  fs.writeFileSync(keyPath, "trusted test key");
  try {
    const config = buildPoolConfig({ DB_HOST: "db.example.test", DB_SERVER_PUBLIC_KEY: keyPath });
    assert.equal(config.serverPublicKey, "trusted test key");
    assert.equal(config.allowPublicKeyRetrieval, undefined);
  } finally {
    fs.rmSync(keyPath, { force: true });
  }
});
