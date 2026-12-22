import { useEffect, useRef, useState } from 'react';
import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { Icon } from './Icon';
import { SourceSheet, type SheetTools } from './SourceSheet';

GlobalWorkerOptions.workerSrc = workerUrl;

export default function PdfPreview({
  url,
  title,
  initialPage,
  markers,
  onPick,
}: {
  url: string;
  title: string;
  initialPage: number;
} & SheetTools) {
  const [document, setDocument] = useState<PDFDocumentProxy | null>(null);
  const [page, setPage] = useState(initialPage);
  const [zoom, setZoom] = useState(100);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    // Render only page graphics and text. Do not enable PDF actions, JavaScript or XFA.
    const task = getDocument({ url, enableXfa: false });
    task.promise
      .then((pdf) => {
        if (active) {
          setDocument(pdf);
          setPage(Math.max(1, Math.min(initialPage, pdf.numPages)));
        }
      })
      .catch(() => {
        if (active)
          setError('This PDF could not be previewed. Download the original to review it.');
      });
    return () => {
      active = false;
      void task.destroy().catch(() => {});
    };
  }, [url, initialPage]);
  if (error)
    return (
      <div className="preview-loading" role="alert">
        {error}
      </div>
    );
  if (!document) return <div className="preview-loading">Loading private PDF…</div>;
  return (
    <section className="pdf-preview" aria-label={title}>
      <div className="pdf-toolbar">
        <button
          className="icon-button"
          aria-label="Previous PDF page"
          disabled={page <= 1}
          onClick={() => setPage(page - 1)}
        >
          <Icon name="arrow" size={17} style={{ transform: 'rotate(180deg)' }} />
        </button>
        <span aria-live="polite">
          Page {page} of {document.numPages}
        </span>
        <button
          className="icon-button"
          aria-label="Next PDF page"
          disabled={page >= document.numPages}
          onClick={() => setPage(page + 1)}
        >
          <Icon name="arrow" size={17} />
        </button>
        <label>
          Zoom{' '}
          <select
            aria-label="PDF zoom"
            value={zoom}
            onChange={(event) => setZoom(Number(event.target.value))}
          >
            <option value={100}>Fit width</option>
            <option value={150}>150%</option>
            <option value={200}>200%</option>
          </select>
        </label>
      </div>
      <PdfPage
        key={`${page}:${zoom}`}
        pdf={document}
        page={page}
        zoom={zoom}
        title={title}
        markers={markers}
        onPick={onPick}
      />
    </section>
  );
}

function PdfPage({
  pdf,
  page,
  zoom,
  title,
  markers,
  onPick,
}: {
  pdf: PDFDocumentProxy;
  page: number;
  zoom: number;
  title: string;
} & SheetTools) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState({ ready: false, text: '', error: '' });
  useEffect(() => {
    let active = true;
    let cancel: (() => void) | undefined;
    void (async () => {
      try {
        const source = await pdf.getPage(page);
        if (!active || !canvas.current) return;
        const viewport = source.getViewport({
          scale: Math.min(1800 / source.getViewport({ scale: 1 }).width, 4),
        });
        const target = canvas.current;
        target.width = Math.ceil(viewport.width);
        target.height = Math.ceil(viewport.height);
        const task = source.render({ canvas: target, viewport });
        cancel = () => task.cancel();
        const [text] = await Promise.all([source.getTextContent(), task.promise]);
        if (active)
          setState({
            ready: true,
            text: text.items.map((item) => ('str' in item ? item.str : '')).join(' '),
            error: '',
          });
      } catch {
        if (active)
          setState({
            ready: false,
            text: '',
            error: 'This page could not be displayed. Download the PDF to review it.',
          });
      }
    })();
    return () => {
      active = false;
      cancel?.();
    };
  }, [pdf, page]);
  return (
    <div className="pdf-canvas" aria-busy={!state.ready && !state.error}>
      {state.error ? (
        <p role="alert">{state.error}</p>
      ) : (
        <>
          {!state.ready && <p role="status">Rendering page…</p>}
          <SourceSheet
            page={page}
            markers={state.ready ? markers : []}
            onPick={state.ready ? onPick : undefined}
            width={`${zoom}%`}
          >
            <canvas
              ref={canvas}
              role="img"
              aria-label={`${title}, page ${page}`}
              data-rendered={state.ready}
              style={{ width: '100%', display: state.ready ? 'block' : 'none' }}
            />
          </SourceSheet>
          {state.ready && (
            <details className="pdf-accessible-text">
              <summary>Read page text</summary>
              <p>{state.text || 'This page contains an image. Review the drawing visually.'}</p>
            </details>
          )}
        </>
      )}
    </div>
  );
}
