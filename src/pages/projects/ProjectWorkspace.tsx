import { Link } from 'react-router-dom';
import { useState } from 'react';
import { FormDialog } from '../../components/forms/FormDialog';
import { api } from '../../services/apiClient';
import { saved } from '../../hooks/useAction';
import { useApi, useCan } from '../../hooks/useApi';
import { Icon, type IconName } from '../../components/common/Icon';
import { ErrorState, Panel, Loading } from '../../components/common/UI';
import type { Fact, Project } from '../../types';
import { date } from '../../utils/format';

export interface Workflow {
  pricingMode?: 'Scope' | 'Quantities' | 'Combined';
  revision: number;
  active: number;
  failed: number;
  facts: { total: number; pending: number; confirmed: number };
  quantitiesPending: number;
  quantities: { total: number; pending: number; confirmed: number };
  questionsOpen: number;
  scopeCount: number;
  documentCount: number;
  rfqCount: number;
  blockers: { label: string; tab: string; count: number }[];
  readyToPrice: boolean;
  pricingCurrent: boolean;
  autofill: boolean;
  quotation: { id: string; status: string; number: string } | null;
}
export default function ProjectWorkspace({
  project,
  onAdd,
  onEdit,
}: {
  project: Project;
  onAdd: () => void;
  onEdit: () => void;
}) {
  const query = useApi<Workflow>(`/projects/${project.id}/workflow`, true, true);
  const facts = useApi<Fact[]>(`/projects/${project.id}/facts`, true, true);
  const edit = useCan('projects.edit');
  const admin = useCan('users.manage');
  const [contact, setContact] = useState(false);
  if (query.error) return <ErrorState error={query.error} retry={query.refetch} />;
  if (facts.error) return <ErrorState error={facts.error} retry={facts.refetch} />;
  if (query.isPending || facts.isPending) return <Loading />;
  const flow = query.data;
  const next =
    !flow?.documentCount && !flow?.rfqCount
      ? {
          title: 'Add the customer enquiry',
          detail:
            'Paste the email or upload its PDF files. AI will prepare the project information.',
          tab: 'sources',
          action: 'Add email & files',
          icon: 'autofill' as IconName,
        }
      : flow?.active
        ? {
            title: 'AI is preparing your project',
            detail:
              'You can keep adding sources. Extracted information will appear here as each file finishes.',
            tab: 'documents',
            action: 'View progress',
            icon: 'scan' as IconName,
          }
        : flow?.blockers.length
          ? {
              title: flow.blockers[0].label,
              detail: 'Complete the items below to move this quotation forward.',
              tab: flow.blockers[0].tab,
              action: 'Continue review',
              icon: 'review' as IconName,
            }
          : !flow?.pricingCurrent
            ? {
                title: 'Your project is ready to price',
                detail: 'Choose the approved rate card and calculate Revit and AutoCAD fees.',
                tab: 'pricing',
                action: 'Calculate fees',
                icon: 'pricing' as IconName,
              }
            : {
                title:
                  !flow.quotation || flow.quotation.status === 'Superseded'
                    ? 'Prepare the customer quotation'
                    : flow.quotation.status === 'Ready for approval'
                      ? 'Waiting for independent approval'
                      : flow.quotation.status === 'Approved'
                        ? 'Your quotation is approved'
                        : flow.quotation.status === 'Rejected'
                          ? 'Update the quotation after review'
                          : 'Your quotation is prepared',
                detail: 'Review the exact document and request independent approval.',
                tab: 'quotations',
                action: 'Open quotations',
                icon: 'quotes' as IconName,
              };
  const steps: { label: string; detail: string; tab: string; icon: IconName; done: boolean }[] = [
    {
      label: 'Add enquiry',
      detail: `${flow?.documentCount ?? 0} files · ${flow?.rfqCount ?? 0} emails`,
      tab: 'sources',
      icon: 'email',
      done: !!flow && flow.documentCount + flow.rfqCount > 0,
    },
    {
      label: 'Review information',
      detail: flow?.active
        ? 'AI is reading…'
        : flow
          ? `${flow.facts.pending} details · ${flow.quantitiesPending} quantities · ${flow.questionsOpen} questions`
          : 'Loading review progress…',
      tab: 'facts',
      icon: 'review',
      done:
        !!flow &&
        !flow.active &&
        flow.facts.total > 0 &&
        flow.facts.pending === 0 &&
        flow.questionsOpen === 0 &&
        flow.quantitiesPending === 0,
    },
    {
      label: 'Set scope & effort',
      detail: flow?.scopeCount ? `${flow.scopeCount} deliverables` : 'Confirm the work',
      tab: 'scope',
      icon: 'scope',
      done: !!flow?.scopeCount && !flow.blockers.some((b) => b.tab === 'scope'),
    },
    {
      label: 'Calculate fees',
      detail: flow?.pricingCurrent ? 'Fees up to date' : 'Separate platform options',
      tab: 'pricing',
      icon: 'pricing',
      done: !!flow?.pricingCurrent,
    },
    {
      label: 'Approve quotation',
      detail: flow?.quotation?.status ?? 'Prepare & approve',
      tab: 'quotations',
      icon: 'approvals',
      done: flow?.quotation?.status === 'Approved' || flow?.quotation?.status === 'Sent',
    },
  ];
  const fact = (field: string) =>
    facts.data?.find((f) => f.field.toLowerCase() === field.toLowerCase())?.value;
  return (
    <div className="project-workspace">
      {flow?.failed ? (
        <div className="notice warning">
          <Icon name="warning" />
          <span>
            AI could not finish {flow.failed} analysis request(s). Your sources are saved.{' '}
            <Link to="?tab=documents">Open source progress</Link> to retry or review manually.
          </span>
        </div>
      ) : null}
      <div className="workspace-journey" aria-label="Quotation progress">
        {steps.map((step, index) => (
          <Link
            key={step.tab}
            to={`?tab=${step.tab}`}
            className={`journey-step ${step.done ? 'complete' : ''}`}
          >
            <span className="journey-icon">
              <Icon name={step.done ? 'check' : step.icon} size={21} />
            </span>
            <span>
              <small>STEP {index + 1}</small>
              <strong>{step.label}</strong>
              <em>{step.detail}</em>
            </span>
          </Link>
        ))}
      </div>
      <div className="workspace-next" role="status">
        <span className={`next-illustration ${flow?.active ? 'is-reading' : ''}`}>
          <Icon name={next.icon} size={34} />
        </span>
        <div>
          <span className="eyebrow">YOUR NEXT STEP</span>
          <h2>{next.title}</h2>
          <p>{next.detail}</p>
        </div>
        {edit && !flow?.documentCount && !flow?.rfqCount ? (
          <button className="button" onClick={onAdd}>
            <Icon name="plus" size={18} />
            Add email & files
          </button>
        ) : next.tab === 'overview' && edit ? (
          <button
            className="button"
            onClick={() =>
              next.title.toLowerCase().includes('customer') ? setContact(true) : onEdit()
            }
          >
            Complete details
            <Icon name="arrow" size={17} />
          </button>
        ) : (
          <Link className="button" to={`?tab=${next.tab}`}>
            {next.action}
            <Icon name="arrow" size={17} />
          </Link>
        )}
      </div>
      <div className="workspace-summary-grid">
        <Panel
          title="Project at a glance"
          subtitle={
            flow?.autofill
              ? 'Filled from your sources · review before pricing'
              : 'The essentials for your quotation'
          }
          action={
            edit ? (
              <button className="text-button" onClick={onEdit}>
                <Icon name="edit" size={16} />
                Edit details
              </button>
            ) : undefined
          }
        >
          <div className="client-review-strip">
            <Icon name="users" size={18} />
            <span>
              <strong>{project.client?.name}</strong>
              <small>
                {project.client?.contactName} · {project.client?.email || 'Recipient email needed'}
              </small>
            </span>
            {edit && (project.draftClient || admin) && (
              <button className="text-button" onClick={() => setContact(true)}>
                Review customer
              </button>
            )}
          </div>
          <div className="project-facts-grid">
            {[
              ['Client', project.client?.name, 'users'],
              ['Building type', project.buildingUse, 'building'],
              [
                'Floor area',
                project.area ? `${project.area.toLocaleString()} m²` : 'Waiting for source',
                'area',
              ],
              ['Floors / levels', project.levels, 'layers'],
              ['Basements', fact('Basements') || 'To confirm', 'layers'],
              ['Quotation due', date(project.dueDate), 'calendar'],
            ].map(([label, value, icon]) => (
              <div key={label}>
                <Icon name={icon as IconName} size={19} />
                <span>
                  <small>{label}</small>
                  <strong>{value}</strong>
                </span>
              </div>
            ))}
          </div>
          <div className="workspace-source-summary">
            <span>
              <Icon name="takeoff" size={17} />
              <strong>Systems</strong>
              {fact('Systems') || 'AI will identify systems from your sources'}
            </span>
            <span>
              <Icon name="scope" size={17} />
              <strong>Deliverables</strong>
              {fact('Deliverables') || 'Add the email or PDF to fill the scope'}
            </span>
          </div>
        </Panel>
        <Panel
          title="Needs your attention"
          subtitle="Specific actions to finish this quotation"
          action={<span className="review-count">{flow?.blockers.length ?? 0} actions</span>}
        >
          <div className="attention-list">
            {flow?.blockers.length ? (
              flow.blockers.map((b) => (
                <Link
                  key={b.tab + b.label}
                  to={`?tab=${b.tab}`}
                  onClick={(event) => {
                    if (b.tab === 'overview' && edit) {
                      event.preventDefault();
                      if (b.label.toLowerCase().includes('customer')) setContact(true);
                      else onEdit();
                    }
                  }}
                >
                  <span className="attention-dot">
                    <Icon name={b.tab === 'clarifications' ? 'question' : 'review'} size={18} />
                  </span>
                  <span>
                    <strong>{b.label}</strong>
                    <small>{b.count > 1 ? `${b.count} items` : 'Open to complete this step'}</small>
                  </span>
                  <Icon name="chevron" size={17} />
                </Link>
              ))
            ) : (
              <div className="all-clear">
                <Icon name="check" size={26} />
                <strong>Review complete</strong>
                <p>Continue with pricing and quotation approval.</p>
              </div>
            )}
          </div>
        </Panel>
      </div>
      <div className="workspace-help">
        <Icon name="autofill" />
        <p>
          <strong>Add once, fill automatically.</strong> Email content and files are read in the
          background. Facts, draft scope and drawing counts keep their source links. Review the
          extracted information, then enter the effort and approve the quotation.
        </p>
        {edit && (
          <button className="button secondary" onClick={onAdd}>
            <Icon name="upload" size={17} />
            Add more sources
          </button>
        )}
      </div>
      {contact && (
        <FormDialog
          title="Review customer details"
          description="Verify the customer and quotation recipient before preparing a quotation."
          fields={[
            { name: 'name', label: 'Customer / company', required: true, wide: true },
            { name: 'contactName', label: 'Contact name', required: true },
            { name: 'email', label: 'Recipient email', type: 'email', required: true },
            { name: 'phone', label: 'Phone' },
            { name: 'address', label: 'Customer postal address', type: 'textarea', maxLength: 250 },
          ]}
          initial={{
            name: project.client?.name || '',
            contactName: project.client?.contactName || '',
            email: project.client?.email || '',
            phone: project.client?.phone || '',
            address: project.client?.address || '',
          }}
          onClose={() => setContact(false)}
          onSubmit={async (v) => {
            await api.put(`/projects/${project.id}/contact`, v);
            await saved('Customer details reviewed.');
          }}
        />
      )}
    </div>
  );
}
