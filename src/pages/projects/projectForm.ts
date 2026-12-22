import type { Client } from '../../types';
import type { Field } from '../../components/forms/FormDialog';
import { options } from '../../utils/formOptions';
export const buildingTypes = [
  'Commercial',
  'Residential',
  'Industrial',
  'Healthcare',
  'Education',
  'Mixed use',
  'Self-storage',
  'Other',
];
export function normalizedBuildingType(value: string) {
  const key = (label: string) =>
    label
      .trim()
      .replace(/[\s\p{Pd}\u2212]+/gu, ' ')
      .toLowerCase();
  const normalized = key(value);
  return (
    buildingTypes.find(
      (type) =>
        key(type) === normalized || (type === 'Self-storage' && normalized === 'selfstorage'),
    ) || ''
  );
}
export function projectFields(clients: Client[]): Field[] {
  return [
    { name: 'name', label: 'Project name', required: true, wide: true },
    {
      name: 'clientId',
      label: 'Client',
      type: 'select',
      required: true,
      options: clients.map((c) => ({
        value: c.id,
        label: c.name + (c.isActive === false ? ' (Inactive)' : ''),
      })),
      wide: true,
    },
    { name: 'siteAddress', label: 'Site address', wide: true },
    {
      name: 'buildingUse',
      label: 'Building use',
      type: 'select',
      options: options(buildingTypes),
      required: true,
    },
    {
      name: 'stage',
      label: 'Project stage',
      type: 'select',
      options: options(['Tender', 'Concept', 'Detailed design', 'Construction', 'As-built']),
      required: true,
    },
    { name: 'buildings', label: 'Buildings', type: 'number', min: 1, max: 1000, required: true },
    { name: 'levels', label: 'Levels', type: 'number', min: 1, max: 1000, required: true },
    {
      name: 'area',
      label: 'Floor area (m²)',
      type: 'number',
      min: 0,
      max: 100000000,
      required: true,
    },
    { name: 'dueDate', label: 'Quotation due date', type: 'date', required: true },
  ];
}
