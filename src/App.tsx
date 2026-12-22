import { Component, lazy, Suspense, type ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import Snackbar from '@mui/material/Snackbar';
import { refresh } from './services/apiClient';
import { useSession, useUi } from './store/session';
import { Loading, Empty } from './components/common/UI';
import DashboardLayout from './layouts/DashboardLayout';

const Login = lazy(() => import('./pages/auth/Login'));
const Dashboard = lazy(() => import('./pages/dashboard/Dashboard'));
const Projects = lazy(() => import('./pages/projects/Projects'));
const ProjectDetail = lazy(() => import('./pages/projects/ProjectDetail'));
const ProjectModule = lazy(() =>
  import('./pages/projects/ProjectDetail').then((m) => ({ default: m.ProjectModule })),
);
const Clients = lazy(() => import('./pages/projects/Clients'));
const ClientProfile = lazy(() => import('./pages/projects/ClientProfile'));
const Rfqs = lazy(() => import('./pages/rfq/Rfqs'));
const Documents = lazy(() => import('./pages/documents/Documents'));
const History = lazy(() => import('./pages/historical-quotes/History'));
const Quotations = lazy(() => import('./pages/quotations/Quotations'));
const QuoteDetail = lazy(() => import('./pages/quotations/QuoteDetail'));
const Emails = lazy(() => import('./pages/emails/Emails'));
const Users = lazy(() => import('./pages/settings/Users'));
const Settings = lazy(() => import('./pages/settings/Settings'));
const AuditTrail = lazy(() => import('./pages/settings/AuditTrail'));
function Permit({ permission, children }: { permission: string; children: ReactNode }) {
  const allowed = useSession((s) => s.user?.permissions.includes(permission));
  return allowed ? (
    children
  ) : (
    <Empty
      title="Access is restricted"
      description="Your workspace role does not have access to this page."
      icon="lock"
    />
  );
}
class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <div className="fatal-error">
        <Empty
          title="This view could not be loaded"
          description="Reload the workspace to recover. Your saved work is safe."
          icon="info"
          action={
            <button className="button" onClick={() => window.location.reload()}>
              Reload workspace
            </button>
          }
        />
      </div>
    ) : (
      this.props.children
    );
  }
}
export default function App() {
  const session = useQuery({
    queryKey: ['session-bootstrap'],
    queryFn: refresh,
    retry: false,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
  const user = useSession((s) => s.user);
  const notice = useUi((s) => s.notice);
  const notify = useUi((s) => s.notify);
  if (session.isPending && !user)
    return (
      <div className="initial-loading">
        <div className="loader-ring" />
        <p>Opening your workspace…</p>
      </div>
    );
  return (
    <ErrorBoundary>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <Suspense
        fallback={
          <div className="page-content">
            <Loading />
          </div>
        }
      >
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route element={user ? <DashboardLayout /> : <Navigate to="/login" replace />}>
            <Route index element={<Dashboard />} />
            <Route path="projects" element={<Projects />} />
            <Route path="projects/:id" element={<ProjectDetail />} />
            <Route path="clients" element={<Clients />} />
            <Route path="clients/:id" element={<ClientProfile />} />
            <Route path="rfqs" element={<Rfqs />} />
            <Route path="documents" element={<Documents />} />
            <Route path="takeoff" element={<ProjectModule mode="takeoff" />} />
            <Route path="scope" element={<ProjectModule mode="scope" />} />
            <Route path="pricing" element={<ProjectModule mode="pricing" />} />
            <Route path="historical-quotes" element={<History />} />
            <Route path="quotations" element={<Quotations />} />
            <Route path="quotations/:id" element={<QuoteDetail />} />
            <Route
              path="approvals"
              element={
                <Permit permission="quotation.approve">
                  <Quotations approvals />
                </Permit>
              }
            />
            <Route path="emails" element={<Emails />} />
            <Route
              path="users"
              element={
                <Permit permission="users.manage">
                  <Users />
                </Permit>
              }
            />
            <Route
              path="audit"
              element={
                <Permit permission="audit.read">
                  <AuditTrail />
                </Permit>
              }
            />
            <Route path="settings" element={<Settings />} />
            <Route
              path="*"
              element={
                <Empty
                  title="Page not found"
                  description="Choose a workspace section from the navigation."
                />
              }
            />
          </Route>
        </Routes>
      </Suspense>
      <Snackbar
        open={!!notice}
        autoHideDuration={6000}
        message={notice}
        onClose={() => notify('')}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        action={
          <button
            className="snackbar-close"
            onClick={() => notify('')}
            aria-label="Dismiss notification"
          >
            ×
          </button>
        }
      />
    </ErrorBoundary>
  );
}
