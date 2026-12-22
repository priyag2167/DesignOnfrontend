import type { Field, FormValues } from '../forms/FormDialog';

export interface QuotationLetter {
  projectTitle: string;
  projectAddress: string;
  clientName: string;
  clientAddress: string;
  attention: string;
  reference: string;
  issueDate: string;
  platform: string;
  scopeDescription: string;
  standards: string;
  inclusions: string;
  exclusions: string;
  priceDescription: string;
  signatory: string;
  includeQuantities: boolean;
  showGstSummary?: boolean;
  includeSignature?: boolean;
}

export interface QuotationPreparation {
  expectedProjectRevision: number;
  letter: QuotationLetter;
  quantityCount: number;
}

export const letterFields: Field[] = [
  { name: 'projectTitle', label: 'Project name', required: true, wide: true, maxLength: 200 },
  { name: 'projectAddress', label: 'Project address', wide: true, maxLength: 500 },
  { name: 'issueDate', label: 'Quotation issue date', type: 'date', required: true },
  { name: 'reference', label: 'Ref No.', required: true, maxLength: 80 },
  { name: 'clientName', label: 'To — client company', required: true, maxLength: 250 },
  { name: 'attention', label: 'Attention — contact name', required: true, maxLength: 200 },
  { name: 'clientAddress', label: 'Client postal address', type: 'textarea', maxLength: 1000 },
  {
    name: 'platform',
    label: 'Platform to quote',
    type: 'select',
    required: true,
    options: [
      { value: 'AutoCAD', label: 'AutoCAD only' },
      { value: 'Revit', label: 'Revit only' },
      { value: 'Both', label: 'Both — alternative options' },
    ],
  },
  {
    name: 'scopeDescription',
    label: 'Scope of work and source basis',
    type: 'textarea',
    required: true,
    maxLength: 4000,
    hint: 'Confirm service coverage, plans/PBDB, sender and date from the enquiry. Missing details need your input.',
  },
  {
    name: 'standards',
    label: 'Standards stated in the enquiry',
    type: 'textarea',
    maxLength: 2000,
    hint: 'One per line. Confirm applicability with the project designer.',
  },
  {
    name: 'inclusions',
    label: 'Inclusions and deliverable quantities',
    type: 'textarea',
    required: true,
    maxLength: 8000,
    hint: 'One item per line, e.g. x1 spatial stage drawing set. The letter uses the original dash list; the quantity schedule is numbered.',
  },
  {
    name: 'exclusions',
    label: 'Exclusions and optional work',
    type: 'textarea',
    maxLength: 8000,
    hint: 'One per line. Optional work is excluded from the base fee.',
  },
  {
    name: 'priceDescription',
    label: 'Priced service',
    required: true,
    wide: true,
    maxLength: 300,
    hint: 'The fee comes from Scope & hours → Fees. Use Adjust commercial fees there to decide your final price.',
  },
  { name: 'signatory', label: 'Regards — name', required: true, maxLength: 200 },
  {
    name: 'includeSignature',
    label: 'Include the supplied Pratik Ogale signature',
    type: 'checkbox',
  },
  {
    name: 'showGstSummary',
    label: 'Show the GST and total below the design fee',
    type: 'checkbox',
  },
  {
    name: 'includeQuantities',
    label: 'Attach the numbered schedule of confirmed item quantities',
    type: 'checkbox',
  },
];

export function letterFromValues(values: FormValues): QuotationLetter {
  return Object.fromEntries(
    letterFields.map(({ name }) => [
      name,
      ['includeQuantities', 'includeSignature', 'showGstSummary'].includes(name)
        ? Boolean(values[name])
        : String(values[name] ?? ''),
    ]),
  ) as unknown as QuotationLetter;
}
