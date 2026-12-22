import type { IconName } from '../components/common/Icon';

interface Destination {
  label: string;
  path: string;
  icon: IconName;
  group: 'WORKSPACE' | 'REFERENCE' | 'TOOLS' | 'ACCOUNT';
  anyOf: string[];
}

// Permissions also support custom roles; role names are never used as access rules.
const destinations: Destination[] = [
  { label: 'Home', path: '/', icon: 'dashboard', group: 'WORKSPACE', anyOf: ['projects.read'] },
  {
    label: 'Projects',
    path: '/projects',
    icon: 'projects',
    group: 'WORKSPACE',
    anyOf: ['projects.read'],
  },
  {
    label: 'Quotations',
    path: '/quotations',
    icon: 'quotes',
    group: 'WORKSPACE',
    anyOf: ['projects.read'],
  },
  {
    label: 'Approvals',
    path: '/approvals',
    icon: 'approvals',
    group: 'WORKSPACE',
    anyOf: ['quotation.approve'],
  },
  {
    label: 'Customers',
    path: '/clients',
    icon: 'users',
    group: 'REFERENCE',
    anyOf: ['projects.edit', 'users.manage'],
  },
  {
    label: 'Past quotations',
    path: '/historical-quotes',
    icon: 'history',
    group: 'REFERENCE',
    anyOf: ['projects.edit', 'rates.manage'],
  },
  { label: 'Email history', path: '/emails', icon: 'email', group: 'TOOLS', anyOf: ['email.send'] },
  {
    label: 'Team & access',
    path: '/users',
    icon: 'users',
    group: 'TOOLS',
    anyOf: ['users.manage'],
  },
  { label: 'Activity log', path: '/audit', icon: 'audit', group: 'TOOLS', anyOf: ['audit.read'] },
  {
    label: 'My account',
    path: '/settings',
    icon: 'settings',
    group: 'ACCOUNT',
    anyOf: ['projects.read'],
  },
];

export function workspaceNavigation(permissions: string[]) {
  const grants = new Set(permissions);
  return destinations
    .filter((n) => n.anyOf.some((p) => grants.has(p)))
    .map((n) =>
      n.path === '/settings' && (grants.has('users.manage') || grants.has('rates.manage'))
        ? { ...n, label: 'Account & settings' }
        : n,
    );
}
