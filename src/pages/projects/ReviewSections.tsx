import { useState } from 'react';
import { ProjectAnalysisSelection } from '../../components/enquiries/ProjectAnalysisSelection';
import type {
  EnquiryCategory,
  SelectionSnapshot,
} from '../../components/enquiries/EnquiryCategories';
import { Link } from 'react-router-dom';
import { useApi, useCan } from '../../hooks/useApi';
import { saved } from '../../hooks/useAction';
import { api } from '../../services/apiClient';
import { Badge, Empty, ErrorState, Loading, Notice } from '../../components/common/UI';
import { Icon } from '../../components/common/Icon';
import { FormDialog, type Field, type FormValues } from '../../components/forms/FormDialog';
import { options } from '../../utils/formOptions';
import { DocumentPreview } from '../../components/common/DocumentPreview';
import type { Document, Fact, Takeoff, Scope, RateCard } from '../../types';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import type { Workflow } from './ProjectWorkspace';
import { useQuantityReview, type QuantityReviewSnapshot } from './useQuantityReview';

type Mode = 'facts' | 'takeoff' | 'scope';
type Row = Fact | Takeoff | Scope;
export default function ReviewSections({ projectId, mode }: { projectId: string; mode: Mode }) {
  const rows = useApi<Row[]>(`/projects/${projectId}/${mode}`, mode !== 'takeoff', true);
  const quantities = useApi<QuantityReviewSnapshot>(
    `/projects/${projectId}/takeoff/review`,
    mode === 'takeoff',
    true,
  );
  const query = mode === 'takeoff' ? { ...quantities, data: quantities.data?.items } : rows;
  const workflow = useApi<Workflow>(`/projects/${projectId}/workflow`, true, true);
  const docs = useApi<Document[]>(`/documents?projectId=${projectId}`);
  const catalog = useApi<EnquiryCategory[]>('/enquiry-categories', mode === 'takeoff');
  const selection = useApi<SelectionSnapshot>(
    `/projects/${projectId}/analysis-selection`,
    mode === 'takeoff',
    true,
  );
  const allowedCategories = (catalog.data || []).filter(
    (c) => !selection.data?.selection || selection.data.selection.categories.includes(c.id),
  );
  const rates = useApi<RateCard[]>('/rate-cards', mode === 'scope');
  const edit = useCan('projects.edit');
  const [editing, setEditing] = useState<Row | 'new' | null>(null);
  const [remove, setRemove] = useState<Row | null>(null);
  const [viewDoc, setViewDoc] = useState('');
  const [viewPage, setViewPage] = useState(1);
  const [point, setPoint] = useState<{ x: number; y: number; page: number } | null>(null);
  const [placing, setPlacing] = useState(false);
  const quantityReview = useQuantityReview({
    projectId,
    snapshot: mode === 'takeoff' && !quantities.error ? quantities.data : undefined,
    documents: docs.data || [],
    refresh: quantities.refetch,
  });
  const currentDocs = docs.data?.filter((d) => !d.archived) || [];
  const drawingId =
    viewDoc ||
    (mode === 'takeoff'
      ? (
          query.data?.find(
            (r) =>
              (r as Takeoff).documentId &&
              currentDocs.some((d) => d.id === (r as Takeoff).documentId),
          ) as Takeoff | undefined
        )?.documentId ||
        currentDocs[0]?.id ||
        ''
      : '');
  const selected = currentDocs.find((d) => d.id === drawingId);
  const existingTakeoff =
    mode === 'takeoff' && editing && editing !== 'new' ? (editing as Takeoff) : null;
  const openDrawing = (row: Takeoff) => {
    setViewDoc(row.documentId || '');
    setViewPage(row.page || 1);
    setPlacing(false);
    requestAnimationFrame(() =>
      document
        .getElementById('drawing-source')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
    );
  };
  const sourceFields: Field[] = [
    {
      name: 'documentId',
      label: 'Source document',
      type: 'select',
      wide: true,
      options: [
        { value: '', label: 'Manual observation / no document' },
        ...currentDocs.map((d) => ({ value: d.id, label: d.fileName })),
      ],
    },
    { name: 'page', label: 'Source page / section', type: 'number', min: 1, max: 500 },
  ];
  const fields: Field[] =
    mode === 'facts'
      ? [
          { name: 'field', label: 'Field name', required: true },
          {
            name: 'status',
            label: 'Review status',
            type: 'select',
            required: true,
            options: options(['Confirmed', 'Inferred', 'Unknown', 'Conflicting']),
          },
          { name: 'value', label: 'Value', type: 'textarea', required: true },
          ...sourceFields,
          {
            name: 'reviewReason',
            label: 'Evidence / reason for correction',
            type: 'textarea',
            required: true,
          },
        ]
      : mode === 'takeoff'
        ? [
            { name: 'building', label: 'Building', required: true },
            { name: 'level', label: 'Level', required: true },
            {
              name: 'category',
              label: 'Category',
              type: 'select',
              required: true,
              wide: true,
              options: options([
                ...new Set([
                  ...allowedCategories.map((c) => c.label),
                  'Floor area',
                  'Other',
                  ...(existingTakeoff ? [existingTakeoff.category] : []),
                ]),
              ]),
            },
            {
              name: 'quantity',
              label: 'Count per room / area (or direct quantity)',
              hint: 'Total = this count × instances × floors. Use 1 for multipliers that do not apply.',
              type: 'number',
              min: 0,
              max: 1000000,
              required: true,
            },
            {
              name: 'unit',
              label: 'Unit',
              type: 'select',
              required: true,
              options: options([
                ...new Set([
                  'no.',
                  'service',
                  'meeting',
                  'symbols',
                  'm²',
                  'm',
                  ...(existingTakeoff ? [existingTakeoff.unit] : []),
                ]),
              ]),
            },
            {
              name: 'instances',
              label: 'Room / area instances',
              type: 'number',
              min: 1,
              max: 10000,
              required: true,
            },
            {
              name: 'floors',
              label: 'Identical floors',
              type: 'number',
              min: 1,
              max: 1000,
              required: true,
            },
            { name: 'zone', label: 'Zone / room type', maxLength: 200 },
            {
              name: 'kind',
              label: 'Count basis',
              type: 'select',
              options: options([
                'Direct',
                'Typical rooms',
                'Repeated floors',
                'Referenced area',
                'Manual',
              ]),
            },
            {
              name: 'reference',
              label: 'Drawing references and multiplier evidence',
              type: 'textarea',
              maxLength: 2000,
            },
            {
              name: 'complete',
              label: 'Referenced areas, multipliers and duplicate counts are resolved',
              type: 'checkbox',
            },
            ...sourceFields,
            {
              name: 'assumption',
              label: 'Basis, scale and assumptions',
              type: 'textarea',
              required: true,
            },
            {
              name: 'confirmed',
              label: 'I have reviewed this quantity against its source',
              type: 'checkbox',
            },
          ]
        : [
            { name: 'description', label: 'Deliverable / service', required: true, wide: true },
            {
              name: 'disposition',
              label: 'Scope category',
              type: 'select',
              required: true,
              options: options(['Included', 'Optional', 'Provisional', 'Excluded']),
            },
            {
              name: 'resource',
              label: 'Resource',
              type: 'select',
              required: true,
              options: options([
                ...new Set([
                  'Designer',
                  'Engineer',
                  'Coordinator',
                  ...(rates.data?.flatMap((r) => r.items.map((i) => i.resource)) || []),
                ]),
              ]),
            },
            {
              name: 'revitHours',
              label: 'Revit hours',
              type: 'number',
              min: 0,
              max: 100000,
              required: true,
            },
            {
              name: 'autoCadHours',
              label: 'AutoCAD hours',
              type: 'number',
              min: 0,
              max: 100000,
              required: true,
            },
            {
              name: 'fixedFee',
              label: 'Fixed deliverable fee',
              type: 'number',
              min: 0,
              max: 10000000,
              required: true,
            },
            { name: 'assumption', label: 'Assumptions / variation triggers', type: 'textarea' },
            {
              name: 'confirmed',
              label:
                workflow.data?.pricingMode === 'Quantities'
                  ? 'I have reviewed this scope and its inclusions'
                  : 'I have reviewed the scope and independent platform hours',
              type: 'checkbox',
            },
          ];
  const title =
    mode === 'facts'
      ? 'Project facts'
      : mode === 'takeoff'
        ? 'Drawing take-off'
        : 'Scope & deliverables';
  const initial: FormValues =
    editing && editing !== 'new'
      ? {
          ...Object.fromEntries(
            Object.entries(editing).filter(
              ([, value]) => typeof value !== 'object' || value === null,
            ),
          ),
          ...(mode === 'takeoff'
            ? {
                quantity:
                  existingTakeoff?.calculation?.unitQuantity ?? existingTakeoff?.quantity ?? '',
                instances: existingTakeoff?.calculation?.instances ?? 1,
                floors: existingTakeoff?.calculation?.floors ?? 1,
                zone: existingTakeoff?.calculation?.zone ?? '',
                kind: existingTakeoff?.calculation?.kind ?? 'Direct',
                reference: existingTakeoff?.calculation?.reference ?? '',
                complete: existingTakeoff?.calculation?.complete ?? true,
              }
            : {}),
        }
      : mode === 'facts'
        ? { status: 'Unknown', documentId: viewDoc, page: 1, reviewReason: '' }
        : mode === 'takeoff'
          ? {
              building: 'Main',
              level: 'Ground',
              category: allowedCategories[0]?.label || 'Sprinklers — below ceiling',
              quantity: '',
              instances: 1,
              floors: 1,
              zone: '',
              kind: 'Manual',
              reference: '',
              complete: true,
              unit: allowedCategories[0]?.unit || 'no.',
              documentId: drawingId,
              page: point?.page ?? viewPage,
              confirmed: false,
              markerX: point?.x ?? null,
              markerY: point?.y ?? null,
            }
          : {
              disposition: 'Included',
              resource: 'Designer',
              revitHours: 0,
              autoCadHours: 0,
              fixedFee: 0,
              assumption: '',
              confirmed: false,
            };
  const save = async (v: FormValues) => {
    const payload =
      mode === 'scope'
        ? v
        : {
            ...v,
            documentId: v.documentId || null,
            page: v.documentId ? Number(v.page) : null,
            ...(mode === 'takeoff'
              ? {
                  calculation: {
                    unitQuantity: Number(v.quantity),
                    instances: Number(v.instances),
                    floors: Number(v.floors),
                    zone: String(v.zone || ''),
                    kind: String(v.kind || 'Direct'),
                    reference: String(v.reference || ''),
                    complete: Boolean(v.complete),
                  },
                  markerX:
                    existingTakeoff &&
                    (v.documentId !== existingTakeoff.documentId ||
                      Number(v.page) !== existingTakeoff.page)
                      ? null
                      : (v.markerX ?? null),
                  markerY:
                    existingTakeoff &&
                    (v.documentId !== existingTakeoff.documentId ||
                      Number(v.page) !== existingTakeoff.page)
                      ? null
                      : (v.markerY ?? null),
                }
              : {}),
          };
    if (editing === 'new') await api.post(`/projects/${projectId}/${mode}`, payload);
    else if (editing) await api.put(`/projects/${projectId}/${mode}/${editing.id}`, payload);
    await saved(
      mode === 'takeoff'
        ? v.confirmed
          ? 'Drawing quantity confirmed. Remaining checks updated.'
          : 'Quantity saved as a draft. Mark it reviewed after checking the source.'
        : 'Review saved. Existing quotation approvals have been invalidated.',
    );
  };
  return (
    <>
      {mode === 'takeoff' && <ProjectAnalysisSelection projectId={projectId} />}
      {mode === 'takeoff' && !!quantities.data?.missing?.length && (
        <Notice tone="warning">
          Still needed: {quantities.data.missing.map((c) => c.label).join(', ')}. Add reviewed
          quantities, or analyse the sources. An unknown count is not zero.
        </Notice>
      )}
      <div className="section-caption">
        <div>
          <h2>{title}</h2>
          <p className="muted">
            {mode === 'facts'
              ? 'Record evidence, source references and human decisions.'
              : mode === 'takeoff'
                ? 'Source-linked counts and areas, with explicit assumptions.'
                : 'Define the deliverables and independently estimated hours.'}
          </p>
        </div>
        {edit && (
          <button
            className="button"
            onClick={() => {
              setPoint(null);
              setEditing('new');
            }}
          >
            <Icon name="plus" size={17} />
            {mode === 'facts'
              ? 'Add fact'
              : mode === 'takeoff'
                ? 'Add quantity'
                : 'Add deliverable'}
          </button>
        )}
      </div>
      {query.data && (
        <div className="review-overview" role="status">
          <span className="icon-tile purple">
            <Icon name={mode === 'takeoff' ? 'takeoff' : 'scope'} />
          </span>
          <div>
            <strong>
              {query.data.filter((r) => (r as Takeoff | Scope).confirmed).length} of{' '}
              {query.data.length} {mode === 'takeoff' ? 'quantities' : 'deliverables'} confirmed
            </strong>
            <p>
              {mode === 'scope'
                ? workflow.data?.pricingMode === 'Quantities'
                  ? 'Review each deliverable and its inclusion. Your fees use category unit prices; hours are optional.'
                  : 'AI prepares the deliverables from your email. Enter Revit and AutoCAD hours separately, then mark each task reviewed.'
                : 'Check the source drawings, select pending quantities individually or all at once, then confirm them together. Use Review quantity to correct a row. Markers are optional.'}
            </p>
          </div>
        </div>
      )}
      {mode === 'takeoff' && query.data && workflow.data && (
        <div className="quantity-next-step">
          <Icon name={workflow.data.facts.pending ? 'review' : 'check'} size={18} />
          <span>
            {workflow.data.facts.pending
              ? `${workflow.data.facts.pending} project details still need checking.`
              : 'Project information confirmed.'}{' '}
            {query.data.some((r) => !(r as Takeoff).confirmed)
              ? 'Drawing counts still need their own source check.'
              : 'All drawing quantities are confirmed.'}
          </span>
          {!query.data.some((r) => !(r as Takeoff).confirmed) && (
            <Link
              className="text-button"
              to={`?tab=${workflow.data.blockers.find((b) => b.tab !== 'takeoff')?.tab || 'pricing'}`}
            >
              Continue to next step
              <Icon name="arrow" size={16} />
            </Link>
          )}
        </div>
      )}
      <Notice>
        {mode === 'facts'
          ? 'Confirm each fact before calculating prices. Unknown and conflicting values stay visible until reviewed.'
          : mode === 'takeoff'
            ? 'Verify scale, sheet revision, legends and repeated floors. Review AI candidates against the source before confirming them. Markers identify source locations and do not certify design coverage.'
            : workflow.data?.pricingMode === 'Quantities'
              ? 'Confirm the included scope. Category quantities and unit prices determine the fee.'
              : 'Optional, provisional and excluded services are shown separately. Confirm both Revit and AutoCAD hours before calculating fees.'}
      </Notice>
      {mode === 'takeoff' && edit && quantityReview.toolbar}
      {mode === 'takeoff' && (
        <div className="drawing-tools">
          <label>
            Source drawing{' '}
            <select
              aria-label="Source drawing"
              value={drawingId}
              onChange={(e) => {
                setViewDoc(e.target.value);
                setViewPage(1);
              }}
            >
              <option value="">Select a registered drawing</option>
              {currentDocs.map((d) => (
                <option value={d.id} key={d.id}>
                  {d.fileName}
                </option>
              ))}
            </select>
          </label>
          {edit && selected && (
            <button
              className="button secondary"
              aria-pressed={placing}
              onClick={() => setPlacing(!placing)}
            >
              {placing ? 'Cancel marker placement' : 'Place quantity marker'}
            </button>
          )}
          <label>
            Page{' '}
            <input
              aria-label="Drawing page"
              type="number"
              min={1}
              max={selected?.pageCount || 500}
              value={viewPage}
              disabled={!selected}
              onChange={(e) => {
                const page = Number(e.target.value);
                if (Number.isInteger(page) && page >= 1 && page <= (selected?.pageCount || 500))
                  setViewPage(page);
              }}
            />
          </label>
        </div>
      )}
      {mode === 'takeoff' && selected && (
        <div className="drawing-preview" id="drawing-source">
          <DocumentPreview
            path={`/documents/${selected.id}/download`}
            contentType={selected.contentType}
            title={selected.fileName}
            page={viewPage}
            onPick={
              edit && placing
                ? (x, y, page) => {
                    setPoint({ x, y, page });
                    setPlacing(false);
                    setEditing('new');
                  }
                : undefined
            }
            markers={query.data
              ?.filter(
                (r) =>
                  (r as Takeoff).documentId === drawingId &&
                  (r as Takeoff).markerX !== null &&
                  (r as Takeoff).markerY !== null,
              )
              .map((r) => {
                const t = r as Takeoff;
                return {
                  id: t.id,
                  x: t.markerX!,
                  y: t.markerY!,
                  page: t.page || 1,
                  label: `${t.category}: ${t.quantity}`,
                  onSelect: edit ? () => setEditing(t) : undefined,
                };
              })}
          />
        </div>
      )}
      {query.isPending ? (
        <Loading />
      ) : query.error ? (
        <ErrorState error={query.error} />
      ) : (
        <div className={`panel table-scroll ${mode === 'takeoff' ? 'quantity-table' : ''}`}>
          <table>
            <thead>
              <tr>
                {mode === 'takeoff' && edit && (
                  <th className="quantity-selection-cell">{quantityReview.headerCheckbox}</th>
                )}
                {(mode === 'facts'
                  ? ['Field / source', 'Reviewed value', 'Status', '']
                  : mode === 'takeoff'
                    ? ['Category / source', 'Building / level', 'Quantity', 'Status', '']
                    : ['Deliverable', 'Category', 'Revit', 'AutoCAD', 'Status', '']
                ).map((h, i) => (
                  <th key={i}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {query.data?.map((row) => (
                <tr key={row.id}>
                  {mode === 'takeoff' && edit && (
                    <td className="quantity-selection-cell">
                      {quantityReview.checkboxFor(row as Takeoff)}
                    </td>
                  )}
                  {mode === 'facts' ? (
                    <>
                      <td>
                        <strong>{(row as Fact).field}</strong>
                        <small className="cell-sub">
                          {(row as Fact).documentId ? (
                            <Link
                              className="text-link"
                              to={`/projects/${projectId}?tab=documents&document=${(row as Fact).documentId}`}
                            >
                              {docs.data?.find((d) => d.id === (row as Fact).documentId)
                                ?.fileName || 'Open source'}
                            </Link>
                          ) : (
                            'Manual review'
                          )}
                          {(row as Fact).page ? ` · p. ${(row as Fact).page}` : ''}
                        </small>
                      </td>
                      <td className="wrap-cell">
                        {(row as Fact).value}
                        <small className="cell-sub">{(row as Fact).reviewReason}</small>
                        {typeof (row as Fact).confidence === 'number' && (
                          <small className="cell-sub">
                            Model-reported confidence:{' '}
                            {Math.round(((row as Fact).confidence ?? 0) * 100)}% · verify against
                            source
                          </small>
                        )}
                      </td>
                      <td>
                        <Badge status={(row as Fact).status} />
                      </td>
                    </>
                  ) : mode === 'takeoff' ? (
                    <>
                      <td>
                        <strong>{(row as Takeoff).category}</strong>
                        <small className="cell-sub">
                          {(row as Takeoff).documentId ? (
                            <button
                              className="text-link"
                              type="button"
                              onClick={() => openDrawing(row as Takeoff)}
                            >
                              View drawing
                              {(row as Takeoff).page ? ` · page ${(row as Takeoff).page}` : ''}
                            </button>
                          ) : (
                            (row as Takeoff).sourceReference || 'Manual observation'
                          )}
                        </small>
                        <details className="row-evidence">
                          <summary>Source evidence & assumptions</summary>
                          <p>{(row as Takeoff).assumption}</p>
                          {(row as Takeoff).calculationSummary && (
                            <p>{(row as Takeoff).calculationSummary}</p>
                          )}
                        </details>
                      </td>
                      <td>
                        {(row as Takeoff).building === 'Unknown'
                          ? 'Building not specified'
                          : (row as Takeoff).building}{' '}
                        /{' '}
                        {(row as Takeoff).level === 'Unknown'
                          ? 'Level not specified'
                          : (row as Takeoff).level}
                      </td>
                      <td>
                        <strong>{(row as Takeoff).quantity}</strong> {(row as Takeoff).unit}
                      </td>
                      <td>
                        <Badge status={(row as Takeoff).confirmed ? 'Confirmed' : 'Needs review'} />
                      </td>
                    </>
                  ) : (
                    <>
                      <td>
                        <strong>{(row as Scope).description}</strong>
                        <small className="cell-sub">{(row as Scope).resource}</small>
                        <details className="row-evidence">
                          <summary>Assumptions & exclusions</summary>
                          <p>{(row as Scope).assumption}</p>
                        </details>
                      </td>
                      <td>
                        <Badge status={(row as Scope).disposition} />
                      </td>
                      <td>{(row as Scope).revitHours} h</td>
                      <td>{(row as Scope).autoCadHours} h</td>
                      <td>
                        <Badge status={(row as Scope).confirmed ? 'Confirmed' : 'Needs review'} />
                      </td>
                    </>
                  )}
                  <td>
                    {edit && mode !== 'facts' && (
                      <button
                        className="icon-button"
                        aria-label={`Remove ${mode === 'scope' ? (row as Scope).description : (row as Takeoff).category}`}
                        onClick={() => setRemove(row)}
                      >
                        <Icon name="trash" size={17} />
                      </button>
                    )}
                    {edit && (
                      <button
                        className={mode === 'takeoff' ? 'button secondary small' : 'icon-button'}
                        aria-label={`${mode === 'takeoff' ? 'Review' : 'Edit'} ${mode === 'facts' ? (row as Fact).field : mode === 'scope' ? (row as Scope).description : (row as Takeoff).category}`}
                        onClick={() => setEditing(row)}
                      >
                        <Icon name="edit" size={17} />
                        {mode === 'takeoff' && 'Review quantity'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!query.data?.length && (
            <Empty
              title={`No ${mode === 'facts' ? 'facts' : mode === 'takeoff' ? 'quantities' : 'deliverables'} recorded yet`}
              description="Add reviewed information to make this project's estimate traceable."
              icon={mode === 'takeoff' ? 'takeoff' : mode === 'facts' ? 'documents' : 'scope'}
            />
          )}
        </div>
      )}
      {mode === 'takeoff' && edit && quantityReview.dialog}
      {editing && (
        <FormDialog
          title={`${editing === 'new' ? 'Add' : 'Review'} ${mode === 'facts' ? 'project fact' : mode === 'takeoff' ? 'drawing quantity' : 'scope item'}`}
          description={
            mode === 'takeoff'
              ? 'Check the count and unit against the drawing. Building and level may remain unspecified when the source does not say. Tick the review checkbox to confirm this quantity; optional markers do not affect confirmation.'
              : undefined
          }
          fields={fields}
          onFieldChange={
            mode === 'takeoff'
              ? (name, value) =>
                  name === 'category'
                    ? { unit: catalog.data?.find((c) => c.label === value)?.unit ?? 'no.' }
                    : undefined
              : undefined
          }
          initial={initial}
          onClose={() => setEditing(null)}
          onSubmit={save}
          submitLabel="Save review"
        />
      )}
      {remove && (
        <ConfirmDialog
          title={`Remove ${mode === 'scope' ? 'scope item' : 'quantity'}`}
          description="This updates the project revision and invalidates current pricing and quotation approvals. The removal is recorded in the audit trail."
          onClose={() => setRemove(null)}
          onConfirm={async () => {
            await api.delete(`/projects/${projectId}/${mode}/${remove.id}`);
            await saved('Item removed. Recalculate pricing after reviewing the remaining inputs.');
          }}
        />
      )}
    </>
  );
}
