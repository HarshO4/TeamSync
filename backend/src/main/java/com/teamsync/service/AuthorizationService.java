package com.teamsync.service;

import com.teamsync.entity.*;
import com.teamsync.entity.enums.GlobalRole;
import com.teamsync.entity.enums.ProjectRole;
import com.teamsync.entity.enums.WorkspaceRole;
import com.teamsync.exception.ForbiddenException;
import com.teamsync.exception.ResourceNotFoundException;
import com.teamsync.repository.*;
import java.util.Arrays;
import java.util.UUID;
import org.springframework.stereotype.Service;

@Service
public class AuthorizationService {

    private final UserRepository userRepository;
    private final WorkspaceRepository workspaceRepository;
    private final WorkspaceMemberRepository workspaceMemberRepository;
    private final ProjectRepository projectRepository;
    private final ProjectMemberRepository projectMemberRepository;
    private final ChatChannelRepository chatChannelRepository;
    private final ChannelMemberRepository channelMemberRepository;
    private final DirectConversationRepository directConversationRepository;
    private final DirectConversationMemberRepository directConversationMemberRepository;

    public AuthorizationService(
            UserRepository userRepository,
            WorkspaceRepository workspaceRepository,
            WorkspaceMemberRepository workspaceMemberRepository,
            ProjectRepository projectRepository,
            ProjectMemberRepository projectMemberRepository,
            ChatChannelRepository chatChannelRepository,
            ChannelMemberRepository channelMemberRepository,
            DirectConversationRepository directConversationRepository,
            DirectConversationMemberRepository directConversationMemberRepository
    ) {
        this.userRepository = userRepository;
        this.workspaceRepository = workspaceRepository;
        this.workspaceMemberRepository = workspaceMemberRepository;
        this.projectRepository = projectRepository;
        this.projectMemberRepository = projectMemberRepository;
        this.chatChannelRepository = chatChannelRepository;
        this.channelMemberRepository = channelMemberRepository;
        this.directConversationRepository = directConversationRepository;
        this.directConversationMemberRepository = directConversationMemberRepository;
    }

    public User requireUser(UUID userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
    }

    public Workspace requireWorkspace(UUID workspaceId) {
        return workspaceRepository.findById(workspaceId)
                .orElseThrow(() -> new ResourceNotFoundException("Workspace not found"));
    }

    public WorkspaceMember requireWorkspaceMembership(UUID workspaceId, UUID userId) {
        User user = requireUser(userId);
        return workspaceMemberRepository.findByWorkspaceIdAndUserId(workspaceId, userId)
                .orElseGet(() -> {
                    if (user.getGlobalRole() == GlobalRole.SUPER_ADMIN) {
                        Workspace ws = requireWorkspace(workspaceId);
                        WorkspaceMember virtual = new WorkspaceMember();
                        virtual.setWorkspace(ws);
                        virtual.setUser(user);
                        virtual.setRole(WorkspaceRole.WORKSPACE_ADMIN);
                        return virtual;
                    }
                    throw new ForbiddenException("You do not have access to this workspace");
                });
    }

    public WorkspaceMember requireWorkspaceRole(UUID workspaceId, UUID userId, WorkspaceRole... allowedRoles) {
        WorkspaceMember member = requireWorkspaceMembership(workspaceId, userId);
        boolean permitted = Arrays.asList(allowedRoles).contains(member.getRole());
        if (!permitted) {
            throw new ForbiddenException("Insufficient workspace permissions for this action");
        }
        return member;
    }

    public Project requireProject(UUID projectId) {
        return projectRepository.findByIdWithUsers(projectId)
                .orElseThrow(() -> new ResourceNotFoundException("Project not found"));
    }

    public Project requireProjectAccess(UUID projectId, UUID userId) {
        Project project = requireProject(projectId);
        requireWorkspaceMembership(project.getWorkspace().getId(), userId);
        return project;
    }

    public Project requireProjectManagerOrAdmin(UUID projectId, UUID userId) {
        Project project = requireProject(projectId);
        WorkspaceMember wsMember = requireWorkspaceMembership(project.getWorkspace().getId(), userId);
        if (wsMember.getRole() == WorkspaceRole.WORKSPACE_ADMIN || wsMember.getRole() == WorkspaceRole.PROJECT_MANAGER) {
            return project;
        }
        if (project.getLead() != null && project.getLead().getId().equals(userId)) {
            return project;
        }
        boolean isPm = projectMemberRepository.findByProjectIdAndUserId(projectId, userId)
                .map(pm -> pm.getRole() == ProjectRole.PROJECT_MANAGER)
                .orElse(false);
        if (!isPm) {
            throw new ForbiddenException("Only workspace admins or project managers can perform this action");
        }
        return project;
    }

    public ChatChannel requireChannelAccess(UUID channelId, UUID userId) {
        ChatChannel channel = chatChannelRepository.findById(channelId)
                .orElseThrow(() -> new ResourceNotFoundException("Channel not found"));
        requireWorkspaceMembership(channel.getWorkspace().getId(), userId);
        if (channel.isPrivate() && !channelMemberRepository.existsByChannelIdAndUserId(channelId, userId)) {
            throw new ForbiddenException("You do not have access to this private channel");
        }
        return channel;
    }

    public DirectConversation requireDirectConversationAccess(UUID conversationId, UUID userId) {
        DirectConversation conversation = directConversationRepository.findById(conversationId)
                .orElseThrow(() -> new ResourceNotFoundException("Conversation not found"));
        requireWorkspaceMembership(conversation.getWorkspace().getId(), userId);
        if (!directConversationMemberRepository.existsByConversationIdAndUserId(conversationId, userId)) {
            throw new ForbiddenException("You are not a participant in this conversation");
        }
        return conversation;
    }
}
