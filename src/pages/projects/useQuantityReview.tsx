import { useState } from 'react';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import { api, errorMessage } from '../../services/apiClient';
import { saved } from '../../hooks/useAction';
import { Icon } from '../../components/common/Icon';
import type { Document, Takeoff } from '../../types';

export interface QuantityReviewSnapshot {
  revision: number;
  missing?: { id: string; label: string }[];
  items: (Takeoff & { fingerprint: string })[];
}

export function useQuantityReview({
  projectId,
  snapshot,
  documents,
  refresh,
}: {
  projectId: string;
  snapshot?: QuantityReviewSnapshot;
  documents: Document[];
  refresh: () => Promise<unknown>;
}) {
  const [checked, setChecked] = useState<Record<string, string>>({});
  const [revision, setRevision] = useState<number | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const [reason, setReason] = useState(
    'Checked the selected quantities against their source drawings.',
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const items = snapshot?.items || [];
  const pending = items.filter((item) => !item.confirmed && item.calculation?.complete !== false);
  const selected = items.filter((item) => Object.hasOwn(checked, item.id));
  const count = Object.keys(checked).length;
  const stale =
    count > 0 &&
    (snapshot?.revision !== revision ||
      Object.entries(checked).some(
        ([id, fingerprint]) =>
          !items.some(
            (item) => item.id === id && !item.confirmed && item.fingerprint === fingerprint,
          ),
      ));
  const allSelected =
    pending.length > 0 && !stale && pending.every((item) => checked[item.id] === item.fingerprint);
  const someSelected =
    !allSelected && pending.some((item) => checked[item.id] === item.fingerprint);
  const clear = () => {
    setChecked({});
    setRevision(null);
  };
  function toggleAll() {
    if (allSelected) clear();
    else {
      setChecked(Object.fromEntries(pending.map((item) => [item.id, item.fingerprint])));
      setRevision(snapshot!.revision);
    }
    setAcknowledged(false);
  }
  function allCheckbox(name: string) {
    return (
      <input
        className="review-checkbox"
        type="checkbox"
        aria-label={name}
        checked={allSelected}
        ref={(input) => {
          if (input) input.indeterminate = someSelected;
        }}
        disabled={!pending.length || saving}
        onChange={toggleAll}
      />
    );
  }
  const staleMessage =
    'Quantities or project information changed. Clear the selection and check the current quantities again.';
  return {
    saving,
    headerCheckbox: allCheckbox('Select all pending quantities in table'),
    checkboxFor: (row: Takeoff) => (
      <input
        className="review-checkbox"
        type="checkbox"
        aria-label={`Select ${row.category}, ${row.building} / ${row.level}, ${row.quantity} ${row.unit}`}
        checked={!stale && Object.hasOwn(checked, row.id)}
        disabled={row.confirmed || row.calculation?.complete === false || saving}
        onChange={(event) => {
          const enabled = event.target.checked;
          const item = items.find((item) => item.id === row.id);
          if (!item || item.confirmed) return;
          setChecked((previous) => {
            const next = stale ? {} : { ...previous };
            if (enabled) next[row.id] = item.fingerprint;
            else delete next[row.id];
            return next;
          });
          setRevision(snapshot!.revision);
          setAcknowledged(false);
        }}
      />
    ),
    toolbar:
      snapshot && items.length > 0 ? (
        <div
          className="quantity-bulk-toolbar"
          role="region"
          aria-label="Drawing quantity selection"
        >
          <label className="quantity-select-all">
            {allCheckbox('Select all pending quantities')}
            Select all pending quantities ({pending.length})
          </label>
          <span className="muted">{count} selected</span>
          {count > 0 && (
            <button className="text-button" disabled={saving} onClick={clear}>
              Clear selection
            </button>
          )}
          <button
            className="button"
            disabled={!count || stale || count > 500 || saving}
            onClick={() => {
              setAcknowledged(false);
              setError('');
              setConfirming(true);
            }}
          >
            <Icon name="check" size={17} />
            Confirm selected quantities ({count})
          </button>
          <p className="quantity-selection-help">
            Select pending quantities across this project, then untick any you need to review
            separately. Confirmed rows are skipped.
          </p>
          {stale && (
            <p role="alert" className="review-error">
              {staleMessage}
            </p>
          )}
          {count > 500 && <p role="alert">Confirm up to 500 quantities at a time.</p>}
        </div>
      ) : null,
    dialog: confirming ? (
      <Dialog
        open
        fullWidth
        maxWidth="md"
        aria-labelledby="quantity-confirm-title"
        onClose={() => {
          if (!saving) setConfirming(false);
        }}
      >
        <DialogTitle id="quantity-confirm-title">
          Confirm {count} drawing {count === 1 ? 'quantity' : 'quantities'}
        </DialogTitle>
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            if (!acknowledged || !reason.trim() || !count || count > 500 || stale || saving) return;
            setSaving(true);
            setError('');
            try {
              const response = await api.post<{ confirmed: number }>(
                `/projects/${projectId}/takeoff/review`,
                {
                  expectedRevision: revision,
                  items: selected.map((item) => ({ id: item.id, fingerprint: checked[item.id] })),
                  sourcesReviewed: acknowledged,
                  reason: reason.trim(),
                },
              );
              clear();
              setConfirming(false);
              await saved(
                `${response.data.confirmed} drawing quantities confirmed. Remaining checks updated.`,
              );
            } catch (err) {
              setError(errorMessage(err));
              void refresh();
            } finally {
              setSaving(false);
            }
          }}
        >
          <DialogContent>
            <p className="dialog-description">
              Check the quantities, units, source pages and assumptions before confirming them
              together. Current pricing and unsent quotations will need a new review.
            </p>
            <div className="table-scroll quantity-confirm-table">
              <table>
                <thead>
                  <tr>
                    <th>Category / evidence</th>
                    <th>Building / level</th>
                    <th>Quantity</th>
                    <th>Source</th>
                  </tr>
                </thead>
                <tbody>
                  {selected.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <strong>{item.category}</strong>
                        <details className="row-evidence">
                          <summary>Evidence & assumptions</summary>
                          <p>{item.assumption}</p>
                        </details>
                      </td>
                      <td>
                        {item.building} / {item.level}
                      </td>
                      <td>
                        {item.quantity} {item.unit}
                      </td>
                      <td>
                        {item.documentId ? (
                          <>
                            {documents.find((document) => document.id === item.documentId)
                              ?.fileName || 'Source drawing'}
                            {item.page ? ` · page ${item.page}` : ''}
                          </>
                        ) : (
                          'Manual observation'
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {error && (
              <div role="alert" className="review-error">
                {error}
              </div>
            )}
            {stale && (
              <div role="alert" className="review-error">
                {staleMessage}
              </div>
            )}
            <label className="review-edit-label" htmlFor="quantity-review-note">
              Review note
            </label>
            <textarea
              id="quantity-review-note"
              className="review-note"
              required
              maxLength={1000}
              rows={2}
              disabled={saving}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
            <label className="review-acknowledgement">
              <input
                type="checkbox"
                checked={acknowledged}
                disabled={saving}
                onChange={(event) => setAcknowledged(event.target.checked)}
              />
              I checked the selected quantities and units against their sources.
            </label>
          </DialogContent>
          <DialogActions>
            <button
              className="button secondary"
              type="button"
              disabled={saving}
              onClick={() => setConfirming(false)}
            >
              Keep reviewing
            </button>
            <button
              className="button"
              type="submit"
              disabled={!acknowledged || !reason.trim() || !count || count > 500 || stale || saving}
            >
              {saving ? 'Confirming…' : 'Confirm quantities'}
              <Icon name="check" size={17} />
            </button>
          </DialogActions>
        </form>
      </Dialog>
    ) : null,
  };
}
