package com.teamsync.service;

import com.teamsync.dto.*;
import com.teamsync.entity.*;
import com.teamsync.entity.enums.*;
import com.teamsync.exception.BadRequestException;
import com.teamsync.exception.ConflictException;
import com.teamsync.exception.ForbiddenException;
import com.teamsync.exception.ResourceNotFoundException;
import com.teamsync.mapper.DtoMapper;
import com.teamsync.repository.*;
import com.teamsync.util.HashUtil;
import com.teamsync.util.SlugUtil;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class WorkspaceService {

    private final WorkspaceRepository workspaceRepository;
    private final WorkspaceMemberRepository workspaceMemberRepository;
    private final WorkspaceInvitationRepository invitationRepository;
    private final ProjectRepository projectRepository;
    private final ChatChannelRepository chatChannelRepository;
    private final UserRepository userRepository;
    private final AuthorizationService authorizationService;
    private final ActivityLogService activityLogService;
    private final NotificationService notificationService;
    private final DtoMapper mapper;

    public WorkspaceService(
            WorkspaceRepository workspaceRepository,
            WorkspaceMemberRepository workspaceMemberRepository,
            WorkspaceInvitationRepository invitationRepository,
            ProjectRepository projectRepository,
            ChatChannelRepository chatChannelRepository,
            UserRepository userRepository,
            AuthorizationService authorizationService,
            ActivityLogService activityLogService,
            NotificationService notificationService,
            DtoMapper mapper
    ) {
        this.workspaceRepository = workspaceRepository;
        this.workspaceMemberRepository = workspaceMemberRepository;
        this.invitationRepository = invitationRepository;
        this.projectRepository = projectRepository;
        this.chatChannelRepository = chatChannelRepository;
        this.userRepository = userRepository;
        this.authorizationService = authorizationService;
        this.activityLogService = activityLogService;
        this.notificationService = notificationService;
        this.mapper = mapper;
    }

    @Transactional
    public WorkspaceDto createWorkspace(UUID userId, CreateWorkspaceRequest request) {
        User owner = authorizationService.requireUser(userId);
        String baseSlug = SlugUtil.toSlug(request.name());
        String slug = baseSlug;
        int suffix = 1;
        while (workspaceRepository.existsBySlug(slug)) {
            slug = baseSlug + "-" + suffix++;
        }

        Workspace workspace = new Workspace();
        workspace.setName(request.name().trim());
        workspace.setSlug(slug);
        workspace.setDescription(request.description() != null ? request.description().trim() : null);
        workspace.setOwner(owner);
        Workspace saved = workspaceRepository.save(workspace);

        WorkspaceMember adminMember = new WorkspaceMember();
        adminMember.setWorkspace(saved);
        adminMember.setUser(owner);
        adminMember.setRole(WorkspaceRole.WORKSPACE_ADMIN);
        workspaceMemberRepository.save(adminMember);

        ChatChannel general = new ChatChannel();
        general.setWorkspace(saved);
        general.setName("general");
        general.setDescription("Workspace-wide discussion and updates");
        general.setType(ChannelType.WORKSPACE);
        general.setPrivate(false);
        general.setCreatedBy(owner);
        chatChannelRepository.save(general);

        ChatChannel announcements = new ChatChannel();
        announcements.setWorkspace(saved);
        announcements.setName("announcements");
        announcements.setDescription("Important team announcements");
        announcements.setType(ChannelType.WORKSPACE);
        announcements.setPrivate(false);
        announcements.setCreatedBy(owner);
        chatChannelRepository.save(announcements);

        activityLogService.log(saved, null, owner, EntityType.WORKSPACE, saved.getId(),
                "CREATED_WORKSPACE", "Created workspace " + saved.getName());

        return mapper.toWorkspaceDto(saved, WorkspaceRole.WORKSPACE_ADMIN, 1L, 0L);
    }

    @Transactional(readOnly = true)
    public List<WorkspaceDto> getMyWorkspaces(UUID userId) {
        return workspaceRepository.findAllByMemberUserId(userId).stream()
                .map(ws -> toWorkspaceDtoWithStats(ws, userId))
                .toList();
    }

    @Transactional(readOnly = true)
    public WorkspaceDto getWorkspace(UUID workspaceId, UUID userId) {
        WorkspaceMember member = authorizationService.requireWorkspaceMembership(workspaceId, userId);
        return toWorkspaceDtoWithStats(member.getWorkspace(), member.getRole());
    }

    @Transactional
    public WorkspaceDto updateWorkspace(UUID workspaceId, UUID userId, UpdateWorkspaceRequest request) {
        WorkspaceMember member = authorizationService.requireWorkspaceRole(workspaceId, userId, WorkspaceRole.WORKSPACE_ADMIN);
        Workspace ws = member.getWorkspace();
        ws.setName(request.name().trim());
        ws.setDescription(request.description() != null ? request.description().trim() : null);
        Workspace saved = workspaceRepository.save(ws);

        activityLogService.log(saved, null, member.getUser(), EntityType.WORKSPACE, saved.getId(),
                "UPDATED_WORKSPACE", "Updated workspace settings");
        return toWorkspaceDtoWithStats(saved, member.getRole());
    }

    @Transactional
    public void deleteWorkspace(UUID workspaceId, UUID userId) {
        WorkspaceMember member = authorizationService.requireWorkspaceRole(workspaceId, userId, WorkspaceRole.WORKSPACE_ADMIN);
        Workspace ws = member.getWorkspace();
        if (!ws.getOwner().getId().equals(userId) && member.getUser().getGlobalRole() != GlobalRole.SUPER_ADMIN) {
            throw new ForbiddenException("Only the workspace owner can delete the workspace");
        }
        workspaceRepository.delete(ws);
    }

    @Transactional(readOnly = true)
    public List<WorkspaceMemberDto> getMembers(UUID workspaceId, UUID userId) {
        authorizationService.requireWorkspaceMembership(workspaceId, userId);
        return workspaceMemberRepository.findAllByWorkspaceIdWithUser(workspaceId).stream()
                .map(mapper::toWorkspaceMemberDto)
                .toList();
    }

    @Transactional
    public WorkspaceMemberDto updateMemberRole(UUID workspaceId, UUID targetUserId, UUID actorId, UpdateMemberRoleRequest request) {
        WorkspaceMember actor = authorizationService.requireWorkspaceRole(workspaceId, actorId, WorkspaceRole.WORKSPACE_ADMIN);
        Workspace ws = actor.getWorkspace();
        WorkspaceMember target = workspaceMemberRepository.findByWorkspaceIdAndUserId(workspaceId, targetUserId)
                .orElseThrow(() -> new ResourceNotFoundException("Workspace member not found"));

        if (ws.getOwner().getId().equals(targetUserId) && request.role() != WorkspaceRole.WORKSPACE_ADMIN) {
            throw new BadRequestException("Cannot demote the workspace owner");
        }
        if (target.getRole() == WorkspaceRole.WORKSPACE_ADMIN && request.role() != WorkspaceRole.WORKSPACE_ADMIN) {
            long adminCount = workspaceMemberRepository.countByWorkspaceIdAndRole(workspaceId, WorkspaceRole.WORKSPACE_ADMIN);
            if (adminCount <= 1) {
                throw new BadRequestException("Workspace must retain at least one administrator");
            }
        }

        target.setRole(request.role());
        WorkspaceMember saved = workspaceMemberRepository.save(target);

        activityLogService.log(ws, null, actor.getUser(), EntityType.MEMBER, targetUserId,
                "UPDATED_MEMBER_ROLE", "Changed role of " + target.getUser().getFullName() + " to " + request.role());
        return mapper.toWorkspaceMemberDto(saved);
    }

    @Transactional
    public void removeMember(UUID workspaceId, UUID targetUserId, UUID actorId) {
        WorkspaceMember actor = authorizationService.requireWorkspaceMembership(workspaceId, actorId);
        boolean isSelf = actorId.equals(targetUserId);
        if (!isSelf && actor.getRole() != WorkspaceRole.WORKSPACE_ADMIN) {
            throw new ForbiddenException("Only workspace admins can remove other members");
        }

        Workspace ws = actor.getWorkspace();
        if (ws.getOwner().getId().equals(targetUserId)) {
            throw new BadRequestException("Workspace owner cannot be removed from the workspace");
        }

        WorkspaceMember target = workspaceMemberRepository.findByWorkspaceIdAndUserId(workspaceId, targetUserId)
                .orElseThrow(() -> new ResourceNotFoundException("Workspace member not found"));
        workspaceMemberRepository.delete(target);

        activityLogService.log(ws, null, actor.getUser(), EntityType.MEMBER, targetUserId,
                "REMOVED_MEMBER", "Removed " + target.getUser().getFullName() + " from workspace");
    }

    @Transactional
    public WorkspaceInvitationDto createInvitation(UUID workspaceId, UUID actorId, CreateInvitationRequest request) {
        WorkspaceMember actor = authorizationService.requireWorkspaceRole(
                workspaceId, actorId, WorkspaceRole.WORKSPACE_ADMIN, WorkspaceRole.PROJECT_MANAGER);
        Workspace ws = actor.getWorkspace();

        String normalizedEmail = request.email() != null && !request.email().isBlank()
                ? request.email().trim().toLowerCase() : null;

        if (normalizedEmail != null) {
            userRepository.findByEmailIgnoreCase(normalizedEmail).ifPresent(existingUser -> {
                if (workspaceMemberRepository.existsByWorkspaceIdAndUserId(workspaceId, existingUser.getId())) {
                    throw new ConflictException("User is already a member of this workspace");
                }
            });
        }

        WorkspaceInvitation invitation = new WorkspaceInvitation();
        invitation.setWorkspace(ws);
        invitation.setInviteCode("TS-" + HashUtil.generateSecureToken(6).toUpperCase());
        invitation.setEmail(normalizedEmail);
        invitation.setRole(request.role());
        invitation.setCreatedBy(actor.getUser());
        invitation.setStatus(InvitationStatus.PENDING);
        invitation.setExpiresAt(Instant.now().plus(7, ChronoUnit.DAYS));

        WorkspaceInvitation saved = invitationRepository.save(invitation);

        if (normalizedEmail != null) {
            userRepository.findByEmailIgnoreCase(normalizedEmail).ifPresent(recipient ->
                    notificationService.notifyUser(
                            recipient,
                            ws,
                            NotificationType.WORKSPACE_INVITATION,
                            "Workspace invitation",
                            actor.getUser().getFullName() + " invited you to join " + ws.getName() + " (Code: " + saved.getInviteCode() + ")",
                            "INVITATION",
                            saved.getId()
                    )
            );
        }

        activityLogService.log(ws, null, actor.getUser(), EntityType.MEMBER, saved.getId(),
                "CREATED_INVITATION", "Created invitation code " + saved.getInviteCode());
        return mapper.toInvitationDto(saved);
    }

    @Transactional(readOnly = true)
    public List<WorkspaceInvitationDto> getPendingInvitations(UUID workspaceId, UUID userId) {
        authorizationService.requireWorkspaceRole(workspaceId, userId, WorkspaceRole.WORKSPACE_ADMIN, WorkspaceRole.PROJECT_MANAGER);
        return invitationRepository.findAllByWorkspaceIdAndStatus(workspaceId, InvitationStatus.PENDING)
                .stream()
                .map(mapper::toInvitationDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<WorkspaceInvitationDto> getMyPendingInvitations(UUID userId) {
        User user = authorizationService.requireUser(userId);
        return invitationRepository.findAllByEmailIgnoreCaseAndStatus(user.getEmail(), InvitationStatus.PENDING)
                .stream()
                .filter(inv -> inv.getExpiresAt().isAfter(Instant.now()))
                .map(mapper::toInvitationDto)
                .toList();
    }

    @Transactional
    public void revokeInvitation(UUID workspaceId, UUID invitationId, UUID actorId) {
        authorizationService.requireWorkspaceRole(workspaceId, actorId, WorkspaceRole.WORKSPACE_ADMIN, WorkspaceRole.PROJECT_MANAGER);
        WorkspaceInvitation inv = invitationRepository.findById(invitationId)
                .orElseThrow(() -> new ResourceNotFoundException("Invitation not found"));
        if (!inv.getWorkspace().getId().equals(workspaceId)) {
            throw new ForbiddenException("Invitation does not belong to this workspace");
        }
        inv.setStatus(InvitationStatus.REVOKED);
        invitationRepository.save(inv);
    }

    @Transactional
    public WorkspaceDto acceptInvitation(UUID userId, AcceptInvitationRequest request) {
        User user = authorizationService.requireUser(userId);
        WorkspaceInvitation inv = invitationRepository.findByInviteCode(request.inviteCode().trim())
                .orElseThrow(() -> new ResourceNotFoundException("Invitation code not found"));

        if (inv.getStatus() != InvitationStatus.PENDING) {
            throw new BadRequestException("This invitation is no longer active");
        }
        if (inv.getExpiresAt().isBefore(Instant.now())) {
            inv.setStatus(InvitationStatus.EXPIRED);
            invitationRepository.save(inv);
            throw new BadRequestException("This invitation has expired");
        }
        if (inv.getEmail() != null && !inv.getEmail().equalsIgnoreCase(user.getEmail())) {
            throw new ForbiddenException("This invitation was issued for a different email address");
        }

        Workspace ws = inv.getWorkspace();
        if (workspaceMemberRepository.existsByWorkspaceIdAndUserId(ws.getId(), userId)) {
            throw new ConflictException("You are already a member of this workspace");
        }

        WorkspaceMember member = new WorkspaceMember();
        member.setWorkspace(ws);
        member.setUser(user);
        member.setRole(inv.getRole());
        workspaceMemberRepository.save(member);

        inv.setStatus(InvitationStatus.ACCEPTED);
        invitationRepository.save(inv);

        activityLogService.log(ws, null, user, EntityType.MEMBER, userId,
                "JOINED_WORKSPACE", user.getFullName() + " joined the workspace");

        return toWorkspaceDtoWithStats(ws, inv.getRole());
    }

    private WorkspaceDto toWorkspaceDtoWithStats(Workspace ws, UUID userId) {
        WorkspaceRole role = workspaceMemberRepository.findByWorkspaceIdAndUserId(ws.getId(), userId)
                .map(WorkspaceMember::getRole)
                .orElse(WorkspaceRole.MEMBER);
        return toWorkspaceDtoWithStats(ws, role);
    }

    private WorkspaceDto toWorkspaceDtoWithStats(Workspace ws, WorkspaceRole role) {
        long memberCount = workspaceMemberRepository.findAllByWorkspaceIdWithUser(ws.getId()).size();
        long projectCount = projectRepository.countByWorkspaceId(ws.getId());
        return mapper.toWorkspaceDto(ws, role, memberCount, projectCount);
    }
}
