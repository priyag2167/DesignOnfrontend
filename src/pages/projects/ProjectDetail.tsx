import { useState } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import { useApi, useCan } from '../../hooks/useApi';
import { saved } from '../../hooks/useAction';
import { api } from '../../services/apiClient';
import { PageTitle, Loading, ErrorState, Panel, Badge } from '../../components/common/UI';
import { Icon, type IconName } from '../../components/common/Icon';
import { FormDialog } from '../../components/forms/FormDialog';
import { projectFields } from './projectForm';
import Documents from '../documents/Documents';
import Rfqs from '../rfq/Rfqs';
import ReviewSections from './ReviewSections';
import Pricing from '../pricing/Pricing';
import Quotations from '../quotations/Quotations';
import AuditTrail from '../settings/AuditTrail';
import type { Client, Project, Page, User } from '../../types';
import Clarifications from './Clarifications';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import ProjectWorkspace from './ProjectWorkspace';
import SourceIntakeDialog from './SourceIntakeDialog';
import FactReview from './FactReview';
import { WorkflowStatus } from './WorkflowStatus';
import { ProjectAnalysisProgress } from './ProjectAnalysisProgress';
import './project-detail.css';

const tabs: { id: string; label: string; icon: IconName; permission?: string }[] = [
  { id: 'overview', label: 'Summary', icon: 'dashboard' },
  { id: 'sources', label: 'Enquiry & files', icon: 'email' },
  { id: 'facts', label: 'Project information', icon: 'review' },
  { id: 'clarifications', label: 'Questions', icon: 'review' },
  { id: 'takeoff', label: 'Drawing quantities', icon: 'takeoff' },
  { id: 'scope', label: 'Scope & effort', icon: 'scope' },
  { id: 'pricing', label: 'Fees', icon: 'pricing' },
  { id: 'quotations', label: 'Quotations', icon: 'quotes' },
  { id: 'activity', label: 'Activity', icon: 'history', permission: 'audit.read' },
];
function Members({ projectId }: { projectId: string }) {
  const query = useApi<{ userId: string; fullName: string; email: string }[]>(
    `/projects/${projectId}/members`,
  );
  const users = useApi<{ user: User; isActive: boolean }[]>('/users');
  const [open, setOpen] = useState(false);
  const [remove, setRemove] = useState<{ userId: string; fullName: string } | null>(null);
  return (
    <Panel
      title="Project access"
      subtitle="Estimators and reviewers need explicit project membership."
      action={
        <button className="text-button" onClick={() => setOpen(true)}>
          <Icon name="plus" size={16} />
          Add member
        </button>
      }
    >
      <div className="member-list">
        {query.data?.map((m) => (
          <div key={m.userId}>
            <strong>{m.fullName}</strong>
            <small>{m.email}</small>
            <button
              className="icon-button"
              aria-label={`Remove member ${m.fullName}`}
              onClick={() => setRemove(m)}
            >
              <Icon name="trash" size={16} />
            </button>
          </div>
        ))}
      </div>
      {open && (
        <FormDialog
          title="Assign project access"
          fields={[
            {
              name: 'userId',
              label: 'Team member',
              type: 'select',
              required: true,
              wide: true,
              options:
                users.data
                  ?.filter((u) => u.isActive)
                  .map((u) => ({
                    value: u.user.id,
                    label: u.user.name + ' · ' + u.user.roles[0],
                  })) || [],
            },
          ]}
          onClose={() => setOpen(false)}
          onSubmit={async (v) => {
            await api.post(`/projects/${projectId}/members`, v);
            await saved('Project member assigned.');
          }}
        />
      )}
      {remove && (
        <ConfirmDialog
          title="Remove project access"
          description={`${remove.fullName} will lose membership access to this project. Workspace-wide access granted by their role still applies.`}
          onClose={() => setRemove(null)}
          onConfirm={async () => {
            await api.delete(`/projects/${projectId}/members/${remove.userId}`);
            await saved('Project member removed.');
          }}
        />
      )}
    </Panel>
  );
}
export default function ProjectDetail() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'overview';
  const project = useApi<Project>(`/projects/${id}`, true, true);
  const clients = useApi<Client[]>('/clients');
  const [editing, setEditing] = useState(false);
  const [intake, setIntake] = useState(false);
  const edit = useCan('projects.edit');
  const admin = useCan('users.manage');
  const audit = useCan('audit.read');
  const p = project.data;
  if (project.isPending) return <Loading />;
  if (project.error) return <ErrorState error={project.error} retry={project.refetch} />;
  if (!p) return null;
  return (
    <>
      <Link to="/projects" className="back-link">
        <Icon name="arrow" size={15} style={{ transform: 'rotate(180deg)' }} />
        All projects
      </Link>
      <PageTitle
        className="project-page-title"
        eyebrow={`${p.number} · ${p.buildingUse.toUpperCase()}`}
        title={p.name}
        description={`${p.client?.name} · ${p.siteAddress}`}
        actions={
          <>
            <WorkflowStatus projectId={p.id} status={p.status} />
            {edit && (
              <button className="button secondary" onClick={() => setEditing(true)}>
                <Icon name="edit" size={17} />
                Edit project
              </button>
            )}
          </>
        }
      />
      {intake && <SourceIntakeDialog projectId={p.id} onClose={() => setIntake(false)} />}
      <div className="project-tabs" role="navigation" aria-label="Project sections">
        {tabs
          .filter((t) => !t.permission || audit)
          .map((t) => (
            <button
              key={t.id}
              className={tab === t.id ? 'active' : ''}
              onClick={() => setParams({ tab: t.id })}
            >
              <Icon name={t.icon} size={16} />
              {t.label}
            </button>
          ))}
      </div>
      <ProjectAnalysisProgress key={p.id} projectId={p.id} />
      {tab === 'overview' ? (
        <>
          <ProjectWorkspace
            project={p}
            onAdd={() => setIntake(true)}
            onEdit={() => setEditing(true)}
          />
          {admin && <Members projectId={p.id} />}
        </>
      ) : tab === 'sources' ? (
        <>
          <div className="sources-heading">
            <div>
              <h2>Customer enquiry & source files</h2>
              <p>
                Everything you add is read automatically. Review the extracted information when it
                is ready.
              </p>
            </div>
            {edit && (
              <button className="button" onClick={() => setIntake(true)}>
                <Icon name="autofill" size={18} />
                Add email & files
              </button>
            )}
          </div>
          <Documents projectId={p.id} />
          <details className="source-details">
            <summary>Customer emails & enquiries</summary>
            <Rfqs projectId={p.id} showAnalysis={false} />
          </details>
        </>
      ) : tab === 'facts' ? (
        <FactReview projectId={p.id} />
      ) : tab === 'clarifications' ? (
        <Clarifications projectId={p.id} />
      ) : tab === 'rfqs' ? (
        <Rfqs projectId={p.id} />
      ) : tab === 'documents' ? (
        <Documents projectId={p.id} />
      ) : ['facts', 'takeoff', 'scope'].includes(tab) ? (
        <>
          <ReviewSections key={tab} projectId={p.id} mode={tab as 'facts' | 'takeoff' | 'scope'} />
          {tab === 'facts' && <Clarifications projectId={p.id} />}
        </>
      ) : tab === 'pricing' ? (
        <Pricing project={p} />
      ) : tab === 'quotations' ? (
        <Quotations project={p} />
      ) : tab === 'activity' && audit ? (
        <AuditTrail projectId={p.id} />
      ) : null}
      {editing && (
        <FormDialog
          title="Edit project"
          description="Saving project details invalidates existing quotation approvals."
          fields={projectFields(
            p.client && !clients.data?.some((c) => c.id === p.clientId)
              ? [p.client, ...(clients.data || [])]
              : clients.data || [],
          )}
          initial={{
            name: p.name,
            clientId: p.clientId,
            siteAddress: p.siteAddress,
            buildingUse: p.buildingUse,
            stage: p.stage,
            buildings: p.buildings,
            levels: p.levels,
            area: p.area,
            dueDate: p.dueDate,
          }}
          onClose={() => setEditing(false)}
          onSubmit={async (v) => {
            await api.put(`/projects/${p.id}`, v);
            await saved('Project updated.');
          }}
        />
      )}
    </>
  );
}
export function ProjectModule({ mode }: { mode: 'takeoff' | 'scope' | 'pricing' }) {
  const projects = useApi<Page<Project>>('/projects');
  const [params, setParams] = useSearchParams();
  const selected = params.get('project') || '';
  const project = useApi<Project>(`/projects/${selected}`, !!selected);
  const titles = {
    takeoff: ['Drawing take-off', 'Review drawings and record source-linked quantities.'],
    scope: ['Scope & deliverables', 'Bring every inclusion, exclusion and assumption into focus.'],
    pricing: ['Pricing workspace', 'Separate platform estimates. One transparent calculation.'],
  };
  return (
    <>
      <PageTitle
        eyebrow="DESIGN & ESTIMATION"
        title={titles[mode][0]}
        description={titles[mode][1]}
      />
      <div className="module-project-selector">
        <Icon name="projects" />
        <label>
          Project
          <select
            aria-label="Choose project"
            value={selected}
            onChange={(e) => setParams({ project: e.target.value })}
          >
            <option value="">Select a project to continue</option>
            {projects.data?.items.map((p) => (
              <option value={p.id} key={p.id}>
                {p.name} · {p.number}
              </option>
            ))}
          </select>
        </label>
        {selected && (
          <Link className="text-link" to={`/projects/${selected}?tab=${mode}`}>
            Open project <Icon name="arrow" size={16} />
          </Link>
        )}
      </div>
      {project.isFetching && selected ? (
        <Loading />
      ) : project.error ? (
        <ErrorState error={project.error} />
      ) : project.data && selected ? (
        mode === 'pricing' ? (
          <Pricing key={selected} project={project.data} />
        ) : (
          <ReviewSections key={selected} projectId={selected} mode={mode} />
        )
      ) : (
        <div className="project-grid">
          {projects.data?.items.map((p, i) => (
            <button
              className="project-card text-left"
              key={p.id}
              onClick={() => setParams({ project: p.id })}
            >
              <span className={`project-icon tone-${i % 4}`}>
                <Icon name="building" />
              </span>
              <h3>{p.name}</h3>
              <p>{p.clientName}</p>
              <footer>
                <Badge status={p.status} />
                <Icon name="arrow" size={18} />
              </footer>
            </button>
          ))}
        </div>
      )}
    </>
  );
}
