import { useState } from 'react';
import { useApi, useDebounced } from '../../hooks/useApi';
import { useAction } from '../../hooks/useAction';
import { download } from '../../services/apiClient';
import { PageTitle, Loading, ErrorState, Empty } from '../../components/common/UI';
import { date } from '../../utils/format';
import { Icon } from '../../components/common/Icon';
import type { Audit, Page } from '../../types';
export default function AuditTrail({ projectId }: { projectId?: string }) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const query = useApi<Page<Audit>>(
    `/audit-logs?search=${encodeURIComponent(useDebounced(search))}&page=${page}${projectId ? '&projectId=' + projectId : ''}`,
  );
  const action = useAction();
  const exportButton = (
    <button
      className="button secondary"
      disabled={action.isPending}
      onClick={() =>
        action.mutate(() =>
          download(
            '/audit-logs/export' + (projectId ? '?projectId=' + projectId : ''),
            'designon-audit.csv',
          ),
        )
      }
    >
      <Icon name="download" size={17} />
      Export CSV
    </button>
  );
  return (
    <>
      {projectId ? (
        <div className="section-caption">
          <div>
            <h2>Project audit trail</h2>
            <p className="muted">The source of every change and decision.</p>
          </div>
          {exportButton}
        </div>
      ) : (
        <PageTitle
          eyebrow="MANAGE"
          title="Audit trail"
          description="A clear record of who changed what, and why."
          actions={exportButton}
        />
      )}
      <div className="toolbar">
        <div className="search-field">
          <Icon name="search" size={17} />
          <input
            aria-label="Search audit"
            placeholder="Search actions and details…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <span className="muted">
          {query.error
            ? 'Event count unavailable'
            : query.isPending
              ? 'Loading events…'
              : `${query.data?.total} events`}
        </span>
      </div>
      {query.isPending ? (
        <Loading />
      ) : query.error ? (
        <ErrorState error={query.error} />
      ) : (
        <div className="panel table-scroll">
          <table>
            <thead>
              <tr>
                <th>Action</th>
                <th>Details</th>
                <th>Actor</th>
                <th>Recorded</th>
              </tr>
            </thead>
            <tbody>
              {query.data?.items.map((a) => (
                <tr key={a.id}>
                  <td>
                    <strong>{a.action}</strong>
                    <small className="cell-sub">{a.entityType}</small>
                  </td>
                  <td className="audit-detail">{a.detail || '—'}</td>
                  <td>
                    <code title={a.actorId}>{a.actorId.slice(0, 8)}</code>
                  </td>
                  <td className="nowrap muted">
                    {date(a.createdAt)}
                    <small className="cell-sub">
                      {new Date(a.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </small>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!query.data?.items.length && (
            <Empty
              title="No matching events"
              description="Recorded project changes will appear here."
              icon="audit"
            />
          )}
        </div>
      )}
      <div className="pagination">
        <span>Page {page}</span>
        <button
          className="button secondary small"
          disabled={page === 1}
          onClick={() => setPage(page - 1)}
        >
          Previous
        </button>
        <button
          className="button secondary small"
          disabled={page * 50 >= (query.data?.total || 0)}
          onClick={() => setPage(page + 1)}
        >
          Next
        </button>
      </div>
    </>
  );
}
