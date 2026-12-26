async function fetchWithTimeout(url, options = {}, timeoutMs = 15000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (error) {
    if (controller.signal.aborted) throw new Error(`Request timed out after ${timeoutMs} ms.`);
    let host = "the remote service";
    try { host = new URL(url).hostname; } catch { /* Keep the generic service name for invalid URLs. */ }
    throw new Error(`Could not reach ${host}. Check the backend's internet connection and try again.`);
  } finally {
    clearTimeout(timeout);
  }
}

module.exports = { fetchWithTimeout };
