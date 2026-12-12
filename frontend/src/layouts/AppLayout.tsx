import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  Building2,
  CheckSquare,
  ChevronDown,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  MessagesSquare,
  Plus,
  Search,
  Settings,
  Ticket,
  Users,
  X,
} from 'lucide-react';
import { authApi } from '@/api/auth';
import { notificationsApi } from '@/api/notifications';
import { workspacesApi } from '@/api/workspaces';
import { getApiErrorMessage } from '@/api/client';
import { useAuthStore } from '@/store/authStore';
import { useRealtimeStore } from '@/store/realtimeStore';
import { toast } from '@/store/toastStore';
import { stompManager, useRealtimeConnection } from '@/hooks/useWebSocket';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { ThemeToggle } from '@/components/ThemeToggle';
import { cn } from '@/utils/format';

export function AppLayout() {
  useRealtimeConnection();

  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, activeWorkspaceId, setActiveWorkspaceId, clearSession } = useAuthStore();
  const connected = useRealtimeStore((s) => s.connected);
  const presenceByUserId = useRealtimeStore((s) => s.presenceByUserId);
  const seedPresences = useRealtimeStore((s) => s.seedPresences);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [createWsOpen, setCreateWsOpen] = useState(false);
  const [joinWsOpen, setJoinWsOpen] = useState(false);
  const [wsName, setWsName] = useState('');
  const [wsDesc, setWsDesc] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  const { data: workspaces = [], isLoading: loadingWorkspaces } = useQuery({
    queryKey: ['workspaces'],
    queryFn: workspacesApi.list,
  });

  useEffect(() => {
    if (!loadingWorkspaces && workspaces.length > 0) {
      const exists = workspaces.some((w) => w.id === activeWorkspaceId);
      if (!activeWorkspaceId || !exists) {
        setActiveWorkspaceId(workspaces[0].id);
      }
    }
  }, [loadingWorkspaces, workspaces, activeWorkspaceId, setActiveWorkspaceId]);

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) || workspaces[0] || null;

  const { data: unreadCount = 0 } = useQuery({
    queryKey: ['notifications-unread'],
    queryFn: notificationsApi.unreadCount,
  });

  const { data: members = [] } = useQuery({
    queryKey: ['workspace-members', activeWorkspace?.id],
    queryFn: () => workspacesApi.members(activeWorkspace!.id),
    enabled: Boolean(activeWorkspace?.id),
  });

  useEffect(() => {
    if (members.length > 0) {
      seedPresences(members.map((m) => ({ userId: m.userId, presence: m.presence })));
    }
  }, [members, seedPresences]);

  const { data: searchResults } = useQuery({
    queryKey: ['workspace-search', activeWorkspace?.id, searchQuery],
    queryFn: () => workspacesApi.search(activeWorkspace!.id, searchQuery),
    enabled: Boolean(activeWorkspace?.id && searchQuery.trim().length >= 2),
  });

  const createWorkspaceMut = useMutation({
    mutationFn: () => workspacesApi.create({ name: wsName, description: wsDesc }),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['workspaces'] });
      setActiveWorkspaceId(created.id);
      setCreateWsOpen(false);
      setWsName('');
      setWsDesc('');
      toast.success('Workspace created', `${created.name} is ready.`);
    },
    onError: (err) => toast.error('Could not create workspace', getApiErrorMessage(err)),
  });

  const joinWorkspaceMut = useMutation({
    mutationFn: () => workspacesApi.acceptInvitation(inviteCode.trim()),
    onSuccess: (joined) => {
      queryClient.invalidateQueries({ queryKey: ['workspaces'] });
      setActiveWorkspaceId(joined.id);
      setJoinWsOpen(false);
      setInviteCode('');
      toast.success('Joined workspace', `Welcome to ${joined.name}`);
    },
    onError: (err) => toast.error('Could not join workspace', getApiErrorMessage(err)),
  });

  const handleLogout = async () => {
    try {
      await authApi.logout();
    } catch {
      // ignore logout error
    }
    stompManager.disconnect();
    clearSession();
    queryClient.clear();
    navigate('/login');
  };

  const navItems = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/workspace', label: 'Workspace', icon: Building2 },
    { to: '/projects', label: 'Projects', icon: FolderKanban },
    { to: '/tasks', label: 'Kanban Tasks', icon: CheckSquare },
    { to: '/chat', label: 'Channels', icon: MessageSquare },
    { to: '/dm', label: 'Direct Messages', icon: MessagesSquare },
    { to: '/notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
    { to: '/members', label: 'Members', icon: Users },
    { to: '/settings/workspace', label: 'Workspace Settings', icon: Settings },
  ];

  const myPresence = (user && presenceByUserId[user.id]) || (connected ? 'ONLINE' : 'OFFLINE');

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Left Sidebar */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform dark:border-slate-800 dark:bg-slate-900 lg:static lg:translate-x-0',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4 dark:border-slate-800">
          <Link to="/dashboard" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-sm font-bold text-white shadow-sm">
              TS
            </div>
            <span className="text-base font-bold tracking-tight">TeamSync</span>
          </Link>
          <button
            type="button"
            className="rounded-lg p-1 text-slate-500 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Workspace Switcher */}
        <div className="relative border-b border-slate-200 p-3 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setSwitcherOpen((o) => !o)}
            className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left text-sm transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70 dark:hover:bg-slate-800"
          >
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                Workspace
              </p>
              <p className="truncate font-semibold text-slate-900 dark:text-slate-100">
                {activeWorkspace ? activeWorkspace.name : 'No Workspace'}
              </p>
            </div>
            <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
          </button>

          {switcherOpen && (
            <div className="absolute left-3 right-3 top-[4.5rem] z-50 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-slate-900">
              <div className="max-h-48 overflow-y-auto">
                {workspaces.map((ws) => (
                  <button
                    key={ws.id}
                    type="button"
                    onClick={() => {
                      setActiveWorkspaceId(ws.id);
                      setSwitcherOpen(false);
                    }}
                    className={cn(
                      'flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors',
                      ws.id === activeWorkspace?.id
                        ? 'bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300'
                        : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                    )}
                  >
                    <span className="truncate">{ws.name}</span>
                    <span className="ml-2 text-[10px] text-slate-400">{ws.currentUserRole}</span>
                  </button>
                ))}
              </div>
              <div className="mt-1 border-t border-slate-100 pt-1 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setSwitcherOpen(false);
                    setCreateWsOpen(true);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-brand-600 hover:bg-brand-50 dark:text-brand-400 dark:hover:bg-brand-950/50"
                >
                  <Plus className="h-3.5 w-3.5" /> Create Workspace
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSwitcherOpen(false);
                    setJoinWsOpen(true);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <Ticket className="h-3.5 w-3.5" /> Join with Invite Code
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {navItems.map(({ to, label, icon: Icon, badge }) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                cn(
                  'flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                )
              }
            >
              <span className="flex items-center gap-3">
                <Icon className="h-4 w-4" />
                {label}
              </span>
              {typeof badge === 'number' && badge > 0 && (
                <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[11px] font-semibold text-white">
                  {badge > 99 ? '99+' : badge}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Bottom User Card */}
        <div className="border-t border-slate-200 p-3 dark:border-slate-800">
          <div className="flex items-center justify-between gap-2 rounded-xl p-2 hover:bg-slate-50 dark:hover:bg-slate-800/50">
            <Link to="/settings/user" className="flex min-w-0 items-center gap-2.5">
              <Avatar name={user?.fullName} src={user?.avatarUrl} size="sm" presence={myPresence} />
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold">{user?.fullName}</p>
                <p className="truncate text-[11px] text-slate-400">{user?.email}</p>
              </div>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              title="Log out"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-600 dark:hover:bg-slate-800"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/85 px-4 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/85 lg:px-6">
          <div className="flex flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Global Search */}
            <div className="relative w-full max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search projects, tasks, or members..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
              />
              {searchFocused && searchQuery.trim().length >= 2 && searchResults && (
                <div className="absolute left-0 right-0 top-11 z-40 max-h-80 overflow-y-auto rounded-xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-slate-900">
                  {searchResults.projects.length === 0 &&
                  searchResults.tasks.length === 0 &&
                  searchResults.members.length === 0 ? (
                    <p className="p-3 text-center text-xs text-slate-500">No matches found</p>
                  ) : (
                    <div className="space-y-2 text-xs">
                      {searchResults.projects.length > 0 && (
                        <div>
                          <p className="px-2 py-1 font-semibold uppercase text-slate-400">Projects</p>
                          {searchResults.projects.map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => navigate(`/projects/${p.id}`)}
                              className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <span className="font-medium">{p.name}</span>
                              <span className="text-slate-400">{p.projectKey}</span>
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.tasks.length > 0 && (
                        <div>
                          <p className="px-2 py-1 font-semibold uppercase text-slate-400">Tasks</p>
                          {searchResults.tasks.map((t) => (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => navigate(`/tasks/${t.id}`)}
                              className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <span className="truncate font-medium">{t.title}</span>
                              <span className="ml-2 shrink-0 text-slate-400">{t.status}</span>
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.members.length > 0 && (
                        <div>
                          <p className="px-2 py-1 font-semibold uppercase text-slate-400">Members</p>
                          {searchResults.members.map((m) => (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => navigate('/members')}
                              className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <span className="font-medium">{m.fullName}</span>
                              <span className="text-slate-400">{m.email}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span
              className={cn(
                'hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium sm:inline-flex',
                connected
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300'
                  : 'border-slate-200 bg-slate-100 text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
              )}
            >
              <span className={cn('h-1.5 w-1.5 rounded-full', connected ? 'bg-emerald-500' : 'bg-slate-400')} />
              {connected ? 'Live' : 'Connecting'}
            </span>

            <Link
              to="/notifications"
              className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </Link>

            <ThemeToggle />

            <Link to="/settings/user" className="hidden sm:block">
              <Avatar name={user?.fullName} src={user?.avatarUrl} size="md" presence={myPresence} />
            </Link>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 p-4 lg:p-6">
          {!activeWorkspace && !loadingWorkspaces ? (
            <div className="mx-auto mt-12 max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <Building2 className="mx-auto h-10 w-10 text-brand-600" />
              <h2 className="mt-3 text-lg font-semibold">Create or Join a Workspace</h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Workspaces organize your team&apos;s projects, Kanban boards, and real-time channels.
              </p>
              <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
                <Button onClick={() => setCreateWsOpen(true)}>Create Workspace</Button>
                <Button variant="outline" onClick={() => setJoinWsOpen(true)}>
                  Join via Code
                </Button>
              </div>
            </div>
          ) : (
            <Outlet />
          )}
        </main>
      </div>

      {/* Create Workspace Modal */}
      <Modal
        open={createWsOpen}
        onClose={() => setCreateWsOpen(false)}
        title="Create Workspace"
        description="Set up a shared home for your team's projects and conversations."
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            createWorkspaceMut.mutate();
          }}
        >
          <Input
            label="Workspace Name"
            placeholder="e.g. Product Engineering"
            required
            value={wsName}
            onChange={(e) => setWsName(e.target.value)}
          />
          <Textarea
            label="Description"
            placeholder="What does this team work on?"
            rows={3}
            value={wsDesc}
            onChange={(e) => setWsDesc(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setCreateWsOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={createWorkspaceMut.isPending}>
              Create Workspace
            </Button>
          </div>
        </form>
      </Modal>

      {/* Join Workspace Modal */}
      <Modal
        open={joinWsOpen}
        onClose={() => setJoinWsOpen(false)}
        title="Join Workspace"
        description="Enter an invitation code shared by your workspace administrator."
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            joinWorkspaceMut.mutate();
          }}
        >
          <Input
            label="Invitation Code"
            placeholder="e.g. TS-AB12CD34"
            required
            value={inviteCode}
            onChange={(e) => setInviteCode(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setJoinWsOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={joinWorkspaceMut.isPending}>
              Join Workspace
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
