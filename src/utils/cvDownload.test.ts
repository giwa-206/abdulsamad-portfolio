import assert from 'node:assert/strict';
import test from 'node:test';
import { fetchCvPdfBytes, isPdfMagicBytes } from './cvDownload';

const VALID_PDF_BYTES = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);
const HTML_BYTES = new TextEncoder().encode('<!doctype html><html></html>');

test('isPdfMagicBytes identifies valid %PDF- headers and rejects non-PDF content', () => {
  assert.equal(isPdfMagicBytes(VALID_PDF_BYTES), true);
  assert.equal(isPdfMagicBytes(HTML_BYTES), false);
  assert.equal(isPdfMagicBytes(new Uint8Array([0x25, 0x50])), false);
});

test('fetchCvPdfBytes returns primary PDF when valid', async () => {
  const calls: string[] = [];
  const mockFetch = (async (input: RequestInfo | URL) => {
    calls.push(String(input));
    return new Response(VALID_PDF_BYTES, {
      status: 200,
      headers: { 'Content-Type': 'application/pdf' },
    });
  }) as typeof fetch;

  const result = await fetchCvPdfBytes({
    primaryUrl: '/api/cv/download',
    fallbackUrl: '/assets/aistudio/Abdulsamad_Giwa_Full_Stack_Developer_Resume_ed71d2cc.pdf',
    fetchImpl: mockFetch,
  });

  assert.equal(result.sourceUrl, '/api/cv/download');
  assert.equal(result.bytes.byteLength, VALID_PDF_BYTES.byteLength);
  assert.deepEqual(calls, ['/api/cv/download']);
});

test('fetchCvPdfBytes falls back to bundled PDF asset when primary endpoint fails or returns HTML', async () => {
  const calls: string[] = [];
  const mockFetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    calls.push(url);
    if (url === '/api/cv/download') {
      return new Response(HTML_BYTES, {
        status: 200,
        headers: { 'Content-Type': 'text/html' },
      });
    }
    return new Response(VALID_PDF_BYTES, {
      status: 200,
      headers: { 'Content-Type': 'application/pdf' },
    });
  }) as typeof fetch;

  const result = await fetchCvPdfBytes({
    primaryUrl: '/api/cv/download',
    fallbackUrl: '/assets/aistudio/Abdulsamad_Giwa_Full_Stack_Developer_Resume_ed71d2cc.pdf',
    fetchImpl: mockFetch,
  });

  assert.equal(
    result.sourceUrl,
    '/assets/aistudio/Abdulsamad_Giwa_Full_Stack_Developer_Resume_ed71d2cc.pdf',
  );
  assert.equal(result.bytes.byteLength, VALID_PDF_BYTES.byteLength);
  assert.equal(calls.length, 2);
});
