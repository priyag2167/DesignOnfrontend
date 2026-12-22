import { lazy, Suspense, useEffect, useState } from 'react';
import { api, errorMessage } from '../../services/apiClient';
import { Icon } from './Icon';
import { SourceSheet, type SheetTools } from './SourceSheet';
const PdfPreview = lazy(() => import('./PdfPreview'));
export function DocumentPreview({
  path,
  contentType,
  title,
  page = 1,
  markers,
  onPick,
}: {
  path: string;
  contentType: string;
  title: string;
  page?: number;
} & SheetTools) {
  const [result, setResult] = useState<{ path: string; url?: string; error?: string }>({
    path: '',
  });
  useEffect(() => {
    let url = '';
    let active = true;
    const controller = new AbortController();
    api
      .get(path, { responseType: 'blob', signal: controller.signal })
      .then(({ data }) => {
        if (active) {
          url = URL.createObjectURL(data);
          setResult({ path, url });
        }
      })
      .catch((error) => {
        if (active) setResult({ path, error: errorMessage(error) });
      });
    return () => {
      active = false;
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [path]);
  if (result.path !== path) return <div className="preview-loading">Loading private document…</div>;
  if (result.error) return <div className="preview-loading">{result.error}</div>;
  if (contentType.startsWith('image/'))
    return (
      <div className="image-preview">
        <SourceSheet page={page} markers={markers} onPick={onPick}>
          <img
            src={result.url}
            alt={title}
            style={{ width: '100%', height: 'auto', display: 'block', maxHeight: 'none' }}
          />
        </SourceSheet>
      </div>
    );
  if (contentType === 'application/pdf')
    return (
      <Suspense fallback={<div className="preview-loading">Loading PDF viewer…</div>}>
        <PdfPreview
          key={`${path}:${page}`}
          url={result.url!}
          title={title}
          initialPage={page}
          markers={markers}
          onPick={onPick}
        />
      </Suspense>
    );
  return (
    <div className="preview-loading">
      <Icon name="documents" size={40} />
      <h3>{title}</h3>
      <p>Use extracted text to review this document, or download the original.</p>
    </div>
  );
}
