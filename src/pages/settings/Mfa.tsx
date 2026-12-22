import { useState } from 'react';
import { useApi } from '../../hooks/useApi';
import { api } from '../../services/apiClient';
import { saved } from '../../hooks/useAction';
import { Panel, Notice, Badge, Loading, ErrorState } from '../../components/common/UI';
import { FormDialog } from '../../components/forms/FormDialog';
export default function Mfa() {
  const query = useApi<{ enabled: boolean; recoveryCodesRemaining: number }>('/auth/mfa');
  const [mode, setMode] = useState<'enrol' | 'confirm' | 'disable' | null>(null);
  const [secret, setSecret] = useState('');
  const [codes, setCodes] = useState<string[]>([]);
  return (
    <Panel
      title="Authenticator verification"
      subtitle="Add a six-digit authenticator code to password sign-in."
      action={
        query.data &&
        !query.error && <Badge status={query.data.enabled ? 'Enabled' : 'Not enabled'} />
      }
    >
      <div className="padded">
        {query.isPending ? (
          <Loading />
        ) : query.error ? (
          <ErrorState error={query.error} retry={query.refetch} />
        ) : (
          query.data && (
            <>
              <p>
                {query.data.enabled
                  ? `${query.data.recoveryCodesRemaining} unused recovery codes remain.`
                  : 'Set up an authenticator app, verify its code, and save the one-time recovery codes.'}
              </p>
              <button
                className="button secondary"
                disabled={!query.data}
                onClick={() => setMode(query.data?.enabled ? 'disable' : 'enrol')}
              >
                {query.data?.enabled ? 'Disable authenticator' : 'Set up authenticator'}
              </button>
            </>
          )
        )}
        {secret && (
          <Notice>
            Add this key manually in your authenticator app (time based, 6 digits, 30 seconds):{' '}
            <code>{secret}</code>. Setup expires after 10 minutes.{' '}
            <button className="text-button" onClick={() => setMode('confirm')}>
              Verify authenticator code
            </button>
          </Notice>
        )}
        {!!codes.length && (
          <Notice>
            Save these recovery codes securely now. Each works once and will not be shown again.
            <pre>{codes.join('\n')}</pre>
            <button className="text-button" onClick={() => setCodes([])}>
              I have saved these codes
            </button>
          </Notice>
        )}
      </div>
      {mode && (
        <FormDialog
          title={
            mode === 'enrol'
              ? 'Set up authenticator'
              : mode === 'confirm'
                ? 'Verify authenticator'
                : 'Disable authenticator'
          }
          fields={[
            {
              name: 'password',
              label: 'Current password',
              type: 'password',
              required: true,
              wide: true,
            },
            ...(mode === 'enrol'
              ? []
              : [
                  {
                    name: 'code',
                    label:
                      mode === 'confirm'
                        ? 'Current authenticator code'
                        : 'Authenticator or unused recovery code',
                    required: true,
                    wide: true,
                  },
                ]),
          ]}
          onClose={() => setMode(null)}
          onSuccess={() => {
            if (mode === 'enrol') setMode('confirm');
          }}
          onSubmit={async (v) => {
            if (mode === 'enrol') {
              const { data } = await api.post<{ secret: string }>('/auth/mfa/enrol', v);
              setSecret(data.secret);
            } else if (mode === 'confirm') {
              const { data } = await api.post<{ recoveryCodes: string[] }>('/auth/mfa/confirm', v);
              setSecret('');
              setCodes(data.recoveryCodes);
              await saved('Authenticator enabled. Save your recovery codes now.');
            } else {
              await api.post('/auth/mfa/disable', v);
              setSecret('');
              setCodes([]);
              await saved('Authenticator disabled.');
            }
          }}
        />
      )}
    </Panel>
  );
}
