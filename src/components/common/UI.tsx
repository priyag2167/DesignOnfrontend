import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import Skeleton from '@mui/material/Skeleton';
import Alert from '@mui/material/Alert';
import { Icon, type IconName } from './Icon';
import { errorMessage } from '../../services/apiClient';

export function PageTitle({
  eyebrow,
  title,
  description,
  actions,
  className = '',
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`page-title ${className}`}>
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      <div className="page-actions">{actions}</div>
    </div>
  );
}
export function Badge({ status }: { status: string }) {
  const tone = /Approved|Confirmed|Accepted|Completed|Ready for review|Included/.test(status)
    ? 'green'
    : /Rejected|Conflicting|Failed/.test(status)
      ? 'red'
      : /review|approval|Inferred|Provisional/.test(status)
        ? 'amber'
        : /Draft|Unknown|Superseded|Excluded/.test(status)
          ? 'gray'
          : 'purple';
  return (
    <span className={`badge ${tone}`}>
      <span />
      {status}
    </span>
  );
}
export function Empty({
  title = 'Nothing here yet',
  description = 'Create your first record to get started.',
  icon = 'projects',
  action,
}: {
  title?: string;
  description?: string;
  icon?: IconName;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <span className="empty-icon">
        <Icon name={icon} size={28} />
      </span>
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}
export function Loading() {
  return (
    <div className="loading" aria-label="Loading content" role="status">
      <Skeleton width="35%" height={40} />
      <div className="stats-grid">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} variant="rounded" height={110} />
        ))}
      </div>
      <Skeleton variant="rounded" height={300} />
    </div>
  );
}
export function ErrorState({ error, retry }: { error: unknown; retry?: () => void }) {
  return (
    <Alert severity="error" action={retry ? <button onClick={retry}>Try again</button> : undefined}>
      {errorMessage(error)}
    </Alert>
  );
}
export function Panel({
  title,
  subtitle,
  action,
  children,
  className = '',
}: {
  title?: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`panel ${className}`}>
      {title && (
        <div className="panel-heading">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
export function Notice({
  children,
  tone = 'info',
}: {
  children: ReactNode;
  tone?: 'info' | 'warning' | 'success';
}) {
  return (
    <div className={`notice ${tone}`}>
      <Icon name={tone === 'success' ? 'check' : 'info'} size={18} />
      <span>{children}</span>
    </div>
  );
}
export function Stat({
  label,
  value,
  icon,
  detail,
  color = 'purple',
}: {
  label: string;
  value: number | string;
  icon: IconName;
  detail: string;
  color?: string;
}) {
  return (
    <div className="stat-card">
      <div className="stat-top">
        <span>{label}</span>
        <span className={`icon-tile ${color}`}>
          <Icon name={icon} />
        </span>
      </div>
      <strong>{value}</strong>
      <small>{detail}</small>
    </div>
  );
}
export function LinkButton({
  to,
  children,
  secondary = false,
}: {
  to: string;
  children: ReactNode;
  secondary?: boolean;
}) {
  return (
    <Link className={`button ${secondary ? 'secondary' : ''}`} to={to}>
      {children}
    </Link>
  );
}
