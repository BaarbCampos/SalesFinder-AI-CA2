const mysql = require("mysql2/promise");
const fs = require("node:fs");

function enabled(value) {
  return typeof value === "string" && value.trim().toLowerCase() === "true";
}

function readConfiguredFile(value, description) {
  if (!value) return undefined;
  try {
    return fs.readFileSync(value, "utf8");
  } catch (error) {
    throw new Error(`${description} could not be read: ${error.message}`);
  }
}

function buildPoolConfig(env = process.env) {
  const host = env.DB_HOST || "localhost";
  const localHost = host === "localhost" || host === "127.0.0.1";
  const ca = readConfiguredFile(env.DB_SSL_CA, "DB_SSL_CA");
  const cert = readConfiguredFile(env.DB_SSL_CERT, "DB_SSL_CERT");
  const key = readConfiguredFile(env.DB_SSL_KEY, "DB_SSL_KEY");
  const tlsRequested = enabled(env.DB_SSL) || Boolean(ca || cert || key);
  const ssl = tlsRequested
    ? { rejectUnauthorized: true, verifyIdentity: true, ...(ca ? { ca } : {}), ...(cert ? { cert } : {}), ...(key ? { key } : {}) }
    : undefined;
  const serverPublicKey = readConfiguredFile(env.DB_SERVER_PUBLIC_KEY, "DB_SERVER_PUBLIC_KEY");
  const allowRequested = enabled(env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL);
  if (allowRequested && !localHost && !tlsRequested && !serverPublicKey) {
    throw new Error("DB_ALLOW_PUBLIC_KEY_RETRIEVAL is restricted to DB_HOST=localhost or 127.0.0.1; configure TLS or DB_SERVER_PUBLIC_KEY for a remote database.");
  }

  const config = {
    host,
    user: env.DB_USER || "root",
    password: env.DB_PASSWORD || "",
    database: env.DB_NAME || "salesfinder",
    waitForConnections: true,
    connectionLimit: 10,
  };
  if (ssl) config.ssl = ssl;
  if (serverPublicKey) config.serverPublicKey = serverPublicKey;
  if (allowRequested && localHost && !tlsRequested && !serverPublicKey) config.allowPublicKeyRetrieval = true;
  return config;
}

const pool = mysql.createPool(buildPoolConfig());

pool.buildPoolConfig = buildPoolConfig;
module.exports = pool;
