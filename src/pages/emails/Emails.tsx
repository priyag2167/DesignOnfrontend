import { Link } from 'react-router-dom';
import { useApi, useCan } from '../../hooks/useApi';
import { useAction, saved } from '../../hooks/useAction';
import { api } from '../../services/apiClient';
import { PageTitle, Loading, ErrorState, Empty, Notice, Badge } from '../../components/common/UI';
import { date } from '../../utils/format';
import { Icon } from '../../components/common/Icon';
export default function Emails() {
  const delivery = useApi<{ configured: boolean }>('/delivery/status');
  const action = useAction();
  const send = useCan('email.send');
  const query = useApi<
    {
      id: string;
      quotationId: string;
      number: string;
      recipient: string;
      status: string;
      createdAt: string;
      attempts: number;
      errorMessage: string | null;
    }[]
  >('/emails', true, true);
  return (
    <>
      <PageTitle
        eyebrow="COMMERCIAL"
        title="Email previews"
        description="Approved content, ready for a final human hand-off."
      />
      {delivery.isPending ? (
        <p className="muted" role="status">
          Checking email connection…
        </p>
      ) : delivery.error ? (
        <ErrorState error={delivery.error} retry={delivery.refetch} />
      ) : (
        delivery.data && (
          <Notice>
            {delivery.data.configured
              ? 'Queued emails use the approved content. “Sent” means accepted by Microsoft 365, not confirmed delivered. Uncertain sends require checking Sent Items before any further action.'
              : 'Microsoft 365 is not configured. This register records approved previews and outbox activity; previews do not indicate delivery.'}
          </Notice>
        )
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
                <th>Quotation</th>
                <th>Recipient</th>
                <th>Activity</th>
                <th>Exported</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {query.data?.map((e) => (
                <tr key={e.id}>
                  <td>
                    <strong>{e.number}</strong>
                  </td>
                  <td>{e.recipient}</td>
                  <td>
                    <Badge status={e.status} />
                    {e.errorMessage && <small className="cell-sub">{e.errorMessage}</small>}
                    {send && e.status === 'Failed' && e.attempts < 3 && (
                      <button
                        className="text-button"
                        disabled={
                          action.isPending ||
                          delivery.isPending ||
                          !!delivery.error ||
                          !delivery.data?.configured
                        }
                        onClick={() =>
                          action.mutate(async () => {
                            await api.post(`/emails/${e.id}/retry`);
                            await saved('Failed email queued for retry.');
                          })
                        }
                      >
                        Retry
                      </button>
                    )}
                  </td>
                  <td>{date(e.createdAt)}</td>
                  <td>
                    <Link
                      to={`/quotations/${e.quotationId}`}
                      className="icon-button"
                      aria-label="Open quotation"
                    >
                      <Icon name="arrow" size={17} />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!query.data?.length && (
            <Empty
              title="No approved previews exported"
              description="Approve a quotation and its email content, then export the email preview from the quotation review screen."
              icon="email"
            />
          )}
        </div>
      )}
    </>
  );
}
