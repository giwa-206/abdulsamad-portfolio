import { AlertCircle, Download, Loader2, ZoomIn, ZoomOut } from 'lucide-react';
import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy } from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { useEffect, useRef, useState } from 'react';
import { fetchCvPdfBytes } from '../utils/cvDownload';

GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PdfCanvasViewerProps {
  primaryUrl: string;
  fallbackUrl: string;
  fileName: string;
  onDownloadClick: () => void;
  downloading?: boolean;
}

export function PdfCanvasViewer({
  primaryUrl,
  fallbackUrl,
  fileName,
  onDownloadClick,
  downloading = false,
}: PdfCanvasViewerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pagesHostRef = useRef<HTMLDivElement | null>(null);
  const pdfDocRef = useRef<PDFDocumentProxy | null>(null);
  const loadingTaskRef = useRef<ReturnType<typeof getDocument> | null>(null);

  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [numPages, setNumPages] = useState<number>(0);
  const [zoom, setZoom] = useState<number>(1);
  const [containerWidth, setContainerWidth] = useState<number>(820);

  // Measure container width responsively
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateWidth = () => {
      const next = Math.max(280, Math.floor(el.clientWidth - 32));
      setContainerWidth(next);
    };

    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Load PDF bytes once per URL change
  useEffect(() => {
    let cancelled = false;

    const loadPdf = async () => {
      setStatus('loading');
      setErrorMessage(null);
      try {
        const { bytes } = await fetchCvPdfBytes({ primaryUrl, fallbackUrl });
        if (cancelled) return;

        if (loadingTaskRef.current) {
          void loadingTaskRef.current.destroy();
          loadingTaskRef.current = null;
        }

        const loadingTask = getDocument({ data: bytes });
        loadingTaskRef.current = loadingTask;
        const doc = await loadingTask.promise;
        if (cancelled) {
          void loadingTask.destroy();
          return;
        }

        pdfDocRef.current = doc;
        setNumPages(doc.numPages);
        setStatus('ready');
      } catch (err) {
        if (cancelled) return;
        setErrorMessage(
          err instanceof Error ? err.message : 'Unable to render the PDF preview right now.',
        );
        setStatus('error');
      }
    };

    void loadPdf();

    return () => {
      cancelled = true;
      pdfDocRef.current = null;
      if (loadingTaskRef.current) {
        void loadingTaskRef.current.destroy();
        loadingTaskRef.current = null;
      }
    };
  }, [primaryUrl, fallbackUrl]);

  // Render pages onto HiDPI canvases whenever document, containerWidth, or zoom changes
  useEffect(() => {
    if (status !== 'ready' || !pdfDocRef.current || !pagesHostRef.current) return;

    let cancelled = false;
    const host = pagesHostRef.current;
    const doc = pdfDocRef.current;

    const renderPages = async () => {
      host.innerHTML = '';
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetCssWidth = Math.min(containerWidth, 860) * zoom;

      for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
        if (cancelled) return;
        const page = await doc.getPage(pageNumber);
        if (cancelled) return;

        const baseViewport = page.getViewport({ scale: 1 });
        const scale = targetCssWidth / baseViewport.width;
        const viewport = page.getViewport({ scale });

        const pageWrapper = document.createElement('div');
        pageWrapper.className =
          'mx-auto overflow-hidden rounded-lg bg-white shadow-xl ring-1 ring-black/15';
        pageWrapper.style.width = `${Math.floor(viewport.width)}px`;

        const canvas = document.createElement('canvas');
        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;
        canvas.style.display = 'block';
        canvas.setAttribute('aria-label', `${fileName} page ${pageNumber} of ${doc.numPages}`);

        const ctx = canvas.getContext('2d');
        if (!ctx) continue;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        pageWrapper.appendChild(canvas);
        host.appendChild(pageWrapper);

        await page.render({ canvas, canvasContext: ctx, viewport }).promise;
      }
    };

    void renderPages();

    return () => {
      cancelled = true;
    };
  }, [status, containerWidth, zoom, fileName]);

  return (
    <div ref={containerRef} className="w-full">
      {/* Compact Viewer Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] bg-[#10131C] px-4 py-2.5 text-xs text-[#9BA1AE]">
        <span className="font-mono text-[#C8CDD8]">
          {status === 'ready'
            ? `${numPages} ${numPages === 1 ? 'page' : 'pages'} · Rendered PDF`
            : status === 'loading'
              ? 'Loading PDF document...'
              : 'PDF Preview Unavailable'}
        </span>

        {status === 'ready' && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.15).toFixed(2))))}
              aria-label="Zoom out PDF"
              disabled={zoom <= 0.75}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-white/[0.1] bg-[#0B0D14] text-[#C8CDD8] hover:border-white/25 hover:text-white disabled:opacity-40 cursor-pointer"
            >
              <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <span className="min-w-[48px] text-center font-mono text-[11px] text-white tabular-nums">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.45, Number((z + 0.15).toFixed(2))))}
              aria-label="Zoom in PDF"
              disabled={zoom >= 1.45}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-white/[0.1] bg-[#0B0D14] text-[#C8CDD8] hover:border-white/25 hover:text-white disabled:opacity-40 cursor-pointer"
            >
              <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {/* Viewer Surface */}
      <div className="max-h-[920px] overflow-auto bg-[#0A0C12] p-4 sm:p-6">
        {status === 'loading' && (
          <div className="flex min-h-[360px] flex-col items-center justify-center gap-3 text-sm text-[#9BA1AE]">
            <Loader2 className="h-6 w-6 animate-spin text-[#60A5FA]" aria-hidden="true" />
            <span>Rendering {fileName}...</span>
          </div>
        )}

        {status === 'error' && (
          <div className="flex min-h-[320px] flex-col items-center justify-center gap-4 text-center">
            <AlertCircle className="h-8 w-8 text-amber-400" aria-hidden="true" />
            <div className="max-w-md">
              <p className="text-sm font-medium text-white">
                {errorMessage || 'Could not render the inline PDF preview.'}
              </p>
              <p className="mt-1 text-xs text-[#9BA1AE]">
                You can still download the complete PDF resume directly below.
              </p>
            </div>
            <button
              type="button"
              onClick={onDownloadClick}
              disabled={downloading}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-medium text-white hover:bg-[#3B82F6] disabled:opacity-60 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{downloading ? 'Downloading...' : `Download ${fileName}`}</span>
            </button>
          </div>
        )}

        <div
          ref={pagesHostRef}
          className={status === 'ready' ? 'flex flex-col items-center gap-6' : 'hidden'}
        />
      </div>
    </div>
  );
}
