import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useApi, useCan } from '../../hooks/useApi';
import {
  PageTitle,
  Panel,
  Loading,
  ErrorState,
  Empty,
  Badge,
  Notice,
} from '../../components/common/UI';
import { Icon } from '../../components/common/Icon';
import { initials, date } from '../../utils/format';
import type { Client, Page, Project } from '../../types';
import ClientFormDialog from './ClientFormDialog';
import ClientStatusDialog from './ClientStatusDialog';
import ClientStatus from './ClientStatus';
import ClientContacts from './ClientContacts';
import './clients.css';

export default function ClientProfile() {
  const { id } = useParams();
  return <Profile key={id} id={id!} />;
}

function Profile({ id }: { id: string }) {
  const location = useLocation();
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(false);
  const [changingStatus, setChangingStatus] = useState(false);
  const admin = useCan('users.manage');
  const query = useApi<Client>(`/clients/${id}`);
  const projects = useApi<Page<Project>>(`/clients/${id}/projects?page=${page}`);
  const client = query.data;
  const previous = location.state?.returnTo;
  const returnTo =
    typeof previous === 'string' && (previous === '/clients' || previous.startsWith('/clients?'))
      ? previous
      : '/clients';
  const back = (
    <Link className="back-link client-back" to={returnTo}>
      <Icon name="arrow" size={16} style={{ transform: 'rotate(180deg)' }} />
      Client directory
    </Link>
  );
  if (query.isPending)
    return (
      <>
        {back}
        <Loading />
      </>
    );
  if (query.error)
    return (
      <>
        {back}
        <ErrorState error={query.error} retry={query.refetch} />
      </>
    );
  if (!client) return null;
  const address = [
    client.address,
    client.addressLine2,
    [client.city, client.stateRegion, client.postalCode].filter(Boolean).join(', '),
    client.countryCode?.trim(),
  ].filter(Boolean);
  return (
    <div className="client-profile-page">
      {back}
      <PageTitle
        eyebrow="CLIENT PROFILE"
        title={client.name}
        description="Company details, contacts and your work together."
        actions={
          admin && (
            <>
              <button className="button secondary" onClick={() => setChangingStatus(true)}>
                <Icon name={client.isActive ? 'power' : 'reactivate'} size={17} />
                {client.isActive ? 'Deactivate' : 'Reactivate'}
              </button>
              <button className="button" onClick={() => setEditing(true)}>
                <Icon name="edit" size={17} />
                Edit client
              </button>
            </>
          )
        }
      />
      {!client.isActive && (
        <Notice tone="warning">
          This client is inactive. Existing work remains available. An administrator can reactivate
          them for new projects.
        </Notice>
      )}
      <div className="client-profile-grid">
        <Panel title="Company details" className="client-company-panel">
          <div className="client-profile-identity">
            <span className="client-avatar tone-0">{initials(client.name)}</span>
            <div>
              <strong>{client.name}</strong>
              <ClientStatus active={client.isActive} />
            </div>
          </div>
          <dl className="client-profile-details">
            <div>
              <dt>
                <Icon name="user" size={17} />
                Primary contact
              </dt>
              <dd>{client.contactName || 'Not provided'}</dd>
            </div>
            <div>
              <dt>
                <Icon name="email" size={17} />
                Email address
              </dt>
              <dd>
                {client.email ? (
                  <a href={`mailto:${client.email}`}>{client.email}</a>
                ) : (
                  'Not provided'
                )}
              </dd>
            </div>
            <div>
              <dt>
                <Icon name="phone" size={17} />
                Phone number
              </dt>
              <dd>
                {client.phone ? <a href={`tel:${client.phone}`}>{client.phone}</a> : 'Not provided'}
              </dd>
            </div>
            <div>
              <dt>
                <Icon name="location" size={17} />
                Company address
              </dt>
              <dd>
                {address.length
                  ? address.map((line, i) => (
                      <span className="client-address-line" key={i}>
                        {line}
                      </span>
                    ))
                  : 'Not provided'}
              </dd>
            </div>
            <div>
              <dt>
                <Icon name="calendar" size={17} />
                Client since
              </dt>
              <dd>{date(client.createdAt)}</dd>
            </div>
          </dl>
        </Panel>
        <div className="client-profile-work">
          <Panel
            title="Projects"
            subtitle="Projects you have permission to view."
            action={
              <span className="icon-tile purple">
                <Icon name="projects" size={20} />
              </span>
            }
          >
            {projects.isPending ? (
              <Loading />
            ) : projects.error ? (
              <div className="client-state">
                <ErrorState error={projects.error} retry={projects.refetch} />
              </div>
            ) : projects.data?.items.length ? (
              <>
                <div className="client-project-list">
                  {projects.data.items.map((project) => (
                    <Link
                      className="client-project-link"
                      key={project.id}
                      to={`/projects/${project.id}`}
                    >
                      <span className="client-project-icon">
                        <Icon name="projects" size={20} />
                      </span>
                      <span className="client-project-name">
                        <small>{project.number}</small>
                        <strong>{project.name}</strong>
                        <span>{project.siteAddress || project.buildingUse}</span>
                      </span>
                      <Badge status={project.status} />
                      <Icon name="chevron" size={17} />
                    </Link>
                  ))}
                </div>
                <div className="client-project-pagination">
                  <span>
                    {projects.data.total} {projects.data.total === 1 ? 'project' : 'projects'} ·
                    Page {page}
                  </span>
                  <div className="row-actions">
                    <button
                      className="button secondary small"
                      disabled={page === 1}
                      onClick={() => setPage((p) => p - 1)}
                    >
                      Previous
                    </button>
                    <button
                      className="button secondary small"
                      disabled={page * 20 >= projects.data.total}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      Next
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <Empty
                title="No projects to show"
                description="Projects linked to this client will appear here when you have access."
                icon="projects"
              />
            )}
          </Panel>
          <ClientContacts id={client.id} name={client.name} />
        </div>
      </div>
      {editing && <ClientFormDialog client={client} onClose={() => setEditing(false)} />}
      {changingStatus && (
        <ClientStatusDialog client={client} onClose={() => setChangingStatus(false)} />
      )}
    </div>
  );
}
