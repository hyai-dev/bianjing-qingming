// The SDK is optional and may be injected after startup. Never load it off-site.
export function canSaveToAlbum(host = globalThis) {
  return typeof host.toy?.saveImageToAlbum === "function";
}

// Called by a user gesture. Keep the preview and the direct download available
// even when the host reports an unsupported client or never responds.
export async function saveToAlbum(png, host = globalThis) {
  if (!canSaveToAlbum(host) || !png.startsWith("data:image/png;base64,")) return false;
  const base64 = png.slice(png.indexOf(",") + 1);
  if (base64.length > 5 * 1024 * 1024) return false;
  let timer;
  try {
    const result = await Promise.race([
      host.toy.saveImageToAlbum({ base64 }),
      new Promise(resolve => { timer = setTimeout(() => resolve(false), 6000); }),
    ]);
    return result !== false && result?.success !== false && !result?.code && !result?.error;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}
