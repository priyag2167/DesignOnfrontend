import { useState } from 'react';
import { Link } from 'react-router-dom';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import { useApi, useCan } from '../../hooks/useApi';
import { api, errorMessage } from '../../services/apiClient';
import { saved } from '../../hooks/useAction';
import { Icon } from '../../components/common/Icon';
import { Empty, ErrorState, Loading, Notice } from '../../components/common/UI';
import { FormDialog } from '../../components/forms/FormDialog';
import type { Document, Fact } from '../../types';
import Clarifications from './Clarifications';
import { buildingTypes, normalizedBuildingType } from './projectForm';

interface ReviewGroup {
  id: string;
  key: string;
  field: string;
  rows: Fact[];
  fingerprint: string;
  areaSuggestions?: { value: string; squareMetres: number }[] | null;
}
interface Snapshot {
  revision: number;
  groups: ReviewGroup[];
}
interface Choice {
  value: string;
  fingerprint: string;
}
const sections = [
  'About the project',
  'Building & fire systems',
  'Work requested',
  'Drawing details',
];
const labels: Record<string, [string, string]> = {
  'Project name': ['Project name', 'What is this project called?'],
  Client: ['Customer', 'Who requested the work? Verify contact details separately on Summary.'],
  'Client email': [
    'Customer email',
    'Who should receive the quotation? Verify the recipient on Summary.',
  ],
  'Contact name': ['Contact person', 'Who is your contact for this project?'],
  'Site address': ['Site address', 'Where will the work take place?'],
  'Building use': [
    'Building type',
    'Check the building use, such as Commercial, Industrial or Self-storage.',
  ],
  Levels: ['Number of floors', 'How many floors are included in the building?'],
  Buildings: ['Number of buildings', 'How many buildings are included?'],
  'Floor area': ['Total floor area', 'Check the area in square metres (m²).'],
  Basements: ['Basement levels', 'Check whether any basement floors are included.'],
  Systems: ['Fire systems', 'Which fire protection systems are requested?'],
  Deliverables: ['Work to provide', 'What drawings, models or reports does the customer need?'],
  Exclusions: ['Work not included', 'What should be left out of this quotation?'],
  Complexity: ['Design complexity', 'Check the factors that may affect the design effort.'],
  Deadline: [
    'Required date',
    'Use YYYY-MM-DD for an agreed date. Keep uncertain dates as an open question.',
  ],
  'FER requirements': [
    'Fire engineering report',
    'Check any fire engineering report requirements.',
  ],
  Standards: ['Design standards', 'Which standards must the design follow?'],
};
const label = (field: string) => labels[field]?.[0] || field;
const sectionFor = (field: string) =>
  /drawing|^scale$|repeated/i.test(field)
    ? sections[3]
    : /project|client|contact|address|building use|deadline/i.test(field)
      ? sections[0]
      : /levels|buildings|area|basement|systems|complexity/i.test(field)
        ? sections[1]
        : sections[2];
const distinctValues = (group: ReviewGroup) => [...new Set(group.rows.map((f) => f.value))];
const isDone = (group: ReviewGroup) => group.rows.every((f) => f.status === 'Confirmed');
const areaNumber = (value: string) => {
  if (!/^(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?$/.test(value.trim())) return null;
  const area = Number(value.replaceAll(',', '').trim());
  return area > 0 && area <= 100000000 ? area : null;
};
const suggestedArea = (group: ReviewGroup, value: string) => {
  const suggested = group.areaSuggestions?.find((a) => a.value === value)?.squareMetres;
  if (suggested != null) return String(suggested);
  // A corrected numeric draft can be used directly. Prose is interpreted by the API only.
  const scalar = value.trim().replace(/\s*m(?:²|2|\^2)$/i, '');
  const area = areaNumber(scalar);
  return area == null ? '' : String(area);
};

function ReadableValue({ value }: { value: string }) {
  const lines = value
    .split(/\n|;\s+/)
    .map((v) => v.trim())
    .filter(Boolean);
  const content =
    lines.length > 1 ? (
      <ul className="review-value-lines">
        {lines.map((line, i) => (
          <li key={i}>{line}</li>
        ))}
      </ul>
    ) : (
      <p className="review-value-text">{value}</p>
    );
  return value.length > 300 ? (
    <details className="review-long-value">
      <summary>
        {value.slice(0, 180)}… <span>Read full value</span>
      </summary>
      {content}
    </details>
  ) : (
    content
  );
}

export default function FactReview({ projectId }: { projectId: string }) {
  const query = useApi<Snapshot>(`/projects/${projectId}/facts/review`, true, true);
  const docs = useApi<Document[]>(`/documents?projectId=${projectId}`);
  const edit = useCan('projects.edit');
  const [filter, setFilter] = useState(edit ? 'pending' : 'all');
  const [checked, setChecked] = useState<Record<string, Choice>>({});
  const [revision, setRevision] = useState<number | null>(null);
  const [drafts, setDrafts] = useState<Record<string, Choice>>({});
  const [expanded, setExpanded] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [adding, setAdding] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const [reason, setReason] = useState('Checked the selected values against the linked sources.');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [areaInputs, setAreaInputs] = useState<Record<string, string>>({});
  const [buildingInputs, setBuildingInputs] = useState<Record<string, string>>({});
  if (query.isPending) return <Loading />;
  if (query.error) return <ErrorState error={query.error} retry={query.refetch} />;
  const snapshot = query.data!;
  const groups = snapshot.groups;
  const pending = groups.filter((g) => !isDone(g));
  const selected = groups.filter((g) => checked[g.id]);
  const validAreas = selected.every(
    (g) => g.field !== 'Floor area' || areaNumber(areaInputs[g.id] || '') != null,
  );
  const validBuildingTypes = selected.every(
    (g) => g.field !== 'Building use' || buildingTypes.includes(buildingInputs[g.id]),
  );
  const stale =
    selected.length > 0 &&
    (revision !== snapshot.revision ||
      selected.some((g) => checked[g.id].fingerprint !== g.fingerprint));
  const clear = () => {
    setChecked({});
    setRevision(null);
  };
  function check(group: ReviewGroup, value: string, enabled: boolean) {
    if (stale) setChecked(enabled ? { [group.id]: { value, fingerprint: group.fingerprint } } : {});
    else
      setChecked((previous) => {
        const next = { ...previous };
        if (enabled) next[group.id] = { value, fingerprint: group.fingerprint };
        else delete next[group.id];
        return next;
      });
    setRevision(snapshot.revision);
  }
  function source(fact: Fact) {
    if (fact.documentId)
      return (
        <Link to={`?tab=documents&document=${fact.documentId}`}>
          {docs.data?.find((d) => d.id === fact.documentId)?.fileName || 'Source file'}
          {fact.page ? ` · page ${fact.page}` : ''}
        </Link>
      );
    return /manual/i.test(fact.source) ? (
      <span>Manually entered</span>
    ) : (
      <Link to="?tab=rfqs">Customer enquiry</Link>
    );
  }
  return (
    <>
      <div className="section-caption">
        <div>
          <h2>{edit ? 'Check the project details' : 'Project details'}</h2>
          <p className="muted">
            {edit
              ? 'Tick the details you have checked. Choose or correct any values that differ, then confirm your checked items together.'
              : 'Read the project information and its source. An estimator confirms or corrects these details.'}
          </p>
        </div>
        {edit && (
          <button className="button secondary" onClick={() => setAdding(true)}>
            <Icon name="plus" size={17} />
            Add information
          </button>
        )}
      </div>
      <div className="simple-review-progress">
        <span className="icon-tile purple">
          <Icon name="review" />
        </span>
        <div className="review-progress-copy">
          <strong>
            {groups.length - pending.length} of {groups.length} details confirmed
          </strong>
          <progress
            max={groups.length || 1}
            value={groups.length - pending.length}
            aria-label="Project information confirmed"
          />
          <p>
            {pending.length
              ? `${pending.length} still to check · ${pending.filter((g) => distinctValues(g).length > 1).length} with different source values`
              : 'Your project information is up to date.'}
          </p>
        </div>
        <div className="review-filter" aria-label="Information filter">
          {[
            ['pending', `To check (${pending.length})`],
            ['all', `All details (${groups.length})`],
          ].map(([key, text]) => (
            <button
              key={key}
              className={filter === key ? 'selected' : ''}
              onClick={() => setFilter(key)}
            >
              {text}
            </button>
          ))}
        </div>
      </div>
      {stale && (
        <Notice tone="warning">
          Project information changed while you were checking it.{' '}
          <button className="text-button" onClick={clear}>
            Clear checks and review updated details
          </button>
        </Notice>
      )}
      {!groups.length && (
        <Empty
          title="Your project information will appear here"
          description="Add an email or PDF. AI prepares the details for you to check."
          icon="autofill"
          action={
            <Link className="button" to="?tab=sources">
              Add email & files
            </Link>
          }
        />
      )}
      {groups.length > 0 && !pending.length && filter === 'pending' && (
        <Notice tone="success">
          All details are confirmed. Continue to drawing quantities, questions and scope, or open
          All details to read them.
        </Notice>
      )}
      {sections.map((section) => {
        const fields = groups.filter(
          (g) => sectionFor(g.field) === section && (filter === 'all' || !isDone(g)),
        );
        if (!fields.length) return null;
        return (
          <section className="review-check-section" key={section} aria-label={section}>
            <h3>
              {section}
              <span>
                {fields.length} {fields.length === 1 ? 'detail' : 'details'}
              </span>
            </h3>
            <div className="review-check-list">
              {fields.map((group) => {
                const values = distinctValues(group);
                const done = isDone(group);
                const conflict = values.length > 1;
                const draft =
                  drafts[group.id]?.fingerprint === group.fingerprint
                    ? drafts[group.id]
                    : undefined;
                const value = draft?.value ?? (conflict ? '' : values[0]);
                const eligible = Boolean(value?.trim()) && (!conflict || !!draft);
                const active = checked[group.id]?.fingerprint === group.fingerprint && !stale;
                const open = expanded === group.id;
                return (
                  <article
                    className={`review-check-row ${active ? 'is-checked' : ''} ${conflict && !draft ? 'needs-choice' : ''}`}
                    key={group.id}
                    aria-label={label(group.field)}
                  >
                    <div className="review-check-main">
                      {edit ? (
                        <input
                          className="review-checkbox"
                          type="checkbox"
                          aria-label={`Check ${label(group.field)}`}
                          disabled={!eligible || saving}
                          checked={!!active}
                          onChange={(e) => check(group, value, e.target.checked)}
                        />
                      ) : (
                        <span className="review-read-icon">
                          <Icon name={done ? 'check' : 'review'} size={19} />
                        </span>
                      )}
                      <div className="review-check-content">
                        <div className="review-check-heading">
                          <h4>
                            {label(group.field)}
                            {section === sections[3] && group.rows[0].page
                              ? ` · page ${group.rows[0].page}`
                              : ''}
                          </h4>
                          <span
                            className={`review-state ${done ? 'done' : conflict && !draft ? 'conflict' : ''}`}
                          >
                            {done
                              ? 'Confirmed'
                              : conflict && !draft
                                ? 'Choose a value'
                                : draft
                                  ? 'Edited · not saved'
                                  : 'To check'}
                          </span>
                        </div>
                        {labels[group.field]?.[1] && (
                          <p className="review-field-help">{labels[group.field][1]}</p>
                        )}
                        {conflict && !draft ? (
                          <p className="review-conflict-message">
                            Your sources give {values.length} different values.{' '}
                            {edit
                              ? 'Open the choices below and tell us which is correct.'
                              : 'An estimator needs to choose the correct value.'}
                          </p>
                        ) : (
                          <ReadableValue value={value || values[0]} />
                        )}
                        <div className="review-row-links">
                          <details className="review-evidence">
                            <summary>
                              <Icon name="documents" size={15} />
                              View source{group.rows.length > 1 ? 's' : ''}
                            </summary>
                            {group.rows.map((f) => (
                              <div className="review-source-entry" key={f.id}>
                                {source(f)}
                                <ReadableValue value={f.originalValue || f.value} />
                                <p>{f.reviewReason}</p>
                              </div>
                            ))}
                          </details>
                          {edit && (
                            <button
                              className="text-button"
                              aria-expanded={open}
                              onClick={() => setExpanded(open ? null : group.id)}
                            >
                              {open
                                ? 'Close editor'
                                : conflict && !draft
                                  ? 'Choose correct value'
                                  : 'Change value'}
                              <Icon name="edit" size={15} />
                            </button>
                          )}
                        </div>
                        {open && edit && (
                          <div className="review-inline-editor">
                            {conflict && (
                              <fieldset>
                                <legend>Which source value is correct?</legend>
                                {values.map((v) => (
                                  <label className="review-source-choice" key={v}>
                                    <input
                                      type="radio"
                                      name={`choice-${group.id}`}
                                      checked={draft?.value === v}
                                      onChange={() => {
                                        setDrafts((d) => ({
                                          ...d,
                                          [group.id]: { value: v, fingerprint: group.fingerprint },
                                        }));
                                        check(group, v, false);
                                      }}
                                    />
                                    <span>
                                      <ReadableValue value={v} />
                                      <small>
                                        {source(group.rows.find((f) => f.value === v)!)}
                                      </small>
                                    </span>
                                  </label>
                                ))}
                              </fieldset>
                            )}
                            <label className="review-edit-label" htmlFor={`value-${group.id}`}>
                              {conflict ? 'Or enter a corrected value' : 'Correct value'}
                            </label>
                            <textarea
                              id={`value-${group.id}`}
                              maxLength={4000}
                              rows={value.length > 100 ? 4 : 2}
                              value={value}
                              onChange={(e) => {
                                setDrafts((d) => ({
                                  ...d,
                                  [group.id]: {
                                    value: e.target.value,
                                    fingerprint: group.fingerprint,
                                  },
                                }));
                                check(group, e.target.value, false);
                              }}
                            />
                            <div className="review-editor-actions">
                              <span>Changes are saved when you confirm checked items.</span>
                              <button
                                className="button secondary small"
                                disabled={!eligible}
                                onClick={() => {
                                  check(group, value, true);
                                  setExpanded(null);
                                }}
                              >
                                Check this value
                                <Icon name="check" size={15} />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}
      {edit && groups.length > 0 && (
        <div
          className={`review-selection-bar ${selected.length ? 'has-selection' : ''}`}
          role="region"
          aria-label="Confirm checked information"
        >
          <div>
            <strong>
              {selected.length} {selected.length === 1 ? 'item' : 'items'} checked
            </strong>
            <p>Only the details you tick will be confirmed.</p>
          </div>
          {selected.length > 0 && (
            <button className="text-button" disabled={saving} onClick={clear}>
              Clear checks
            </button>
          )}
          <button
            className="button"
            disabled={!selected.length || stale || selected.length > 50}
            onClick={() => {
              setAcknowledged(false);
              setError('');
              setAreaInputs(
                Object.fromEntries(
                  selected
                    .filter((g) => g.field === 'Floor area')
                    .map((g) => [g.id, suggestedArea(g, checked[g.id].value)]),
                ),
              );
              setBuildingInputs(
                Object.fromEntries(
                  selected
                    .filter((g) => g.field === 'Building use')
                    .map((g) => [g.id, normalizedBuildingType(checked[g.id].value)]),
                ),
              );
              setConfirming(true);
            }}
          >
            <Icon name="check" size={18} />
            Confirm checked items ({selected.length})
          </button>
          {selected.length > 50 && <p role="alert">Confirm up to 50 items at a time.</p>}
        </div>
      )}
      <details className="review-questions">
        <summary>
          <Icon name="question" size={18} />
          Missing information & customer questions
        </summary>
        <Clarifications projectId={projectId} />
      </details>
      {confirming && (
        <Dialog
          open
          fullWidth
          maxWidth="sm"
          onClose={() => {
            if (!saving) setConfirming(false);
          }}
          aria-labelledby="review-confirm-title"
        >
          <DialogTitle id="review-confirm-title">
            Confirm {selected.length} checked {selected.length === 1 ? 'detail' : 'details'}
          </DialogTitle>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!acknowledged || !validAreas || !validBuildingTypes || stale || saving) return;
              setSaving(true);
              setError('');
              try {
                await api.post(`/projects/${projectId}/facts/review`, {
                  expectedRevision: revision,
                  items: selected.map((g) => ({
                    factId: g.id,
                    ...checked[g.id],
                    value:
                      g.field === 'Floor area'
                        ? `${areaNumber(areaInputs[g.id])} m²`
                        : g.field === 'Building use'
                          ? buildingInputs[g.id]
                          : checked[g.id].value,
                  })),
                  reason: reason.trim(),
                });
                clear();
                setDrafts({});
                setConfirming(false);
                await saved('Checked project details confirmed.');
              } catch (err) {
                setError(errorMessage(err));
                void query.refetch();
              } finally {
                setSaving(false);
              }
            }}
          >
            <DialogContent>
              <p className="dialog-description">
                These values will be saved together. Matching project details will update, and
                existing unsent quotations will need a new review.
              </p>
              <dl className="review-confirm-list">
                {selected.map((g) => (
                  <div key={g.id}>
                    <dt>{label(g.field)}</dt>
                    <dd>
                      <ReadableValue value={checked[g.id].value} />
                      {g.field === 'Building use' && (
                        <>
                          <label className="review-edit-label" htmlFor={`building-${g.id}`}>
                            Confirmed building type
                          </label>
                          <select
                            className="review-building-select"
                            id={`building-${g.id}`}
                            required
                            disabled={saving}
                            value={buildingInputs[g.id] || ''}
                            aria-describedby={`building-help-${g.id}`}
                            onChange={(e) => {
                              setBuildingInputs((values) => ({
                                ...values,
                                [g.id]: e.target.value,
                              }));
                              setAcknowledged(false);
                            }}
                          >
                            <option value="" disabled>
                              Choose a building type
                            </option>
                            {buildingTypes.map((type) => (
                              <option key={type} value={type}>
                                {type}
                              </option>
                            ))}
                          </select>
                          <p className="review-field-help" id={`building-help-${g.id}`}>
                            Check the type against the source. Original wording stays under View
                            sources.
                          </p>
                        </>
                      )}
                      {g.field === 'Floor area' && (
                        <>
                          <label className="review-edit-label" htmlFor={`area-${g.id}`}>
                            Confirmed total floor area (m²)
                          </label>
                          <input
                            className="review-area-input"
                            id={`area-${g.id}`}
                            inputMode="decimal"
                            required
                            disabled={saving}
                            autoComplete="off"
                            value={areaInputs[g.id] || ''}
                            placeholder="For example, 3000"
                            aria-describedby={`area-help-${g.id}`}
                            aria-invalid={
                              !!areaInputs[g.id] && areaNumber(areaInputs[g.id]) == null
                            }
                            onChange={(e) => {
                              setAreaInputs((values) => ({ ...values, [g.id]: e.target.value }));
                              setAcknowledged(false);
                            }}
                          />
                          <p className="review-field-help" id={`area-help-${g.id}`}>
                            Enter one total between 0 and 100,000,000 m², greater than zero.
                            Ground-floor area is separate. Original text stays under View sources.
                          </p>
                        </>
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
              {error && (
                <div role="alert" className="review-error">
                  {error}
                </div>
              )}
              {stale && (
                <div role="alert" className="review-error">
                  The project changed. Close this window and check the updated details again.
                </div>
              )}
              <label className="review-edit-label" htmlFor="review-note">
                Review note
              </label>
              <textarea
                className="review-note"
                id="review-note"
                required
                maxLength={1000}
                rows={2}
                disabled={saving}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
              <label className="review-acknowledgement">
                <input
                  type="checkbox"
                  checked={acknowledged}
                  disabled={saving}
                  onChange={(e) => setAcknowledged(e.target.checked)}
                />
                I checked these values against the sources.
              </label>
            </DialogContent>
            <DialogActions>
              <button
                type="button"
                className="button secondary"
                disabled={saving}
                onClick={() => setConfirming(false)}
              >
                Keep reviewing
              </button>
              <button
                className="button"
                type="submit"
                disabled={
                  !acknowledged ||
                  !validAreas ||
                  !validBuildingTypes ||
                  !reason.trim() ||
                  stale ||
                  saving
                }
              >
                {saving ? 'Confirming…' : 'Confirm details'}
                <Icon name="check" size={17} />
              </button>
            </DialogActions>
          </form>
        </Dialog>
      )}
      {adding && (
        <FormDialog
          title="Add project information"
          fields={[
            { name: 'field', label: 'Field name', required: true },
            { name: 'value', label: 'Value', type: 'textarea', required: true },
            { name: 'reviewReason', label: 'Evidence / source', type: 'textarea', required: true },
          ]}
          onClose={() => setAdding(false)}
          onSubmit={async (v) => {
            await api.post(`/projects/${projectId}/facts`, {
              ...v,
              status: 'Confirmed',
              documentId: null,
              page: null,
            });
            await saved('Project information added.');
          }}
        />
      )}
    </>
  );
}
