import { useApi, useCan } from '../../hooks/useApi';
import { useAction, saved } from '../../hooks/useAction';
import { api } from '../../services/apiClient';
import { Link } from 'react-router-dom';
import { Icon } from '../../components/common/Icon';
import type { Document } from '../../types';
import { Panel, Badge, ErrorState } from '../../components/common/UI';
import { Spinner } from '../../components/common/BusyIndicator';
import './analysis-jobs.css';
export interface AnalysisJob {
  id: string;
  documentId: string | null;
  rfqId: string | null;
  status: string;
  model: string;
  provider: string;
  mode: string;
  sourcePagesJson: string;
  estimatedCostUsd: number | null;
  promptVersion: string;
  attempts: number;
  error: string;
  summary: string;
  inputTokens: number;
  outputTokens: number;
}
export interface AnalysisStatus {
  configured: boolean;
  provider: string;
  model: string;
  visionModel: string;
  promptVersion: string;
  dailyLimit: number;
  note: string;
}
export default function AnalysisJobs({ projectId }: { projectId: string }) {
  const query = useApi<AnalysisJob[]>(`/projects/${projectId}/analysis-jobs`, true, true);
  const documents = useApi<Document[]>(`/documents?projectId=${projectId}`);
  const action = useAction();
  const edit = useCan('projects.edit');
  if (query.error) return <ErrorState error={query.error} />;
  if (!query.data?.length) return null;
  return (
    <Panel
      title="AI analysis progress"
      subtitle="All extracted facts and quantities require review. Model confidence is self-reported."
    >
      <div className="analysis-progress-list">
        {query.data.map((j) => (
          <article className="analysis-progress-item" key={j.id}>
            <span className={`analysis-state-icon ${j.status === 'Completed' ? 'done' : ''}`}>
              {j.status === 'Running' || j.status === 'Queued' ? (
                <Spinner />
              ) : (
                <Icon
                  name={
                    j.status === 'Completed' ? 'check' : j.status === 'Failed' ? 'warning' : 'clock'
                  }
                  size={20}
                />
              )}
            </span>
            <div className="analysis-progress-body">
              <div className="analysis-item-heading">
                <strong>
                  {j.documentId
                    ? documents.data?.find((d) => d.id === j.documentId)?.fileName ||
                      'Uploaded source'
                    : 'Customer email'}
                </strong>
                <Badge status={j.status} />
              </div>
              <p>
                {j.status === 'Completed'
                  ? 'Information filled and ready for your review.'
                  : j.error ||
                    (j.status === 'Cancelled'
                      ? 'Analysis cancelled. Review your current category selection before analysing again.'
                      : j.status === 'Failed'
                        ? 'AI analysis could not finish. Your source is saved; retry or review it manually.'
                        : j.status === 'Running'
                          ? 'AI is reading this source…'
                          : 'Waiting for AI to start…')}
              </p>
              {j.status === 'Completed' && (
                <Link className="text-button" to={`/projects/${projectId}?tab=facts`}>
                  Review extracted information
                  <Icon name="arrow" size={15} />
                </Link>
              )}
              <details className="analysis-technical">
                <summary>Analysis details & usage</summary>
                <strong>
                  {j.provider} · {j.model} · {j.mode}
                </strong>
                <p>{j.summary}</p>
                <small>
                  Attempt {j.attempts} of 3 · {j.inputTokens} input / {j.outputTokens} output tokens
                  {j.estimatedCostUsd != null &&
                    ` · estimated $${j.estimatedCostUsd.toFixed(6)} USD`}
                  {` · source pages ${j.sourcePagesJson}`}
                </small>
              </details>
              {edit && j.status === 'Failed' && j.attempts < 3 && (
                <button
                  className="text-button"
                  disabled={action.isPending}
                  aria-busy={action.isPending}
                  onClick={() =>
                    action.mutate(async () => {
                      await api.post(`/analysis-jobs/${j.id}/retry`);
                      await saved('Retry queued. API usage may incur charges.');
                    })
                  }
                >
                  {action.isPending && <Spinner />}
                  {action.isPending ? 'Queuing retry…' : 'Try analysis again'}
                  <Icon name="arrow" size={15} />
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
    </Panel>
  );
}
