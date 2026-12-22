import { FormDialog } from '../../components/forms/FormDialog';
import { saved } from '../../hooks/useAction';
import { api } from '../../services/apiClient';
import type { Client } from '../../types';

export default function ClientStatusDialog({
  client,
  onClose,
}: {
  client: Client;
  onClose: () => void;
}) {
  const active = client.isActive;
  return (
    <FormDialog
      title={`${active ? 'Deactivate' : 'Reactivate'} client`}
      description={
        active
          ? `${client.name} will be hidden from active clients and unavailable for new projects. Existing projects, contacts and quotations will remain available. You can reactivate the client anytime.`
          : `${client.name} will appear in active clients and can be selected for new projects again.`
      }
      fields={[]}
      submitLabel={active ? 'Deactivate client' : 'Reactivate client'}
      onClose={onClose}
      onSubmit={async () => {
        await api.put(`/clients/${client.id}/status`, { isActive: !active });
        await saved(active ? 'Client deactivated.' : 'Client reactivated.');
      }}
    />
  );
}
