import { useState } from 'react';
import { useApi, useCan } from '../../hooks/useApi';
import { api } from '../../services/apiClient';
import { saved } from '../../hooks/useAction';
import { Panel, Badge, Loading, ErrorState, Notice } from '../../components/common/UI';
import { Icon } from '../../components/common/Icon';
import { FormDialog } from '../../components/forms/FormDialog';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { QuotationLayoutPreview } from '../../components/quotations/QuotationLayoutPreview';
import {
  quotationLayout,
  quotationLayouts,
  type QuotationLayoutId,
} from '../../services/quotationLayouts';

export interface CommercialTemplate {
  id: string;
  name: string;
  version: number;
  isActive: boolean;
  approvedAt: string | null;
  definitionJson: string;
}
export interface TemplateDefinition {
  company: string;
  address: string;
  terms: string;
  emailSubject: string;
  emailBody: string;
  layout?: string;
}
function definition(template?: CommercialTemplate): TemplateDefinition | undefined {
  if (!template) return;
  try {
    const value = JSON.parse(template.definitionJson) as TemplateDefinition;
    if (value && typeof value.company === 'string' && typeof value.terms === 'string') return value;
  } catch {
    /* The record below reports an unreadable definition. */
  }
}

export default function Templates() {
  const query = useApi<CommercialTemplate[]>('/templates');
  const admin = useCan('users.manage');
  const [draft, setDraft] = useState<{
    layout: QuotationLayoutId;
    source?: CommercialTemplate;
  } | null>(null);
  const [previewCompany, setPreviewCompany] = useState('');
  const [approve, setApprove] = useState<CommercialTemplate | null>(null);
  const approved = query.data?.find(
    (template) => template.approvedAt && template.isActive && definition(template),
  );
  const base = definition(draft?.source);
  const start = (layout: QuotationLayoutId, source = approved) => {
    setPreviewCompany(definition(source)?.company || '');
    setDraft({ layout, source });
  };
  return (
    <Panel
      title="Approved quotation templates"
      subtitle="Professional PDF and editable Word designs, with your business identity and reviewed commercial terms."
      action={
        admin && (
          <button
            className="button secondary"
            onClick={() => start('designon')}
            disabled={!query.data}
          >
            <Icon name="plus" size={17} />
            Create template version
          </button>
        )
      }
    >
      {query.isPending ? (
        <Loading />
      ) : query.error ? (
        <ErrorState error={query.error} />
      ) : (
        <div className="template-workspace">
          <div className="template-gallery-intro">
            <div>
              <span className="eyebrow">DESIGNED TO PRESENT YOUR WORK</span>
              <h3>Choose your quotation style</h3>
              <p>
                Choose the original Design On letter or another design, with reviewed scope and
                pricing in every export.
              </p>
            </div>
            <span className="template-export-label">
              <Icon name="documents" size={17} /> PDF + Word
            </span>
          </div>
          <div className="template-gallery">
            {quotationLayouts.map((layout) => (
              <article className="template-style-card" key={layout.id}>
                <div className="template-style-preview">
                  <QuotationLayoutPreview
                    layout={layout.id}
                    company={definition(approved)?.company}
                  />
                </div>
                <div className="template-style-copy">
                  <h4>
                    {layout.name}
                    {layout.id === 'studio' && <span>Signature</span>}
                  </h4>
                  <p>{layout.description}</p>
                  {admin && (
                    <button className="button secondary" onClick={() => start(layout.id)}>
                      Use {layout.name} design
                      <Icon name="arrow" size={16} />
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
          <p className="template-preview-note">
            <Icon name="info" size={16} /> Layout previews use example labels. Generated quotations
            use the reviewed project and calculated fees.
          </p>
          <div className="template-register-heading">
            <h3>Your template versions</h3>
            <span>
              {query.data?.length} {query.data?.length === 1 ? 'version' : 'versions'}
            </span>
          </div>
          {!query.data?.length && (
            <Notice>
              Choose a design, enter your business details and terms, then approve the template to
              make it available for quotations.
            </Notice>
          )}
          <div className="template-register">
            {query.data?.map((template) => {
              const d = definition(template);
              if (!d)
                return (
                  <Notice key={template.id}>
                    The definition for {template.name} could not be read. Create a new template
                    version.
                  </Notice>
                );
              const layout = quotationLayout(d.layout);
              return (
                <article className="template-version" key={template.id}>
                  <div className="template-version-heading">
                    <span className="template-version-icon" data-layout={layout.id}>
                      <Icon name="quotes" />
                    </span>
                    <div>
                      <h4>
                        {template.name} <span>v{template.version}</span>
                      </h4>
                      <p>
                        {d.company} · {layout.name} design
                      </p>
                    </div>
                    <Badge status={template.approvedAt ? 'Approved' : 'Draft'} />
                  </div>
                  <details>
                    <summary>View business details, terms & email starter</summary>
                    <p className="preserve-lines">{d.address}</p>
                    <h5>Commercial terms</h5>
                    <pre className="preserve-lines">{d.terms}</pre>
                    <h5>Email starter</h5>
                    <p>{d.emailSubject}</p>
                    <pre className="preserve-lines">{d.emailBody}</pre>
                  </details>
                  {admin && (
                    <div className="template-version-actions">
                      <button className="text-button" onClick={() => start(layout.id, template)}>
                        <Icon name="plus" size={16} />
                        Create new version
                      </button>
                      {!template.approvedAt && (
                        <button className="button secondary" onClick={() => setApprove(template)}>
                          <Icon name="review" size={17} />
                          Review & approve template
                        </button>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      )}
      {draft && (
        <FormDialog
          title="Create commercial template version"
          description="Choose a design and review your business details, terms and email starter. Approval makes this version available for new quotations. Use {project} and {contact} in the email starter."
          beforeFields={
            <div className="template-form-preview">
              <QuotationLayoutPreview layout={draft.layout} company={previewCompany} />
              <div>
                <strong>{quotationLayout(draft.layout).name} design</strong>
                <p>Matching PDF and editable Word exports.</p>
                <small>Layout preview · example labels</small>
              </div>
            </div>
          }
          initial={{
            name: draft.source?.name || `${quotationLayout(draft.layout).name} quotation`,
            company: draft.layout === 'designon' ? 'DESIGN ON PTY LTD' : base?.company || '',
            address:
              draft.layout === 'designon'
                ? 'ABN : 23547698104\nTel: 0414 450 350\nEmail: Pratik@designon.au'
                : base?.address || '',
            terms:
              draft.layout === 'designon'
                ? 'Please confirm acceptance in writing. Changes to the agreed scope require a revised quotation.'
                : base?.terms || '',
            emailSubject: base?.emailSubject || 'Quotation for {project}',
            emailBody:
              base?.emailBody ||
              'Hello {contact},\n\nPlease find our quotation for {project} attached. Please review the design option, scope and terms, and contact us with any questions.\n\nKind regards,',
            layout: draft.layout,
          }}
          fields={[
            {
              name: 'layout',
              label: 'Quotation design',
              type: 'select',
              required: true,
              wide: true,
              options: quotationLayouts.map((layout) => ({ value: layout.id, label: layout.name })),
            },
            { name: 'name', label: 'Template name', required: true, wide: true, maxLength: 180 },
            {
              name: 'company',
              label: 'Legal business name',
              required: true,
              wide: true,
              maxLength: 180,
            },
            {
              name: 'address',
              label: 'Business address and contact details',
              type: 'textarea',
              required: true,
              maxLength: 1000,
            },
            {
              name: 'terms',
              label: 'Commercial terms, programme and acceptance',
              type: 'textarea',
              required: true,
              maxLength: 10000,
            },
            {
              name: 'emailSubject',
              label: 'Email subject starter',
              required: true,
              wide: true,
              maxLength: 300,
            },
            {
              name: 'emailBody',
              label: 'Email message starter',
              type: 'textarea',
              required: true,
              maxLength: 10000,
            },
          ]}
          onFieldChange={(name, value) => {
            if (name === 'layout') {
              setDraft({ ...draft, layout: quotationLayout(value).id });
              if (value === 'designon') {
                setPreviewCompany('DESIGN ON PTY LTD');
                return {
                  company: 'DESIGN ON PTY LTD',
                  address: 'ABN : 23547698104\nTel: 0414 450 350\nEmail: Pratik@designon.au',
                };
              }
            }
            if (name === 'company') setPreviewCompany(value);
            return undefined;
          }}
          onClose={() => setDraft(null)}
          submitLabel="Create draft version"
          onSubmit={async (values) => {
            await api.post('/templates', values);
            await saved('Template drafted. Review the complete text before approval.');
          }}
        />
      )}
      {approve && (
        <ConfirmDialog
          title="Approve commercial template"
          description={`${approve.name} v${approve.version} (${quotationLayout(definition(approve)?.layout).name}) will become available for new quotations. Its definition is immutable; future changes require another version.`}
          onClose={() => setApprove(null)}
          onConfirm={async () => {
            await api.post(`/templates/${approve.id}/approve`);
            await saved('Template approved.');
          }}
        />
      )}
    </Panel>
  );
}
