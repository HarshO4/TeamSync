package com.teamsync.service;

import com.teamsync.dto.*;
import com.teamsync.entity.*;
import com.teamsync.entity.enums.*;
import com.teamsync.exception.ConflictException;
import com.teamsync.exception.ForbiddenException;
import com.teamsync.exception.ResourceNotFoundException;
import com.teamsync.mapper.DtoMapper;
import com.teamsync.repository.*;
import java.util.*;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TaskService {

    private final TaskRepository taskRepository;
    private final TaskLabelRepository taskLabelRepository;
    private final TaskCommentRepository taskCommentRepository;
    private final WorkspaceMemberRepository workspaceMemberRepository;
    private final AuthorizationService authorizationService;
    private final ActivityLogService activityLogService;
    private final NotificationService notificationService;
    private final SimpMessagingTemplate messagingTemplate;
    private final DtoMapper mapper;

    public TaskService(
            TaskRepository taskRepository,
            TaskLabelRepository taskLabelRepository,
            TaskCommentRepository taskCommentRepository,
            WorkspaceMemberRepository workspaceMemberRepository,
            AuthorizationService authorizationService,
            ActivityLogService activityLogService,
            NotificationService notificationService,
            SimpMessagingTemplate messagingTemplate,
            DtoMapper mapper
    ) {
        this.taskRepository = taskRepository;
        this.taskLabelRepository = taskLabelRepository;
        this.taskCommentRepository = taskCommentRepository;
        this.workspaceMemberRepository = workspaceMemberRepository;
        this.authorizationService = authorizationService;
        this.activityLogService = activityLogService;
        this.notificationService = notificationService;
        this.messagingTemplate = messagingTemplate;
        this.mapper = mapper;
    }

    public record TaskRealtimeEvent(String action, TaskDto task, UUID taskId, UUID projectId) {}

    @Transactional
    public TaskDto createTask(UUID projectId, UUID actorId, CreateTaskRequest request) {
        Project project = authorizationService.requireProjectAccess(projectId, actorId);
        User reporter = authorizationService.requireUser(actorId);
        Workspace ws = project.getWorkspace();

        TaskStatus status = request.status() != null ? request.status() : TaskStatus.TODO;
        TaskPriority priority = request.priority() != null ? request.priority() : TaskPriority.MEDIUM;

        User assignee = null;
        if (request.assigneeId() != null) {
            authorizationService.requireWorkspaceMembership(ws.getId(), request.assigneeId());
            assignee = authorizationService.requireUser(request.assigneeId());
        }

        int nextPosition = taskRepository.findMaxPositionByProjectAndStatus(projectId, status) + 1;

        Task task = new Task();
        task.setProject(project);
        task.setTitle(request.title().trim());
        task.setDescription(request.description() != null ? request.description().trim() : null);
        task.setStatus(status);
        task.setPriority(priority);
        task.setPosition(nextPosition);
        task.setAssignee(assignee);
        task.setReporter(reporter);
        task.setDueDate(request.dueDate());
        task.setLabels(resolveLabels(projectId, request.labelIds()));

        Task saved = taskRepository.save(task);
        TaskDto dto = mapper.toTaskDto(saved);

        activityLogService.log(ws, project, reporter, EntityType.TASK, saved.getId(),
                "CREATED_TASK", "Created task '" + saved.getTitle() + "'");

        if (assignee != null && !assignee.getId().equals(actorId)) {
            notificationService.notifyUser(
                    assignee, ws, NotificationType.TASK_ASSIGNED,
                    "New task assigned",
                    reporter.getFullName() + " assigned '" + saved.getTitle() + "' to you",
                    "TASK", saved.getId()
            );
        }

        broadcastTaskEvent("CREATED", dto, project);
        return dto;
    }

    @Transactional(readOnly = true)
    public List<TaskDto> getProjectTasks(
            UUID projectId, UUID userId, TaskStatus status, TaskPriority priority, UUID assigneeId, String query
    ) {
        authorizationService.requireProjectAccess(projectId, userId);
        List<Task> tasks = taskRepository.findAllByProjectWithFilters(projectId, status, priority, assigneeId);
        if (query != null && !query.isBlank()) {
            String q = query.trim().toLowerCase();
            tasks = tasks.stream()
                    .filter(t -> t.getTitle().toLowerCase().contains(q)
                            || (t.getDescription() != null && t.getDescription().toLowerCase().contains(q)))
                    .toList();
        }
        return tasks.stream().map(mapper::toTaskDto).toList();
    }

    @Transactional(readOnly = true)
    public List<TaskDto> getWorkspaceTasks(UUID workspaceId, UUID userId) {
        authorizationService.requireWorkspaceMembership(workspaceId, userId);
        return taskRepository.findAllByWorkspaceId(workspaceId).stream()
                .map(mapper::toTaskDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public TaskDto getTask(UUID taskId, UUID userId) {
        Task task = taskRepository.findByIdWithDetails(taskId)
                .orElseThrow(() -> new ResourceNotFoundException("Task not found"));
        authorizationService.requireWorkspaceMembership(task.getProject().getWorkspace().getId(), userId);
        return mapper.toTaskDto(task);
    }

    @Transactional
    public TaskDto updateTask(UUID taskId, UUID actorId, UpdateTaskRequest request) {
        Task task = taskRepository.findByIdWithDetails(taskId)
                .orElseThrow(() -> new ResourceNotFoundException("Task not found"));
        Project project = task.getProject();
        Workspace ws = project.getWorkspace();
        authorizationService.requireWorkspaceMembership(ws.getId(), actorId);
        User actor = authorizationService.requireUser(actorId);

        TaskStatus previousStatus = task.getStatus();
        UUID previousAssigneeId = task.getAssignee() != null ? task.getAssignee().getId() : null;

        task.setTitle(request.title().trim());
        task.setDescription(request.description() != null ? request.description().trim() : null);
        if (request.status() != null) {
            task.setStatus(request.status());
        }
        if (request.priority() != null) {
            task.setPriority(request.priority());
        }
        if (request.dueDate() != null) {
            task.setDueDate(request.dueDate());
        } else {
            task.setDueDate(null);
        }

        User newAssignee = null;
        if (request.assigneeId() != null) {
            authorizationService.requireWorkspaceMembership(ws.getId(), request.assigneeId());
            newAssignee = authorizationService.requireUser(request.assigneeId());
        }
        task.setAssignee(newAssignee);

        if (request.labelIds() != null) {
            task.setLabels(resolveLabels(project.getId(), request.labelIds()));
        }

        Task saved = taskRepository.save(task);
        TaskDto dto = mapper.toTaskDto(saved);

        activityLogService.log(ws, project, actor, EntityType.TASK, saved.getId(),
                "UPDATED_TASK", "Updated task '" + saved.getTitle() + "'");

        if (newAssignee != null && !newAssignee.getId().equals(previousAssigneeId) && !newAssignee.getId().equals(actorId)) {
            notificationService.notifyUser(
                    newAssignee, ws, NotificationType.TASK_ASSIGNED,
                    "Task assigned to you",
                    actor.getFullName() + " assigned '" + saved.getTitle() + "' to you",
                    "TASK", saved.getId()
            );
        }

        if (previousStatus != saved.getStatus()) {
            notifyStatusChange(saved, previousStatus, actor);
        }

        broadcastTaskEvent("UPDATED", dto, project);
        return dto;
    }

    @Transactional
    public TaskDto moveTask(UUID taskId, UUID actorId, MoveTaskRequest request) {
        Task task = taskRepository.findByIdWithDetails(taskId)
                .orElseThrow(() -> new ResourceNotFoundException("Task not found"));
        Project project = task.getProject();
        Workspace ws = project.getWorkspace();
        authorizationService.requireWorkspaceMembership(ws.getId(), actorId);
        User actor = authorizationService.requireUser(actorId);

        TaskStatus previousStatus = task.getStatus();
        task.setStatus(request.status());
        if (request.position() != null && request.position() >= 0) {
            task.setPosition(request.position());
        } else {
            task.setPosition(taskRepository.findMaxPositionByProjectAndStatus(project.getId(), request.status()) + 1);
        }

        Task saved = taskRepository.save(task);
        TaskDto dto = mapper.toTaskDto(saved);

        if (previousStatus != saved.getStatus()) {
            activityLogService.log(ws, project, actor, EntityType.TASK, saved.getId(),
                    "MOVED_TASK", "Moved '" + saved.getTitle() + "' from " + previousStatus + " to " + saved.getStatus());
            notifyStatusChange(saved, previousStatus, actor);
        }

        broadcastTaskEvent("MOVED", dto, project);
        return dto;
    }

    @Transactional
    public void deleteTask(UUID taskId, UUID actorId) {
        Task task = taskRepository.findByIdWithDetails(taskId)
                .orElseThrow(() -> new ResourceNotFoundException("Task not found"));
        Project project = task.getProject();
        Workspace ws = project.getWorkspace();
        WorkspaceMember member = authorizationService.requireWorkspaceMembership(ws.getId(), actorId);

        boolean canDelete = task.getReporter().getId().equals(actorId)
                || member.getRole() == WorkspaceRole.WORKSPACE_ADMIN
                || member.getRole() == WorkspaceRole.PROJECT_MANAGER;
        if (!canDelete) {
            throw new ForbiddenException("Only the task reporter, project manager, or workspace admin can delete this task");
        }

        taskRepository.delete(task);
        activityLogService.log(ws, project, member.getUser(), EntityType.TASK, taskId,
                "DELETED_TASK", "Deleted task '" + task.getTitle() + "'");

        TaskRealtimeEvent event = new TaskRealtimeEvent("DELETED", null, taskId, project.getId());
        messagingTemplate.convertAndSend("/topic/project." + project.getId() + ".tasks", event);
        messagingTemplate.convertAndSend("/topic/workspace." + ws.getId() + ".tasks", event);
    }

    @Transactional(readOnly = true)
    public List<TaskLabelDto> getProjectLabels(UUID projectId, UUID userId) {
        authorizationService.requireProjectAccess(projectId, userId);
        return taskLabelRepository.findAllByProjectIdOrderByNameAsc(projectId).stream()
                .map(mapper::toTaskLabelDto)
                .toList();
    }

    @Transactional
    public TaskLabelDto createLabel(UUID projectId, UUID userId, CreateLabelRequest request) {
        Project project = authorizationService.requireProjectAccess(projectId, userId);
        String name = request.name().trim();
        if (taskLabelRepository.findByProjectIdAndNameIgnoreCase(projectId, name).isPresent()) {
            throw new ConflictException("Label '" + name + "' already exists in this project");
        }
        TaskLabel label = new TaskLabel();
        label.setProject(project);
        label.setName(name);
        label.setColor(request.color().trim());
        return mapper.toTaskLabelDto(taskLabelRepository.save(label));
    }

    @Transactional(readOnly = true)
    public List<TaskCommentDto> getComments(UUID taskId, UUID userId) {
        Task task = taskRepository.findByIdWithDetails(taskId)
                .orElseThrow(() -> new ResourceNotFoundException("Task not found"));
        authorizationService.requireWorkspaceMembership(task.getProject().getWorkspace().getId(), userId);
        return taskCommentRepository.findAllByTaskIdWithAuthor(taskId).stream()
                .map(mapper::toTaskCommentDto)
                .toList();
    }

    @Transactional
    public TaskCommentDto addComment(UUID taskId, UUID actorId, CreateCommentRequest request) {
        Task task = taskRepository.findByIdWithDetails(taskId)
                .orElseThrow(() -> new ResourceNotFoundException("Task not found"));
        Project project = task.getProject();
        Workspace ws = project.getWorkspace();
        authorizationService.requireWorkspaceMembership(ws.getId(), actorId);
        User actor = authorizationService.requireUser(actorId);

        TaskComment comment = new TaskComment();
        comment.setTask(task);
        comment.setAuthor(actor);
        comment.setContent(request.content().trim());
        TaskComment saved = taskCommentRepository.save(comment);

        activityLogService.log(ws, project, actor, EntityType.TASK, task.getId(),
                "COMMENTED_TASK", "Commented on '" + task.getTitle() + "'");

        notifyMentionsInText(ws, actor, request.content(), "task '" + task.getTitle() + "'", "TASK", task.getId());
        return mapper.toTaskCommentDto(saved);
    }

    @Transactional(readOnly = true)
    public List<ActivityLogDto> getTaskActivity(UUID taskId, UUID userId) {
        Task task = taskRepository.findByIdWithDetails(taskId)
                .orElseThrow(() -> new ResourceNotFoundException("Task not found"));
        authorizationService.requireWorkspaceMembership(task.getProject().getWorkspace().getId(), userId);
        return activityLogService.getTaskActivity(taskId);
    }

    private Set<TaskLabel> resolveLabels(UUID projectId, List<UUID> labelIds) {
        if (labelIds == null || labelIds.isEmpty()) {
            return new HashSet<>();
        }
        List<TaskLabel> found = taskLabelRepository.findAllById(labelIds);
        Set<TaskLabel> valid = new HashSet<>();
        for (TaskLabel label : found) {
            if (label.getProject().getId().equals(projectId)) {
                valid.add(label);
            }
        }
        return valid;
    }

    private void notifyStatusChange(Task task, TaskStatus previousStatus, User actor) {
        Workspace ws = task.getProject().getWorkspace();
        if (task.getAssignee() != null && !task.getAssignee().getId().equals(actor.getId())) {
            notificationService.notifyUser(
                    task.getAssignee(), ws, NotificationType.TASK_STATUS_CHANGED,
                    "Task status updated",
                    actor.getFullName() + " moved '" + task.getTitle() + "' from " + previousStatus + " to " + task.getStatus(),
                    "TASK", task.getId()
            );
        }
        if (!task.getReporter().getId().equals(actor.getId())
                && (task.getAssignee() == null || !task.getAssignee().getId().equals(task.getReporter().getId()))) {
            notificationService.notifyUser(
                    task.getReporter(), ws, NotificationType.TASK_STATUS_CHANGED,
                    "Task status updated",
                    actor.getFullName() + " moved '" + task.getTitle() + "' to " + task.getStatus(),
                    "TASK", task.getId()
            );
        }
    }

    private void notifyMentionsInText(Workspace ws, User actor, String content, String contextLabel, String refType, UUID refId) {
        String lower = content.toLowerCase();
        if (!lower.contains("@")) {
            return;
        }
        List<WorkspaceMember> members = workspaceMemberRepository.findAllByWorkspaceIdWithUser(ws.getId());
        for (WorkspaceMember wm : members) {
            User candidate = wm.getUser();
            if (candidate.getId().equals(actor.getId())) {
                continue;
            }
            String fullNameToken = "@" + candidate.getFullName().toLowerCase().replace(" ", "");
            String firstToken = "@" + candidate.getFullName().split("\\s+")[0].toLowerCase();
            String emailToken = "@" + candidate.getEmail().toLowerCase();
            if (lower.contains(fullNameToken) || lower.contains(firstToken) || lower.contains(emailToken)) {
                notificationService.notifyUser(
                        candidate, ws, NotificationType.USER_MENTIONED,
                        "You were mentioned",
                        actor.getFullName() + " mentioned you in " + contextLabel,
                        refType, refId
                );
            }
        }
    }

    private void broadcastTaskEvent(String action, TaskDto dto, Project project) {
        TaskRealtimeEvent event = new TaskRealtimeEvent(action, dto, dto.id(), project.getId());
        messagingTemplate.convertAndSend("/topic/project." + project.getId() + ".tasks", event);
        messagingTemplate.convertAndSend("/topic/workspace." + project.getWorkspace().getId() + ".tasks", event);
    }
}
