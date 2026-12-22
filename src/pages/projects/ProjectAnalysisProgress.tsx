import { Link } from 'react-router-dom';
import { useApi } from '../../hooks/useApi';
import { BusyStatus } from '../../components/common/BusyIndicator';
import { Notice } from '../../components/common/UI';
import type { AnalysisJob } from '../documents/AnalysisJobs';
import type { Workflow } from './ProjectWorkspace';
import './project-analysis-progress.css';

export function ProjectAnalysisProgress({ projectId }: { projectId: string }) {
  // These query keys are shared with the workspace and source progress list.
  const workflow = useApi<Workflow>(`/projects/${projectId}/workflow`, true, true);
  const active = (workflow.data?.active ?? 0) > 0;
  const jobs = useApi<AnalysisJob[]>(`/projects/${projectId}/analysis-jobs`, active, active);
  if (!active) return null;
  if (workflow.error) {
    return (
      <Notice tone="warning">
        Could not refresh AI progress. Your sources are saved.{' '}
        <button className="text-button" onClick={() => void workflow.refetch()}>
          Refresh progress
        </button>{' '}
        or <Link to="?tab=documents">open source progress</Link>.
      </Notice>
    );
  }
  const currentJobs = jobs.error ? [] : (jobs.data ?? []);
  const running = currentJobs.filter((job) => job.status === 'Running');
  const queued = currentJobs.filter((job) => job.status === 'Queued').length;
  const emails = running.filter((job) => job.rfqId).length;
  const attachments = running.filter((job) => job.documentId).length;
  const title = jobs.error
    ? 'Source processing is in progress'
    : jobs.isPending
      ? 'Checking AI analysis progress…'
      : running.length
        ? emails && attachments
          ? 'AI is reading emails and attachments'
          : emails
            ? 'AI is reading the customer email'
            : 'AI is reading attachments'
        : queued
          ? 'AI analysis is queued'
          : 'Preparing email and attachments for AI';
  return (
    <div className="project-analysis-progress" aria-label="Project AI progress">
      <BusyStatus title={title}>
        {jobs.error
          ? 'AI work is active, but detailed job status could not be refreshed.'
          : jobs.isPending
            ? 'Retrieving the current status of your saved sources.'
            : running.length
              ? 'Extracting project details, selected category quantities and questions for your review.'
              : queued
                ? 'Your sources are saved. Analysis will start when a worker is available.'
                : 'Processing your saved sources before analysis can begin.'}{' '}
        You can continue working. This status updates automatically.
        {jobs.error && (
          <button className="text-button" onClick={() => void jobs.refetch()}>
            Refresh job details
          </button>
        )}
        {(running.length > 0 || queued > 0) && (
          <div className="project-analysis-counts">
            {emails > 0 && <span>{emails} email analysis running</span>}
            {attachments > 0 && <span>{attachments} attachment analysis running</span>}
            {queued > 0 && <span>{queued} queued</span>}
          </div>
        )}
        <Link className="text-button" to={`?tab=documents`}>
          View source progress
        </Link>
      </BusyStatus>
    </div>
  );
}
