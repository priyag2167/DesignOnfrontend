import { CategoryUnitPricing } from '../../components/quotations/CategoryUnitPricing';
import { useState } from 'react';
import { Spinner } from '../../components/common/BusyIndicator';
import { Link, useNavigate } from 'react-router-dom';
import { useApi, useCan } from '../../hooks/useApi';
import { useAction, saved } from '../../hooks/useAction';
import { api } from '../../services/apiClient';
import { Icon } from '../../components/common/Icon';
import { Panel, Notice, Empty, Loading, ErrorState, Badge } from '../../components/common/UI';
import { money } from '../../utils/format';
import { FormDialog, type Field } from '../../components/forms/FormDialog';
import type { Calculation, Historical, PlatformPrice, Project, RateCard } from '../../types';
import Recommendations from './Recommendations';
import type { CommercialTemplate, TemplateDefinition } from '../settings/Templates';
import {
  letterFields,
  letterFromValues,
  type QuotationPreparation,
} from '../../components/quotations/QuotationLetterFields';
import {
  quotationLayout,
  quotationLayouts,
  type QuotationLayoutId,
} from '../../services/quotationLayouts';
import '../../components/quotations/quotation-templates.css';
import type { Workflow } from '../projects/ProjectWorkspace';

export function PriceCard({
  price,
  currency,
  gstPercent,
}: {
  price: PlatformPrice;
  currency: string;
  gstPercent: number;
}) {
  return (
    <Panel className={`price-card ${price.platform === 'Revit' ? 'revit' : 'autocad'}`}>
      <div className="price-heading">
        <span className="platform-logo">{price.platform === 'Revit' ? 'R' : 'A'}</span>
        <div>
          <span className="eyebrow">INDEPENDENT ESTIMATE</span>
          <h2>{price.platform} option</h2>
        </div>
        <span className="platform-hours">{price.hours} h</span>
      </div>
      <div className="price-total">
        <span>Total including GST</span>
        <strong>{money(price.total, currency)}</strong>
        <small>
          {currency} · {money(price.subtotal, currency)} excluding GST
        </small>
      </div>
      <div className="price-breakdown">
        {[
          ['Design labour', price.labour],
          ['Deliverables and category amounts', price.fixed],
          ['Contingency allowance', price.contingency],
          ['Commercial margin', price.margin],
          ['Minimum fee adjustment', price.minimumAdjustment],
          ['Commercial adjustment', price.commercialAdjustment || 0],
          [`GST (${gstPercent}%)`, price.gst],
        ].map(([label, value]) => (
          <div key={label}>
            <span>{label}</span>
            <strong>{money(Number(value), currency)}</strong>
          </div>
        ))}
      </div>
      <div className="price-lines">
        <h4>Task build-up</h4>
        {price.lines.map((line, i) => (
          <div key={i}>
            <span>
              <strong>{line.description}</strong>
              <small>
                {line.quantity !== null && line.quantity !== undefined
                  ? `${line.quantity} ${line.unit} × ${money(line.unitPrice || 0, currency)}`
                  : `${line.hours} h × ${money(line.rate, currency)}`}
                {line.fixedFee && line.quantity == null
                  ? ` + ${money(line.fixedFee, currency)} fixed`
                  : ''}{' '}
                · {line.disposition}
              </small>
            </span>
            <b>{money(line.amount, currency)}</b>
          </div>
        ))}
      </div>
      <div className="price-card-footer">
        Optional / provisional direct fees{' '}
        <strong>{money(price.optionalSubtotal, currency)}</strong>
        <small>Excluded from the base total. Issue a revised quotation if selected.</small>
      </div>
    </Panel>
  );
}
export function CreateQuote({ project, onClose }: { project: Project; onClose: () => void }) {
  const admin = useCan('users.manage');
  const templates = useApi<CommercialTemplate[]>('/templates');
  const preparation = useApi<QuotationPreparation>(`/projects/${project.id}/quotation-preparation`);
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [selectedLayout, setSelectedLayout] = useState<QuotationLayoutId>('designon');
  const [validUntil] = useState(() =>
    new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
  );
  const navigate = useNavigate();
  if (templates.isPending || preparation.isPending) return <Loading />;
  if (templates.error) return <ErrorState error={templates.error} />;
  if (preparation.error) return <ErrorState error={preparation.error} />;
  if (!preparation.data) return null;
  const available = (templates.data?.filter((t) => t.approvedAt && t.isActive) || []).sort(
    (a, b) =>
      Number(JSON.parse(b.definitionJson).layout === 'designon') -
      Number(JSON.parse(a.definitionJson).layout === 'designon'),
  );
  if (!available.length)
    return (
      <Panel title="Approve a company template first">
        <Notice>
          {admin ? (
            <>
              <Link to="/settings?tab=templates">Open Settings → Quotation templates</Link> to
              create and approve your business identity and commercial terms.
            </>
          ) : (
            'Ask an administrator to approve the company quotation template. Then return here to prepare the quotation.'
          )}
        </Notice>
        <button className="text-button" onClick={onClose}>
          Close
        </button>
      </Panel>
    );
  const definition: TemplateDefinition = JSON.parse(available[0].definitionJson);
  const selected = available.find((template) => template.id === selectedTemplateId) || available[0];
  const selectedDefinition: TemplateDefinition = JSON.parse(selected.definitionJson);
  const merge = (text: string) =>
    text
      .replaceAll('{project}', project.name)
      .replaceAll('{contact}', project.client?.contactName || '');
  const isLetter = selectedLayout === 'designon';
  const fields: Field[] = [
    {
      name: 'layout',
      label: 'Quotation design',
      type: 'select',
      required: true,
      wide: true,
      options: quotationLayouts.map((layout) => ({ value: layout.id, label: layout.name })),
    },
    {
      name: 'templateId',
      label: 'Approved company template',
      type: 'select',
      required: true,
      wide: true,
      options: available.map((t) => ({
        value: t.id,
        label: `${t.name} · v${t.version} · ${quotationLayout(JSON.parse(t.definitionJson).layout).name}`,
      })),
    },
    ...(isLetter ? letterFields : []),
    { name: 'recipient', label: 'Recipient email', type: 'email', required: true, wide: true },
    { name: 'subject', label: 'Email subject', required: true, wide: true },
    {
      name: 'overview',
      label: 'Quotation overview',
      type: 'textarea',
      wide: true,
      maxLength: 1800,
      hint: 'Appears on the first page. Review any AI wording against the agreed scope.',
    },
    { name: 'message', label: 'Cover message', type: 'textarea', required: true, maxLength: 10000 },
    { name: 'validUntil', label: 'Valid until', type: 'date', required: true },
    {
      name: 'terms',
      label: 'Terms, timeline, exclusions & acceptance',
      type: 'textarea',
      required: true,
      maxLength: 10000,
      hint: 'Replace the starter text with your approved commercial terms.',
    },
  ];
  return (
    <FormDialog
      maxWidth="md"
      title="Prepare a quotation"
      description={
        isLetter
          ? 'Review the details extracted from your enquiry. Enter missing information, choose the platform and check the fees before generating your original Design On letter.'
          : 'Both platform options and all reviewed project inputs will be captured in this revision. Review the generated files before submitting for approval.'
      }
      beforeFields={
        <div className="quote-selected-style">
          <Icon name="documents" size={19} />
          <span>
            <strong>{quotationLayout(selectedLayout).name} quotation design</strong>
            <br />
            PDF and editable Word · {selectedDefinition.company}
            {isLetter && (
              <small> · {preparation.data.quantityCount} confirmed quantity rows available</small>
            )}
          </span>
        </div>
      }
      fields={fields}
      onAssist={async (values) => {
        const { data } = await api.post<{
          overview: string;
          message: string;
          subject: string;
          expectedProjectRevision: number;
        }>(`/projects/${project.id}/quotation-draft`, {
          expectedRevision: project.revision,
          templateId: values.templateId,
        });
        return {
          overview: data.overview,
          message: data.message,
          subject: data.subject,
          expectedProjectRevision: data.expectedProjectRevision,
        };
      }}
      onFieldChange={(name, value) => {
        if (name === 'layout') {
          setSelectedLayout(quotationLayout(value).id);
          return;
        }
        if (name === 'issueDate' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
          const expiry = new Date(value + 'T12:00:00Z');
          expiry.setUTCDate(expiry.getUTCDate() + 30);
          if (!Number.isNaN(expiry.valueOf()))
            return { validUntil: expiry.toISOString().slice(0, 10) };
        }
        if (name !== 'templateId') return;
        setSelectedTemplateId(value);
        const selected = available.find((t) => t.id === value);
        if (!selected) return;
        const d: TemplateDefinition = JSON.parse(selected.definitionJson);
        return {
          terms: d.terms,
          subject: merge(d.emailSubject),
          message: merge(d.emailBody),
          overview: '',
        };
      }}
      initial={{
        ...preparation.data.letter,
        layout: 'designon',
        recipient: project.client?.email || '',
        templateId: available[0].id,
        subject: merge(definition.emailSubject),
        message: merge(definition.emailBody),
        validUntil,
        terms: definition.terms,
        overview: '',
        expectedProjectRevision: preparation.data.expectedProjectRevision,
      }}
      onClose={onClose}
      submitLabel="Generate DOCX & PDF"
      submitPendingLabel="Generating quotation files…"
      onSubmit={async (v) => {
        const { data } = await api.post<{ id: string }>(`/projects/${project.id}/quotations`, {
          ...v,
          letter: isLetter ? letterFromValues(v) : null,
        });
        await saved('Quotation revision generated.');
        navigate('/quotations/' + data.id);
      }}
    />
  );
}
export default function Pricing({ project }: { project: Project }) {
  const workflow = useApi<Workflow>(`/projects/${project.id}/workflow`, true, true);
  const calculation = useApi<Calculation>(`/projects/${project.id}/pricing`);
  const rates = useApi<RateCard[]>('/rate-cards');
  const comparables = useApi<{ items: Historical[]; explanation: string }>(
    `/projects/${project.id}/comparables`,
  );
  const [rate, setRate] = useState('');
  const [create, setCreate] = useState(false);
  const [adjust, setAdjust] = useState(false);
  const [editingCategoryPrices, setEditingCategoryPrices] = useState(false);
  const action = useAction();
  const edit = useCan('projects.edit');
  const canAdjust = useCan('pricing.adjust');
  const selected = rate || rates.data?.find((r) => r.approved)?.id || '';
  const data = calculation.data;
  return (
    <>
      <div className="section-caption">
        <div>
          <h2>Two platforms. Two considered estimates.</h2>
          <p className="muted">
            Reviewed quantities, your unit prices, scope effort and approved commercial settings.
          </p>
        </div>
        {edit &&
          data?.result &&
          !data.stale &&
          workflow.data?.readyToPrice &&
          !editingCategoryPrices && (
            <button className="button" onClick={() => setCreate(true)}>
              <Icon name="quotes" size={17} />
              Prepare quotation
            </button>
          )}
      </div>
      <CategoryUnitPricing
        projectId={project.id}
        currency={rates.data?.find((r) => r.id === selected)?.currency}
        onEditingChange={setEditingCategoryPrices}
      />
      {editingCategoryPrices && (
        <Notice>
          Save or reload your category prices before calculating fees or preparing a quotation.
        </Notice>
      )}
      {workflow.data && workflow.data.blockers.length > 0 && (
        <section className="readiness-panel">
          <h3>
            <Icon name="review" size={19} />
            Before calculating fees
          </h3>
          <p className="muted">Complete these items so the quotation uses reviewed information.</p>
          <ul>
            {workflow.data.blockers.map((b) => (
              <li key={b.label}>
                <Link to={`/projects/${project.id}?tab=${b.tab}`}>
                  <Icon name="arrow" size={15} />
                  {b.label}
                  {b.count > 1 ? ` (${b.count})` : ''}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="pricing-controls">
        <label>
          Approved rate card
          <select
            aria-label="Approved rate card"
            value={selected}
            onChange={(e) => setRate(e.target.value)}
          >
            <option value="">Select an approved rate card</option>
            {rates.data
              ?.filter((r) => r.approved)
              .map((r) => (
                <option value={r.id} key={r.id}>
                  {r.name} · v{r.version} · {r.currency}
                </option>
              ))}
          </select>
        </label>
        {edit && (
          <button
            className="button"
            aria-busy={action.isPending}
            disabled={
              !selected || action.isPending || !workflow.data?.readyToPrice || editingCategoryPrices
            }
            onClick={() =>
              action.mutate(async () => {
                await api.post(`/projects/${project.id}/pricing/calculate`, {
                  rateCardId: selected,
                });
                await saved('Independent platform pricing calculated.');
              })
            }
          >
            {action.isPending ? <Spinner /> : <Icon name="pricing" size={18} />}
            {action.isPending ? 'Calculating…' : 'Calculate both options'}
          </button>
        )}
      </div>
      {!rates.data?.some((r) => r.approved) && (
        <Notice tone="warning">
          An administrator must approve a rate card before pricing is available.{' '}
          <Link to="/settings?tab=rates">View rate cards</Link>
        </Notice>
      )}
      <details className="source-details">
        <summary>Compare with previous quotations (optional)</summary>
        <p className="pricing-explanation">
          Historical recommendations provide context. Your quoted fees below are calculated from the
          effort and approved rates you enter.
        </p>
        {rates.data?.find((r) => r.id === selected) ? (
          <Recommendations
            projectId={project.id}
            currency={rates.data.find((r) => r.id === selected)!.currency}
          />
        ) : (
          <Notice>Select an approved rate card to compare quotations in its currency.</Notice>
        )}
      </details>
      {calculation.isPending ? (
        <Loading />
      ) : calculation.error ? (
        <ErrorState error={calculation.error} />
      ) : data?.result ? (
        <>
          {data.stale && (
            <Notice tone="warning">
              Project inputs have changed. These figures are from an earlier revision. Confirm the
              updated scope and recalculate before preparing a quotation.
            </Notice>
          )}
          <div className="pricing-meta">
            {canAdjust && !data.stale && (
              <button className="text-button" onClick={() => setAdjust(true)}>
                Adjust commercial fees
              </button>
            )}
            <Badge status={data.stale ? 'Needs review' : 'Confirmed'} />
            <span>
              Rate card v{data.result.rateCardVersion} · Project revision{' '}
              {data.result.projectRevision}
            </span>
            <span>
              Contingency {data.result.contingencyPercent}% · Margin {data.result.marginPercent}%
            </span>
          </div>
          <div className="pricing-grid">
            <PriceCard
              price={data.result.revit}
              currency={data.result.currency}
              gstPercent={data.result.gstPercent}
            />
            <PriceCard
              price={data.result.autoCad}
              currency={data.result.currency}
              gstPercent={data.result.gstPercent}
            />
          </div>
        </>
      ) : (
        <Panel>
          <Empty
            title="Manual estimate required"
            description="Review project facts, quantities and scope. Save your category prices or scope effort, then calculate using an approved rate card."
            icon="pricing"
            action={
              <Link className="button secondary" to={`/projects/${project.id}?tab=scope`}>
                Review scope <Icon name="arrow" size={16} />
              </Link>
            }
          />
        </Panel>
      )}
      <Panel
        title="Historical context"
        subtitle={
          comparables.data?.explanation ||
          'Original fees stay unchanged. Review scope and currency before comparing.'
        }
      >
        {comparables.data?.items.length ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Comparable project</th>
                  <th>Platform</th>
                  <th>Year</th>
                  <th>Original fee</th>
                  <th>Scope</th>
                </tr>
              </thead>
              <tbody>
                {comparables.data.items.map((h) => (
                  <tr key={h.id}>
                    <td>
                      <strong>{h.projectName}</strong>
                      <small className="cell-sub">
                        {h.area.toLocaleString()} m² · {h.levels} levels
                      </small>
                    </td>
                    <td>{h.platform}</td>
                    <td>{h.year}</td>
                    <td>{money(h.originalFee, h.currency)}</td>
                    <td className="wrap-cell">{h.scope}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty
            title="No reviewed comparables yet"
            description="Import verified historical quotations to compare relevant projects. Unreviewed sample records are excluded."
            icon="history"
          />
        )}
      </Panel>
      {create && <CreateQuote project={project} onClose={() => setCreate(false)} />}
      {adjust && data?.result && (
        <FormDialog
          title="Adjust independent platform fees"
          description="Creates an audited pricing calculation and invalidates previous quotations. Each amount is before GST. Prepare a new quotation for approval."
          fields={[
            {
              name: 'revitSubtotal',
              label: 'Revit fee excluding GST',
              type: 'number',
              required: true,
              min: 0.01,
              max: 100000000,
            },
            {
              name: 'autoCadSubtotal',
              label: 'AutoCAD fee excluding GST',
              type: 'number',
              required: true,
              min: 0.01,
              max: 100000000,
            },
            {
              name: 'reason',
              label: 'Commercial decision and supporting evidence',
              type: 'textarea',
              required: true,
            },
          ]}
          initial={{
            revitSubtotal: data.result.revit.subtotal,
            autoCadSubtotal: data.result.autoCad.subtotal,
          }}
          onClose={() => setAdjust(false)}
          onSubmit={async (v) => {
            await api.post(`/projects/${project.id}/pricing/adjust`, {
              ...v,
              calculationId: data.id,
            });
            await saved('Commercial adjustment recorded. Create a new quotation revision.');
          }}
        />
      )}
    </>
  );
}
