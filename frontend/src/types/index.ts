export type GlobalRole = 'SUPER_ADMIN' | 'MEMBER';
export type WorkspaceRole = 'WORKSPACE_ADMIN' | 'PROJECT_MANAGER' | 'MEMBER';
export type ProjectRole = 'PROJECT_MANAGER' | 'MEMBER';
export type ProjectStatus = 'PLANNING' | 'ACTIVE' | 'ON_HOLD' | 'COMPLETED' | 'ARCHIVED';
export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'IN_REVIEW' | 'DONE';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
export type ChannelType = 'WORKSPACE' | 'PROJECT' | 'GROUP';
export type PresenceStatus = 'ONLINE' | 'AWAY' | 'OFFLINE';
export type InvitationStatus = 'PENDING' | 'ACCEPTED' | 'REVOKED' | 'EXPIRED';
export type NotificationType =
  | 'TASK_ASSIGNED'
  | 'TASK_STATUS_CHANGED'
  | 'NEW_MESSAGE'
  | 'USER_MENTIONED'
  | 'PROJECT_INVITATION'
  | 'WORKSPACE_INVITATION'
  | 'TASK_DEADLINE';

export interface User {
  id: string;
  email: string;
  fullName: string;
  avatarUrl?: string | null;
  jobTitle?: string | null;
  bio?: string | null;
  globalRole: GlobalRole;
  presence: PresenceStatus;
  createdAt: string;
}

export interface AuthResponse {
  accessToken: string;
  tokenType: string;
  expiresInMs: number;
  user: User;
}

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  ownerId: string;
  currentUserRole: WorkspaceRole;
  memberCount: number;
  projectCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceMember {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  avatarUrl?: string | null;
  jobTitle?: string | null;
  role: WorkspaceRole;
  presence: PresenceStatus;
  joinedAt: string;
}

export interface WorkspaceInvitation {
  id: string;
  workspaceId: string;
  workspaceName: string;
  inviteCode: string;
  email?: string | null;
  role: WorkspaceRole;
  status: InvitationStatus;
  createdByName: string;
  expiresAt: string;
  createdAt: string;
}

export interface Project {
  id: string;
  workspaceId: string;
  name: string;
  projectKey: string;
  description?: string | null;
  status: ProjectStatus;
  startDate?: string | null;
  dueDate?: string | null;
  leadId?: string | null;
  leadName?: string | null;
  totalTasks: number;
  completedTasks: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectMember {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  avatarUrl?: string | null;
  role: ProjectRole;
  joinedAt: string;
}

export interface TaskLabel {
  id: string;
  name: string;
  color: string;
}

export interface Task {
  id: string;
  projectId: string;
  projectName: string;
  projectKey: string;
  title: string;
  description?: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  position: number;
  assigneeId?: string | null;
  assigneeName?: string | null;
  assigneeAvatarUrl?: string | null;
  reporterId: string;
  reporterName: string;
  dueDate?: string | null;
  labels: TaskLabel[];
  createdAt: string;
  updatedAt: string;
}

export interface TaskComment {
  id: string;
  taskId: string;
  authorId: string;
  authorName: string;
  authorAvatarUrl?: string | null;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatChannel {
  id: string;
  workspaceId: string;
  projectId?: string | null;
  name: string;
  description?: string | null;
  type: ChannelType;
  isPrivate: boolean;
  unreadCount: number;
  createdAt: string;
}

export interface DirectConversation {
  id: string;
  workspaceId: string;
  isGroup: boolean;
  title?: string | null;
  participants: User[];
  unreadCount: number;
  updatedAt: string;
}

export interface Message {
  id: string;
  channelId?: string | null;
  directConversationId?: string | null;
  senderId: string;
  senderName: string;
  senderAvatarUrl?: string | null;
  content: string;
  edited: boolean;
  deleted: boolean;
  readByUserIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface TypingEvent {
  targetId: string;
  targetType: 'CHANNEL' | 'DM';
  userId: string;
  userName: string;
  typing: boolean;
}

export interface NotificationItem {
  id: string;
  workspaceId?: string | null;
  type: NotificationType;
  title: string;
  message: string;
  referenceType?: string | null;
  referenceId?: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface ActivityLog {
  id: string;
  workspaceId: string;
  projectId?: string | null;
  actorId: string;
  actorName: string;
  actorAvatarUrl?: string | null;
  entityType: string;
  entityId: string;
  action: string;
  details?: string | null;
  createdAt: string;
}

export interface DashboardData {
  totalProjects: number;
  activeProjects: number;
  totalTasks: number;
  completedTasks: number;
  pendingTasks: number;
  overdueTasks: number;
  myAssignedTasks: number;
  tasksByStatus: Record<TaskStatus, number>;
  tasksByPriority: Record<TaskPriority, number>;
  projectProgress: Project[];
  upcomingDeadlines: Task[];
  recentActivity: ActivityLog[];
  teamOverview: WorkspaceMember[];
}

export interface SearchResult {
  projects: Project[];
  tasks: Task[];
  members: WorkspaceMember[];
}

export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  last: boolean;
}
