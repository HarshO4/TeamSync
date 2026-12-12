package com.teamsync.service;

import com.teamsync.dto.ActivityLogDto;
import com.teamsync.entity.ActivityLog;
import com.teamsync.entity.Project;
import com.teamsync.entity.User;
import com.teamsync.entity.Workspace;
import com.teamsync.entity.enums.EntityType;
import com.teamsync.mapper.DtoMapper;
import com.teamsync.repository.ActivityLogRepository;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ActivityLogService {

    private final ActivityLogRepository activityLogRepository;
    private final AuthorizationService authorizationService;
    private final DtoMapper mapper;

    public ActivityLogService(
            ActivityLogRepository activityLogRepository,
            AuthorizationService authorizationService,
            DtoMapper mapper
    ) {
        this.activityLogRepository = activityLogRepository;
        this.authorizationService = authorizationService;
        this.mapper = mapper;
    }

    @Transactional
    public void log(
            Workspace workspace,
            Project project,
            User actor,
            EntityType entityType,
            UUID entityId,
            String action,
            String details
    ) {
        ActivityLog entry = new ActivityLog();
        entry.setWorkspace(workspace);
        entry.setProject(project);
        entry.setActor(actor);
        entry.setEntityType(entityType);
        entry.setEntityId(entityId);
        entry.setAction(action);
        entry.setDetails(details);
        activityLogRepository.save(entry);
    }

    @Transactional(readOnly = true)
    public List<ActivityLogDto> getWorkspaceActivity(UUID workspaceId, UUID userId, int limit) {
        authorizationService.requireWorkspaceMembership(workspaceId, userId);
        return activityLogRepository.findRecentByWorkspaceId(workspaceId, PageRequest.of(0, Math.min(limit, 50)))
                .stream()
                .map(mapper::toActivityLogDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ActivityLogDto> getProjectActivity(UUID projectId, UUID userId, int limit) {
        authorizationService.requireProjectAccess(projectId, userId);
        return activityLogRepository.findRecentByProjectId(projectId, PageRequest.of(0, Math.min(limit, 50)))
                .stream()
                .map(mapper::toActivityLogDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ActivityLogDto> getTaskActivity(UUID taskId) {
        return activityLogRepository.findByTaskId(taskId)
                .stream()
                .map(mapper::toActivityLogDto)
                .toList();
    }
}
