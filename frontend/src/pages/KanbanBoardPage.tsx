import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  DndContext,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { Calendar, GripVertical, Plus, Search, Tag } from 'lucide-react';
import { projectsApi } from '@/api/projects';
import { tasksApi } from '@/api/tasks';
import { workspacesApi } from '@/api/workspaces';
import { getApiErrorMessage } from '@/api/client';
import { useAuthStore } from '@/store/authStore';
import { toast } from '@/store/toastStore';
import { useStompSubscription } from '@/hooks/useWebSocket';
import type { Task, TaskPriority, TaskStatus } from '@/types';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Select, Textarea } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { EmptyState, Skeleton } from '@/components/ui/Feedback';
import { cn, formatDate, TASK_PRIORITY_META, TASK_STATUS_META } from '@/utils/format';

const COLUMNS: TaskStatus[] = ['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE'];

function KanbanTaskCard({
  task,
  onQuickMove,
}: {
  task: Task;
  onQuickMove: (taskId: string, status: TaskStatus) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: task.id,
    data: { task },
  });

  const style = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` }
    : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'group rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-xs transition-shadow hover:shadow-md dark:border-slate-800 dark:bg-slate-900',
        isDragging && 'z-50 opacity-80 shadow-xl ring-2 ring-brand-500'
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <Badge className={TASK_PRIORITY_META[task.priority].badgeClass}>
          {TASK_PRIORITY_META[task.priority].label}
        </Badge>
        <button
          type="button"
          {...listeners}
          {...attributes}
          aria-label="Drag task"
          className="cursor-grab rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 active:cursor-grabbing dark:hover:bg-slate-800"
        >
          <GripVertical className="h-3.5 w-3.5" />
        </button>
      </div>

      <Link
        to={`/tasks/${task.id}`}
        className="mt-2 block text-sm font-semibold text-slate-900 hover:text-brand-600 dark:text-slate-100 dark:hover:text-brand-400"
      >
        {task.title}
      </Link>

      {task.labels.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {task.labels.map((lbl) => (
            <span
              key={lbl.id}
              className="rounded-md px-2 py-0.5 text-[10px] font-medium text-white"
              style={{ backgroundColor: lbl.color }}
            >
              {lbl.name}
            </span>
          ))}
        </div>
      )}

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
        <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
          {task.dueDate && (
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3 w-3" /> {formatDate(task.dueDate)}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <select
            aria-label={`Move ${task.title} status`}
            value={task.status}
            onChange={(e) => onQuickMove(task.id, e.target.value as TaskStatus)}
            className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
          >
            {COLUMNS.map((col) => (
              <option key={col} value={col}>
                {TASK_STATUS_META[col].label}
              </option>
            ))}
          </select>
          {task.assigneeName && (
            <Avatar name={task.assigneeName} src={task.assigneeAvatarUrl} size="xs" />
          )}
        </div>
      </div>
    </div>
  );
}

function KanbanColumn({
  status,
  tasks,
  onQuickMove,
  onAddClick,
}: {
  status: TaskStatus;
  tasks: Task[];
  onQuickMove: (taskId: string, status: TaskStatus) => void;
  onAddClick: (status: TaskStatus) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  const meta = TASK_STATUS_META[status];

  return (
    <div
      ref={setNodeRef}
      className={cn(
        'flex min-h-[420px] flex-col rounded-2xl border border-slate-200/80 bg-slate-100/70 p-3 dark:border-slate-800 dark:bg-slate-900/50',
        isOver && 'border-brand-500 bg-brand-50/40 dark:bg-brand-950/30'
      )}
    >
      <div className="mb-3 flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <span className={cn('h-2 w-2 rounded-full', meta.dotClass)} />
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
            {meta.label}
          </h3>
          <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            {tasks.length}
          </span>
        </div>
        <button
          type="button"
          onClick={() => onAddClick(status)}
          title={`Add task to ${meta.label}`}
          className="rounded-lg p-1 text-slate-500 hover:bg-white hover:text-slate-900 dark:hover:bg-slate-800"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-2.5">
        {tasks.map((task) => (
          <KanbanTaskCard key={task.id} task={task} onQuickMove={onQuickMove} />
        ))}
      </div>
    </div>
  );
}

export function KanbanBoardPage() {
  const { projectId: routeProjectId } = useParams<{ projectId?: string }>();
  const queryClient = useQueryClient();
  const activeWorkspaceId = useAuthStore((s) => s.activeWorkspaceId);

  const [selectedProjectId, setSelectedProjectId] = useState<string>(routeProjectId || '');
  const [searchQuery, setSearchQuery] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<'' | TaskPriority>('');
  const [assigneeFilter, setAssigneeFilter] = useState('');

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [labelModalOpen, setLabelModalOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<TaskStatus>('TODO');
  const [priority, setPriority] = useState<TaskPriority>('MEDIUM');
  const [assigneeId, setAssigneeId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [selectedLabelIds, setSelectedLabelIds] = useState<string[]>([]);

  const [labelName, setLabelName] = useState('');
  const [labelColor, setLabelColor] = useState('#6366f1');

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const { data: projects = [], isLoading: loadingProjects } = useQuery({
    queryKey: ['projects', activeWorkspaceId],
    queryFn: () => projectsApi.listByWorkspace(activeWorkspaceId!),
    enabled: Boolean(activeWorkspaceId),
  });

  useEffect(() => {
    if (routeProjectId) {
      setSelectedProjectId(routeProjectId);
    } else if (!selectedProjectId && projects.length > 0) {
      setSelectedProjectId(projects[0].id);
    }
  }, [routeProjectId, projects, selectedProjectId]);

  const activeProjectId = routeProjectId || selectedProjectId;

  const { data: tasks = [], isLoading: loadingTasks } = useQuery({
    queryKey: ['tasks', activeProjectId],
    queryFn: () => tasksApi.listByProject(activeProjectId),
    enabled: Boolean(activeProjectId),
  });

  const { data: labels = [] } = useQuery({
    queryKey: ['labels', activeProjectId],
    queryFn: () => tasksApi.labels(activeProjectId),
    enabled: Boolean(activeProjectId),
  });

  const { data: members = [] } = useQuery({
    queryKey: ['workspace-members', activeWorkspaceId],
    queryFn: () => workspacesApi.members(activeWorkspaceId!),
    enabled: Boolean(activeWorkspaceId),
  });

  useStompSubscription(
    activeProjectId ? `/topic/project.${activeProjectId}.tasks` : null,
    () => {
      queryClient.invalidateQueries({ queryKey: ['tasks', activeProjectId] });
    }
  );

  const moveMut = useMutation({
    mutationFn: ({ taskId, targetStatus }: { taskId: string; targetStatus: TaskStatus }) =>
      tasksApi.move(taskId, { status: targetStatus }),
    onMutate: async ({ taskId, targetStatus }) => {
      await queryClient.cancelQueries({ queryKey: ['tasks', activeProjectId] });
      const prev = queryClient.getQueryData<Task[]>(['tasks', activeProjectId]);
      if (prev) {
        queryClient.setQueryData<Task[]>(
          ['tasks', activeProjectId],
          prev.map((t) => (t.id === taskId ? { ...t, status: targetStatus } : t))
        );
      }
      return { prev };
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(['tasks', activeProjectId], ctx.prev);
      }
      toast.error('Failed to move task', getApiErrorMessage(err));
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks', activeProjectId] });
      queryClient.invalidateQueries({ queryKey: ['dashboard', activeWorkspaceId] });
    },
  });

  const createTaskMut = useMutation({
    mutationFn: () =>
      tasksApi.create(activeProjectId, {
        title: title.trim(),
        description: description.trim() || undefined,
        status,
        priority,
        assigneeId: assigneeId || undefined,
        dueDate: dueDate || undefined,
        labelIds: selectedLabelIds,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks', activeProjectId] });
      queryClient.invalidateQueries({ queryKey: ['dashboard', activeWorkspaceId] });
      setTaskModalOpen(false);
      setTitle('');
      setDescription('');
      setAssigneeId('');
      setDueDate('');
      setSelectedLabelIds([]);
      toast.success('Task created');
    },
    onError: (err) => toast.error('Could not create task', getApiErrorMessage(err)),
  });

  const createLabelMut = useMutation({
    mutationFn: () => tasksApi.createLabel(activeProjectId, { name: labelName.trim(), color: labelColor }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['labels', activeProjectId] });
      setLabelModalOpen(false);
      setLabelName('');
      toast.success('Label created');
    },
    onError: (err) => toast.error('Could not create label', getApiErrorMessage(err)),
  });

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (priorityFilter && t.priority !== priorityFilter) return false;
      if (assigneeFilter && t.assigneeId !== assigneeFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        if (
          !t.title.toLowerCase().includes(q) &&
          !(t.description || '').toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [tasks, priorityFilter, assigneeFilter, searchQuery]);

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;
    const taskId = String(active.id);
    const targetStatus = over.id as TaskStatus;
    const task = tasks.find((t) => t.id === taskId);
    if (task && COLUMNS.includes(targetStatus) && task.status !== targetStatus) {
      moveMut.mutate({ taskId, targetStatus });
    }
  };

  if (loadingProjects) {
    return <Skeleton className="h-96 w-full" />;
  }

  if (projects.length === 0) {
    return (
      <EmptyState
        title="No projects available"
        description="Create a project first before managing tasks on the Kanban board."
        action={
          <Link
            to="/projects"
            className="rounded-lg bg-brand-600 px-4 py-2 text-xs font-medium text-white hover:bg-brand-700"
          >
            Go to Projects
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Kanban Task Board</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Drag and drop tasks across columns—updates sync in real time
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!routeProjectId && (
            <select
              aria-label="Select project"
              value={activeProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.projectKey})
                </option>
              ))}
            </select>
          )}
          <Button size="sm" variant="outline" onClick={() => setLabelModalOpen(true)}>
            <Tag className="h-3.5 w-3.5" /> New Label
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setStatus('TODO');
              setTaskModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" /> New Task
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1 max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter tasks..."
            className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs dark:border-slate-700 dark:bg-slate-900"
          />
        </div>
        <select
          aria-label="Filter by priority"
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value as '' | TaskPriority)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
        >
          <option value="">All Priorities</option>
          <option value="LOW">Low</option>
          <option value="MEDIUM">Medium</option>
          <option value="HIGH">High</option>
          <option value="URGENT">Urgent</option>
        </select>
        <select
          aria-label="Filter by assignee"
          value={assigneeFilter}
          onChange={(e) => setAssigneeFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
        >
          <option value="">All Assignees</option>
          {members.map((m) => (
            <option key={m.userId} value={m.userId}>
              {m.fullName}
            </option>
          ))}
        </select>
      </div>

      {loadingTasks ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {COLUMNS.map((c) => (
            <Skeleton key={c} className="h-96" />
          ))}
        </div>
      ) : (
        <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {COLUMNS.map((col) => (
              <KanbanColumn
                key={col}
                status={col}
                tasks={filteredTasks.filter((t) => t.status === col)}
                onQuickMove={(taskId, targetStatus) => moveMut.mutate({ taskId, targetStatus })}
                onAddClick={(targetStatus) => {
                  setStatus(targetStatus);
                  setTaskModalOpen(true);
                }}
              />
            ))}
          </div>
        </DndContext>
      )}

      {/* Create Task Modal */}
      <Modal open={taskModalOpen} onClose={() => setTaskModalOpen(false)} title="Create Task">
        <form
          className="space-y-4"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            createTaskMut.mutate();
          }}
        >
          <Input
            label="Task Title"
            placeholder="e.g. Implement OAuth token rotation"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <Textarea
            label="Description"
            rows={3}
            placeholder="Acceptance criteria and context..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Select label="Status" value={status} onChange={(e) => setStatus(e.target.value as TaskStatus)}>
              {COLUMNS.map((col) => (
                <option key={col} value={col}>
                  {TASK_STATUS_META[col].label}
                </option>
              ))}
            </Select>
            <Select label="Priority" value={priority} onChange={(e) => setPriority(e.target.value as TaskPriority)}>
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="URGENT">Urgent</option>
            </Select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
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

          {labels.length > 0 && (
            <div>
              <p className="mb-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">Labels</p>
              <div className="flex flex-wrap gap-1.5">
                {labels.map((lbl) => {
                  const selected = selectedLabelIds.includes(lbl.id);
                  return (
                    <button
                      key={lbl.id}
                      type="button"
                      onClick={() =>
                        setSelectedLabelIds((prev) =>
                          selected ? prev.filter((id) => id !== lbl.id) : [...prev, lbl.id]
                        )
                      }
                      className={cn(
                        'rounded-full px-2.5 py-0.5 text-xs font-medium transition-opacity',
                        selected ? 'text-white ring-2 ring-brand-500 ring-offset-1' : 'opacity-60 text-white'
                      )}
                      style={{ backgroundColor: lbl.color }}
                    >
                      {lbl.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setTaskModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={createTaskMut.isPending}>
              Create Task
            </Button>
          </div>
        </form>
      </Modal>

      {/* Create Label Modal */}
      <Modal open={labelModalOpen} onClose={() => setLabelModalOpen(false)} title="Create Task Label">
        <form
          className="space-y-4"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            createLabelMut.mutate();
          }}
        >
          <Input
            label="Label Name"
            placeholder="e.g. Backend"
            required
            value={labelName}
            onChange={(e) => setLabelName(e.target.value)}
          />
          <Input
            label="Color"
            type="color"
            value={labelColor}
            onChange={(e) => setLabelColor(e.target.value)}
            className="h-10 w-24 p-1"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setLabelModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={createLabelMut.isPending}>
              Create Label
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
