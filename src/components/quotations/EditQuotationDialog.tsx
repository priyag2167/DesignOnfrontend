import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { FormDialog, type Field } from '../forms/FormDialog';
import { api } from '../../services/apiClient';
import { saved } from '../../hooks/useAction';
import type { Quote } from '../../types';
import { letterFields, letterFromValues, type QuotationPreparation } from './QuotationLetterFields';
import { useApi } from '../../hooks/useApi';
import { Loading, ErrorState } from '../common/UI';
import { quotationLayout, quotationLayouts } from '../../services/quotationLayouts';

export function EditQuotationDialog({ quote, onClose }: { quote: Quote; onClose: () => void }) {
  const navigate = useNavigate();
  const snapshot = quote.snapshot;
  const [layout, setLayout] = useState(
    () => quotationLayout(snapshot.layout || (snapshot.letter ? 'designon' : 'studio')).id,
  );
  const preparation = useApi<QuotationPreparation>(
    `/projects/${quote.projectId}/quotation-preparation`,
    !snapshot.letter,
  );
  if (!snapshot.letter && preparation.isPending) return <Loading />;
  if (!snapshot.letter && preparation.error)
    return <ErrorState error={preparation.error} retry={preparation.refetch} />;
  const letter =
    snapshot.letter ||
    (preparation.data
      ? {
          ...preparation.data.letter,
          projectTitle: snapshot.project,
          projectAddress: snapshot.siteAddress,
          clientName: snapshot.client,
          attention: snapshot.contact || preparation.data.letter.attention,
        }
      : undefined);
  const isLetter = layout === 'designon';
  const fields: Field[] = [
    {
      name: 'layout',
      label: 'Quotation design',
      type: 'select',
      required: true,
      wide: true,
      options: quotationLayouts.map((value) => ({ value: value.id, label: value.name })),
    },
    ...(isLetter
      ? letterFields
      : ([
          { name: 'project', label: 'Project name', required: true, maxLength: 200, wide: true },
          { name: 'siteAddress', label: 'Project address', maxLength: 500, wide: true },
          { name: 'client', label: 'Client company', required: true, maxLength: 250 },
          { name: 'contact', label: 'Attention', required: true, maxLength: 200 },
          { name: 'issueDate', label: 'Issue date', type: 'date', required: true },
        ] as Field[])),
    { name: 'recipient', label: 'Recipient email', type: 'email', required: true, maxLength: 254 },
    { name: 'subject', label: 'Email subject', required: true, maxLength: 300, wide: true },
    { name: 'overview', label: 'Quotation introduction', type: 'textarea', maxLength: 1800 },
    {
      name: 'scope',
      label: 'Scope register',
      type: 'textarea',
      required: true,
      maxLength: 20000,
      hint: 'One row per line. Your project review remains available separately.',
    },
    {
      name: 'terms',
      label: 'Commercial terms',
      type: 'textarea',
      required: true,
      maxLength: 10000,
    },
    { name: 'validUntil', label: 'Valid until', type: 'date', required: true },
    { name: 'message', label: 'Cover email', type: 'textarea', required: true, maxLength: 10000 },
  ];
  return (
    <FormDialog
      title={`Edit quotation ${quote.number}`}
      description="Edit your quotation details and generate a new PDF and Word revision. Earlier files remain available. Change prices under project Fees, then recalculate and prepare a quotation with those prices."
      maxWidth="md"
      fields={fields}
      initial={{
        ...(letter ?? {}),
        layout,
        project: snapshot.project,
        siteAddress: snapshot.siteAddress,
        client: snapshot.client,
        contact: snapshot.contact || letter?.attention || '',
        issueDate: letter?.issueDate || snapshot.issueDate || new Date().toISOString().slice(0, 10),
        recipient: quote.recipient,
        subject: quote.subject,
        overview: snapshot.overview || '',
        scope: snapshot.scope.join('\n'),
        terms: quote.terms,
        validUntil: quote.validUntil,
        message: quote.message,
      }}
      onFieldChange={(name, value) => {
        if (name === 'layout') {
          setLayout(quotationLayout(value).id);
          return;
        }
        if (name !== 'issueDate' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return;
        const expiry = new Date(value + 'T12:00:00Z');
        expiry.setUTCDate(expiry.getUTCDate() + 30);
        if (!Number.isNaN(expiry.valueOf()))
          return { validUntil: expiry.toISOString().slice(0, 10) };
      }}
      onClose={onClose}
      submitLabel="Save new quotation revision"
      onSubmit={async (values) => {
        const { data } = await api.post<{ id: string }>(`/quotations/${quote.id}/revisions`, {
          ...values,
          version: quote.version,
          expectedProjectRevision: snapshot.pricing.projectRevision,
          letter: isLetter ? letterFromValues(values) : null,
        });
        await saved('Quotation updated. New PDF and Word revision ready for review.');
        navigate(`/quotations/${data.id}`);
      }}
    />
  );
}
