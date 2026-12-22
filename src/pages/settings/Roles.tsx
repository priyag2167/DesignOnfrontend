import { useState } from 'react';
import { useApi } from '../../hooks/useApi';
import { api } from '../../services/apiClient';
import { saved } from '../../hooks/useAction';
import { Panel, Loading, ErrorState } from '../../components/common/UI';
import { FormDialog } from '../../components/forms/FormDialog';
import { Icon } from '../../components/common/Icon';
export interface Role {
  id: string;
  name: string;
  code: string;
  displayName: string;
  permissions: string[];
  system: boolean;
}
export default function Roles() {
  const roles = useApi<Role[]>('/roles');
  const permissions = useApi<string[]>('/roles/permissions');
  const [editing, setEditing] = useState<Role | 'new' | null>(null);
  return (
    <Panel
      title="Roles & permissions"
      subtitle="System roles stay protected. Custom grants are enforced by the API and project membership."
      action={
        <button className="text-button" onClick={() => setEditing('new')}>
          <Icon name="plus" size={16} />
          Create role
        </button>
      }
    >
      {roles.isPending ? (
        <Loading />
      ) : roles.error ? (
        <ErrorState error={roles.error} />
      ) : (
        <div className="padded">
          {roles.data?.map((r) => (
            <details key={r.id}>
              <summary>
                {r.displayName} · {r.system ? 'System role' : r.code}
              </summary>
              <p>{r.permissions.join(', ')}</p>
              {!r.system && (
                <button className="text-button" onClick={() => setEditing(r)}>
                  Edit permissions
                </button>
              )}
            </details>
          ))}
        </div>
      )}
      {editing && (
        <FormDialog
          title={editing === 'new' ? 'Create custom role' : 'Edit custom role'}
          description="Role codes use uppercase letters, numbers and underscores (3–60 characters) and cannot be renamed. Changing grants revokes assigned users’ sessions. Another administrator must change your own assigned role."
          fields={[
            { name: 'code', label: 'Role code', required: true, wide: true },
            { name: 'name', label: 'Display name', required: true, wide: true },
            ...(permissions.data || []).map((p) => ({
              name: `grant_${p.replaceAll('.', '_')}`,
              label: p,
              type: 'checkbox' as const,
            })),
          ]}
          initial={
            editing === 'new'
              ? { grant_projects_read: true }
              : {
                  code: editing.code,
                  name: editing.displayName,
                  ...Object.fromEntries(
                    editing.permissions.map((p) => [`grant_${p.replaceAll('.', '_')}`, true]),
                  ),
                }
          }
          onClose={() => setEditing(null)}
          onSubmit={async (v) => {
            const body = {
              code: v.code,
              name: v.name,
              permissions: permissions.data?.filter((p) => v[`grant_${p.replaceAll('.', '_')}`]),
            };
            if (editing === 'new') await api.post('/roles', body);
            else await api.put(`/roles/${editing.id}`, body);
            await saved('Custom role saved. Assigned sessions revoked.');
          }}
        />
      )}
    </Panel>
  );
}
