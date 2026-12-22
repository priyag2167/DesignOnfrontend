import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Tooltip from '@mui/material/Tooltip';
import { useApi, useCan, useDebounced } from '../../hooks/useApi';
import { PageTitle, Loading, ErrorState, Empty } from '../../components/common/UI';
import { initials } from '../../utils/format';
import { Icon } from '../../components/common/Icon';
import type { Client } from '../../types';
import ClientFormDialog from './ClientFormDialog';
import ClientStatusDialog from './ClientStatusDialog';
import ClientStatus from './ClientStatus';
import './clients.css';

const filters = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'all', label: 'All clients' },
];

export default function Clients() {
  const [params, setParams] = useSearchParams();
  const search = params.get('search') || '';
  const status = filters.some((f) => f.value === params.get('status'))
    ? params.get('status')!
    : 'active';
  const [editing, setEditing] = useState<Client | 'new' | null>(null);
  const [changingStatus, setChangingStatus] = useState<Client | null>(null);
  const canCreate = useCan('projects.edit');
  const admin = useCan('users.manage');
  const query = useApi<Client[]>(
    `/clients?status=${status}&search=${encodeURIComponent(useDebounced(search))}`,
  );
  const changeFilter = (name: string, value: string) => {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value) next.set(name, value);
        else next.delete(name);
        return next;
      },
      { replace: name === 'search' },
    );
  };
  const returnTo = `/clients${params.size ? `?${params}` : ''}`;
  return (
    <div className="clients-page">
      <PageTitle
        eyebrow="CUSTOMERS"
        title="Client directory"
        description="Your client relationships, all in one place."
        actions={
          canCreate && (
            <button className="button" onClick={() => setEditing('new')}>
              <Icon name="plus" size={18} />
              Add client
            </button>
          )
        }
      />
      <section className="panel client-directory" aria-label="Client directory">
        <div className="client-directory-toolbar">
          <div className="client-filters" role="group" aria-label="Client status filter">
            {filters.map((filter) => (
              <button
                key={filter.value}
                aria-pressed={status === filter.value}
                onClick={() => changeFilter('status', filter.value)}
              >
                {filter.label}
              </button>
            ))}
          </div>
          <div className="search-field">
            <Icon name="search" size={18} />
            <input
              aria-label="Search clients"
              placeholder="Search company, contact or email…"
              value={search}
              onChange={(e) => changeFilter('search', e.target.value)}
            />
            {search && (
              <button
                className="icon-button"
                aria-label="Clear client search"
                onClick={() => changeFilter('search', '')}
              >
                <Icon name="close" size={16} />
              </button>
            )}
          </div>
        </div>
        {query.isPending ? (
          <Loading />
        ) : query.error ? (
          <div className="client-state">
            <ErrorState error={query.error} retry={query.refetch} />
          </div>
        ) : (
          <>
            <div className="client-results" role="status">
              <Icon name="building" size={16} />
              <span>
                {query.data?.length === 200
                  ? 'Showing the first 200 matching clients. Refine your search for more.'
                  : `${query.data?.length} ${query.data?.length === 1 ? 'client' : 'clients'}${search ? ' matching your search' : ` · ${filters.find((f) => f.value === status)?.label}`}`}
              </span>
              <span className="client-results-hint">Select a client to view their profile</span>
            </div>
            {query.data?.length ? (
              <div className="table-scroll">
                <table className="clients-table">
                  <thead>
                    <tr>
                      <th scope="col">Company</th>
                      <th scope="col">Primary contact</th>
                      <th scope="col">Location</th>
                      <th scope="col">Status</th>
                      <th scope="col">
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {query.data.map((client, i) => (
                      <tr key={client.id}>
                        <td data-label="Company">
                          <Link
                            className="client-company-link"
                            to={`/clients/${client.id}`}
                            state={{ returnTo }}
                          >
                            <span className={`client-avatar tone-${i % 4}`}>
                              {initials(client.name)}
                            </span>
                            <span>
                              <strong>{client.name}</strong>
                              <small>
                                View client profile <Icon name="arrow" size={13} />
                              </small>
                            </span>
                          </Link>
                        </td>
                        <td data-label="Primary contact">
                          <div className="client-contact-cell">
                            <span>
                              <Icon name="user" size={15} />
                              {client.contactName || 'No contact name'}
                            </span>
                            {client.email ? (
                              <a href={`mailto:${client.email}`}>
                                <Icon name="email" size={15} />
                                {client.email}
                              </a>
                            ) : (
                              <small>Email not provided</small>
                            )}
                          </div>
                        </td>
                        <td data-label="Location">
                          <span className="client-location">
                            <Icon name="location" size={16} />
                            {[client.city, client.stateRegion].filter(Boolean).join(', ') ||
                              client.address ||
                              client.countryCode?.trim() ||
                              'Not provided'}
                          </span>
                        </td>
                        <td data-label="Status">
                          <ClientStatus active={client.isActive} />
                        </td>
                        <td data-label="Actions">
                          <div className="client-row-actions">
                            <Tooltip title="View profile">
                              <Link
                                className="icon-button"
                                aria-label={`View profile for ${client.name}`}
                                to={`/clients/${client.id}`}
                                state={{ returnTo }}
                              >
                                <Icon name="eye" size={18} />
                              </Link>
                            </Tooltip>
                            {admin && (
                              <>
                                <Tooltip title="Edit client">
                                  <button
                                    className="icon-button"
                                    aria-label={`Edit ${client.name}`}
                                    onClick={() => setEditing(client)}
                                  >
                                    <Icon name="edit" size={18} />
                                  </button>
                                </Tooltip>
                                <Tooltip
                                  title={
                                    client.isActive ? 'Deactivate client' : 'Reactivate client'
                                  }
                                >
                                  <button
                                    className={`icon-button client-status-action ${client.isActive ? '' : 'restore'}`}
                                    aria-label={`${client.isActive ? 'Deactivate' : 'Reactivate'} ${client.name}`}
                                    onClick={() => setChangingStatus(client)}
                                  >
                                    <Icon
                                      name={client.isActive ? 'power' : 'reactivate'}
                                      size={18}
                                    />
                                  </button>
                                </Tooltip>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <Empty
                icon="users"
                title={
                  search
                    ? 'No matching clients'
                    : status === 'inactive'
                      ? 'No inactive clients'
                      : status === 'all'
                        ? 'Build your client directory'
                        : 'No active clients'
                }
                description={
                  search
                    ? 'Try another company name, contact, email or city.'
                    : status === 'inactive'
                      ? 'Clients you deactivate will appear here. You can reactivate them anytime.'
                      : 'Add a client or switch filters to find an existing relationship.'
                }
                action={
                  search ? (
                    <button className="button secondary" onClick={() => changeFilter('search', '')}>
                      Clear search
                    </button>
                  ) : canCreate && status !== 'inactive' ? (
                    <button className="button secondary" onClick={() => setEditing('new')}>
                      <Icon name="plus" size={17} />
                      Add client
                    </button>
                  ) : undefined
                }
              />
            )}
          </>
        )}
      </section>
      {editing && (
        <ClientFormDialog
          client={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}
      {changingStatus && (
        <ClientStatusDialog client={changingStatus} onClose={() => setChangingStatus(null)} />
      )}
    </div>
  );
}
