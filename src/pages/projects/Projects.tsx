import { projectFields } from './projectForm';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useApi, useCan, useDebounced } from '../../hooks/useApi';
import { api } from '../../services/apiClient';
import { saved } from '../../hooks/useAction';
import { Icon } from '../../components/common/Icon';
import { PageTitle, Badge, Loading, ErrorState, Empty } from '../../components/common/UI';
import { date } from '../../utils/format';
import { FormDialog } from '../../components/forms/FormDialog';
import type { Client, Page, Project } from '../../types';
import SourceIntakeDialog from './SourceIntakeDialog';

export default function Projects() {
  const [dueDate] = useState(() => new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10));
  const [params, setParams] = useSearchParams();
  const search = params.get('q') || '';
  const setSearch = (value: string) => {
    const next = new URLSearchParams(params);
    next.set('q', value);
    next.delete('page');
    setParams(next, { replace: true });
  };
  const [view, setView] = useState<'list' | 'grid'>('list');
  const [intake, setIntake] = useState(false);
  const searchValue = useDebounced(search);
  const status = params.get('status') || '';
  const page = Number(params.get('page') || 1);
  const create = params.get('new') === '1';
  const canEdit = useCan('projects.edit');
  const navigate = useNavigate();
  const query = useApi<Page<Project>>(
    `/projects?search=${encodeURIComponent(searchValue)}${status ? '&status=' + encodeURIComponent(status) : ''}&page=${page}`,
  );
  const clients = useApi<Client[]>('/clients');
  return (
    <>
      <PageTitle
        eyebrow="WORKSPACE"
        title="Your projects"
        description="Every enquiry, document and decision. In one place."
        actions={
          canEdit && (
            <>
              <button className="button" onClick={() => setIntake(true)}>
                <Icon name="autofill" size={19} />
                Start with email or PDF
              </button>
              <button className="button secondary" onClick={() => setParams({ new: '1' })}>
                <Icon name="plus" size={18} />
                New project
              </button>
            </>
          )
        }
      />
      {intake && <SourceIntakeDialog onClose={() => setIntake(false)} />}
      <div className="toolbar">
        <div className="search-field">
          <Icon name="search" size={18} />
          <input
            aria-label="Filter projects"
            placeholder="Search project name, number or client…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
            }}
          />
        </div>
        <select
          aria-label="Project status"
          value={status}
          onChange={(e) => setParams(e.target.value ? { status: e.target.value } : {})}
        >
          <option value="">All statuses</option>
          {['Draft', 'Needs review', 'Ready for approval', 'Approved', 'Sent'].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <div className="view-toggle">
          <button
            aria-label="List view"
            className={view === 'list' ? 'selected' : ''}
            onClick={() => setView('list')}
          >
            <Icon name="list" size={18} />
          </button>
          <button
            aria-label="Grid view"
            className={view === 'grid' ? 'selected' : ''}
            onClick={() => setView('grid')}
          >
            <Icon name="grid" size={18} />
          </button>
        </div>
      </div>
      {query.isPending ? (
        <Loading />
      ) : query.error ? (
        <ErrorState error={query.error} retry={query.refetch} />
      ) : query.data?.items.length ? (
        <>
          <div className="result-count">
            {query.data.total} projects <span>· A shared view of your work</span>
          </div>
          {view === 'list' ? (
            <div className="panel table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Project / client</th>
                    <th>Building type</th>
                    <th>Status</th>
                    <th>Due date</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {query.data.items.map((p, i) => (
                    <tr key={p.id}>
                      <td>
                        <Link className="project-cell" to={`/projects/${p.id}`}>
                          <span className={`project-icon tone-${i % 4}`}>
                            <Icon name="building" />
                          </span>
                          <span>
                            <strong>{p.name}</strong>
                            <small>
                              {p.number} · {p.clientName}
                            </small>
                          </span>
                        </Link>
                      </td>
                      <td>{p.buildingUse}</td>
                      <td>
                        <Badge status={p.status} />
                      </td>
                      <td className="nowrap muted">{date(p.dueDate)}</td>
                      <td>
                        <Link
                          to={`/projects/${p.id}`}
                          className="icon-button"
                          aria-label={`Open ${p.name}`}
                        >
                          <Icon name="chevron" size={16} />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="project-grid">
              {query.data.items.map((p, i) => (
                <Link to={`/projects/${p.id}`} className="project-card" key={p.id}>
                  <div className="project-card-top">
                    <span className={`project-icon tone-${i % 4}`}>
                      <Icon name="building" />
                    </span>
                    <Badge status={p.status} />
                  </div>
                  <small>{p.number}</small>
                  <h3>{p.name}</h3>
                  <p>{p.clientName}</p>
                  <div className="project-meta">
                    <span>{p.buildingUse}</span>
                    <span>{p.levels} levels</span>
                  </div>
                  <footer>
                    <span>
                      <Icon name="calendar" size={14} />
                      {date(p.dueDate)}
                    </span>
                    <Icon name="arrow" size={17} />
                  </footer>
                </Link>
              ))}
            </div>
          )}
          <div className="pagination">
            <span>
              Page {page} of {Math.max(1, Math.ceil(query.data.total / 20))}
            </span>
            <button
              className="button secondary small"
              disabled={page === 1}
              onClick={() => {
                params.set('page', String(page - 1));
                setParams(params);
              }}
            >
              Previous
            </button>
            <button
              className="button secondary small"
              disabled={page * 20 >= query.data.total}
              onClick={() => {
                params.set('page', String(page + 1));
                setParams(params);
              }}
            >
              Next
            </button>
          </div>
        </>
      ) : (
        <div className="panel">
          <Empty
            title="No projects found"
            description="Try another search or start a new project."
          />
        </div>
      )}
      {create && canEdit && (
        <FormDialog
          title="Create a project"
          description={
            clients.data?.length
              ? 'Start with the essentials. Add RFQs, documents and scope in the project workspace.'
              : 'Create a client in the Clients screen first, then return to create a project.'
          }
          fields={projectFields(clients.data || [])}
          initial={{
            buildingUse: 'Commercial',
            stage: 'Tender',
            buildings: 1,
            levels: 1,
            area: 0,
            dueDate,
          }}
          onClose={() => {
            params.delete('new');
            setParams(params);
          }}
          submitLabel="Create project"
          onSubmit={async (values) => {
            const { data } = await api.post<Project>('/projects', values);
            await saved('Project created.');
            return data;
          }}
          onSuccess={(project) => navigate(`/projects/${project.id}`)}
        />
      )}
    </>
  );
}
