export interface CvFetchOptions {
  primaryUrl: string;
  fallbackUrl: string;
  fetchImpl?: typeof fetch;
}

export interface CvDownloadOptions extends CvFetchOptions {
  fileName: string;
}

const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46, 0x2d]; // %PDF-

export function isPdfMagicBytes(bytes: Uint8Array): boolean {
  if (bytes.byteLength < PDF_MAGIC.length) {
    return false;
  }
  for (let i = 0; i < PDF_MAGIC.length; i += 1) {
    if (bytes[i] !== PDF_MAGIC[i]) {
      return false;
    }
  }
  return true;
}

async function tryFetchPdfUrl(
  url: string,
  fetchImpl: typeof fetch,
): Promise<Uint8Array | null> {
  if (!url) return null;
  try {
    const response = await fetchImpl(url, { cache: 'no-store' });
    if (!response.ok) return null;
    const buffer = await response.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    if (!isPdfMagicBytes(bytes)) {
      return null;
    }
    return bytes;
  } catch {
    return null;
  }
}

/**
 * Loads the CV PDF bytes from the primary URL (e.g. /api/cv/download),
 * automatically falling back to the bundled static PDF asset if the primary
 * endpoint is unavailable or does not return a valid PDF binary.
 */
export async function fetchCvPdfBytes({
  primaryUrl,
  fallbackUrl,
  fetchImpl = fetch,
}: CvFetchOptions): Promise<{ bytes: Uint8Array; sourceUrl: string }> {
  const candidates =
    primaryUrl === fallbackUrl ? [primaryUrl] : [primaryUrl, fallbackUrl];

  for (const url of candidates) {
    const bytes = await tryFetchPdfUrl(url, fetchImpl);
    if (bytes) {
      return { bytes, sourceUrl: url };
    }
  }

  throw new Error('Unable to load the CV PDF file.');
}

/**
 * Reliably downloads the CV PDF across desktop browsers, mobile browsers,
 * and cross-origin preview iframes by fetching validated PDF bytes into a Blob
 * and triggering a synthetic anchor download.
 */
export async function downloadPortfolioCv({
  primaryUrl,
  fallbackUrl,
  fileName,
  fetchImpl = fetch,
}: CvDownloadOptions): Promise<{ sizeBytes: number; sourceUrl: string }> {
  const { bytes, sourceUrl } = await fetchCvPdfBytes({
    primaryUrl,
    fallbackUrl,
    fetchImpl,
  });

  const safeBytes = new Uint8Array(bytes.byteLength);
  safeBytes.set(bytes);
  const blob = new Blob([safeBytes], { type: 'application/pdf' });
  const objectUrl = URL.createObjectURL(blob);

  try {
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`;
    anchor.rel = 'noopener noreferrer';
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  } finally {
    window.setTimeout(() => {
      URL.revokeObjectURL(objectUrl);
    }, 30_000);
  }

  return { sizeBytes: bytes.byteLength, sourceUrl };
}
