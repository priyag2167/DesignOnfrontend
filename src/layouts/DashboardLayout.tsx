import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate, Link } from 'react-router-dom';
import Drawer from '@mui/material/Drawer';
import { Icon, Logo } from '../components/common/Icon';
import { workspaceNavigation } from './navigation';
import { initials } from '../utils/format';
import { useSession, useUi } from '../store/session';
import { useApi, useCan } from '../hooks/useApi';
import { logout, errorMessage } from '../services/apiClient';
import type { Dashboard, Settings } from '../types';

export default function DashboardLayout() {
  const user = useSession((s) => s.user)!;
  const navigation = workspaceNavigation(user.permissions);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const navigate = useNavigate();
  const location = useLocation();
  const canEdit = useCan('projects.edit');
  const { data } = useApi<Dashboard>('/dashboard');
  const settings = useApi<Settings>('/settings');
  const current = navigation.find((n) =>
    n.path === '/' ? location.pathname === '/' : location.pathname.startsWith(n.path),
  );
  const groups = ['WORKSPACE', 'REFERENCE', 'ACCOUNT'];
  const tools = navigation.filter((n) => n.group === 'TOOLS');
  const toolActive = tools.some((n) => location.pathname.startsWith(n.path));
  const navLink = (n: (typeof navigation)[number]) => (
    <NavLink
      key={n.path}
      end={n.path === '/'}
      to={n.path}
      onClick={() => setOpen(false)}
      className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
    >
      <Icon name={n.icon} size={19} />
      <span>{n.label}</span>
      {n.path === '/approvals' && !!data?.pendingApprovals && (
        <b className="nav-count">{data.pendingApprovals}</b>
      )}
    </NavLink>
  );
  const sidebar = (
    <>
      <Link to="/" className="brand-link" aria-label="Design On home">
        <Logo />
      </Link>
      <div className="workspace-switch">
        <span className="workspace-avatar">D</span>
        <div>
          <strong>{user.roles.join(' · ')}</strong>
          <small>
            {canEdit
              ? 'Create & prepare quotations'
              : user.permissions.includes('quotation.approve')
                ? 'Review & approve quotations'
                : 'View your assigned projects'}
          </small>
        </div>
      </div>
      <nav aria-label="Main navigation">
        {groups.map((group) => {
          const items = navigation.filter((n) => n.group === group);
          if (!items.length) return null;
          return (
            <div className="nav-group" key={group}>
              {group !== 'ACCOUNT' && (
                <span className="nav-label">
                  {group === 'WORKSPACE' ? 'YOUR WORKSPACE' : 'CUSTOMERS & REFERENCE'}
                </span>
              )}
              {items.map(navLink)}
            </div>
          );
        })}
        {tools.length > 0 && (
          <details
            className="nav-tools"
            key={toolActive ? 'active' : 'inactive'}
            open={toolActive || undefined}
          >
            <summary>
              <Icon name="settings" size={17} />
              More tools
              <Icon name="down" size={14} />
            </summary>
            {tools.map(navLink)}
          </details>
        )}
      </nav>
      <div className="sidebar-note">
        <span className="live-dot" />
        <div>
          <strong>Everything starts with a project.</strong>
          <p>Open Projects for emails, files, project details, scope and fees.</p>
        </div>
      </div>
      <button className="sidebar-profile" onClick={() => navigate('/settings')}>
        <span className="avatar">{initials(user.name)}</span>
        <span>
          <strong>{user.name}</strong>
          <small>{user.roles[0]}</small>
        </span>
        <Icon name="settings" size={17} />
      </button>
    </>
  );
  return (
    <div className="app-shell">
      <aside className="sidebar desktop-sidebar">{sidebar}</aside>
      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        slotProps={{ paper: { className: 'sidebar mobile-sidebar' } }}
      >
        {sidebar}
      </Drawer>
      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumb">
            <button
              className="icon-button mobile-menu"
              aria-label="Open navigation"
              onClick={() => setOpen(true)}
            >
              <Icon name="menu" />
            </button>
            <span>Workspace</span>
            <Icon name="chevron" size={13} />
            <strong>{current?.label || 'Project workspace'}</strong>
          </div>
          <form
            className="global-search"
            onSubmit={(e) => {
              e.preventDefault();
              navigate('/projects?q=' + encodeURIComponent(search));
            }}
          >
            <Icon name="search" size={17} />
            <input
              aria-label="Search projects"
              placeholder="Search your workspace…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <kbd>↵</kbd>
          </form>
          <div className="header-actions">
            <Link
              className="icon-button notification"
              aria-label="View review queue"
              to={
                user.permissions.includes('quotation.approve')
                  ? '/approvals'
                  : '/projects?status=Needs+review'
              }
            >
              <Icon name="bell" />
              {!!data?.pendingReviews && <i />}
            </Link>
            <span className="header-divider" />
            <button
              className="avatar header-avatar"
              aria-label="Account settings"
              onClick={() => navigate('/settings')}
            >
              {initials(user.name)}
            </button>
            <button
              className="icon-button logout-button"
              title="Sign out"
              aria-label="Sign out"
              onClick={async () => {
                try {
                  await logout();
                  navigate('/login');
                } catch (e) {
                  useUi.getState().notify(errorMessage(e));
                }
              }}
            >
              <Icon name="logout" size={18} />
            </button>
          </div>
        </header>
        <main id="main-content" className="page-content">
          <Outlet />
        </main>
        <footer className="app-footer">
          <span>
            © {new Date().getFullYear()} Design On <span className="footer-dot">·</span>{' '}
            Thoughtfully designed. Carefully reviewed.
          </span>
          <span>
            {settings.isPending
              ? 'Loading workspace status…'
              : settings.error
                ? 'Workspace status unavailable'
                : settings.data
                  ? settings.data.manualReview
                    ? 'Human review required'
                    : 'Human review optional'
                  : 'Workspace status unavailable'}{' '}
            {canEdit && (
              <Link
                to={
                  user.permissions.includes('users.manage')
                    ? '/settings?tab=workspace'
                    : '/settings'
                }
              >
                {user.permissions.includes('users.manage')
                  ? 'Workspace settings'
                  : 'Account settings'}{' '}
                <Icon name="arrow" size={13} />
              </Link>
            )}
          </span>
        </footer>
      </div>
    </div>
  );
}
