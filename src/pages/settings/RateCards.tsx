import { useState } from 'react';
import { useApi, useCan } from '../../hooks/useApi';
import { saved } from '../../hooks/useAction';
import { api } from '../../services/apiClient';
import { Panel, Loading, ErrorState, Badge, Notice, Empty } from '../../components/common/UI';
import { money } from '../../utils/format';
import { Icon } from '../../components/common/Icon';
import { FormDialog } from '../../components/forms/FormDialog';
import { options } from '../../utils/formOptions';
import type { RateCard, Settings } from '../../types';

export default function RateCards() {
  const query = useApi<RateCard[]>('/rate-cards');
  const settings = useApi<Settings>('/settings');
  const [create, setCreate] = useState(false);
  const [approve, setApprove] = useState<RateCard | null>(null);
  const canEdit = useCan('rates.manage');
  return (
    <>
      <div className="section-caption">
        <div>
          <h2>Rate cards</h2>
          <p className="muted">
            Review hourly rates and commercial rules. Approved versions stay unchanged.
          </p>
        </div>
        {canEdit && (
          <button className="button" onClick={() => setCreate(true)}>
            <Icon name="plus" size={17} />
            New rate card
          </button>
        )}
      </div>
      <Notice>
        Fees use the approved card's hourly rates, contingency, gross margin, minimum fee and tax.
      </Notice>
      {query.isPending ? (
        <Loading />
      ) : query.error ? (
        <ErrorState error={query.error} retry={query.refetch} />
      ) : !query.data?.length ? (
        <Panel>
          <Empty
            icon="pricing"
            title="No rate cards yet"
            description={
              canEdit
                ? 'Create a card with your business rates, then review and approve it for pricing.'
                : 'Your workspace administrator can create and approve a rate card.'
            }
          />
        </Panel>
      ) : (
        <div className="rates-grid">
          {query.data.map((r) => (
            <Panel
              key={r.id}
              title={r.name}
              subtitle={`Version ${r.version} · ${r.currency}`}
              action={<Badge status={r.approved ? 'Approved' : 'Draft'} />}
            >
              <dl className="rate-details">
                {r.items.map((i) => (
                  <div key={i.resource}>
                    <dt>{i.resource}</dt>
                    <dd>{money(i.hourlyRate, r.currency)} / h</dd>
                  </div>
                ))}
                <div>
                  <dt>Tax</dt>
                  <dd>{r.gstPercent}%</dd>
                </div>
                <div>
                  <dt>Gross margin</dt>
                  <dd>{r.marginPercent}%</dd>
                </div>
                <div>
                  <dt>Contingency</dt>
                  <dd>{r.contingencyPercent}%</dd>
                </div>
                <div>
                  <dt>Minimum fee</dt>
                  <dd>{money(r.minimumFee, r.currency)}</dd>
                </div>
              </dl>
              {canEdit && !r.approved && (
                <div className="padded">
                  <button className="button secondary full-width" onClick={() => setApprove(r)}>
                    <Icon name="approvals" size={17} />
                    Review & approve rates
                  </button>
                </div>
              )}
            </Panel>
          ))}
        </div>
      )}
      {create && (
        <FormDialog
          title="Create a rate card version"
          description="Enter your business rates and commercial rules. The new card starts as a draft for review."
          fields={[
            { name: 'name', label: 'Rate card name', required: true, wide: true },
            {
              name: 'currency',
              label: 'Currency',
              type: 'select',
              required: true,
              options: options(['AUD', 'INR', 'USD', 'GBP', 'NZD']),
            },
            {
              name: 'gstPercent',
              label: 'GST / tax (%)',
              type: 'number',
              min: 0,
              max: 100,
              required: true,
            },
            {
              name: 'marginPercent',
              label: 'Gross margin (%)',
              type: 'number',
              min: 0,
              max: 95,
              required: true,
            },
            {
              name: 'contingencyPercent',
              label: 'Contingency (%)',
              type: 'number',
              min: 0,
              max: 100,
              required: true,
            },
            { name: 'minimumFee', label: 'Minimum fee', type: 'number', min: 0, required: true },
            {
              name: 'resources',
              label: 'Resource, hourly rate — one per line',
              type: 'textarea',
              required: true,
              hint: 'Enter each resource and its approved hourly rate, separated by a comma.',
            },
          ]}
          initial={{
            currency: settings.data?.currency || '',
            gstPercent: '',
            marginPercent: '',
            contingencyPercent: '',
            minimumFee: '',
            resources: '',
          }}
          onClose={() => setCreate(false)}
          onSubmit={async (v) => {
            const items = String(v.resources)
              .split('\n')
              .filter((s) => s.trim())
              .map((line) => {
                const parts = line.split(',').map((s) => s.trim());
                if (
                  parts.length !== 2 ||
                  !parts[0] ||
                  !parts[1] ||
                  !Number.isFinite(Number(parts[1])) ||
                  Number(parts[1]) <= 0
                )
                  throw new Error(
                    'Each line needs a resource name and a positive hourly rate, separated by one comma.',
                  );
                return { resource: parts[0], hourlyRate: Number(parts[1]) };
              });
            if (!items.length) throw new Error('Add at least one resource and hourly rate.');
            await api.post('/rate-cards', { ...v, items });
            await saved('Rate card drafted. Review it before approval.');
          }}
        />
      )}
      {approve && (
        <FormDialog
          title="Approve rate card"
          description={`${approve.name} · version ${approve.version}. These rates and commercial rules become available for pricing and cannot be edited after approval.`}
          fields={[
            {
              name: 'confirmed',
              label: 'I have reviewed every hourly rate, tax, margin and minimum fee',
              type: 'checkbox',
            },
          ]}
          onClose={() => setApprove(null)}
          submitLabel="Approve rates"
          onSubmit={async (v) => {
            if (!v.confirmed) throw new Error('Confirm that you have reviewed the rate card.');
            await api.post(`/rate-cards/${approve.id}/approve`);
            await saved('Rate card approved.');
          }}
        />
      )}
    </>
  );
}
