package com.teamsync.mapper;

import com.teamsync.dto.*;
import com.teamsync.entity.*;
import com.teamsync.entity.enums.WorkspaceRole;
import com.teamsync.service.PresenceService;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Component;

@Component
public class DtoMapper {

    private final PresenceService presenceService;

    public DtoMapper(PresenceService presenceService) {
        this.presenceService = presenceService;
    }

    public UserDto toUserDto(User user) {
        return new UserDto(
                user.getId(),
                user.getEmail(),
                user.getFullName(),
                user.getAvatarUrl(),
                user.getJobTitle(),
                user.getBio(),
                user.getGlobalRole(),
                presenceService.getStatus(user.getId()),
                user.getCreatedAt()
        );
    }

    public WorkspaceDto toWorkspaceDto(Workspace ws, WorkspaceRole role, long memberCount, long projectCount) {
        return new WorkspaceDto(
                ws.getId(),
                ws.getName(),
                ws.getSlug(),
                ws.getDescription(),
                ws.getOwner().getId(),
                role,
                memberCount,
                projectCount,
                ws.getCreatedAt(),
                ws.getUpdatedAt()
        );
    }

    public WorkspaceMemberDto toWorkspaceMemberDto(WorkspaceMember member) {
        User u = member.getUser();
        return new WorkspaceMemberDto(
                member.getId(),
                u.getId(),
                u.getFullName(),
                u.getEmail(),
                u.getAvatarUrl(),
                u.getJobTitle(),
                member.getRole(),
                presenceService.getStatus(u.getId()),
                member.getJoinedAt()
        );
    }

    public WorkspaceInvitationDto toInvitationDto(WorkspaceInvitation inv) {
        return new WorkspaceInvitationDto(
                inv.getId(),
                inv.getWorkspace().getId(),
                inv.getWorkspace().getName(),
                inv.getInviteCode(),
                inv.getEmail(),
                inv.getRole(),
                inv.getStatus(),
                inv.getCreatedBy().getFullName(),
                inv.getExpiresAt(),
                inv.getCreatedAt()
        );
    }

    public ProjectDto toProjectDto(Project p, long totalTasks, long completedTasks) {
        return new ProjectDto(
                p.getId(),
                p.getWorkspace().getId(),
                p.getName(),
                p.getProjectKey(),
                p.getDescription(),
                p.getStatus(),
                p.getStartDate(),
                p.getDueDate(),
                p.getLead() != null ? p.getLead().getId() : null,
                p.getLead() != null ? p.getLead().getFullName() : null,
                totalTasks,
                completedTasks,
                p.getCreatedAt(),
                p.getUpdatedAt()
        );
    }

    public ProjectMemberDto toProjectMemberDto(ProjectMember pm) {
        User u = pm.getUser();
        return new ProjectMemberDto(
                pm.getId(),
                u.getId(),
                u.getFullName(),
                u.getEmail(),
                u.getAvatarUrl(),
                pm.getRole(),
                pm.getJoinedAt()
        );
    }

    public TaskLabelDto toTaskLabelDto(TaskLabel label) {
        return new TaskLabelDto(label.getId(), label.getName(), label.getColor());
    }

    public TaskDto toTaskDto(Task t) {
        List<TaskLabelDto> labelDtos = t.getLabels().stream()
                .map(this::toTaskLabelDto)
                .toList();
        return new TaskDto(
                t.getId(),
                t.getProject().getId(),
                t.getProject().getName(),
                t.getProject().getProjectKey(),
                t.getTitle(),
                t.getDescription(),
                t.getStatus(),
                t.getPriority(),
                t.getPosition(),
                t.getAssignee() != null ? t.getAssignee().getId() : null,
                t.getAssignee() != null ? t.getAssignee().getFullName() : null,
                t.getAssignee() != null ? t.getAssignee().getAvatarUrl() : null,
                t.getReporter().getId(),
                t.getReporter().getFullName(),
                t.getDueDate(),
                labelDtos,
                t.getCreatedAt(),
                t.getUpdatedAt()
        );
    }

    public TaskCommentDto toTaskCommentDto(TaskComment c) {
        return new TaskCommentDto(
                c.getId(),
                c.getTask().getId(),
                c.getAuthor().getId(),
                c.getAuthor().getFullName(),
                c.getAuthor().getAvatarUrl(),
                c.getContent(),
                c.getCreatedAt(),
                c.getUpdatedAt()
        );
    }

    public ChatChannelDto toChatChannelDto(ChatChannel c, long unreadCount) {
        return new ChatChannelDto(
                c.getId(),
                c.getWorkspace().getId(),
                c.getProject() != null ? c.getProject().getId() : null,
                c.getName(),
                c.getDescription(),
                c.getType(),
                c.isPrivate(),
                unreadCount,
                c.getCreatedAt()
        );
    }

    public MessageDto toMessageDto(Message m, List<UUID> readByUserIds) {
        return new MessageDto(
                m.getId(),
                m.getChannel() != null ? m.getChannel().getId() : null,
                m.getDirectConversation() != null ? m.getDirectConversation().getId() : null,
                m.getSender().getId(),
                m.getSender().getFullName(),
                m.getSender().getAvatarUrl(),
                m.isDeleted() ? "[Message deleted]" : m.getContent(),
                m.isEdited(),
                m.isDeleted(),
                readByUserIds,
                m.getCreatedAt(),
                m.getUpdatedAt()
        );
    }

    public NotificationDto toNotificationDto(Notification n) {
        return new NotificationDto(
                n.getId(),
                n.getWorkspace() != null ? n.getWorkspace().getId() : null,
                n.getType(),
                n.getTitle(),
                n.getMessage(),
                n.getReferenceType(),
                n.getReferenceId(),
                n.isRead(),
                n.getCreatedAt()
        );
    }

    public ActivityLogDto toActivityLogDto(ActivityLog a) {
        return new ActivityLogDto(
                a.getId(),
                a.getWorkspace().getId(),
                a.getProject() != null ? a.getProject().getId() : null,
                a.getActor().getId(),
                a.getActor().getFullName(),
                a.getActor().getAvatarUrl(),
                a.getEntityType(),
                a.getEntityId(),
                a.getAction(),
                a.getDetails(),
                a.getCreatedAt()
        );
    }
}
