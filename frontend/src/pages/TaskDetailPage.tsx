import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, MessageSquare, Send, Trash2 } from 'lucide-react';
import { tasksApi } from '@/api/tasks';
import { workspacesApi } from '@/api/workspaces';
import { getApiErrorMessage } from '@/api/client';
import { useAuthStore } from '@/store/authStore';
import { toast } from '@/store/toastStore';
import type { TaskPriority, TaskStatus } from '@/types';
import { Avatar } from '@/components/ui/Avatar';
import { Badge, Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Select, Textarea } from '@/components/ui/Input';
import { ConfirmDialog } from '@/components/ui/Modal';
import { Skeleton } from '@/components/ui/Feedback';
import { formatRelativeTime, TASK_PRIORITY_META, TASK_STATUS_META } from '@/utils/format';

export function TaskDetailPage() {
  const { taskId } = useParams<{ taskId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const activeWorkspaceId = useAuthStore((s) => s.activeWorkspaceId);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<TaskStatus>('TODO');
  const [priority, setPriority] = useState<TaskPriority>('MEDIUM');
  const [assigneeId, setAssigneeId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [commentText, setCommentText] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);

  const { data: task, isLoading } = useQuery({
    queryKey: ['task', taskId],
    queryFn: () => tasksApi.get(taskId!),
    enabled: Boolean(taskId),
  });

  useEffect(() => {
    if (task) {
      setTitle(task.title);
      setDescription(task.description || '');
      setStatus(task.status);
      setPriority(task.priority);
      setAssigneeId(task.assigneeId || '');
      setDueDate(task.dueDate || '');
    }
  }, [task]);

  const { data: members = [] } = useQuery({
    queryKey: ['workspace-members', activeWorkspaceId],
    queryFn: () => workspacesApi.members(activeWorkspaceId!),
    enabled: Boolean(activeWorkspaceId),
  });

  const { data: comments = [] } = useQuery({
    queryKey: ['task-comments', taskId],
    queryFn: () => tasksApi.comments(taskId!),
    enabled: Boolean(taskId),
  });

  const { data: activity = [] } = useQuery({
    queryKey: ['task-activity', taskId],
    queryFn: () => tasksApi.activity(taskId!),
    enabled: Boolean(taskId),
  });

  const updateMut = useMutation({
    mutationFn: () =>
      tasksApi.update(taskId!, {
        title: title.trim(),
        description: description.trim() || undefined,
        status,
        priority,
        assigneeId: assigneeId || null,
        dueDate: dueDate || null,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task', taskId] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['task-activity', taskId] });
      toast.success('Task saved');
    },
    onError: (err) => toast.error('Save failed', getApiErrorMessage(err)),
  });

  const deleteMut = useMutation({
    mutationFn: () => tasksApi.remove(taskId!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      toast.success('Task deleted');
      navigate('/tasks');
    },
    onError: (err) => toast.error('Delete failed', getApiErrorMessage(err)),
  });

  const commentMut = useMutation({
    mutationFn: () => tasksApi.addComment(taskId!, commentText.trim()),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task-comments', taskId] });
      queryClient.invalidateQueries({ queryKey: ['task-activity', taskId] });
      setCommentText('');
      toast.success('Comment posted');
    },
    onError: (err) => toast.error('Comment failed', getApiErrorMessage(err)),
  });

  if (isLoading || !task) {
    return <Skeleton className="h-72 w-full" />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Link to={`/projects/${task.projectId}/board`} className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100">
            <ArrowLeft className="h-3.5 w-3.5" /> {task.projectName} Board
          </Link>
          <span>/</span>
          <span className="font-semibold text-slate-900 dark:text-slate-100">{task.projectKey}</span>
        </div>
        <Button size="sm" variant="danger" onClick={() => setDeleteOpen(true)}>
          <Trash2 className="h-3.5 w-3.5" /> Delete Task
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card className="p-6">
            <form
              className="space-y-4"
              onSubmit={(e: FormEvent) => {
                e.preventDefault();
                updateMut.mutate();
              }}
            >
              <div className="flex flex-wrap gap-2">
                <Badge className={TASK_STATUS_META[task.status].badgeClass}>
                  {TASK_STATUS_META[task.status].label}
                </Badge>
                <Badge className={TASK_PRIORITY_META[task.priority].badgeClass}>
                  {TASK_PRIORITY_META[task.priority].label}
                </Badge>
              </div>
              <Input label="Title" required value={title} onChange={(e) => setTitle(e.target.value)} />
              <Textarea
                label="Description"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <Select label="Status" value={status} onChange={(e) => setStatus(e.target.value as TaskStatus)}>
                  <option value="TODO">To Do</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="IN_REVIEW">In Review</option>
                  <option value="DONE">Done</option>
                </Select>
                <Select label="Priority" value={priority} onChange={(e) => setPriority(e.target.value as TaskPriority)}>
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="URGENT">Urgent</option>
                </Select>
                <Select label="Assignee" value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}>
                  <option value="">Unassigned</option>
                  {members.map((m) => (
                    <option key={m.userId} value={m.userId}>
                      {m.fullName}
                    </option>
                  ))}
                </Select>
                <Input label="Due Date" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
              </div>
              <div className="flex justify-end">
                <Button type="submit" loading={updateMut.isPending}>
                  Save Changes
                </Button>
              </div>
            </form>
          </Card>

          <Card className="p-6">
            <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold">
              <MessageSquare className="h-4 w-4 text-brand-600" /> Comments ({comments.length})
            </h2>
            <div className="space-y-4">
              {comments.map((c) => (
                <div key={c.id} className="flex gap-3">
                  <Avatar name={c.authorName} src={c.authorAvatarUrl} size="sm" />
                  <div className="flex-1 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold">{c.authorName}</span>
                      <span className="text-slate-400">{formatRelativeTime(c.createdAt)}</span>
                    </div>
                    <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-200">
                      {c.content}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <form
              className="mt-4 flex gap-2"
              onSubmit={(e: FormEvent) => {
                e.preventDefault();
                if (commentText.trim()) commentMut.mutate();
              }}
            >
              <input
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Write a comment... Use @Name to mention a teammate"
                className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
              <Button type="submit" loading={commentMut.isPending}>
                <Send className="h-4 w-4" /> Post
              </Button>
            </form>
          </Card>
        </div>

        <Card className="h-fit p-5">
          <h2 className="mb-3 text-sm font-semibold">Task Activity History</h2>
          <div className="mb-4 space-y-1 text-xs text-slate-500">
            <p>Reporter: <strong className="text-slate-800 dark:text-slate-200">{task.reporterName}</strong></p>
            <p>Created: {formatRelativeTime(task.createdAt)}</p>
          </div>
          <div className="space-y-3 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
            {activity.map((a) => (
              <div key={a.id}>
                <p>
                  <span className="font-semibold">{a.actorName}</span>{' '}
                  <span className="text-slate-500">{a.details || a.action}</span>
                </p>
                <p className="text-[11px] text-slate-400">{formatRelativeTime(a.createdAt)}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={() => deleteMut.mutate()}
        title="Delete Task"
        message={`Delete '${task.title}'? This action cannot be undone.`}
        confirmLabel="Delete Task"
        loading={deleteMut.isPending}
      />
    </div>
  );
}
