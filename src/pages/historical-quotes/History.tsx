import { useRef, useState } from 'react';
import { useApi, useCan, useDebounced } from '../../hooks/useApi';
import { useAction, saved } from '../../hooks/useAction';
import { api } from '../../services/apiClient';
import { PageTitle, Loading, ErrorState, Empty, Badge } from '../../components/common/UI';
import { money } from '../../utils/format';
import { Icon } from '../../components/common/Icon';
import { FormDialog, type Field, type FormValues } from '../../components/forms/FormDialog';
import { options } from '../../utils/formOptions';
import { buildingTypes } from '../projects/projectForm';
import { parseCsv, saveText } from '../../utils/csv';
import type { Historical, Settings } from '../../types';
import type { Document } from '../../types';
import { UploadDialog } from '../documents/Documents';
const fields: Field[] = [
  { name: 'reference', label: 'Original quotation reference', required: true },
  { name: 'revision', label: 'Revision', type: 'number', min: 1, required: true },
  { name: 'projectName', label: 'Project name', required: true, wide: true },
  {
    name: 'buildingUse',
    label: 'Building use',
    type: 'select',
    required: true,
    options: options(buildingTypes),
  },
  {
    name: 'platform',
    label: 'Platform',
    type: 'select',
    required: true,
    options: options(['Revit', 'AutoCAD']),
  },
  { name: 'year', label: 'Quotation year', type: 'number', min: 1950, max: 2100, required: true },
  {
    name: 'originalFee',
    label: 'Original fee excluding tax',
    type: 'number',
    min: 0,
    required: true,
  },
  {
    name: 'currency',
    label: 'Currency',
    type: 'select',
    required: true,
    options: options(['AUD', 'INR', 'USD', 'GBP', 'NZD']),
  },
  { name: 'area', label: 'Area (m²)', type: 'number', min: 0, required: true },
  { name: 'levels', label: 'Levels', type: 'number', min: 1, required: true },
  {
    name: 'outcome',
    label: 'Outcome',
    type: 'select',
    required: true,
    options: options(['Accepted', 'Rejected', 'Unknown']),
  },
  { name: 'scope', label: 'Original scope & exclusions', type: 'textarea', required: true },
  { name: 'sourceReference', label: 'Original source reference', required: true, wide: true },
  { name: 'actualHours', label: 'Actual hours (if known)', type: 'number', min: 0 },
  { name: 'systems', label: 'Systems (comma separated)', type: 'textarea' },
  { name: 'deliverables', label: 'Deliverables (comma separated)', type: 'textarea' },
  {
    name: 'complexity',
    label: 'Complexity',
    type: 'select',
    options: options(['Simple', 'Standard', 'Complex']),
    required: true,
  },
  { name: 'basements', label: 'Basements', type: 'number', min: 0, max: 100, required: true },
  { name: 'finalInvoice', label: 'Final invoice excluding tax (if known)', type: 'number', min: 0 },
  { name: 'actualCost', label: 'Actual cost (if known)', type: 'number', min: 0 },
  { name: 'reviewNotes', label: 'Review evidence and outcome notes', type: 'textarea' },
  {
    name: 'reviewed',
    label: 'Original record reviewed and suitable for comparison',
    type: 'checkbox',
  },
];
interface SourceDraft {
  values: FormValues;
  sourceDocumentId: string;
  missingFields: string[];
  evidence: { field: string; page: number; quote: string }[];
}
export default function History() {
  const [search, setSearch] = useState('');
  const [create, setCreate] = useState(false);
  const [detail, setDetail] = useState<Historical | null>(null);
  const [editing, setEditing] = useState<Historical | null>(null);
  const [source, setSource] = useState(false);
  const [sourceDraft, setSourceDraft] = useState<SourceDraft | null>(null);
  const [upload, setUpload] = useState(false);
  const documents = useApi<Document[]>('/documents', source);
  const input = useRef<HTMLInputElement>(null);
  const canEdit = useCan('projects.edit');
  const settings = useApi<Settings>('/settings');
  const query = useApi<Historical[]>(
    '/historical-quotes?search=' + encodeURIComponent(useDebounced(search)),
  );
  const action = useAction();
  const template = () =>
    saveText(
      'reference,revision,projectName,buildingUse,platform,year,originalFee,currency,area,levels,outcome,scope,sourceReference,actualHours,reviewed,systems,deliverables,complexity,basements,finalInvoice,actualCost,reviewNotes\r\n',
      'historical-quotes-template.csv',
    );
  return (
    <>
      <PageTitle
        eyebrow="DESIGN & ESTIMATION"
        title="Historical quotations"
        description="Learn from previous projects without losing their original context."
        actions={
          canEdit && (
            <>
              <button
                className="button secondary"
                onClick={() => input.current?.click()}
                disabled={action.isPending}
              >
                <Icon name="upload" size={17} />
                Import CSV
              </button>
              <button className="button" onClick={() => setCreate(true)}>
                <Icon name="plus" size={17} />
                Add historical quote
              </button>
              <button className="button secondary" onClick={() => setUpload(true)}>
                Upload source
              </button>
              <button className="button secondary" onClick={() => setSource(true)}>
                Extract source draft
              </button>
            </>
          )
        }
      />
      <input
        hidden
        ref={input}
        type="file"
        accept=".csv"
        aria-label="Import historical quotations"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file)
            action.mutate(async () => {
              if (file.size > 2 * 1024 * 1024) throw new Error('CSV must be under 2 MB.');
              const rows = parseCsv(await file.text()).map((r) => ({
                ...r,
                revision: Number(r.revision),
                year: Number(r.year),
                originalFee: Number(r.originalFee),
                area: Number(r.area),
                levels: Number(r.levels),
                actualHours: r.actualHours ? Number(r.actualHours) : null,
                finalInvoice: r.finalInvoice ? Number(r.finalInvoice) : null,
                actualCost: r.actualCost ? Number(r.actualCost) : null,
                basements: r.basements ? Number(r.basements) : 0,
                complexity: r.complexity || 'Standard',
                reviewed: r.reviewed?.toLowerCase() === 'true',
              }));
              await api.post('/historical-quotes/import', rows);
              await saved(`${rows.length} historical quotations imported.`);
            });
          e.target.value = '';
        }}
      />
      <div className="toolbar">
        <div className="search-field">
          <Icon name="search" size={17} />
          <input
            aria-label="Search historical quotations"
            placeholder="Search project or quote reference…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <button className="text-button" onClick={template}>
          <Icon name="download" size={16} />
          CSV template
        </button>
      </div>
      {query.isPending ? (
        <Loading />
      ) : query.error ? (
        <ErrorState error={query.error} retry={query.refetch} />
      ) : (
        <div className="panel table-scroll">
          <table>
            <thead>
              <tr>
                <th>Historical project</th>
                <th>Platform</th>
                <th>Year</th>
                <th>Original fee</th>
                <th>Outcome</th>
                <th>Review</th>
              </tr>
            </thead>
            <tbody>
              {query.data?.map((h) => (
                <tr key={h.id}>
                  <td>
                    <button className="row-title" onClick={() => setDetail(h)}>
                      {h.projectName}
                    </button>
                    <small className="cell-sub">
                      {h.reference} · {h.buildingUse} · {h.area.toLocaleString()} m²
                    </small>
                  </td>
                  <td>
                    <span className="platform-tag">{h.platform}</span>
                  </td>
                  <td>{h.year}</td>
                  <td className="nowrap">
                    <strong>{money(h.originalFee, h.currency)}</strong>
                  </td>
                  <td>
                    <Badge status={h.outcome} />
                  </td>
                  <td>
                    <Badge status={h.reviewed ? 'Confirmed' : 'Needs review'} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!query.data?.length && (
            <Empty
              title="Build a useful reference library"
              description="Add original fees, scope and source references from previous quotations."
              icon="history"
            />
          )}
        </div>
      )}
      {create && (
        <FormDialog
          title="Add a historical quotation"
          fields={fields}
          initial={{
            revision: 1,
            buildingUse: '',
            platform: '',
            year: '',
            currency: settings.data?.currency || '',
            area: '',
            levels: '',
            outcome: 'Unknown',
            reviewed: false,
            actualHours: null,
            systems: '',
            deliverables: '',
            complexity: '',
            basements: '',
            finalInvoice: null,
            actualCost: null,
            reviewNotes: '',
          }}
          onClose={() => setCreate(false)}
          onSubmit={async (v) => {
            await api.post('/historical-quotes', v);
            await saved('Historical quotation added.');
          }}
        />
      )}
      {detail && (
        <div className="panel historical-detail">
          <div className="section-caption">
            <h2>{detail.projectName}</h2>
            <button
              className="icon-button"
              aria-label="Close historical details"
              onClick={() => setDetail(null)}
            >
              <Icon name="close" />
            </button>
          </div>
          <p>
            <strong>Original scope:</strong> {detail.scope}
          </p>
          <p>
            <strong>Source:</strong> {detail.sourceReference}
          </p>
          <p>
            <strong>Actual hours:</strong> {detail.actualHours ?? 'Not recorded'}
          </p>
          <p>
            <strong>Systems:</strong> {detail.systems || 'Not recorded'} ·{' '}
            <strong>Deliverables:</strong> {detail.deliverables || 'Not recorded'}
          </p>
          <p>
            <strong>Final invoice:</strong>{' '}
            {detail.finalInvoice === null
              ? 'Not recorded'
              : money(detail.finalInvoice, detail.currency)}{' '}
            · <strong>Actual cost:</strong>{' '}
            {detail.actualCost === null
              ? 'Not recorded'
              : money(detail.actualCost, detail.currency)}
          </p>
          {detail.finalInvoice !== null && detail.actualCost !== null && (
            <p>
              <strong>Realized profit:</strong>{' '}
              {money(detail.finalInvoice - detail.actualCost, detail.currency)}
              {detail.finalInvoice > 0
                ? ` (${(((detail.finalInvoice - detail.actualCost) / detail.finalInvoice) * 100).toFixed(1)}% margin)`
                : ''}
            </p>
          )}
          <p>{detail.reviewNotes}</p>
          {detail.sourceDocumentId && (
            <a className="text-link" href={`/documents?document=${detail.sourceDocumentId}`}>
              Review original source
            </a>
          )}
          {canEdit && (
            <button className="button secondary" onClick={() => setEditing(detail)}>
              <Icon name="edit" size={16} />
              Review record & outcome
            </button>
          )}
          <p>
            Original fee {money(detail.originalFee, detail.currency)} · {detail.year} · Revision{' '}
            {detail.revision}
          </p>
        </div>
      )}
      {editing && (
        <FormDialog
          title="Review historical quotation"
          description="Correct source extraction, record actual performance and verify the original. All changes are audited; source files remain unchanged."
          fields={fields}
          initial={{ ...editing }}
          onClose={() => setEditing(null)}
          onSubmit={async (v) => {
            const { data } = await api.put<Historical>(`/historical-quotes/${editing.id}`, {
              ...v,
              actualHours: v.actualHours === '' ? null : v.actualHours,
              finalInvoice: v.finalInvoice === '' ? null : v.finalInvoice,
              actualCost: v.actualCost === '' ? null : v.actualCost,
            });
            setDetail(data);
            await saved('Historical evidence and outcome updated.');
          }}
        />
      )}
      {upload && <UploadDialog onClose={() => setUpload(false)} />}
      {sourceDraft && (
        <FormDialog
          title="Review AI historical extraction"
          description={`Check the original source and complete missing information: ${sourceDraft.missingFields.join(', ')}. Saving does not make this a verified benchmark unless you explicitly mark it reviewed.`}
          fields={fields}
          initial={sourceDraft.values}
          beforeFields={
            <details className="notice">
              <summary>View original source evidence</summary>
              <ul>
                {sourceDraft.evidence.map((e, i) => (
                  <li key={i}>
                    <strong>
                      {e.field} · page/section {e.page}:
                    </strong>{' '}
                    {e.quote}
                  </li>
                ))}
              </ul>
            </details>
          }
          onClose={() => setSourceDraft(null)}
          submitLabel="Save historical record"
          onSubmit={async (values) => {
            await api.post('/historical-quotes', {
              ...values,
              sourceDocumentId: sourceDraft.sourceDocumentId,
              actualHours: values.actualHours || null,
              finalInvoice: values.finalInvoice || null,
              actualCost: values.actualCost || null,
            });
            await saved(
              'Historical record saved. Benchmark eligibility follows its review status.',
            );
          }}
        />
      )}
      {source && (
        <FormDialog
          title="Extract a historical source draft"
          description="AI reads the original quotation text and cites its evidence. Missing information stays blank. Review the draft before saving; API usage counts toward your AI allowance."
          beforeFields={
            documents.isPending ? (
              <Loading />
            ) : documents.error ? (
              <ErrorState error={documents.error} retry={documents.refetch} />
            ) : undefined
          }
          fields={[
            {
              name: 'documentId',
              label: 'Registered source',
              type: 'select',
              wide: true,
              required: true,
              options:
                documents.data
                  ?.filter((d) => !d.archived && d.status !== 'Queued')
                  .map((d) => ({ value: d.id, label: `${d.fileName} · ${d.projectName || ''}` })) ||
                [],
            },
          ]}
          onClose={() => setSource(false)}
          submitLabel="Extract with AI"
          onSubmit={async (v) => {
            const { data } = await api.post<SourceDraft>(
              `/documents/${v.documentId}/historical-draft`,
            );
            setSourceDraft(data);
          }}
        />
      )}
    </>
  );
}
