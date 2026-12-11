import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  STANDALONE_HTML_MARKER,
  verifyStandaloneHtmlBytes,
  verifyZipArchiveBytes,
} from './downloadVerification.ts';

test('verifyZipArchiveBytes rejects SPA index.html disguised as a .zip file', () => {
  const fakeZipHtml = new TextEncoder().encode(
    '<!doctype html><html lang="en"><head><title>App</title></head><body><div id="root"></div>' +
      'x'.repeat(2000) +
      '</body></html>'
  );
  const res = verifyZipArchiveBytes(fakeZipHtml);
  assert.equal(res.valid, false);
});

test('verifyZipArchiveBytes rejects truncated buffer missing EOCD', () => {
  const truncated = new Uint8Array(2048);
  truncated[0] = 0x50;
  truncated[1] = 0x4b;
  truncated[2] = 0x03;
  truncated[3] = 0x04;
  const res = verifyZipArchiveBytes(truncated);
  assert.equal(res.valid, false);
});

test('verifyZipArchiveBytes accepts built public/downloads/JMD-ICAO-MET-Setup-Package.zip', () => {
  const zipPath = path.resolve(process.cwd(), 'public/downloads/JMD-ICAO-MET-Setup-Package.zip');
  assert.equal(fs.existsSync(zipPath), true, 'Setup ZIP must exist in public/downloads/');
  const buf = fs.readFileSync(zipPath);
  const res = verifyZipArchiveBytes(buf);
  assert.equal(res.valid, true, res.reason);
});

test('verifyStandaloneHtmlBytes rejects small SPA shell and accepts marked standalone HTML', () => {
  const spaShell = new TextEncoder().encode(
    '<!doctype html><html><body><script type="module" src="/src/main.tsx"></script></body></html>'
  );
  assert.equal(verifyStandaloneHtmlBytes(spaShell).valid, false);

  const validStandalone = new TextEncoder().encode(
    `<!doctype html>\n${STANDALONE_HTML_MARKER}\n<html><body>${'a'.repeat(60_000)}</body></html>`
  );
  assert.equal(verifyStandaloneHtmlBytes(validStandalone).valid, true);
});
