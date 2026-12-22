import type { ReactNode } from 'react';
import './busy-indicator.css';

export function Spinner() {
  return <span className="busy-spinner" aria-hidden="true" />;
}

export function BusyStatus({
  title,
  children,
  progress,
}: {
  title: string;
  children?: ReactNode;
  progress?: number;
}) {
  return (
    <div className="busy-status" role="status" aria-live="polite" aria-atomic="true">
      <Spinner />
      <div className="busy-status-copy">
        <strong>{title}</strong>
        {children && <div className="busy-status-detail">{children}</div>}
        {progress !== undefined && (
          <progress aria-label="File upload progress" value={progress} max={100} />
        )}
      </div>
    </div>
  );
}
