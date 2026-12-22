import { FormDialog, type Field, type FormValues } from '../../components/forms/FormDialog';
import { api } from '../../services/apiClient';
import { saved } from '../../hooks/useAction';
import type { Client } from '../../types';

const fields: Field[] = [
  { name: 'name', label: 'Company name', required: true, wide: true, maxLength: 150 },
  { name: 'contactName', label: 'Primary contact', required: true, maxLength: 150 },
  { name: 'email', label: 'Email', type: 'email', required: true, maxLength: 254 },
  { name: 'phone', label: 'Phone', maxLength: 40 },
  { name: 'address', label: 'Street address', wide: true, maxLength: 250 },
  { name: 'addressLine2', label: 'Address line 2', wide: true, maxLength: 250 },
  { name: 'city', label: 'City', maxLength: 120 },
  { name: 'stateRegion', label: 'State / region', maxLength: 120 },
  { name: 'postalCode', label: 'Postal code', maxLength: 30 },
  {
    name: 'countryCode',
    label: 'Country code',
    maxLength: 2,
    hint: 'Optional · two letters, for example AU or IN.',
    pattern: {
      value: /^[a-zA-Z]{2}$/,
      message: 'Enter two letters, for example AU or IN, or leave it blank.',
    },
  },
];

export default function ClientFormDialog({
  client,
  onClose,
}: {
  client?: Client;
  onClose: () => void;
}) {
  // Only editable fields enter the request. Legacy char(2) blanks become an empty optional field.
  const initial = Object.fromEntries(
    fields.map(({ name }) => [name, String(client?.[name as keyof Client] ?? '').trim()]),
  ) as FormValues;
  return (
    <FormDialog
      title={client ? 'Edit client' : 'Add a client'}
      description="Keep company and primary contact details together. Address details are optional."
      fields={fields}
      initial={initial}
      onClose={onClose}
      submitLabel={client ? 'Save changes' : 'Add client'}
      onFieldChange={(name, value) =>
        name === 'countryCode' ? { countryCode: value.toUpperCase() } : undefined
      }
      onSubmit={async (values) => {
        const payload = Object.fromEntries(
          fields.map(({ name }) => [name, String(values[name] ?? '').trim()]),
        );
        const countryCode = payload.countryCode.toUpperCase() || null;
        if (client) await api.put(`/clients/${client.id}`, { ...payload, countryCode });
        else await api.post('/clients', { ...payload, countryCode });
        await saved(client ? 'Client details updated.' : 'Client added.');
      }}
    />
  );
}
