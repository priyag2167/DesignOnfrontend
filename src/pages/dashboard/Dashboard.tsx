import { Link } from 'react-router-dom';
import { useApi, useCan } from '../../hooks/useApi';
import { useSession } from '../../store/session';
import { Icon, type IconName } from '../../components/common/Icon';
import {
  PageTitle,
  Stat,
  Panel,
  Badge,
  Loading,
  ErrorState,
  Empty,
} from '../../components/common/UI';
import { date } from '../../utils/format';
import type { Dashboard as DashboardData } from '../../types';

export default function Dashboard() {
  const { data, isPending, error, refetch } = useApi<DashboardData>('/dashboard');
  const user = useSession((s) => s.user)!;
  const edit = useCan('projects.edit');
  if (isPending) return <Loading />;
  if (error) return <ErrorState error={error} retry={refetch} />;
  if (!data) return null;
  const actions: {
    icon: IconName;
    title: string;
    description: string;
    to: string;
    color: string;
  }[] = [
    {
      icon: 'rfq',
      title: 'Start an enquiry',
      description: 'Create a project & RFQ',
      to: '/projects?new=1',
      color: 'purple',
    },
    {
      icon: 'upload',
      title: 'Review documents',
      description: 'Keep every source in view',
      to: '/documents',
      color: 'blue',
    },
    {
      icon: 'pricing',
      title: 'Build an estimate',
      description: 'Revit & AutoCAD, side by side',
      to: '/pricing',
      color: 'pink',
    },
    {
      icon: 'quotes',
      title: 'View quotations',
      description: 'Review your latest revisions',
      to: '/quotations',
      color: 'amber',
    },
  ];
  return (
    <>
      <PageTitle
        eyebrow="YOUR WORKSPACE, AT A GLANCE"
        title={`Welcome back, ${user.name.split(' ')[0]}.`}
        description="A little clarity for your next great project."
        actions={
          <>
            <span className="date-pill">
              <Icon name="calendar" size={16} />
              {date(new Date().toISOString())}
            </span>
            {edit && (
              <Link className="button" to="/projects?new=1">
                <Icon name="plus" size={17} />
                New project
              </Link>
            )}
          </>
        }
      />
      <div className="stats-grid">
        <Stat
          label="Projects"
          value={data.totalProjects}
          icon="projects"
          detail="Projects in your workspace"
        />
        <Stat
          label="RFQs received"
          value={data.newRfqs}
          icon="rfq"
          detail="Registered project enquiries"
          color="blue"
        />
        <Stat
          label="Awaiting review"
          value={data.pendingReviews}
          icon="clock"
          detail="Your expertise is the next step"
          color="amber"
        />
        <Stat
          label="Quotations prepared"
          value={data.quotations}
          icon="quotes"
          detail={`${data.pendingApprovals} awaiting approval`}
          color="pink"
        />
      </div>
      <div className="dashboard-main">
        <div className="dashboard-primary">
          <div className="workspace-hero">
            <div>
              <span className="hero-kicker">
                <Icon name="sparkle" size={14} /> YOUR PROCESS. CONNECTED.
              </span>
              <h2>
                From first enquiry
                <br />
                to a confident quotation.
              </h2>
              <p>
                All your project details, sources and estimates.
                <br />
                One considered workflow.
              </p>
              <Link to="/projects" className="hero-link">
                Open your project workspace <Icon name="arrow" size={17} />
              </Link>
            </div>
            <div className="hero-art" aria-hidden="true">
              <div className="art-orbit" />
              <div className="art-sheet sheet-back">
                <Icon name="takeoff" size={65} />
              </div>
              <div className="art-sheet sheet-front">
                <Icon name="quotes" size={36} />
                <i />
                <i />
              </div>
              <span className="art-star star-one">✦</span>
              <span className="art-star star-two">✧</span>
            </div>
          </div>
          <div className="section-caption">
            <h2>Make your next move</h2>
            <span>Every step, in one place</span>
          </div>
          <div className="quick-actions">
            {actions
              .filter((a) => edit || a.icon !== 'rfq')
              .map((a) => (
                <Link to={a.to} key={a.title} className={`quick-action ${a.color}`}>
                  <span className={`icon-tile ${a.color}`}>
                    <Icon name={a.icon} size={21} />
                  </span>
                  <strong>{a.title}</strong>
                  <small>{a.description}</small>
                  <Icon className="quick-arrow" name="arrow" size={18} />
                </Link>
              ))}
          </div>
          <Panel
            title="Recent projects"
            subtitle="A clear view of what’s moving forward."
            action={
              <Link className="text-link" to="/projects">
                View all projects <Icon name="arrow" size={15} />
              </Link>
            }
          >
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Project</th>
                    <th>Status</th>
                    <th>Due date</th>
                    <th aria-label="Open project" />
                  </tr>
                </thead>
                <tbody>
                  {data.recentProjects.map((p, i) => (
                    <tr key={p.id}>
                      <td>
                        <Link className="project-cell" to={`/projects/${p.id}`}>
                          <span className={`project-icon tone-${i % 4}`}>
                            <Icon name="building" />
                          </span>
                          <span>
                            <strong>{p.name}</strong>
                            <small>
                              {p.number} <span>·</span> {p.clientName}
                            </small>
                          </span>
                        </Link>
                      </td>
                      <td>
                        <Badge status={p.status} />
                      </td>
                      <td className="muted nowrap">{date(p.dueDate)}</td>
                      <td>
                        <Link
                          className="icon-button"
                          to={`/projects/${p.id}`}
                          aria-label={`Open ${p.name}`}
                        >
                          <Icon name="chevron" size={16} />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!data.recentProjects.length && (
              <Empty
                title="Your next project starts here"
                description="Create a project to bring its RFQs, documents and quotation together."
              />
            )}
          </Panel>
        </div>
        <aside className="dashboard-secondary">
          <Panel title="Keep things moving" subtitle="A considered next step.">
            <div className="review-summary">
              <span className="review-number">{data.pendingReviews}</span>
              <div>
                <strong>projects need a review</strong>
                <p>A human eye makes the difference.</p>
              </div>
            </div>
            <div className="review-steps">
              <Link to="/documents">
                <span className="step-icon">
                  <Icon name="documents" size={17} />
                </span>
                <span>
                  <strong>Review your source documents</strong>
                  <small>{data.documents} documents registered</small>
                </span>
                <Icon name="chevron" size={14} />
              </Link>
              <Link to="/scope">
                <span className="step-icon">
                  <Icon name="scope" size={17} />
                </span>
                <span>
                  <strong>Confirm scope & assumptions</strong>
                  <small>Turn details into clear deliverables</small>
                </span>
                <Icon name="chevron" size={14} />
              </Link>
              <Link to="/quotations">
                <span className="step-icon">
                  <Icon name="approvals" size={17} />
                </span>
                <span>
                  <strong>Prepare for approval</strong>
                  <small>{data.pendingApprovals} quotations in the queue</small>
                </span>
                <Icon name="chevron" size={14} />
              </Link>
            </div>
            <div className="human-note">
              <Icon name="approvals" size={21} />
              <p>
                <strong>Your judgement stays central.</strong> Every extracted fact and quantity is
                yours to review.
              </p>
            </div>
          </Panel>
          <Panel
            title="Recent activity"
            action={
              <button
                className="text-button"
                onClick={() => void refetch()}
                aria-label="Refresh dashboard"
              >
                <Icon name="history" size={15} />
                Refresh
              </button>
            }
          >
            {data.activity.length ? (
              <div className="activity-list">
                {data.activity.map((a, i) => (
                  <div className="activity-item" key={a.id}>
                    <span className={`activity-dot tone-${i % 4}`}>
                      <Icon
                        name={
                          a.entityType === 'Quotation'
                            ? 'quotes'
                            : a.entityType === 'Document'
                              ? 'documents'
                              : 'projects'
                        }
                        size={14}
                      />
                    </span>
                    <div>
                      <strong>{a.action}</strong>
                      <p>{a.detail}</p>
                      <small>{date(a.createdAt)}</small>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <Empty
                title="A fresh start"
                description="Your project activity will appear here."
                icon="history"
              />
            )}
            {user.permissions.includes('audit.read') && (
              <Link className="activity-footer" to="/audit">
                Explore audit trail <Icon name="arrow" size={15} />
              </Link>
            )}
          </Panel>
        </aside>
      </div>
    </>
  );
}
