import { useState } from 'react';
import { useApi, useCan } from '../../hooks/useApi';
import { api } from '../../services/apiClient';
import { saved } from '../../hooks/useAction';
import { Panel, Loading, ErrorState, Badge, Empty } from '../../components/common/UI';
import { FormDialog } from '../../components/forms/FormDialog';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { Icon } from '../../components/common/Icon';
interface Contact {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  jobTitle: string;
  isPrimary: boolean;
}
export default function ClientContacts({
  id,
  name,
  onClose,
}: {
  id: string;
  name: string;
  onClose?: () => void;
}) {
  const query = useApi<Contact[]>(`/clients/${id}/contacts`);
  const edit = useCan('projects.edit');
  const admin = useCan('users.manage');
  const [item, setItem] = useState<Contact | 'new' | null>(null);
  const [remove, setRemove] = useState<Contact | null>(null);
  return (
    <Panel
      title="Contacts"
      subtitle={`People to contact at ${name}.`}
      className="client-contacts-panel"
      action={
        <div className="row-actions">
          {edit && (
            <button className="text-button" onClick={() => setItem('new')}>
              <Icon name="plus" size={16} />
              Add contact
            </button>
          )}
          {onClose && (
            <button className="icon-button" aria-label="Close client contacts" onClick={onClose}>
              <Icon name="close" />
            </button>
          )}
        </div>
      }
    >
      {query.isPending ? (
        <Loading />
      ) : query.error ? (
        <div className="client-state">
          <ErrorState error={query.error} retry={query.refetch} />
        </div>
      ) : !query.data?.length ? (
        <Empty
          title="No contacts yet"
          description="Add a contact to keep the right people within reach."
          icon="users"
        />
      ) : (
        <div className="table-scroll">
          <table className="client-contacts-table">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Email</th>
                <th scope="col">Phone</th>
                <th scope="col">Job title</th>
                <th scope="col">
                  <span className="client-sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {query.data?.map((c) => (
                <tr key={c.id}>
                  <td data-label="Name">
                    {c.fullName} {c.isPrimary && <Badge status="Primary" />}
                  </td>
                  <td data-label="Email">
                    {c.email ? (
                      <a className="client-contact-email" href={`mailto:${c.email}`}>
                        {c.email}
                      </a>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td data-label="Phone">
                    {c.phone ? <a href={`tel:${c.phone}`}>{c.phone}</a> : '—'}
                  </td>
                  <td data-label="Job title">{c.jobTitle || '—'}</td>
                  <td data-label="Actions">
                    {admin && !c.isPrimary && (
                      <>
                        <button
                          className="icon-button"
                          aria-label={`Edit contact ${c.fullName}`}
                          onClick={() => setItem(c)}
                        >
                          <Icon name="edit" size={16} />
                        </button>
                        <button
                          className="icon-button"
                          aria-label={`Remove contact ${c.fullName}`}
                          onClick={() => setRemove(c)}
                        >
                          <Icon name="trash" size={16} />
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {item && (
        <FormDialog
          title={item === 'new' ? 'Add client contact' : 'Edit client contact'}
          fields={[
            { name: 'fullName', label: 'Full name', required: true, wide: true, maxLength: 200 },
            { name: 'email', label: 'Email', type: 'email', required: true, maxLength: 254 },
            { name: 'phone', label: 'Phone', maxLength: 40 },
            { name: 'jobTitle', label: 'Job title', wide: true, maxLength: 120 },
          ]}
          initial={item === 'new' ? { phone: '', jobTitle: '' } : { ...item }}
          onClose={() => setItem(null)}
          onSubmit={async (v) => {
            if (item === 'new') await api.post(`/clients/${id}/contacts`, v);
            else await api.put(`/clients/${id}/contacts/${item.id}`, v);
            await saved('Client contact saved.');
          }}
        />
      )}
      {remove && (
        <ConfirmDialog
          title="Remove contact"
          description={`${remove.fullName} will be deactivated in the client directory. Existing quotation snapshots remain available.`}
          onClose={() => setRemove(null)}
          onConfirm={async () => {
            await api.delete(`/clients/${id}/contacts/${remove.id}`);
            await saved('Client contact removed.');
          }}
        />
      )}
    </Panel>
  );
}
