package com.teamsync.service;

import com.teamsync.dto.*;
import com.teamsync.entity.*;
import com.teamsync.entity.enums.*;
import com.teamsync.exception.ConflictException;
import com.teamsync.exception.ForbiddenException;
import com.teamsync.exception.ResourceNotFoundException;
import com.teamsync.mapper.DtoMapper;
import com.teamsync.repository.*;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ProjectService {

    private final ProjectRepository projectRepository;
    private final ProjectMemberRepository projectMemberRepository;
    private final TaskRepository taskRepository;
    private final ChatChannelRepository chatChannelRepository;
    private final AuthorizationService authorizationService;
    private final ActivityLogService activityLogService;
    private final NotificationService notificationService;
    private final DtoMapper mapper;

    public ProjectService(
            ProjectRepository projectRepository,
            ProjectMemberRepository projectMemberRepository,
            TaskRepository taskRepository,
            ChatChannelRepository chatChannelRepository,
            AuthorizationService authorizationService,
            ActivityLogService activityLogService,
            NotificationService notificationService,
            DtoMapper mapper
    ) {
        this.projectRepository = projectRepository;
        this.projectMemberRepository = projectMemberRepository;
        this.taskRepository = taskRepository;
        this.chatChannelRepository = chatChannelRepository;
        this.authorizationService = authorizationService;
        this.activityLogService = activityLogService;
        this.notificationService = notificationService;
        this.mapper = mapper;
    }

    @Transactional
    public ProjectDto createProject(UUID workspaceId, UUID userId, CreateProjectRequest request) {
        WorkspaceMember actorMember = authorizationService.requireWorkspaceRole(
                workspaceId, userId, WorkspaceRole.WORKSPACE_ADMIN, WorkspaceRole.PROJECT_MANAGER);
        Workspace ws = actorMember.getWorkspace();
        User actor = actorMember.getUser();

        String normalizedKey = request.projectKey().trim().toUpperCase();
        if (projectRepository.existsByWorkspaceIdAndProjectKeyIgnoreCase(workspaceId, normalizedKey)) {
            throw new ConflictException("Project key '" + normalizedKey + "' already exists in this workspace");
        }

        User lead = actor;
        if (request.leadId() != null) {
            authorizationService.requireWorkspaceMembership(workspaceId, request.leadId());
            lead = authorizationService.requireUser(request.leadId());
        }

        Project project = new Project();
        project.setWorkspace(ws);
        project.setName(request.name().trim());
        project.setProjectKey(normalizedKey);
        project.setDescription(request.description() != null ? request.description().trim() : null);
        project.setStatus(request.status() != null ? request.status() : ProjectStatus.ACTIVE);
        project.setStartDate(request.startDate());
        project.setDueDate(request.dueDate());
        project.setLead(lead);
        project.setCreatedBy(actor);

        Project saved = projectRepository.save(project);

        ProjectMember creatorPm = new ProjectMember();
        creatorPm.setProject(saved);
        creatorPm.setUser(actor);
        creatorPm.setRole(ProjectRole.PROJECT_MANAGER);
        projectMemberRepository.save(creatorPm);

        if (!lead.getId().equals(actor.getId())) {
            ProjectMember leadPm = new ProjectMember();
            leadPm.setProject(saved);
            leadPm.setUser(lead);
            leadPm.setRole(ProjectRole.PROJECT_MANAGER);
            projectMemberRepository.save(leadPm);

            notificationService.notifyUser(
                    lead, ws, NotificationType.PROJECT_INVITATION,
                    "Assigned as project lead",
                    actor.getFullName() + " created project '" + saved.getName() + "' and assigned you as lead",
                    "PROJECT", saved.getId()
            );
        }

        // Create dedicated project chat channel
        ChatChannel projectChannel = new ChatChannel();
        projectChannel.setWorkspace(ws);
        projectChannel.setProject(saved);
        projectChannel.setName("proj-" + normalizedKey.toLowerCase());
        projectChannel.setDescription("Project channel for " + saved.getName());
        projectChannel.setType(ChannelType.PROJECT);
        projectChannel.setPrivate(false);
        projectChannel.setCreatedBy(actor);
        chatChannelRepository.save(projectChannel);

        activityLogService.log(ws, saved, actor, EntityType.PROJECT, saved.getId(),
                "CREATED_PROJECT", "Created project " + saved.getName() + " (" + normalizedKey + ")");

        return mapper.toProjectDto(saved, 0L, 0L);
    }

    @Transactional(readOnly = true)
    public List<ProjectDto> getWorkspaceProjects(UUID workspaceId, UUID userId, ProjectStatus status) {
        authorizationService.requireWorkspaceMembership(workspaceId, userId);
        return projectRepository.findAllByWorkspaceIdAndOptionalStatus(workspaceId, status).stream()
                .map(p -> mapper.toProjectDto(
                        p,
                        taskRepository.countByProjectId(p.getId()),
                        taskRepository.countByProjectIdAndStatus(p.getId(), TaskStatus.DONE)
                ))
                .toList();
    }

    @Transactional(readOnly = true)
    public ProjectDto getProject(UUID projectId, UUID userId) {
        Project project = authorizationService.requireProjectAccess(projectId, userId);
        return mapper.toProjectDto(
                project,
                taskRepository.countByProjectId(project.getId()),
                taskRepository.countByProjectIdAndStatus(project.getId(), TaskStatus.DONE)
        );
    }

    @Transactional
    public ProjectDto updateProject(UUID projectId, UUID userId, UpdateProjectRequest request) {
        Project project = authorizationService.requireProjectManagerOrAdmin(projectId, userId);
        User actor = authorizationService.requireUser(userId);

        project.setName(request.name().trim());
        project.setDescription(request.description() != null ? request.description().trim() : null);
        if (request.status() != null) {
            project.setStatus(request.status());
        }
        project.setStartDate(request.startDate());
        project.setDueDate(request.dueDate());
        if (request.leadId() != null) {
            authorizationService.requireWorkspaceMembership(project.getWorkspace().getId(), request.leadId());
            project.setLead(authorizationService.requireUser(request.leadId()));
        }

        Project saved = projectRepository.save(project);
        activityLogService.log(project.getWorkspace(), saved, actor, EntityType.PROJECT, saved.getId(),
                "UPDATED_PROJECT", "Updated project " + saved.getName());

        return mapper.toProjectDto(
                saved,
                taskRepository.countByProjectId(saved.getId()),
                taskRepository.countByProjectIdAndStatus(saved.getId(), TaskStatus.DONE)
        );
    }

    @Transactional
    public void deleteProject(UUID projectId, UUID userId) {
        Project project = authorizationService.requireProject(projectId);
        authorizationService.requireWorkspaceRole(project.getWorkspace().getId(), userId, WorkspaceRole.WORKSPACE_ADMIN);
        projectRepository.delete(project);
    }

    @Transactional(readOnly = true)
    public List<ProjectMemberDto> getProjectMembers(UUID projectId, UUID userId) {
        authorizationService.requireProjectAccess(projectId, userId);
        return projectMemberRepository.findAllByProjectIdWithUser(projectId).stream()
                .map(mapper::toProjectMemberDto)
                .toList();
    }

    @Transactional
    public ProjectMemberDto addProjectMember(UUID projectId, UUID actorId, AddProjectMemberRequest request) {
        Project project = authorizationService.requireProjectManagerOrAdmin(projectId, actorId);
        User actor = authorizationService.requireUser(actorId);
        WorkspaceMember wsMember = authorizationService.requireWorkspaceMembership(
                project.getWorkspace().getId(), request.userId());

        if (projectMemberRepository.existsByProjectIdAndUserId(projectId, request.userId())) {
            throw new ConflictException("User is already a member of this project");
        }

        ProjectMember pm = new ProjectMember();
        pm.setProject(project);
        pm.setUser(wsMember.getUser());
        pm.setRole(request.role());
        ProjectMember saved = projectMemberRepository.save(pm);

        if (!wsMember.getUser().getId().equals(actorId)) {
            notificationService.notifyUser(
                    wsMember.getUser(),
                    project.getWorkspace(),
                    NotificationType.PROJECT_INVITATION,
                    "Added to project",
                    actor.getFullName() + " added you to project '" + project.getName() + "'",
                    "PROJECT",
                    project.getId()
            );
        }

        activityLogService.log(project.getWorkspace(), project, actor, EntityType.PROJECT, project.getId(),
                "ADDED_PROJECT_MEMBER", "Added " + wsMember.getUser().getFullName() + " to " + project.getName());

        return mapper.toProjectMemberDto(saved);
    }

    @Transactional
    public void removeProjectMember(UUID projectId, UUID targetUserId, UUID actorId) {
        Project project = authorizationService.requireProjectManagerOrAdmin(projectId, actorId);
        ProjectMember pm = projectMemberRepository.findByProjectIdAndUserId(projectId, targetUserId)
                .orElseThrow(() -> new ResourceNotFoundException("Project member not found"));
        if (project.getLead() != null && project.getLead().getId().equals(targetUserId)) {
            throw new ForbiddenException("Reassign project lead before removing them from the project");
        }
        projectMemberRepository.delete(pm);
    }
}
