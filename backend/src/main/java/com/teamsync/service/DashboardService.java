package com.teamsync.service;

import com.teamsync.dto.*;
import com.teamsync.entity.enums.ProjectStatus;
import com.teamsync.entity.enums.TaskPriority;
import com.teamsync.entity.enums.TaskStatus;
import com.teamsync.mapper.DtoMapper;
import com.teamsync.repository.*;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DashboardService {

    private final ProjectRepository projectRepository;
    private final TaskRepository taskRepository;
    private final ActivityLogRepository activityLogRepository;
    private final WorkspaceMemberRepository workspaceMemberRepository;
    private final AuthorizationService authorizationService;
    private final DtoMapper mapper;

    public DashboardService(
            ProjectRepository projectRepository,
            TaskRepository taskRepository,
            ActivityLogRepository activityLogRepository,
            WorkspaceMemberRepository workspaceMemberRepository,
            AuthorizationService authorizationService,
            DtoMapper mapper
    ) {
        this.projectRepository = projectRepository;
        this.taskRepository = taskRepository;
        this.activityLogRepository = activityLogRepository;
        this.workspaceMemberRepository = workspaceMemberRepository;
        this.authorizationService = authorizationService;
        this.mapper = mapper;
    }

    @Transactional(readOnly = true)
    public DashboardDto getWorkspaceDashboard(UUID workspaceId, UUID userId) {
        authorizationService.requireWorkspaceMembership(workspaceId, userId);

        long totalProjects = projectRepository.countByWorkspaceId(workspaceId);
        long activeProjects = projectRepository.countByWorkspaceIdAndStatus(workspaceId, ProjectStatus.ACTIVE);

        long totalTasks = taskRepository.countByProjectWorkspaceId(workspaceId);
        long completedTasks = taskRepository.countByProjectWorkspaceIdAndStatus(workspaceId, TaskStatus.DONE);
        long pendingTasks = totalTasks - completedTasks;
        long overdueTasks = taskRepository.countByProjectWorkspaceIdAndDueDateBeforeAndStatusNot(
                workspaceId, LocalDate.now(), TaskStatus.DONE);
        long myAssignedTasks = taskRepository.countByProjectWorkspaceIdAndAssigneeIdAndStatusNot(
                workspaceId, userId, TaskStatus.DONE);

        Map<String, Long> tasksByStatus = new LinkedHashMap<>();
        for (TaskStatus status : TaskStatus.values()) {
            tasksByStatus.put(status.name(), taskRepository.countByProjectWorkspaceIdAndStatus(workspaceId, status));
        }

        Map<String, Long> tasksByPriority = new LinkedHashMap<>();
        for (TaskPriority priority : TaskPriority.values()) {
            tasksByPriority.put(priority.name(), taskRepository.countByProjectWorkspaceIdAndPriority(workspaceId, priority));
        }

        List<ProjectDto> projectProgress = projectRepository.findAllByWorkspaceIdAndOptionalStatus(workspaceId, null)
                .stream()
                .filter(p -> p.getStatus() != ProjectStatus.ARCHIVED)
                .limit(8)
                .map(p -> mapper.toProjectDto(
                        p,
                        taskRepository.countByProjectId(p.getId()),
                        taskRepository.countByProjectIdAndStatus(p.getId(), TaskStatus.DONE)
                ))
                .toList();

        List<TaskDto> upcomingDeadlines = taskRepository.findUpcomingDeadlines(
                        workspaceId, LocalDate.now(), PageRequest.of(0, 6))
                .stream()
                .map(mapper::toTaskDto)
                .toList();

        List<ActivityLogDto> recentActivity = activityLogRepository.findRecentByWorkspaceId(
                        workspaceId, PageRequest.of(0, 12))
                .stream()
                .map(mapper::toActivityLogDto)
                .toList();

        List<WorkspaceMemberDto> teamOverview = workspaceMemberRepository.findAllByWorkspaceIdWithUser(workspaceId)
                .stream()
                .map(mapper::toWorkspaceMemberDto)
                .toList();

        return new DashboardDto(
                totalProjects,
                activeProjects,
                totalTasks,
                completedTasks,
                pendingTasks,
                overdueTasks,
                myAssignedTasks,
                tasksByStatus,
                tasksByPriority,
                projectProgress,
                upcomingDeadlines,
                recentActivity,
                teamOverview
        );
    }

    @Transactional(readOnly = true)
    public SearchResultDto searchWorkspace(UUID workspaceId, UUID userId, String query) {
        authorizationService.requireWorkspaceMembership(workspaceId, userId);
        String q = query == null ? "" : query.trim();
        if (q.isEmpty()) {
            return new SearchResultDto(List.of(), List.of(), List.of());
        }

        List<ProjectDto> projects = projectRepository.searchByWorkspaceId(workspaceId, q).stream()
                .limit(8)
                .map(p -> mapper.toProjectDto(
                        p,
                        taskRepository.countByProjectId(p.getId()),
                        taskRepository.countByProjectIdAndStatus(p.getId(), TaskStatus.DONE)
                ))
                .toList();

        List<TaskDto> tasks = taskRepository.searchByWorkspaceId(workspaceId, q).stream()
                .limit(10)
                .map(mapper::toTaskDto)
                .toList();

        List<WorkspaceMemberDto> members = workspaceMemberRepository.searchByWorkspaceId(workspaceId, q).stream()
                .limit(8)
                .map(mapper::toWorkspaceMemberDto)
                .toList();

        return new SearchResultDto(projects, tasks, members);
    }
}
