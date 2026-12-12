import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
import { AppLayout } from '@/layouts/AppLayout';
import { LandingPage } from '@/pages/LandingPage';
import { LoginPage } from '@/pages/LoginPage';
import { RegisterPage } from '@/pages/RegisterPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { WorkspaceOverviewPage } from '@/pages/WorkspaceOverviewPage';
import { ProjectsPage } from '@/pages/ProjectsPage';
import { ProjectDetailPage } from '@/pages/ProjectDetailPage';
import { KanbanBoardPage } from '@/pages/KanbanBoardPage';
import { TaskDetailPage } from '@/pages/TaskDetailPage';
import { ChatPage } from '@/pages/ChatPage';
import { DirectMessagesPage } from '@/pages/DirectMessagesPage';
import { MembersPage } from '@/pages/MembersPage';
import { NotificationsPage } from '@/pages/NotificationsPage';
import { UserSettingsPage } from '@/pages/UserSettingsPage';
import { WorkspaceSettingsPage } from '@/pages/WorkspaceSettingsPage';

function ProtectedRoute() {
  const { user, initialized } = useAuthStore();
  if (!initialized) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-600 border-t-transparent" />
      </div>
    );
  }
  return user ? <Outlet /> : <Navigate to="/login" replace />;
}

function PublicOnlyRoute() {
  const { user, initialized } = useAuthStore();
  if (!initialized) return null;
  return user ? <Navigate to="/dashboard" replace /> : <Outlet />;
}

export function AppRouter() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />

      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/workspace" element={<WorkspaceOverviewPage />} />
          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/projects/:projectId" element={<ProjectDetailPage />} />
          <Route path="/tasks" element={<KanbanBoardPage />} />
          <Route path="/projects/:projectId/board" element={<KanbanBoardPage />} />
          <Route path="/tasks/:taskId" element={<TaskDetailPage />} />
          <Route path="/chat" element={<ChatPage />} />
          <Route path="/dm" element={<DirectMessagesPage />} />
          <Route path="/members" element={<MembersPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/settings/user" element={<UserSettingsPage />} />
          <Route path="/settings/workspace" element={<WorkspaceSettingsPage />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
