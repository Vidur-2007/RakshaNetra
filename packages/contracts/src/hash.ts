/** SHA-256 as 64 lowercase hex characters. Web Crypto: browser, Node 22 and the extension. */
export async function sha256Hex(data: Blob | ArrayBuffer | Uint8Array | string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', await toBytes(data));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

async function toBytes(
  data: Blob | ArrayBuffer | Uint8Array | string,
): Promise<Uint8Array<ArrayBuffer>> {
  if (typeof data === 'string') return new TextEncoder().encode(data);
  // copied, so a view over a larger or shared buffer hashes only its own bytes
  if (ArrayBuffer.isView(data)) return new Uint8Array(data);
  if (typeof Blob !== 'undefined' && data instanceof Blob) {
    return new Uint8Array(await readBlob(data));
  }
  return new Uint8Array(data as ArrayBuffer);
}

/** Blob.arrayBuffer, or FileReader where a DOM lacks it (jsdom in tests). */
function readBlob(blob: Blob): Promise<ArrayBuffer> {
  if (typeof blob.arrayBuffer === 'function') return blob.arrayBuffer();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error ?? new Error('could not read the file'));
    reader.readAsArrayBuffer(blob);
  });
}
