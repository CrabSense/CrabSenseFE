// Notify other tabs only after the API confirms a change. Always re-read from the server.
function openChannel(name = "crabsense:ras-layout") {
  try {
    return typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(name) : null;
  } catch {
    return null;
  }
}

// Do not reload the rail editor (and interrupt a scan) on each AI result.
export function notifyStockChange() {
  const channel = openChannel("crabsense:stock");
  channel?.postMessage(null);
  channel?.close();
}

export function onStockChange(callback) {
  const channel = openChannel("crabsense:stock");
  if (channel) channel.onmessage = callback;
  return () => channel?.close();
}

// Refresh only the treatment models, leaving camera scans and box selection intact.
export function notifyRasChange(areaId) {
  const channel = openChannel("crabsense:ras-flow");
  channel?.postMessage(areaId);
  channel?.close();
}

export function onRasChange(callback) {
  const channel = openChannel("crabsense:ras-flow");
  if (channel) channel.onmessage = event => callback(event.data);
  return () => channel?.close();
}

export function notifyRackChange(areaId) {
  const channel = openChannel();
  channel?.postMessage(areaId ?? null);
  channel?.close();
  return Boolean(channel);
}

export function onRackChange(callback) {
  const channel = openChannel();
  if (!channel) {
    window.addEventListener("focus", callback);
    return () => window.removeEventListener("focus", callback);
  }
  channel.onmessage = callback;
  return () => channel.close();
}
