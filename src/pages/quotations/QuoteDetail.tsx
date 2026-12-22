import { EditQuotationDialog } from '../../components/quotations/EditQuotationDialog';
import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useApi, useCan } from '../../hooks/useApi';
import { useAction, saved } from '../../hooks/useAction';
import { api, download } from '../../services/apiClient';
import { PageTitle, Loading, ErrorState, Panel, Badge, Notice } from '../../components/common/UI';
import { money, date } from '../../utils/format';
import { Icon } from '../../components/common/Icon';
import { DocumentPreview } from '../../components/common/DocumentPreview';
import { FormDialog } from '../../components/forms/FormDialog';
import type { Quote } from '../../types';
import { useSession } from '../../store/session';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';

export default function QuoteDetail() {
  const { id } = useParams();
  const query = useApi<Quote>(`/quotations/${id}`);
  const action = useAction();
  const canEdit = useCan('projects.edit');
  const canApprove = useCan('quotation.approve');
  const canSend = useCan('email.send');
  const currentUser = useSession((s) => s.user?.id);
  const [modal, setModal] = useState<'email' | 'approve' | 'reject' | null>(null);
  const [preview, setPreview] = useState(true);
  const delivery = useApi<{ configured: boolean; note: string }>('/delivery/status');
  const [sending, setSending] = useState(false);
  const [editingQuote, setEditingQuote] = useState(false);
  const q = query.data;
  if (query.isPending) return <Loading />;
  if (query.error) return <ErrorState error={query.error} retry={query.refetch} />;
  if (!q) return null;
  const locked = ['Superseded', 'Sent'].includes(q.status);
  const pricing = q.snapshot.pricing;
  const letter = q.snapshot.letter;
  return (
    <>
      <Link className="back-link" to={`/projects/${q.projectId}?tab=quotations`}>
        <Icon name="arrow" size={15} style={{ transform: 'rotate(180deg)' }} />
        Back to project quotations
      </Link>
      <PageTitle
        eyebrow={`QUOTATION · REVISION ${q.revision}`}
        title={q.snapshot.project}
        description={`${q.number} · Prepared for ${q.snapshot.client} · Valid until ${date(q.validUntil)}`}
        actions={
          <>
            {canEdit && (
              <button className="button secondary" onClick={() => setEditingQuote(true)}>
                <Icon name="edit" size={17} /> Edit quotation
              </button>
            )}
            <button
              className="button secondary"
              disabled={action.isPending}
              onClick={() =>
                action.mutate(() =>
                  download(`/quotations/${id}/docx`, `${q.number}-r${q.revision}.docx`),
                )
              }
            >
              <Icon name="download" size={17} />
              Word
            </button>
            <button
              className="button"
              disabled={action.isPending}
              onClick={() =>
                action.mutate(() =>
                  download(`/quotations/${id}/pdf`, `${q.number}-r${q.revision}.pdf`),
                )
              }
            >
              <Icon name="download" size={17} />
              Download PDF
            </button>
          </>
        }
      />
      {editingQuote && <EditQuotationDialog quote={q} onClose={() => setEditingQuote(false)} />}
      <div className="quote-status-bar">
        <Badge status={q.status} />
        <span>Template {q.snapshot.templateVersion}</span>
        <span>Independent approval required</span>
        <span>Rate card v{pricing.rateCardVersion}</span>
        <span className="integrity-label">
          <Icon name="lock" size={14} />
          Versioned content & attachment
        </span>
      </div>
      {locked && (
        <Notice tone="warning">
          This revision is {q.status.toLowerCase()}. Create a new revision in the project workspace
          to make further changes.
        </Notice>
      )}
      {canSend && q.status === 'Approved' && (
        <Panel
          title="Approved email delivery"
          subtitle={!delivery.error ? delivery.data?.note : undefined}
          action={
            <button
              className="button"
              disabled={
                !delivery.data?.configured ||
                delivery.isPending ||
                !!delivery.error ||
                action.isPending
              }
              onClick={() => setSending(true)}
            >
              <Icon name="email" size={16} />
              Queue approved email
            </button>
          }
        >
          <div className="padded">
            {delivery.isPending ? (
              <p role="status">Checking email connection…</p>
            ) : delivery.error ? (
              <ErrorState error={delivery.error} retry={delivery.refetch} />
            ) : (
              delivery.data &&
              (delivery.data.configured
                ? 'Review the exact recipient, email and PDF below before queuing delivery.'
                : 'Microsoft 365 is not configured. Approved email preview export remains available.')
            )}
          </div>
        </Panel>
      )}
      {sending && (
        <ConfirmDialog
          title="Queue approved quotation email"
          description={`Send the approved email to ${q.recipient}, with ${q.number} revision ${q.revision} as its PDF attachment. The background outbox rechecks approval before dispatch.`}
          onClose={() => setSending(false)}
          onConfirm={async () => {
            await api.post(`/quotations/${id}/send`, { version: q.version });
            await saved('Approved email queued. Check the email register for provider acceptance.');
          }}
        />
      )}
      <div className="quote-review-grid">
        <div>
          <Panel
            title="The quotation"
            subtitle="Review the actual attachment that will be approved."
            action={
              <button className="text-button" onClick={() => setPreview(!preview)}>
                {preview ? 'Show details' : 'Show PDF'}
              </button>
            }
          >
            {preview ? (
              <DocumentPreview
                path={`/quotations/${id}/pdf`}
                contentType="application/pdf"
                title="Quotation PDF"
              />
            ) : (
              <div className="quote-content">
                <h2>{q.snapshot.company}</h2>
                <h3>{q.snapshot.project}</h3>
                <p>{q.snapshot.siteAddress}</p>
                {letter && (
                  <>
                    <p>
                      Ref No. {letter.reference} · {date(letter.issueDate)} · Attention:{' '}
                      {letter.attention}
                    </p>
                    <p className="preserve-lines">
                      {letter.clientName}\n{letter.clientAddress}
                    </p>
                    <h4>Scope of work</h4>
                    <p className="preserve-lines">{letter.scopeDescription}</p>
                    <h4>Standards</h4>
                    <p className="preserve-lines">{letter.standards}</p>
                    <h4>Inclusions</h4>
                    <p className="preserve-lines">{letter.inclusions}</p>
                    <h4>Exclusions</h4>
                    <p className="preserve-lines">{letter.exclusions}</p>
                  </>
                )}
                <h4>Reviewed project scope & deliverables</h4>
                {q.snapshot.scope.map((s, i) => (
                  <p key={i}>{s}</p>
                ))}
                <h4>Technical basis</h4>
                {q.snapshot.facts.map((s, i) => (
                  <p key={i}>{s}</p>
                ))}
                <h4>Reviewed documents</h4>
                {q.snapshot.documents.map((s, i) => (
                  <p key={i}>{s}</p>
                ))}
                <h4>Terms & acceptance</h4>
                <p className="preserve-lines">{q.terms}</p>
              </div>
            )}
          </Panel>
          <Panel title="Review history">
            {q.approvals.length ? (
              <div className="activity-list">
                {q.approvals.map((a) => (
                  <div className="approval-event" key={a.id}>
                    <Badge status={a.decision} />
                    <p>{a.reason || 'Exact quotation and email content approved.'}</p>
                    <small>{date(a.createdAt)}</small>
                  </div>
                ))}
              </div>
            ) : (
              <p className="padded muted">
                No commercial decision has been recorded for this revision.
              </p>
            )}
          </Panel>
        </div>
        <aside>
          <Panel title="Commercial summary">
            <div className="approval-prices">
              {(!letter || letter.platform !== 'AutoCAD') && (
                <div>
                  <span>
                    <b className="platform-letter">R</b> Revit
                  </span>
                  <strong>{money(pricing.revit.total, pricing.currency)}</strong>
                </div>
              )}
              {(!letter || letter.platform !== 'Revit') && (
                <div>
                  <span>
                    <b className="platform-letter autocad-letter">A</b> AutoCAD
                  </span>
                  <strong>{money(pricing.autoCad.total, pricing.currency)}</strong>
                </div>
              )}
              <small>
                Totals include {pricing.gstPercent}% GST · {pricing.currency}
              </small>
            </div>
          </Panel>
          <Panel
            title="Email preview"
            subtitle="This exact content is included in approval."
            action={
              canEdit &&
              !locked && (
                <button
                  className="icon-button"
                  aria-label="Edit email"
                  onClick={() => setModal('email')}
                >
                  <Icon name="edit" size={17} />
                </button>
              )
            }
          >
            <div className="email-preview">
              <label>TO</label>
              <p>{q.recipient}</p>
              <label>SUBJECT</label>
              <p>
                <strong>{q.subject}</strong>
              </p>
              <div className="email-message">{q.message}</div>
              <div className="attachment">
                <Icon name="documents" />
                <span>
                  {q.number}-r{q.revision}.pdf<small>Exact generated attachment</small>
                </span>
                <Icon name="lock" size={15} />
              </div>
            </div>
          </Panel>
          <Panel title="Next step">
            <div className="approval-actions">
              <Notice>
                Human commercial approval is required. Changes to the email, project inputs or
                attachment require another review.
              </Notice>
              {canEdit && ['Draft', 'Rejected'].includes(q.status) && (
                <button
                  className="button full-width"
                  disabled={action.isPending}
                  onClick={() =>
                    action.mutate(async () => {
                      await api.post(`/quotations/${id}/submit`, { version: q.version });
                      await saved('Quotation submitted for approval.');
                    })
                  }
                >
                  <Icon name="approvals" size={18} />
                  Submit for approval
                </button>
              )}
              {canApprove && q.status === 'Ready for approval' && (
                <>
                  <button
                    className="button full-width"
                    disabled={!q.createdBy || q.createdBy === currentUser}
                    title="A different authorised person must approve the quotation"
                    onClick={() => setModal('approve')}
                  >
                    <Icon name="check" size={18} />
                    Review & approve
                  </button>
                  <button
                    className="button secondary full-width"
                    onClick={() => setModal('reject')}
                  >
                    Request changes
                  </button>
                </>
              )}
              {canSend && q.status === 'Approved' && (
                <button
                  className="button full-width"
                  disabled={action.isPending}
                  onClick={() =>
                    action.mutate(async () => {
                      await download(
                        `/quotations/${id}/email-preview`,
                        'approved-quotation.eml',
                        'post',
                        { version: q.version },
                      );
                      await saved('Approved email preview downloaded. No email was sent.');
                    })
                  }
                >
                  <Icon name="download" size={18} />
                  Export approved email
                </button>
              )}
              <p className="muted small-text">
                An exported preview is recorded as a preview, never as a sent email.
              </p>
            </div>
          </Panel>
        </aside>
      </div>
      {modal === 'email' && (
        <FormDialog
          title="Edit email content"
          description="Saving these changes invalidates any existing approval."
          fields={[
            { name: 'recipient', label: 'Recipient', type: 'email', required: true, wide: true },
            { name: 'subject', label: 'Subject', required: true, wide: true },
            { name: 'message', label: 'Message', type: 'textarea', required: true },
          ]}
          initial={{ recipient: q.recipient, subject: q.subject, message: q.message }}
          onClose={() => setModal(null)}
          onSubmit={async (v) => {
            await api.put(`/quotations/${id}/email`, { ...v, version: q.version });
            await saved('Email saved. Submit the updated version for approval.');
          }}
        />
      )}
      {(modal === 'approve' || modal === 'reject') && (
        <FormDialog
          title={modal === 'approve' ? 'Approve this exact quotation' : 'Request changes'}
          description={
            modal === 'approve'
              ? `You are approving revision ${q.revision}, both platform fees, the PDF attachment and the email to ${q.recipient}.`
              : 'Record what must change before this quotation can be approved.'
          }
          fields={[
            {
              name: 'reason',
              label: modal === 'approve' ? 'Review note' : 'Required changes',
              type: 'textarea',
              required: modal === 'reject',
            },
          ]}
          initial={{ reason: '' }}
          onClose={() => setModal(null)}
          submitLabel={modal === 'approve' ? 'Approve quotation' : 'Request changes'}
          onSubmit={async (v) => {
            await api.post(`/quotations/${id}/${modal}`, { ...v, version: q.version });
            await saved(modal === 'approve' ? 'Quotation approved.' : 'Changes requested.');
          }}
        />
      )}
    </>
  );
}
