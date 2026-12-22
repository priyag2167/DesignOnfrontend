import type { ReactNode } from 'react';
export interface SourceMarker {
  id: string;
  x: number;
  y: number;
  page: number;
  label: string;
  onSelect?: () => void;
}
export interface SheetTools {
  markers?: SourceMarker[];
  onPick?: (x: number, y: number, page: number) => void;
}
export function SourceSheet({
  children,
  page,
  markers = [],
  onPick,
  width = '100%',
}: SheetTools & { children: ReactNode; page: number; width?: string }) {
  return (
    <div className="source-sheet" style={{ position: 'relative', width }}>
      {children}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          cursor: onPick ? 'crosshair' : undefined,
          pointerEvents: onPick ? 'auto' : 'none',
        }}
        onClick={(e) => {
          if (!onPick) return;
          const bounds = e.currentTarget.getBoundingClientRect();
          onPick(
            Math.min(1, Math.max(0, (e.clientX - bounds.left) / bounds.width)),
            Math.min(1, Math.max(0, (e.clientY - bounds.top) / bounds.height)),
            page,
          );
        }}
      >
        {markers
          .filter((m) => m.page === page)
          .map((m) => (
            <button
              key={m.id}
              className="drawing-marker"
              style={{ left: `${m.x * 100}%`, top: `${m.y * 100}%`, pointerEvents: 'auto' }}
              aria-label={m.label}
              title={m.label}
              onClick={(e) => {
                e.stopPropagation();
                m.onSelect?.();
              }}
            >
              {m.label.split(':').at(-1)}
            </button>
          ))}
      </div>
    </div>
  );
}
