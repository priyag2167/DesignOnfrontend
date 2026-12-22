import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useApi, useCan } from '../../hooks/useApi';
import { api } from '../../services/apiClient';
import { saved, useAction } from '../../hooks/useAction';
import { PageTitle, Loading, ErrorState, Empty, Panel } from '../../components/common/UI';
import { date } from '../../utils/format';
import { Icon } from '../../components/common/Icon';
import { Spinner } from '../../components/common/BusyIndicator';
import { FormDialog, type Field } from '../../components/forms/FormDialog';
import type { Page, Project, Rfq } from '../../types';
import AnalysisJobs, { type AnalysisStatus } from '../documents/AnalysisJobs';
import SourceIntake from './SourceIntake';
export default function Rfqs({
  projectId,
  showAnalysis = true,
}: {
  projectId?: string;
  showAnalysis?: boolean;
}) {
  const [adding, setAdding] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const canEdit = useCan('projects.edit');
  const ai = useApi<AnalysisStatus>('/analysis/status');
  const action = useAction();
  const analyse = useAction();
  const query = useApi<Rfq[]>(projectId ? `/projects/${projectId}/rfqs` : '/rfqs', true, true);
  const projects = useApi<Page<Project>>('/projects', !projectId);
  const fields: Field[] = [
    ...(!projectId
      ? [
          {
            name: 'projectId',
            label: 'Project',
            type: 'select' as const,
            required: true,
            wide: true,
            options: projects.data?.items.map((p) => ({ value: p.id, label: p.name })) || [],
          },
        ]
      : []),
    { name: 'subject', label: 'RFQ subject', required: true, wide: true },
    { name: 'sender', label: 'Sender email', type: 'email', required: true },
    { name: 'revision', label: 'Tender revision', type: 'number', min: 1, required: true },
    { name: 'body', label: 'Email body / requirements', type: 'textarea', required: true },
    { name: 'autoAnalyse', label: 'Read this enquiry with AI automatically', type: 'checkbox' },
  ];
  return (
    <>
      {!projectId ? (
        <PageTitle
          eyebrow="WORKSPACE"
          title="RFQ inbox"
          description="A clear starting point for every quotation."
          actions={
            canEdit && (
              <button className="button" onClick={() => setAdding(true)}>
                <Icon name="plus" size={17} />
                Register RFQ
              </button>
            )
          }
        />
      ) : (
        <div className="section-caption">
          <div>
            <h2>Requests for quotation</h2>
            <p className="muted">Keep the original enquiry and its tender revisions together.</p>
          </div>
          {canEdit && (
            <button className="button" onClick={() => setAdding(true)}>
              <Icon name="plus" size={17} />
              Register RFQ
            </button>
          )}
        </div>
      )}
      {query.isPending ? (
        <Loading />
      ) : query.error ? (
        <ErrorState error={query.error} />
      ) : (
        <Panel>
          {query.data?.length ? (
            query.data.map((r) => (
              <div className="rfq-row" key={r.id}>
                <span className="icon-tile purple">
                  <Icon name="rfq" />
                </span>
                <div className="rfq-content">
                  <button
                    className="row-title"
                    onClick={() => setExpanded(expanded === r.id ? null : r.id)}
                  >
                    {r.subject}
                  </button>
                  <p>
                    {r.sender} <span>·</span> Revision {r.revision} <span>·</span>{' '}
                    {date(r.receivedAt)}
                  </p>
                  {!projectId && (
                    <Link className="text-link" to={`/projects/${r.projectId}?tab=rfqs`}>
                      {r.projectName}
                    </Link>
                  )}
                  {expanded === r.id && (
                    <>
                      <pre className="email-body">{r.body}</pre>
                      {canEdit && (
                        <div className="row-actions">
                          <button
                            className="button secondary small"
                            disabled={action.isPending || analyse.isPending}
                            aria-busy={action.isPending}
                            onClick={() =>
                              action.mutate(async () => {
                                const { data } = await api.post<{ added: number }>(
                                  `/projects/${r.projectId}/rfqs/${r.id}/analyse`,
                                );
                                await saved(`${data.added} labelled facts staged for review.`);
                              })
                            }
                          >
                            {action.isPending && <Spinner />}
                            {action.isPending ? 'Extracting facts…' : 'Extract labelled facts'}
                          </button>
                          <button
                            className="button small"
                            disabled={!ai.data?.configured || action.isPending || analyse.isPending}
                            aria-busy={analyse.isPending}
                            title={
                              ai.data?.configured
                                ? `Send this enquiry to ${ai.data.provider} (${ai.data.model}) for review candidates. API usage may incur charges.`
                                : 'Configure the AI provider key on the backend to enable analysis'
                            }
                            onClick={() =>
                              analyse.mutate(async () => {
                                await api.post(`/projects/${r.projectId}/rfqs/${r.id}/ai-analyse`);
                                await saved(
                                  'AI analysis queued. Review candidates in project facts.',
                                );
                              })
                            }
                          >
                            {analyse.isPending ? <Spinner /> : <Icon name="sparkle" size={16} />}
                            {analyse.isPending ? 'Queuing analysis…' : 'Analyse with AI'}
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
                <button
                  className="icon-button"
                  aria-label={`Read ${r.subject}`}
                  onClick={() => setExpanded(expanded === r.id ? null : r.id)}
                >
                  <Icon name="down" size={16} />
                </button>
              </div>
            ))
          ) : (
            <Empty
              title="No RFQs registered"
              description="Capture the sender, subject and original email body, then upload the attachments in Documents."
              icon="rfq"
            />
          )}
        </Panel>
      )}
      {adding && (
        <FormDialog
          title="Register an RFQ"
          description="Paste the original email. AI fills the project review fields automatically after saving."
          fields={fields}
          initial={{ revision: 1, autoAnalyse: true }}
          onClose={() => setAdding(false)}
          submitLabel="Register RFQ"
          onSubmit={async (values) => {
            await api.post(`/projects/${projectId || values.projectId}/rfqs`, values);
            await saved('Enquiry saved. Automatic AI extraction is starting.');
          }}
        />
      )}
      {projectId && showAnalysis && <AnalysisJobs projectId={projectId} />}
      <SourceIntake projectId={projectId} />
    </>
  );
}
