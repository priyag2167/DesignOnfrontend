import { useState } from 'react';
import { useApi } from '../../hooks/useApi';
import { saved } from '../../hooks/useAction';
import { api } from '../../services/apiClient';
import { useSession } from '../../store/session';
import { PageTitle, Loading, ErrorState, Badge, Notice } from '../../components/common/UI';
import { initials } from '../../utils/format';
import { Icon } from '../../components/common/Icon';
import { FormDialog, type Field } from '../../components/forms/FormDialog';
import Roles, { type Role } from './Roles';
import type { User } from '../../types';
interface UserRow {
  user: User;
  isActive: boolean;
}
export default function Users() {
  const query = useApi<UserRow[]>('/users');
  const roles = useApi<Role[]>('/roles');
  const current = useSession((s) => s.user);
  const [editing, setEditing] = useState<UserRow | 'new' | null>(null);
  const [reset, setReset] = useState<UserRow | null>(null);
  const fields: Field[] = [
    { name: 'name', label: 'Full name', required: true, wide: true },
    ...(editing === 'new'
      ? [
          { name: 'email', label: 'Email', type: 'email' as const, required: true, wide: true },
          {
            name: 'password',
            label: 'Initial password',
            type: 'password' as const,
            required: true,
            wide: true,
            hint: 'At least 12 characters, with uppercase, lowercase, a number and a symbol.',
          },
        ]
      : []),
    {
      name: 'role',
      label: 'Workspace role',
      type: 'select',
      required: true,
      wide: true,
      options: roles.data?.map((r) => ({ value: r.name, label: r.displayName })) || [],
    },
    ...(editing !== 'new'
      ? [{ name: 'isActive', label: 'Account is active', type: 'checkbox' as const }]
      : []),
  ];
  return (
    <>
      <PageTitle
        eyebrow="MANAGE"
        title="Team & access"
        description="The right people, with the right level of access."
        actions={
          <button className="button" onClick={() => setEditing('new')}>
            <Icon name="plus" size={17} />
            Add team member
          </button>
        }
      />
      <Notice>
        Estimators prepare quotations. Approvers authorise commercial decisions and email exports.
        Reviewers have read access to assigned projects. Administrators manage the workspace.
      </Notice>
      {query.isPending ? (
        <Loading />
      ) : query.error ? (
        <ErrorState error={query.error} />
      ) : (
        <div className="panel table-scroll">
          <table>
            <thead>
              <tr>
                <th>Team member</th>
                <th>Role</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {query.data?.map(({ user, isActive }) => (
                <tr key={user.id}>
                  <td>
                    <span className="project-cell">
                      <span className="avatar light-avatar">{initials(user.name)}</span>
                      <span>
                        <strong>
                          {user.name}
                          {user.id === current?.id ? ' (you)' : ''}
                        </strong>
                        <small>{user.email}</small>
                      </span>
                    </span>
                  </td>
                  <td>{user.roles.join(', ')}</td>
                  <td>
                    <Badge status={isActive ? 'Active' : 'Disabled'} />
                  </td>
                  <td>
                    <div className="row-actions">
                      <button
                        className="icon-button"
                        aria-label={`Edit ${user.name}`}
                        disabled={user.id === current?.id}
                        onClick={() => setEditing({ user, isActive })}
                      >
                        <Icon name="edit" size={17} />
                      </button>
                      <button
                        className="icon-button"
                        aria-label={`Reset password for ${user.name}`}
                        onClick={() => setReset({ user, isActive })}
                      >
                        <Icon name="lock" size={17} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {editing && (
        <FormDialog
          title={editing === 'new' ? 'Add team member' : 'Edit team access'}
          description="Account and role changes are audited. Access changes revoke existing sessions."
          fields={fields}
          initial={
            editing === 'new'
              ? { role: 'Estimator' }
              : { name: editing.user.name, role: editing.user.roles[0], isActive: editing.isActive }
          }
          onClose={() => setEditing(null)}
          onSubmit={async (v) => {
            if (editing === 'new') await api.post('/users', v);
            else await api.put('/users/' + editing.user.id, v);
            await saved('Team member saved.');
          }}
        />
      )}
      {reset && (
        <FormDialog
          title={`Reset password · ${reset.user.name}`}
          description="Share the new password through a secure channel. All existing sessions will be revoked."
          fields={[
            {
              name: 'password',
              label: 'New password',
              type: 'password',
              required: true,
              wide: true,
              hint: '12+ characters, uppercase, lowercase, number and symbol.',
            },
          ]}
          onClose={() => setReset(null)}
          onSubmit={async (v) => {
            await api.post(`/users/${reset.user.id}/reset-password`, v);
            await saved('Password reset. Existing sessions revoked.');
          }}
        />
      )}
      <Roles />
    </>
  );
}
