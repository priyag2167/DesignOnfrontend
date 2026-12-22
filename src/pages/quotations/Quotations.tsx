import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useApi, useCan } from '../../hooks/useApi';
import { PageTitle, Loading, ErrorState, Empty, Badge, Notice } from '../../components/common/UI';
import { date } from '../../utils/format';
import { Icon } from '../../components/common/Icon';
import { CreateQuote } from '../pricing/Pricing';
import type { Project, Quote } from '../../types';
import type { Workflow } from '../projects/ProjectWorkspace';
export default function Quotations({
  project,
  approvals = false,
}: {
  project?: Project;
  approvals?: boolean;
}) {
  const [create, setCreate] = useState(false);
  const [filter, setFilter] = useState('');
  const canEdit = useCan('projects.edit');
  const workflow = useApi<Workflow>(`/projects/${project?.id}/workflow`, !!project, true);
  const canPrepare = !!workflow.data?.readyToPrice && !!workflow.data?.pricingCurrent;
  const query = useApi<Quote[]>(
    '/quotations' +
      (approvals ? '?status=Ready%20for%20approval' : project ? '?projectId=' + project.id : ''),
  );
  const list = query.data?.filter((q) => !filter || q.status === filter);
  const action =
    project && canEdit ? (
      <button className="button" disabled={!canPrepare} onClick={() => setCreate(true)}>
        <Icon name="plus" size={17} />
        New revision
      </button>
    ) : !approvals && canEdit ? (
      <Link className="button" to="/pricing">
        <Icon name="plus" size={17} />
        Prepare a quotation
      </Link>
    ) : undefined;
  return (
    <>
      {project ? (
        <div className="section-caption">
          <div>
            <h2>Quotation revisions</h2>
            <p className="muted">The precise scope and pricing captured at each issue.</p>
          </div>
          {action}
        </div>
      ) : (
        <PageTitle
          eyebrow="COMMERCIAL"
          title={approvals ? 'Approval queue' : 'Your quotations'}
          description={
            approvals
              ? 'Review the exact prices, email and attachment before approving.'
              : 'Considered estimates, clear revisions and a traceable approval process.'
          }
          actions={action}
        />
      )}
      {project && canEdit && workflow.data && !canPrepare && (
        <Notice>
          Complete the remaining checks and calculate current fees before preparing a quotation.{' '}
          <Link to={`?tab=pricing`}>Open fees and remaining checks</Link>
        </Notice>
      )}
      {!approvals && (
        <div className="toolbar">
          <span className="muted">
            {query.error
              ? 'Quotation count unavailable'
              : query.isPending
                ? 'Loading quotations…'
                : `${list?.length} quotations`}
          </span>
          <select
            aria-label="Quotation status"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="">All statuses</option>
            {['Draft', 'Ready for approval', 'Approved', 'Rejected', 'Superseded'].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
      )}
      {query.isPending ? (
        <Loading />
      ) : query.error ? (
        <ErrorState error={query.error} />
      ) : (
        <div className="panel table-scroll">
          <table>
            <thead>
              <tr>
                <th>Quotation / project</th>
                <th>Recipient</th>
                <th>Status</th>
                <th>Valid until</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {list?.map((q) => (
                <tr key={q.id}>
                  <td>
                    <Link className="project-cell" to={`/quotations/${q.id}`}>
                      <span className="file-icon">
                        <Icon name="quotes" />
                      </span>
                      <span>
                        <strong>
                          {q.number} <span className="revision-label">r{q.revision}</span>
                        </strong>
                        <small>{q.projectName}</small>
                      </span>
                    </Link>
                  </td>
                  <td>{q.recipient}</td>
                  <td>
                    <Badge status={q.status} />
                  </td>
                  <td className="nowrap muted">{date(q.validUntil)}</td>
                  <td>
                    <Link
                      className="icon-button"
                      to={`/quotations/${q.id}`}
                      aria-label={`Review ${q.number}`}
                    >
                      <Icon name="chevron" size={17} />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!list?.length && (
            <Empty
              title={
                approvals ? 'You’re all caught up' : 'A confident quotation starts with the details'
              }
              description={
                approvals
                  ? 'Quotations submitted for approval will appear here.'
                  : 'Confirm your project scope, calculate both platform options, then prepare a quotation.'
              }
              icon={approvals ? 'approvals' : 'quotes'}
            />
          )}
        </div>
      )}
      {create && project && <CreateQuote project={project} onClose={() => setCreate(false)} />}
    </>
  );
}
