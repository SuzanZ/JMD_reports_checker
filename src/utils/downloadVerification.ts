/**
 * Binary integrity checks for downloadable setup packages so a Service Worker
 * or SPA fallback HTML page can never be saved to disk as a corrupted .zip or
 * broken offline .html file.
 */

export const STANDALONE_HTML_MARKER = '<!-- JMD_OFFLINE_STANDALONE_EDITION -->';

export interface DownloadCheckResult {
  valid: boolean;
  reason?: string;
}

/**
 * Verifies that an ArrayBuffer / Uint8Array is a structurally valid PKZIP archive:
 * - Starts with Local File Header signature PK\x03\x04 (0x50 0x4B 0x03 0x04)
 * - Contains End of Central Directory (EOCD) signature PK\x05\x06 near the end
 * - Has a non-trivial payload size (> 1 KB)
 */
export function verifyZipArchiveBytes(data: Uint8Array | ArrayBuffer): DownloadCheckResult {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);

  if (bytes.byteLength < 1024) {
    return {
      valid: false,
      reason: 'Archive payload is unexpectedly small or truncated.',
    };
  }

  // PK\x03\x04 local file header magic bytes
  if (
    bytes[0] !== 0x50 ||
    bytes[1] !== 0x4b ||
    bytes[2] !== 0x03 ||
    bytes[3] !== 0x04
  ) {
    return {
      valid: false,
      reason: 'Downloaded file does not have a valid PKZIP header (possible HTML/SPA fallback response).',
    };
  }

  // Search backward within the last 65,557 bytes (max EOCD + comment length) for PK\x05\x06
  const searchStart = Math.max(0, bytes.byteLength - 65557);
  let hasEocd = false;
  for (let i = bytes.byteLength - 22; i >= searchStart; i--) {
    if (
      bytes[i] === 0x50 &&
      bytes[i + 1] === 0x4b &&
      bytes[i + 2] === 0x05 &&
      bytes[i + 3] === 0x06
    ) {
      hasEocd = true;
      break;
    }
  }

  if (!hasEocd) {
    return {
      valid: false,
      reason: 'Archive is missing its End-of-Central-Directory (EOCD) record.',
    };
  }

  return { valid: true };
}

/**
 * Verifies that a downloaded standalone HTML edition is the actual bundled
 * offline file and NOT the web app's shell index.html.
 */
export function verifyStandaloneHtmlBytes(data: Uint8Array | ArrayBuffer): DownloadCheckResult {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);

  if (bytes.byteLength < 50_000) {
    return {
      valid: false,
      reason: 'Standalone HTML payload is unexpectedly small (possible SPA shell fallback).',
    };
  }

  const headText = new TextDecoder('utf-8', { fatal: false }).decode(bytes.subarray(0, 4096));
  const lowerHead = headText.toLowerCase();

  if (!lowerHead.includes('<!doctype html') && !lowerHead.includes('<html')) {
    return {
      valid: false,
      reason: 'Downloaded file is not a valid HTML document.',
    };
  }

  if (headText.includes('/src/main.tsx')) {
    return {
      valid: false,
      reason: 'Received development index.html instead of the standalone offline edition.',
    };
  }

  const tailText = new TextDecoder('utf-8', { fatal: false }).decode(
    bytes.subarray(Math.max(0, bytes.byteLength - 4096))
  );
  if (!headText.includes(STANDALONE_HTML_MARKER) && !tailText.includes(STANDALONE_HTML_MARKER)) {
    return {
      valid: false,
      reason: 'Standalone offline edition marker not found in downloaded HTML.',
    };
  }

  return { valid: true };
}
