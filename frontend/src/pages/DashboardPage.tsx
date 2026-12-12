import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FolderKanban,
  ListTodo,
  UserCheck,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { workspacesApi } from '@/api/workspaces';
import { useAuthStore } from '@/store/authStore';
import { useRealtimeStore } from '@/store/realtimeStore';
import { Avatar } from '@/components/ui/Avatar';
import { Badge, Card } from '@/components/ui/Card';
import { EmptyState, Skeleton } from '@/components/ui/Feedback';
import {
  formatDate,
  formatRelativeTime,
  PROJECT_STATUS_META,
  TASK_PRIORITY_META,
  TASK_STATUS_META,
} from '@/utils/format';

const STATUS_COLORS = ['#64748b', '#3b82f6', '#f59e0b', '#10b981'];
const PRIORITY_COLORS = ['#94a3b8', '#0ea5e9', '#f97316', '#ef4444'];

export function DashboardPage() {
  const activeWorkspaceId = useAuthStore((s) => s.activeWorkspaceId);
  const presenceByUserId = useRealtimeStore((s) => s.presenceByUserId);

  const { data, isLoading } = useQuery({
    queryKey: ['dashboard', activeWorkspaceId],
    queryFn: () => workspacesApi.dashboard(activeWorkspaceId!),
    enabled: Boolean(activeWorkspaceId),
  });

  if (isLoading || !data) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <Skeleton className="h-72" />
          <Skeleton className="h-72" />
        </div>
      </div>
    );
  }

  const statusChartData = [
    { name: 'To Do', value: data.tasksByStatus.TODO || 0 },
    { name: 'In Progress', value: data.tasksByStatus.IN_PROGRESS || 0 },
    { name: 'In Review', value: data.tasksByStatus.IN_REVIEW || 0 },
    { name: 'Done', value: data.tasksByStatus.DONE || 0 },
  ];

  const priorityChartData = [
    { name: 'Low', count: data.tasksByPriority.LOW || 0 },
    { name: 'Medium', count: data.tasksByPriority.MEDIUM || 0 },
    { name: 'High', count: data.tasksByPriority.HIGH || 0 },
    { name: 'Urgent', count: data.tasksByPriority.URGENT || 0 },
  ];

  const completionPct =
    data.totalTasks > 0 ? Math.round((data.completedTasks / data.totalTasks) * 100) : 0;

  const stats = [
    {
      label: 'Active / Total Projects',
      value: `${data.activeProjects} / ${data.totalProjects}`,
      icon: FolderKanban,
      color: 'text-brand-600 bg-brand-50 dark:bg-brand-950/60 dark:text-brand-400',
    },
    {
      label: 'Completed Tasks',
      value: `${data.completedTasks} (${completionPct}%)`,
      icon: CheckCircle2,
      color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-400',
    },
    {
      label: 'Pending / Overdue',
      value: `${data.pendingTasks} / ${data.overdueTasks}`,
      icon: data.overdueTasks > 0 ? AlertTriangle : ListTodo,
      color:
        data.overdueTasks > 0
          ? 'text-rose-600 bg-rose-50 dark:bg-rose-950/60 dark:text-rose-400'
          : 'text-sky-600 bg-sky-50 dark:bg-sky-950/60 dark:text-sky-400',
    },
    {
      label: 'Assigned to Me',
      value: String(data.myAssignedTasks),
      icon: UserCheck,
      color: 'text-violet-600 bg-violet-50 dark:bg-violet-950/60 dark:text-violet-400',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Real-time overview of projects, tasks, deadlines, and team activity
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            to="/projects"
            className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800"
          >
            View Projects
          </Link>
          <Link
            to="/tasks"
            className="rounded-lg bg-brand-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-brand-700"
          >
            Open Kanban Board
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map(({ label, value, icon: Icon, color }) => (
          <Card key={label} className="p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
              <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${color}`}>
                <Icon className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-3 text-2xl font-bold tracking-tight">{value}</p>
          </Card>
        ))}
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="text-sm font-semibold">Task Distribution by Status</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Live breakdown across Kanban workflow stages ({data.totalTasks} total)
          </p>
          <div className="mt-4 h-64">
            {data.totalTasks === 0 ? (
              <EmptyState title="No tasks yet" description="Create tasks in a project to visualize workflow status." />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusChartData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={86}
                    paddingAngle={4}
                  >
                    {statusChartData.map((_, idx) => (
                      <Cell key={idx} fill={STATUS_COLORS[idx % STATUS_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
          <div className="mt-2 flex flex-wrap justify-center gap-4 text-xs">
            {statusChartData.map((entry, idx) => (
              <div key={entry.name} className="flex items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: STATUS_COLORS[idx] }}
                />
                <span className="text-slate-600 dark:text-slate-300">
                  {entry.name}: <strong>{entry.value}</strong>
                </span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-semibold">Tasks by Priority</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Urgency distribution across the workspace
          </p>
          <div className="mt-4 h-64">
            {data.totalTasks === 0 ? (
              <EmptyState title="No tasks yet" description="Tasks will appear here once created." />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={priorityChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="count" radius={[8, 8, 0, 0]}>
                    {priorityChartData.map((_, idx) => (
                      <Cell key={idx} fill={PRIORITY_COLORS[idx % PRIORITY_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>
      </div>

      {/* Project Progress & Upcoming Deadlines */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Project Progress</h2>
            <Link to="/projects" className="text-xs font-medium text-brand-600 hover:underline dark:text-brand-400">
              All projects
            </Link>
          </div>
          {data.projectProgress.length === 0 ? (
            <EmptyState title="No active projects" description="Create a project to track milestones." />
          ) : (
            <div className="space-y-4">
              {data.projectProgress.map((p) => {
                const pct = p.totalTasks > 0 ? Math.round((p.completedTasks / p.totalTasks) * 100) : 0;
                return (
                  <Link
                    key={p.id}
                    to={`/projects/${p.id}`}
                    className="block rounded-xl border border-slate-100 p-3 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{p.name}</p>
                        <p className="text-xs text-slate-400">
                          {p.completedTasks} of {p.totalTasks} tasks completed
                        </p>
                      </div>
                      <Badge className={PROJECT_STATUS_META[p.status].badgeClass}>
                        {PROJECT_STATUS_META[p.status].label}
                      </Badge>
                    </div>
                    <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-brand-600 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </Card>

        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Upcoming Deadlines</h2>
            <Clock className="h-4 w-4 text-slate-400" />
          </div>
          {data.upcomingDeadlines.length === 0 ? (
            <EmptyState title="No upcoming deadlines" description="Tasks with due dates will appear here." />
          ) : (
            <div className="space-y-2.5">
              {data.upcomingDeadlines.map((t) => (
                <Link
                  key={t.id}
                  to={`/tasks/${t.id}`}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 p-3 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{t.title}</p>
                    <p className="text-xs text-slate-400">
                      {t.projectName} • Due {formatDate(t.dueDate)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Badge className={TASK_PRIORITY_META[t.priority].badgeClass}>
                      {TASK_PRIORITY_META[t.priority].label}
                    </Badge>
                    <Badge className={TASK_STATUS_META[t.status].badgeClass}>
                      {TASK_STATUS_META[t.status].label}
                    </Badge>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Recent Activity & Team Overview */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="mb-4 text-sm font-semibold">Recent Activity</h2>
          {data.recentActivity.length === 0 ? (
            <EmptyState title="No activity yet" description="Workspace updates will stream here." />
          ) : (
            <div className="space-y-3">
              {data.recentActivity.slice(0, 8).map((item) => (
                <div key={item.id} className="flex items-start gap-3 text-xs">
                  <Avatar name={item.actorName} src={item.actorAvatarUrl} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="text-slate-700 dark:text-slate-200">
                      <span className="font-semibold">{item.actorName}</span>{' '}
                      <span className="text-slate-500 dark:text-slate-400">
                        {item.details || item.action}
                      </span>
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {formatRelativeTime(item.createdAt)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Team Overview</h2>
            <Link to="/members" className="text-xs font-medium text-brand-600 hover:underline dark:text-brand-400">
              Manage members
            </Link>
          </div>
          <div className="space-y-2.5">
            {data.teamOverview.map((m) => {
              const livePresence = presenceByUserId[m.userId] || m.presence;
              return (
                <div
                  key={m.id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 p-2.5 dark:border-slate-800"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Avatar name={m.fullName} src={m.avatarUrl} size="sm" presence={livePresence} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{m.fullName}</p>
                      <p className="truncate text-xs text-slate-400">{m.jobTitle || m.email}</p>
                    </div>
                  </div>
                  <Badge className="bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    {m.role}
                  </Badge>
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    </div>
  );
}
