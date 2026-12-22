import { useState } from 'react';
import { useApi, useCan } from '../../hooks/useApi';
import { useAction, saved } from '../../hooks/useAction';
import { api } from '../../services/apiClient';
import { Panel, Notice, Loading, ErrorState } from '../../components/common/UI';
import { FormDialog } from '../../components/forms/FormDialog';
import { Icon } from '../../components/common/Icon';
import { money } from '../../utils/format';
import { options } from '../../utils/formOptions';
import type { Fact } from '../../types';

interface Evidence {
  outcome: string;
  recordedCost: number | null;
  realizedProfit: number | null;
  id: string;
  reference: string;
  project: string;
  year: number;
  originalFee: number;
  similarity: number;
  yearFactor: number;
  scopeFactor: number;
  normalizedFee: number;
  explanation: string;
}
interface Recommendation {
  recordedCostBase: number | null;
  lossMakingComparables: number;
  platform: string;
  manualEstimateRequired: boolean;
  reason: string;
  low: number | null;
  base: number | null;
  high: number | null;
  hours: number | null;
  confidence: string;
  comparables: Evidence[];
}
interface Result {
  algorithm: string;
  projectRevision: number;
  currency: string;
  targetYear: number;
  policyVersion: number | null;
  revit: Recommendation;
  autoCad: Recommendation;
}
interface Policy {
  id: string;
  currency: string;
  targetYear: number;
  version: number;
  yearIndicesJson: string;
  basis: string;
}

export function BenchmarkPolicies() {
  const query = useApi<Policy[]>('/benchmark-policies');
  const edit = useCan('rates.manage');
  const [create, setCreate] = useState(false);
  return (
    <Panel
      title="Historical fee normalization"
      subtitle="Approve explicit business indices. Original quotation fees remain unchanged."
      action={
        edit && (
          <button className="text-button" onClick={() => setCreate(true)}>
            <Icon name="plus" size={16} />
            Approve new policy
          </button>
        )
      }
    >
      {query.error ? (
        <ErrorState error={query.error} />
      ) : query.isPending ? (
        <Loading />
      ) : (
        <div className="padded">
          {!query.data?.length && (
            <Notice>
              No approved policy. Historical recommendations will require a manual estimate.
            </Notice>
          )}
          {query.data?.map((p) => (
            <details key={p.id}>
              <summary>
                Version {p.version} · {p.currency} · target {p.targetYear}
              </summary>
              <p>{p.basis}</p>
              <pre>{JSON.stringify(JSON.parse(p.yearIndicesJson), null, 2)}</pre>
            </details>
          ))}
        </div>
      )}
      {create && (
        <FormDialog
          title="Approve normalization policy"
          description="Use indices approved by your business. The normalized fee is original fee × target year index ÷ source year index. This immutable version is used for new recommendations."
          fields={[
            {
              name: 'currency',
              label: 'Currency',
              type: 'select',
              required: true,
              options: options(['AUD', 'INR', 'USD', 'GBP', 'NZD']),
            },
            {
              name: 'targetYear',
              label: 'Target year',
              type: 'number',
              min: 2000,
              max: 2100,
              required: true,
            },
            {
              name: 'indices',
              label: 'Year, index — one per line',
              type: 'textarea',
              required: true,
              hint: 'Include the target year. Example format: 2025, 100 (supply your approved figures).',
            },
            {
              name: 'basis',
              label: 'Source, approval basis and limitations',
              type: 'textarea',
              required: true,
            },
          ]}
          initial={{
            currency: '',
            targetYear: new Date().getFullYear(),
            indices: '',
            basis: '',
          }}
          onClose={() => setCreate(false)}
          submitLabel="Approve policy"
          onSubmit={async (v) => {
            const yearIndices: Record<string, number> = {};
            for (const line of String(v.indices)
              .split('\n')
              .filter((s) => s.trim())) {
              const parts = line.split(',').map((s) => s.trim());
              if (
                parts.length !== 2 ||
                !/^\d{4}$/.test(parts[0]) ||
                Number(parts[1]) <= 0 ||
                !Number.isFinite(Number(parts[1])) ||
                parts[0] in yearIndices
              )
                throw new Error(
                  'Use distinct years and positive indices, one year,index pair per line.',
                );
              yearIndices[parts[0]] = Number(parts[1]);
            }
            await api.post('/benchmark-policies', { ...v, yearIndices });
            await saved('Normalization policy approved.');
          }}
        />
      )}
    </Panel>
  );
}

export default function Recommendations({
  projectId,
  currency,
}: {
  projectId: string;
  currency: string;
}) {
  const query = useApi<Result>(`/projects/${projectId}/recommendations?currency=${currency}`);
  const profile = useApi<Fact[]>(`/projects/${projectId}/benchmark-profile`);
  const edit = useCan('projects.edit');
  const [open, setOpen] = useState(false);
  const action = useAction();
  const value = (field: string) => profile.data?.find((f) => f.field === field)?.value || '';
  return (
    <>
      <Panel
        title="Historical pricing recommendations"
        subtitle="Independent Revit and AutoCAD evidence; pre-tax fees. No cross-platform discount."
        action={
          edit && (
            <button className="text-button" onClick={() => setOpen(true)}>
              <Icon name="edit" size={16} />
              Review comparison inputs
            </button>
          )
        }
      >
        {query.isPending ? (
          <Loading />
        ) : query.error ? (
          <ErrorState error={query.error} />
        ) : (
          query.data && (
            <div className="padded">
              <p className="muted">
                {query.data.algorithm} · policy {query.data.policyVersion ?? 'not approved'} ·
                project revision {query.data.projectRevision} · {currency} · target{' '}
                {query.data.targetYear}
              </p>
              <div className="pricing-grid">
                {[query.data.revit, query.data.autoCad].map((r) => (
                  <section key={r.platform}>
                    <h3>{r.platform}</h3>
                    {r.manualEstimateRequired ? (
                      <Notice tone="warning">Manual estimate required. {r.reason}</Notice>
                    ) : (
                      <>
                        <dl className="details-grid">
                          {[
                            ['Low', r.low],
                            ['Base', r.base],
                            ['High', r.high],
                          ].map(([label, fee]) => (
                            <div key={label}>
                              <dt>{label}</dt>
                              <dd>{money(Number(fee), currency)}</dd>
                            </div>
                          ))}
                        </dl>
                        <p>{r.reason}</p>
                        {r.hours !== null && (
                          <p>
                            Comparable actual effort: {r.hours} h. Review before entering scope
                            hours.
                          </p>
                        )}
                      </>
                    )}
                    <p className="muted">{r.confidence}</p>
                    {r.recordedCostBase !== null && (
                      <p>
                        Recorded historical cost reference: {money(r.recordedCostBase, currency)}.
                        Unadjusted for cost year; review against current rates.
                      </p>
                    )}
                    {r.lossMakingComparables > 0 && (
                      <Notice tone="warning">
                        {r.lossMakingComparables} comparable projects recorded a loss. Review actual
                        performance before selecting a fee.
                      </Notice>
                    )}
                    <details>
                      <summary>Review {r.comparables.length} comparable sources</summary>
                      {r.comparables.map((c) => (
                        <div key={c.id}>
                          <h4>
                            {c.reference} · {c.project}
                          </h4>
                          <p>
                            {c.year} · original {money(c.originalFee, currency)} · normalized{' '}
                            {money(c.normalizedFee, currency)} · similarity{' '}
                            {(c.similarity * 100).toFixed(0)}%
                          </p>
                          <p>{c.explanation}</p>
                          <p>
                            Outcome: {c.outcome}
                            {c.realizedProfit !== null
                              ? ` · recorded profit ${money(c.realizedProfit, currency)}`
                              : ''}
                          </p>
                        </div>
                      ))}
                    </details>
                  </section>
                ))}
              </div>
              {edit && (
                <button
                  className="button secondary"
                  disabled={action.isPending}
                  onClick={() =>
                    action.mutate(async () => {
                      await api.post(`/projects/${projectId}/recommendations?currency=${currency}`);
                      await saved('Recommendation evidence snapshot saved to the audit trail.');
                    })
                  }
                >
                  Save evidence snapshot
                </button>
              )}
            </div>
          )
        )}
      </Panel>
      {open && (
        <FormDialog
          title="Confirm comparison inputs"
          description="Separate systems and deliverables with commas. A scope factor of 1 preserves the original scope fee; any adjustment needs a written basis. Saving invalidates current pricing and quotation approvals."
          fields={[
            {
              name: 'systems',
              label: 'Systems (comma separated)',
              type: 'textarea',
              required: true,
            },
            {
              name: 'deliverables',
              label: 'Deliverables (comma separated)',
              type: 'textarea',
              required: true,
            },
            {
              name: 'complexity',
              label: 'Complexity',
              type: 'select',
              required: true,
              options: options(['Simple', 'Standard', 'Complex']),
            },
            {
              name: 'basements',
              label: 'Basements',
              type: 'number',
              required: true,
              min: 0,
              max: 100,
            },
            {
              name: 'scopeFactor',
              label: 'Reviewed scope normalization factor',
              type: 'number',
              required: true,
              min: 0.25,
              max: 4,
            },
            {
              name: 'scopeBasis',
              label: 'Evidence and scope adjustment basis',
              type: 'textarea',
              required: true,
            },
          ]}
          initial={{
            systems: value('Systems'),
            deliverables: value('Deliverables'),
            complexity: value('Complexity') || 'Standard',
            basements: Number(value('Basements')),
            scopeFactor: Number(value('Scope factor')) || 1,
            scopeBasis: value('Scope basis'),
          }}
          onClose={() => setOpen(false)}
          onSubmit={async (v) => {
            await api.put(`/projects/${projectId}/benchmark-profile`, v);
            await saved(
              'Comparison inputs confirmed. Recalculate pricing before issuing a quotation.',
            );
          }}
        />
      )}
    </>
  );
}
