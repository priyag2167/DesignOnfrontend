import { Link } from 'react-router-dom';
import { useApi } from '../../hooks/useApi';
import { Badge } from '../../components/common/UI';
import { Icon } from '../../components/common/Icon';
import type { Workflow } from './ProjectWorkspace';

export function WorkflowStatus({ projectId, status }: { projectId: string; status: string }) {
  const { data } = useApi<Workflow>(`/projects/${projectId}/workflow`, true, true);
  if (!data) return <Badge status={status} />;
  const blocker = data.blockers[0];
  if (blocker)
    return (
      <Link
        className="project-progress-status"
        to={`?tab=${blocker.tab}`}
        title="Open the next remaining check"
      >
        <Icon name="review" size={15} />
        {blocker.label}
        {blocker.count > 1 ? ` (${blocker.count})` : ''}
        <Icon name="chevron" size={14} />
      </Link>
    );
  const quoteStatus = data.quotation?.status;
  const label = !data.pricingCurrent
    ? 'Ready to calculate fees'
    : !quoteStatus || quoteStatus === 'Superseded'
      ? 'Ready to prepare quotation'
      : quoteStatus === 'Ready for approval'
        ? 'Awaiting independent approval'
        : quoteStatus === 'Rejected'
          ? 'Quotation changes requested'
          : `Quotation ${quoteStatus.toLowerCase()}`;
  return (
    <span className="project-progress-status complete">
      <Icon name="check" size={15} />
      {label}
    </span>
  );
}
