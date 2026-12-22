import { lazy, Suspense, useState } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import { useApi, useCan } from '../../hooks/useApi';
import { useAction, saved } from '../../hooks/useAction';
import { api, logout } from '../../services/apiClient';
import { useSession } from '../../store/session';
import {
  PageTitle,
  Panel,
  Loading,
  ErrorState,
  Badge,
  Notice,
  Empty,
} from '../../components/common/UI';
import { initials } from '../../utils/format';
import { Icon, type IconName } from '../../components/common/Icon';
import { FormDialog } from '../../components/forms/FormDialog';
import type { Settings as WorkspaceSettings, User } from '../../types';
import type { AnalysisStatus } from '../documents/AnalysisJobs';

const RateCards = lazy(() => import('./RateCards'));
const Templates = lazy(() => import('./Templates'));
const Mfa = lazy(() => import('./Mfa'));
const BenchmarkPolicies = lazy(() =>
  import('../pricing/Recommendations').then((m) => ({ default: m.BenchmarkPolicies })),
);
interface DeliveryStatus {
  configured: boolean;
  provider: string;
  maxAttachmentMb: number;
  note: string;
}
interface Session {
  id: string;
  createdAt: string;
  expiresAt: string;
}
const timestamp = (value: string) =>
  new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

function Profile() {
  const user = useSession((s) => s.user)!;
  const settings = useApi<WorkspaceSettings>('/settings');
  const [editing, setEditing] = useState(false);
  return (
    <>
      <div className="settings-profile-grid">
        <Panel
          title="Personal details"
          subtitle="Your account details appear in project reviews and the audit trail."
          action={
            <button className="button secondary" onClick={() => setEditing(true)}>
              <Icon name="edit" size={17} />
              Edit profile
            </button>
          }
        >
          <dl className="settings-detail-list">
            <div>
              <dt>Full name</dt>
              <dd>{user.name}</dd>
            </div>
            <div>
              <dt>Email address</dt>
              <dd>{user.email}</dd>
            </div>
            <div>
              <dt>Assigned roles</dt>
              <dd>{user.roles.join(', ')}</dd>
            </div>
          </dl>
        </Panel>
        <Panel title="Your workspace" subtitle="Business details supplied by your workspace.">
          {settings.isPending ? (
            <Loading />
          ) : settings.error ? (
            <ErrorState error={settings.error} retry={settings.refetch} />
          ) : (
            settings.data && (
              <dl className="settings-detail-list">
                <div>
                  <dt>Company</dt>
                  <dd>{settings.data.company}</dd>
                </div>
                <div>
                  <dt>Default currency</dt>
                  <dd>{settings.data.currency}</dd>
                </div>
                <div>
                  <dt>Review process</dt>
                  <dd>
                    {settings.data.manualReview ? 'Human review required' : 'Human review optional'}
                  </dd>
                </div>
              </dl>
            )
          )}
        </Panel>
      </div>
      {editing && (
        <FormDialog
          title="Edit your profile"
          fields={[{ name: 'name', label: 'Full name', required: true, wide: true }]}
          initial={{ name: user.name }}
          onClose={() => setEditing(false)}
          onSubmit={async (v) => {
            const { data } = await api.put<User>('/auth/profile', v);
            useSession.getState().setUser(data);
            await saved('Profile updated.');
          }}
        />
      )}
    </>
  );
}

function Security() {
  const sessions = useApi<Session[]>('/auth/sessions');
  const [password, setPassword] = useState(false);
  const action = useAction();
  const navigate = useNavigate();
  return (
    <>
      <div className="settings-profile-grid">
        <Panel title="Password" subtitle="Control how you sign in to your account.">
          <div className="padded settings-card-body">
            <p>
              Use at least 12 characters, with uppercase and lowercase letters, a number and a
              symbol.
            </p>
            <p className="muted">Changing your password signs you out of all active sessions.</p>
            <button className="button secondary" onClick={() => setPassword(true)}>
              <Icon name="lock" size={17} />
              Change password
            </button>
          </div>
        </Panel>
        <Mfa />
      </div>
      <Panel
        title="Active sessions"
        subtitle="Manage your active sign-ins. Revoke any you no longer need."
      >
        {sessions.isPending ? (
          <Loading />
        ) : sessions.error ? (
          <ErrorState error={sessions.error} retry={sessions.refetch} />
        ) : !sessions.data?.length ? (
          <Empty
            title="No active sessions listed"
            description="There are no active sessions listed for your account."
            icon="lock"
          />
        ) : (
          sessions.data.map((s) => (
            <div className="session-row" key={s.id}>
              <span className="icon-tile purple">
                <Icon name="lock" />
              </span>
              <span>
                <strong>Signed in {timestamp(s.createdAt)}</strong>
                <small>Expires {timestamp(s.expiresAt)}</small>
              </span>
              <button
                className="text-button"
                aria-label={`Revoke session ${s.id}`}
                disabled={action.isPending}
                onClick={() =>
                  action.mutate(async () => {
                    await api.delete('/auth/sessions/' + s.id);
                    await saved('Session revoked.');
                  })
                }
              >
                Revoke session
              </button>
            </div>
          ))
        )}
      </Panel>
      {password && (
        <FormDialog
          title="Change password"
          description="You will be signed out of all sessions after changing your password."
          fields={[
            {
              name: 'currentPassword',
              label: 'Current password',
              type: 'password',
              required: true,
              wide: true,
            },
            {
              name: 'newPassword',
              label: 'New password',
              type: 'password',
              required: true,
              wide: true,
              hint: '12+ characters, uppercase, lowercase, a number and a symbol.',
            },
          ]}
          onClose={() => setPassword(false)}
          onSubmit={async (v) => {
            await api.post('/auth/change-password', v);
            await logout();
            navigate('/login');
          }}
        />
      )}
    </>
  );
}

function Integrations() {
  const ai = useApi<AnalysisStatus>('/analysis/status');
  const delivery = useApi<DeliveryStatus>('/delivery/status');
  return (
    <div className="settings-profile-grid">
      <Panel
        title="AI document analysis"
        subtitle="Current provider configuration and workspace limits."
        action={
          ai.data &&
          !ai.error && <Badge status={ai.data.configured ? 'Configured' : 'Not configured'} />
        }
      >
        {ai.isPending ? (
          <Loading />
        ) : ai.error ? (
          <ErrorState error={ai.error} retry={ai.refetch} />
        ) : (
          ai.data && (
            <>
              <dl className="settings-detail-list">
                <div>
                  <dt>Provider</dt>
                  <dd>{ai.data.provider}</dd>
                </div>
                <div>
                  <dt>Text model</dt>
                  <dd>{ai.data.model}</dd>
                </div>
                <div>
                  <dt>Drawing model</dt>
                  <dd>{ai.data.visionModel}</dd>
                </div>
                <div>
                  <dt>Daily request limit</dt>
                  <dd>{ai.data.dailyLimit} requests</dd>
                </div>
              </dl>
              {ai.data.note && <p className="settings-service-note">{ai.data.note}</p>}
            </>
          )
        )}
      </Panel>
      <Panel
        title="Email delivery"
        subtitle="Check the current connection and sending mode."
        action={
          delivery.data &&
          !delivery.error && (
            <Badge status={delivery.data.configured ? 'Configured' : 'Preview only'} />
          )
        }
      >
        {delivery.isPending ? (
          <Loading />
        ) : delivery.error ? (
          <ErrorState error={delivery.error} retry={delivery.refetch} />
        ) : (
          delivery.data && (
            <>
              <dl className="settings-detail-list">
                <div>
                  <dt>Provider</dt>
                  <dd>{delivery.data.provider}</dd>
                </div>
                <div>
                  <dt>Sending mode</dt>
                  <dd>
                    {delivery.data.configured ? 'Connected email delivery' : 'Preview export'}
                  </dd>
                </div>
                <div>
                  <dt>Attachment limit</dt>
                  <dd>{delivery.data.maxAttachmentMb} MB</dd>
                </div>
              </dl>
              {delivery.data.note && <p className="settings-service-note">{delivery.data.note}</p>}
            </>
          )
        )}
      </Panel>
    </div>
  );
}

function Workspace() {
  const settings = useApi<WorkspaceSettings>('/settings');
  return (
    <Panel
      title="Workspace details"
      subtitle="Business details and operating rules for this workspace."
    >
      {settings.isPending ? (
        <Loading />
      ) : settings.error ? (
        <ErrorState error={settings.error} retry={settings.refetch} />
      ) : (
        settings.data && (
          <>
            <dl className="settings-detail-list settings-detail-columns">
              <div>
                <dt>Company</dt>
                <dd>{settings.data.company}</dd>
              </div>
              <div>
                <dt>Default currency</dt>
                <dd>{settings.data.currency}</dd>
              </div>
              <div>
                <dt>Maximum upload</dt>
                <dd>{settings.data.maxUploadMb} MB</dd>
              </div>
              <div>
                <dt>Environment</dt>
                <dd>{settings.data.environment}</dd>
              </div>
              <div>
                <dt>Human review</dt>
                <dd>{settings.data.manualReview ? 'Required' : 'Optional'}</dd>
              </div>
              <div>
                <dt>File scanning</dt>
                <dd>{settings.data.scanningConfigured ? 'Configured' : 'Not configured'}</dd>
              </div>
            </dl>
            {settings.data.demoData && (
              <div className="padded">
                <Notice tone="warning">
                  Development sample seeding is enabled for this workspace. Displayed records come
                  from your database.
                </Notice>
              </div>
            )}
            <div className="settings-workspace-links">
              <Link className="button secondary" to="?tab=templates">
                <Icon name="quotes" size={17} />
                Quotation templates
              </Link>
              <Link className="button secondary" to="?tab=integrations">
                <Icon name="sparkle" size={17} />
                Connection status
              </Link>
              <Link className="button secondary" to="/users">
                <Icon name="users" size={17} />
                Team & access
              </Link>
            </div>
          </>
        )
      )}
    </Panel>
  );
}

export default function Settings() {
  const [params, setParams] = useSearchParams();
  const user = useSession((s) => s.user)!;
  const canManage = useCan('users.manage');
  const canRates = useCan('rates.manage');
  const canEstimate = useCan('projects.edit');
  const tabs: { id: string; name: string; icon: IconName; description: string }[] = [
    {
      id: 'profile',
      name: 'Profile',
      icon: 'user',
      description: 'Your name, contact details and workspace access.',
    },
    {
      id: 'security',
      name: 'Security',
      icon: 'lock',
      description: 'Manage your password, authenticator and active sessions.',
    },
    ...(canRates || canEstimate
      ? [
          {
            id: 'rates',
            name: 'Rate cards',
            icon: 'pricing' as const,
            description: 'Hourly rates and commercial rules used for estimates.',
          },
          {
            id: 'policies',
            name: 'Pricing rules',
            icon: 'history' as const,
            description: 'Approved business indices for comparing historical fees.',
          },
        ]
      : []),
    ...(canManage
      ? [
          {
            id: 'workspace',
            name: 'Workspace',
            icon: 'building' as const,
            description: 'Business details and workspace configuration.',
          },
          {
            id: 'templates',
            name: 'Quotation templates',
            icon: 'quotes' as const,
            description:
              'Review and approve business identity, quotation terms and email starters.',
          },
          {
            id: 'integrations',
            name: 'Integrations',
            icon: 'sparkle' as const,
            description: 'Check AI and email connections using their current service status.',
          },
        ]
      : []),
  ];
  const active = tabs.find((t) => t.id === params.get('tab')) || tabs[0];
  const choose = (id: string) =>
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      next.set('tab', id);
      return next;
    });
  return (
    <>
      <PageTitle
        eyebrow={canManage ? 'WORKSPACE & ACCOUNT' : 'YOUR ACCOUNT'}
        title={canManage ? 'Settings' : 'My account'}
        description="Choose a tab to manage your account or workspace."
      />
      <section className="settings-account-summary" aria-label="Account summary">
        <span className="avatar settings-account-avatar">{initials(user.name)}</span>
        <div>
          <h2>{user.name}</h2>
          <p>{user.email}</p>
        </div>
        <div className="settings-role-list">
          {user.roles.map((role) => (
            <Badge key={role} status={role} />
          ))}
        </div>
      </section>
      <div className="settings-tab-shell">
        <Tabs
          className="settings-tabs"
          value={active.id}
          onChange={(_, value: string) => choose(value)}
          variant="scrollable"
          scrollButtons="auto"
          allowScrollButtonsMobile
          aria-label="Settings sections"
        >
          {tabs.map((t) => (
            <Tab
              key={t.id}
              value={t.id}
              id={`settings-tab-${t.id}`}
              aria-controls={`settings-panel-${t.id}`}
              label={t.name}
              icon={<Icon name={t.icon} size={18} />}
              iconPosition="start"
            />
          ))}
        </Tabs>
        <div className="settings-tab-intro">
          <h2>{active.name}</h2>
          <p>{active.description}</p>
        </div>
      </div>
      <section
        className="settings-tab-panel"
        id={`settings-panel-${active.id}`}
        role="tabpanel"
        aria-labelledby={`settings-tab-${active.id}`}
        key={active.id}
      >
        <Suspense fallback={<Loading />}>
          {active.id === 'profile' ? (
            <Profile />
          ) : active.id === 'security' ? (
            <Security />
          ) : active.id === 'rates' ? (
            <RateCards />
          ) : active.id === 'policies' ? (
            <BenchmarkPolicies />
          ) : active.id === 'templates' ? (
            <Templates />
          ) : active.id === 'integrations' ? (
            <Integrations />
          ) : (
            <Workspace />
          )}
        </Suspense>
      </section>
    </>
  );
}
