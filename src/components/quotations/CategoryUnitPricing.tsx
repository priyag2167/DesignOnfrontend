import { useState } from 'react';
import { FormDialog } from '../forms/FormDialog';
import { ProjectAnalysisSelection } from '../enquiries/ProjectAnalysisSelection';
import { Link } from 'react-router-dom';
import { useApi, useCan } from '../../hooks/useApi';
import { api, errorMessage } from '../../services/apiClient';
import { saved } from '../../hooks/useAction';
import { Panel, Loading, ErrorState, Notice } from '../common/UI';
import { Spinner } from '../common/BusyIndicator';
import { money } from '../../utils/format';
import './category-unit-pricing.css';

type PricingMode = 'Scope' | 'Quantities' | 'Combined';
interface UnitRate {
  category: string;
  unit: string;
  unitPrice: number | null;
  included: boolean;
  note: string;
}
interface Category {
  missing?: boolean;
  key: string;
  category: string;
  unit: string;
  quantity: number;
  pendingQuantity: number;
  pendingItems: number;
  sources: { itemId: string }[];
}
interface Snapshot {
  revision: number;
  mode: PricingMode;
  rates: UnitRate[];
  categories: Category[];
  blockers: string[];
  sources: {
    id: string;
    documentId: string | null;
    page: number | null;
    building: string;
    level: string;
    quantity: number;
    confirmed: boolean;
    reference: string;
    assumption: string;
    calculation?: string;
  }[];
}
interface Draft {
  revision: number;
  mode: PricingMode;
  rates: Record<string, UnitRate>;
}
const rateKey = (category: string, unit: string) => `${category.trim().toUpperCase()}|${unit}`;
export function CategoryUnitPricing({
  projectId,
  currency,
  onEditingChange,
}: {
  projectId: string;
  currency?: string;
  onEditingChange?: (editing: boolean) => void;
}) {
  const query = useApi<Snapshot>(`/projects/${projectId}/quantity-pricing`, true, true);
  const canEdit = useCan('projects.edit');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [manual, setManual] = useState<Category | null>(null);
  if (query.isPending) return <Loading />;
  if (query.error) return <ErrorState error={query.error} retry={query.refetch} />;
  const data = query.data;
  if (!data) return null;
  const originalRates = Object.fromEntries(data.rates.map((r) => [rateKey(r.category, r.unit), r]));
  const mode = draft?.mode ?? data.mode;
  const rates = draft?.rates ?? originalRates;
  const currentRate = (category: Category): UnitRate =>
    rates[category.key] ?? {
      category: category.category,
      unit: category.unit,
      unitPrice: null,
      included: true,
      note: '',
    };
  const edit = (update: (value: Draft) => Draft) => {
    onEditingChange?.(true);
    setDraft((old) =>
      update(old ?? { revision: data.revision, mode: data.mode, rates: originalRates }),
    );
  };
  const directTotal = data.categories.reduce((sum, c) => {
    const rate = currentRate(c);
    return (
      sum +
      (rate.included && rate.unitPrice !== null
        ? Math.round((c.quantity * rate.unitPrice + Number.EPSILON) * 100) / 100
        : 0)
    );
  }, 0);
  const missingPrices = data.categories.filter(
    (c) => currentRate(c).included && currentRate(c).unitPrice === null,
  ).length;
  const amount = (value: number) => (currency ? money(value, currency) : value.toFixed(2));
  return (
    <>
      <ProjectAnalysisSelection projectId={projectId} />
      <Panel
        title="Category prices per unit"
        subtitle="Review counts from the email and attachments, then decide your own unit prices. The final calculation uses confirmed quantities."
      >
        <form
          className="category-pricing"
          onSubmit={async (event) => {
            event.preventDefault();
            if (pending) return;
            setError('');
            setPending(true);
            onEditingChange?.(true);
            try {
              await api.put(`/projects/${projectId}/quantity-pricing`, {
                expectedRevision: draft?.revision ?? data.revision,
                mode,
                rates: data.categories.map(currentRate),
              });
              await saved('Category prices saved. Calculate fees to update the quotation total.');
              setDraft(null);
              onEditingChange?.(false);
            } catch (e) {
              setError(errorMessage(e));
            } finally {
              setPending(false);
            }
          }}
        >
          {error && (
            <div role="alert">
              <Notice tone="warning">{error}</Notice>
            </div>
          )}
          {draft && draft.revision !== data.revision && (
            <Notice tone="warning">
              Project quantities changed while you were editing. Your entries are retained. Refresh
              the rates before saving.
            </Notice>
          )}
          <label className="category-mode">
            Calculate fees using
            <select
              aria-label="Pricing method"
              disabled={!canEdit || pending}
              value={mode}
              onChange={(e) => edit((value) => ({ ...value, mode: e.target.value as PricingMode }))}
            >
              <option value="Scope">Scope hours and fixed fees</option>
              <option value="Quantities">Reviewed quantities × category prices</option>
              <option value="Combined">Category prices plus scope hours and fixed fees</option>
            </select>
          </label>
          <p className="muted">
            {mode === 'Quantities'
              ? 'Unit prices form the base fee. Scope still needs review; labour hours are optional.'
              : mode === 'Combined'
                ? 'Both components are charged. Check that the scope fees do not charge the same work twice.'
                : 'Your current scope/hour calculation is used. Save category prices now and select quantity pricing when ready.'}
          </p>
          {data.categories.length > 0 && (
            <p className="muted">
              Confirmed observations are added together. Check overlapping plans and email totals in
              Drawing quantities; correct or remove duplicates before confirming them.
            </p>
          )}
          {!data.categories.length ? (
            <Notice>
              No quantities have been extracted or entered yet.{' '}
              <Link to="?tab=takeoff">Review or add drawing quantities</Link>.
            </Notice>
          ) : (
            <div className="category-pricing-table">
              <table aria-label="Category unit prices" role="table">
                <thead role="rowgroup">
                  <tr role="row">
                    <th role="columnheader" scope="col">
                      Category / source
                    </th>
                    <th role="columnheader" scope="col">
                      Reviewed quantity
                    </th>
                    <th role="columnheader" scope="col">
                      Unit
                    </th>
                    <th role="columnheader" scope="col">
                      Unit price {currency ? `(${currency})` : ''}
                    </th>
                    <th role="columnheader" scope="col">
                      Amount excl. GST
                    </th>
                    <th role="columnheader" scope="col">
                      Include
                    </th>
                  </tr>
                </thead>
                <tbody role="rowgroup">
                  {data.categories.map((category) => {
                    const rate = currentRate(category);
                    const awaitingReview =
                      category.pendingItems > 0 &&
                      category.pendingItems === category.sources.length;
                    return (
                      <tr key={category.key} role="row">
                        <td data-label="Category / source" role="cell">
                          <strong>{category.category}</strong>
                          {category.sources.length > 0 ? (
                            <details>
                              <summary>
                                {category.sources.length} source{' '}
                                {category.sources.length === 1 ? 'observation' : 'observations'}
                              </summary>
                              {category.sources.map((source) => {
                                const item = data.sources.find((s) => s.id === source.itemId);
                                return (
                                  item && (
                                    <p key={item.id}>
                                      <b>
                                        {item.quantity} {category.unit}
                                      </b>{' '}
                                      · {item.building} / {item.level}
                                      <br />
                                      {item.documentId ? (
                                        <Link to={`?tab=documents&document=${item.documentId}`}>
                                          {item.reference} — page {item.page}
                                        </Link>
                                      ) : (
                                        item.reference
                                      )}
                                      <br />
                                      <small>
                                        {item.confirmed ? 'Confirmed' : 'Needs review'} ·{' '}
                                        {item.assumption}
                                        {item.calculation && (
                                          <>
                                            <br />
                                            {item.calculation}
                                          </>
                                        )}
                                      </small>
                                    </p>
                                  )
                                );
                              })}
                            </details>
                          ) : (
                            <small className="category-source-empty">
                              No source observations yet
                            </small>
                          )}
                          {!rate.included && (
                            <input
                              aria-label={`Exclusion reason for ${category.category}`}
                              placeholder="Why excluded?"
                              maxLength={1000}
                              required
                              disabled={!canEdit || pending}
                              value={rate.note}
                              onChange={(e) =>
                                edit((value) => ({
                                  ...value,
                                  rates: {
                                    ...value.rates,
                                    [category.key]: { ...rate, note: e.target.value },
                                  },
                                }))
                              }
                            />
                          )}
                        </td>
                        <td data-label="Reviewed quantity" role="cell">
                          <div className="category-quantity">
                            {category.missing ? (
                              <strong>Quantity needed</strong>
                            ) : awaitingReview ? (
                              <strong>Review needed</strong>
                            ) : (
                              <strong>{category.quantity.toLocaleString()}</strong>
                            )}
                            {category.missing && canEdit && (
                              <button
                                type="button"
                                className="text-button"
                                disabled={pending}
                                onClick={() => setManual(category)}
                              >
                                Enter reviewed quantity
                              </button>
                            )}
                            {category.pendingItems > 0 && (
                              <>
                                <small className="cell-sub">
                                  {category.pendingQuantity.toLocaleString()} {category.unit} in{' '}
                                  {category.pendingItems} unreviewed{' '}
                                  {category.pendingItems === 1 ? 'observation' : 'observations'}
                                </small>
                                <Link className="text-button" to="?tab=takeoff">
                                  Review quantities
                                </Link>
                              </>
                            )}
                          </div>
                        </td>
                        <td data-label="Unit" role="cell">
                          {category.unit}
                        </td>
                        <td
                          data-label={`Unit price${currency ? ` (${currency})` : ''}`}
                          role="cell"
                        >
                          <input
                            aria-label={`Unit price for ${category.category} (${category.unit})`}
                            type="number"
                            min="0.01"
                            max="1000000"
                            step="any"
                            value={rate.unitPrice ?? ''}
                            disabled={!canEdit || pending || !rate.included}
                            placeholder="Enter price"
                            onChange={(e) =>
                              edit((value) => ({
                                ...value,
                                rates: {
                                  ...value.rates,
                                  [category.key]: {
                                    ...rate,
                                    unitPrice:
                                      e.target.value === '' ? null : Number(e.target.value),
                                  },
                                },
                              }))
                            }
                          />
                        </td>
                        <td data-label="Amount excl. GST" role="cell" className="category-amount">
                          {!rate.included
                            ? 'Excluded'
                            : category.missing
                              ? 'Quantity needed'
                              : awaitingReview
                                ? 'Review quantity'
                                : rate.unitPrice === null
                                  ? 'Price needed'
                                  : amount(category.quantity * rate.unitPrice)}
                        </td>
                        <td data-label="Include" role="cell" className="category-include">
                          <input
                            type="checkbox"
                            aria-label={`Include ${category.category} (${category.unit})`}
                            checked={rate.included}
                            disabled={!canEdit || pending}
                            onChange={(e) =>
                              edit((value) => ({
                                ...value,
                                rates: {
                                  ...value.rates,
                                  [category.key]: { ...rate, included: e.target.checked },
                                },
                              }))
                            }
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <div className="category-pricing-total">
            <span>
              {missingPrices || data.categories.some((c) => c.missing || c.pendingItems > 0)
                ? `Partial category total — review missing counts and ${missingPrices} outstanding prices`
                : 'Direct category total before allowances and GST'}
            </span>
            <strong>{amount(directTotal)}</strong>
          </div>
          {data.blockers.length > 0 && mode !== 'Scope' && (
            <details>
              <summary>Remaining category pricing checks</summary>
              <ul>
                {data.blockers.map((message) => (
                  <li key={message}>{message}</li>
                ))}
              </ul>
            </details>
          )}
          <div className="category-pricing-actions">
            <Link className="text-button" to="?tab=takeoff">
              Review quantities and sources
            </Link>
            {canEdit && (
              <>
                <button
                  type="button"
                  className="button secondary"
                  disabled={pending}
                  onClick={async () => {
                    const refreshed = await query.refetch();
                    if (refreshed.isError) {
                      setError(errorMessage(refreshed.error));
                      return;
                    }
                    setDraft(null);
                    setError('');
                    onEditingChange?.(false);
                  }}
                >
                  Reload saved rates
                </button>
                <button className="button" disabled={pending} aria-busy={pending}>
                  {pending && <Spinner />}
                  {pending ? 'Saving…' : 'Save category prices'}
                </button>
              </>
            )}
          </div>
        </form>
      </Panel>
      {manual && (
        <FormDialog
          title={`Enter quantity — ${manual.category}`}
          description="Check the email and drawings before entering the total. Enter zero only when you have verified that this category is absent. Design services use 1 service and your fixed fee."
          fields={[
            {
              name: 'quantity',
              label: `Reviewed quantity (${manual.unit})`,
              type: 'number',
              min: 0,
              max: 1000000,
              required: true,
            },
            { name: 'building', label: 'Building / project', required: true, maxLength: 80 },
            { name: 'level', label: 'Level / coverage', required: true, maxLength: 80 },
            {
              name: 'assumption',
              label: 'Source evidence and count basis',
              type: 'textarea',
              required: true,
              maxLength: 2000,
            },
            {
              name: 'reviewed',
              label: 'I checked this quantity against the email and drawings',
              type: 'checkbox',
            },
          ]}
          initial={{
            quantity: '',
            building: 'Project',
            level: 'All',
            assumption: '',
            reviewed: false,
          }}
          onClose={() => setManual(null)}
          onSubmit={async (v) => {
            if (!v.reviewed)
              throw new Error('Confirm that you checked the quantity against its sources.');
            await api.post(`/projects/${projectId}/takeoff`, {
              category: manual.category,
              unit: manual.unit,
              quantity: Number(v.quantity),
              building: v.building,
              level: v.level,
              assumption: v.assumption,
              documentId: null,
              page: null,
              markerX: null,
              markerY: null,
              confirmed: true,
            });
            await saved('Reviewed quantity saved. Enter its unit price to update the quotation.');
            const refreshed = await query.refetch();
            if (refreshed.data)
              setDraft((old) => (old ? { ...old, revision: refreshed.data!.revision } : old));
          }}
          submitLabel="Save reviewed quantity"
        />
      )}
    </>
  );
}
