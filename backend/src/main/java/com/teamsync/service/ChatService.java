package com.teamsync.service;

import com.teamsync.dto.*;
import com.teamsync.entity.*;
import com.teamsync.entity.enums.ChannelType;
import com.teamsync.entity.enums.NotificationType;
import com.teamsync.entity.enums.WorkspaceRole;
import com.teamsync.exception.ForbiddenException;
import com.teamsync.exception.ResourceNotFoundException;
import com.teamsync.mapper.DtoMapper;
import com.teamsync.repository.*;
import java.time.Instant;
import java.util.*;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ChatService {

    private final ChatChannelRepository channelRepository;
    private final ChannelMemberRepository channelMemberRepository;
    private final DirectConversationRepository directConversationRepository;
    private final DirectConversationMemberRepository directConversationMemberRepository;
    private final MessageRepository messageRepository;
    private final MessageReadReceiptRepository readReceiptRepository;
    private final WorkspaceMemberRepository workspaceMemberRepository;
    private final AuthorizationService authorizationService;
    private final NotificationService notificationService;
    private final SimpMessagingTemplate messagingTemplate;
    private final DtoMapper mapper;

    public ChatService(
            ChatChannelRepository channelRepository,
            ChannelMemberRepository channelMemberRepository,
            DirectConversationRepository directConversationRepository,
            DirectConversationMemberRepository directConversationMemberRepository,
            MessageRepository messageRepository,
            MessageReadReceiptRepository readReceiptRepository,
            WorkspaceMemberRepository workspaceMemberRepository,
            AuthorizationService authorizationService,
            NotificationService notificationService,
            SimpMessagingTemplate messagingTemplate,
            DtoMapper mapper
    ) {
        this.channelRepository = channelRepository;
        this.channelMemberRepository = channelMemberRepository;
        this.directConversationRepository = directConversationRepository;
        this.directConversationMemberRepository = directConversationMemberRepository;
        this.messageRepository = messageRepository;
        this.readReceiptRepository = readReceiptRepository;
        this.workspaceMemberRepository = workspaceMemberRepository;
        this.authorizationService = authorizationService;
        this.notificationService = notificationService;
        this.messagingTemplate = messagingTemplate;
        this.mapper = mapper;
    }

    public record ChatMessageEvent(String eventType, MessageDto message) {}

    @Transactional(readOnly = true)
    public List<ChatChannelDto> getWorkspaceChannels(UUID workspaceId, UUID userId) {
        authorizationService.requireWorkspaceMembership(workspaceId, userId);
        return channelRepository.findAccessibleChannels(workspaceId, userId).stream()
                .map(channel -> {
                    Instant lastRead = channelMemberRepository.findByChannelIdAndUserId(channel.getId(), userId)
                            .map(ChannelMember::getLastReadAt)
                            .orElse(null);
                    long unread = messageRepository.countUnreadChannelMessages(channel.getId(), userId, lastRead);
                    return mapper.toChatChannelDto(channel, unread);
                })
                .toList();
    }

    @Transactional
    public ChatChannelDto createChannel(UUID workspaceId, UUID userId, CreateChannelRequest request) {
        WorkspaceMember actorMember = authorizationService.requireWorkspaceMembership(workspaceId, userId);
        Workspace ws = actorMember.getWorkspace();
        User creator = actorMember.getUser();

        Project project = null;
        if (request.projectId() != null) {
            project = authorizationService.requireProjectAccess(request.projectId(), userId);
        }

        ChatChannel channel = new ChatChannel();
        channel.setWorkspace(ws);
        channel.setProject(project);
        channel.setName(request.name().trim().toLowerCase().replace(" ", "-"));
        channel.setDescription(request.description() != null ? request.description().trim() : null);
        channel.setType(request.type() != null ? request.type() : ChannelType.WORKSPACE);
        channel.setPrivate(request.isPrivate());
        channel.setCreatedBy(creator);
        ChatChannel saved = channelRepository.save(channel);

        Set<UUID> membersToAdd = new LinkedHashSet<>();
        membersToAdd.add(userId);
        if (request.memberIds() != null) {
            membersToAdd.addAll(request.memberIds());
        }
        for (UUID memberUserId : membersToAdd) {
            authorizationService.requireWorkspaceMembership(workspaceId, memberUserId);
            ChannelMember cm = new ChannelMember();
            cm.setChannel(saved);
            cm.setUser(authorizationService.requireUser(memberUserId));
            cm.setLastReadAt(Instant.now());
            channelMemberRepository.save(cm);
        }

        return mapper.toChatChannelDto(saved, 0L);
    }

    @Transactional
    public void markChannelRead(UUID channelId, UUID userId) {
        ChatChannel channel = authorizationService.requireChannelAccess(channelId, userId);
        User user = authorizationService.requireUser(userId);
        ChannelMember cm = channelMemberRepository.findByChannelIdAndUserId(channelId, userId)
                .orElseGet(() -> {
                    ChannelMember created = new ChannelMember();
                    created.setChannel(channel);
                    created.setUser(user);
                    return created;
                });
        cm.setLastReadAt(Instant.now());
        channelMemberRepository.save(cm);
    }

    @Transactional(readOnly = true)
    public List<DirectConversationDto> getDirectConversations(UUID workspaceId, UUID userId) {
        authorizationService.requireWorkspaceMembership(workspaceId, userId);
        return directConversationRepository.findAllByWorkspaceIdAndUserId(workspaceId, userId).stream()
                .map(conv -> toDirectConversationDto(conv, userId))
                .toList();
    }

    @Transactional
    public DirectConversationDto createOrGetDirectConversation(
            UUID workspaceId, UUID userId, CreateDirectConversationRequest request
    ) {
        WorkspaceMember actorMember = authorizationService.requireWorkspaceMembership(workspaceId, userId);
        Workspace ws = actorMember.getWorkspace();

        Set<UUID> participantIds = new LinkedHashSet<>(request.participantIds());
        participantIds.add(userId);

        for (UUID pid : participantIds) {
            authorizationService.requireWorkspaceMembership(workspaceId, pid);
        }

        if (participantIds.size() == 2) {
            List<UUID> pair = new ArrayList<>(participantIds);
            Optional<DirectConversation> existing = directConversationRepository.findOneToOneConversation(
                    workspaceId, pair.get(0), pair.get(1));
            if (existing.isPresent()) {
                return toDirectConversationDto(existing.get(), userId);
            }
        }

        DirectConversation conv = new DirectConversation();
        conv.setWorkspace(ws);
        conv.setGroup(participantIds.size() > 2);
        conv.setTitle(request.title() != null && !request.title().isBlank() ? request.title().trim() : null);
        DirectConversation saved = directConversationRepository.save(conv);

        for (UUID pid : participantIds) {
            DirectConversationMember member = new DirectConversationMember();
            member.setConversation(saved);
            member.setUser(authorizationService.requireUser(pid));
            member.setLastReadAt(pid.equals(userId) ? Instant.now() : null);
            directConversationMemberRepository.save(member);
        }

        return toDirectConversationDto(saved, userId);
    }

    @Transactional
    public void markDirectConversationRead(UUID conversationId, UUID userId) {
        authorizationService.requireDirectConversationAccess(conversationId, userId);
        DirectConversationMember member = directConversationMemberRepository
                .findByConversationIdAndUserId(conversationId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Conversation membership not found"));
        member.setLastReadAt(Instant.now());
        directConversationMemberRepository.save(member);
    }

    @Transactional(readOnly = true)
    public PageResponse<MessageDto> getChannelMessages(UUID channelId, UUID userId, int page, int size) {
        authorizationService.requireChannelAccess(channelId, userId);
        Page<Message> result = messageRepository.findByChannelIdOrderByCreatedAtDesc(
                channelId, PageRequest.of(page, Math.min(size, 100)));
        return toMessagePage(result);
    }

    @Transactional(readOnly = true)
    public PageResponse<MessageDto> getDirectMessages(UUID conversationId, UUID userId, int page, int size) {
        authorizationService.requireDirectConversationAccess(conversationId, userId);
        Page<Message> result = messageRepository.findByDirectConversationIdOrderByCreatedAtDesc(
                conversationId, PageRequest.of(page, Math.min(size, 100)));
        return toMessagePage(result);
    }

    @Transactional
    public MessageDto sendChannelMessage(UUID channelId, UUID senderId, SendMessageRequest request) {
        ChatChannel channel = authorizationService.requireChannelAccess(channelId, senderId);
        User sender = authorizationService.requireUser(senderId);

        Message msg = new Message();
        msg.setChannel(channel);
        msg.setSender(sender);
        msg.setContent(request.content().trim());
        Message saved = messageRepository.save(msg);

        markChannelRead(channelId, senderId);
        MessageDto dto = toMessageDtoWithReceipts(saved);

        messagingTemplate.convertAndSend(
                "/topic/channel." + channelId,
                new ChatMessageEvent("MESSAGE_CREATED", dto)
        );

        notifyChannelMentions(channel, sender, saved);
        return dto;
    }

    @Transactional
    public MessageDto sendDirectMessage(UUID conversationId, UUID senderId, SendMessageRequest request) {
        DirectConversation conv = authorizationService.requireDirectConversationAccess(conversationId, senderId);
        User sender = authorizationService.requireUser(senderId);

        Message msg = new Message();
        msg.setDirectConversation(conv);
        msg.setSender(sender);
        msg.setContent(request.content().trim());
        Message saved = messageRepository.save(msg);

        conv.setUpdatedAt(Instant.now());
        directConversationRepository.save(conv);
        markDirectConversationRead(conversationId, senderId);

        MessageDto dto = toMessageDtoWithReceipts(saved);

        messagingTemplate.convertAndSend(
                "/topic/dm." + conversationId,
                new ChatMessageEvent("MESSAGE_CREATED", dto)
        );

        List<DirectConversationMember> members = directConversationMemberRepository.findAllByConversationIdWithUser(conversationId);
        for (DirectConversationMember member : members) {
            if (!member.getUser().getId().equals(senderId)) {
                notificationService.notifyUser(
                        member.getUser(),
                        conv.getWorkspace(),
                        NotificationType.NEW_MESSAGE,
                        "New message from " + sender.getFullName(),
                        truncate(saved.getContent(), 120),
                        "DM",
                        conversationId
                );
            }
        }

        return dto;
    }

    @Transactional
    public MessageDto editMessage(UUID messageId, UUID actorId, EditMessageRequest request) {
        Message msg = messageRepository.findById(messageId)
                .orElseThrow(() -> new ResourceNotFoundException("Message not found"));
        verifyMessageMembership(msg, actorId);

        if (!msg.getSender().getId().equals(actorId)) {
            throw new ForbiddenException("You can only edit your own messages");
        }
        if (msg.isDeleted()) {
            throw new ForbiddenException("Cannot edit a deleted message");
        }

        msg.setContent(request.content().trim());
        msg.setEdited(true);
        Message saved = messageRepository.save(msg);
        MessageDto dto = toMessageDtoWithReceipts(saved);
        broadcastMessageEvent(saved, "MESSAGE_UPDATED", dto);
        return dto;
    }

    @Transactional
    public MessageDto deleteMessage(UUID messageId, UUID actorId) {
        Message msg = messageRepository.findById(messageId)
                .orElseThrow(() -> new ResourceNotFoundException("Message not found"));
        UUID workspaceId = verifyMessageMembership(msg, actorId);

        WorkspaceMember member = authorizationService.requireWorkspaceMembership(workspaceId, actorId);
        boolean canDelete = msg.getSender().getId().equals(actorId)
                || member.getRole() == WorkspaceRole.WORKSPACE_ADMIN;
        if (!canDelete) {
            throw new ForbiddenException("Only the sender or a workspace admin can delete this message");
        }

        msg.setDeleted(true);
        Message saved = messageRepository.save(msg);
        MessageDto dto = toMessageDtoWithReceipts(saved);
        broadcastMessageEvent(saved, "MESSAGE_DELETED", dto);
        return dto;
    }

    @Transactional
    public MessageDto markMessageRead(UUID messageId, UUID userId) {
        Message msg = messageRepository.findById(messageId)
                .orElseThrow(() -> new ResourceNotFoundException("Message not found"));
        verifyMessageMembership(msg, userId);

        if (!readReceiptRepository.existsByMessageIdAndUserId(messageId, userId)) {
            MessageReadReceipt receipt = new MessageReadReceipt();
            receipt.setMessage(msg);
            receipt.setUser(authorizationService.requireUser(userId));
            readReceiptRepository.save(receipt);
        }

        MessageDto dto = toMessageDtoWithReceipts(msg);
        broadcastMessageEvent(msg, "MESSAGE_READ", dto);
        return dto;
    }

    private UUID verifyMessageMembership(Message msg, UUID userId) {
        if (msg.getChannel() != null) {
            ChatChannel ch = authorizationService.requireChannelAccess(msg.getChannel().getId(), userId);
            return ch.getWorkspace().getId();
        }
        DirectConversation dc = authorizationService.requireDirectConversationAccess(
                msg.getDirectConversation().getId(), userId);
        return dc.getWorkspace().getId();
    }

    private void broadcastMessageEvent(Message msg, String eventType, MessageDto dto) {
        ChatMessageEvent event = new ChatMessageEvent(eventType, dto);
        if (msg.getChannel() != null) {
            messagingTemplate.convertAndSend("/topic/channel." + msg.getChannel().getId(), event);
        } else if (msg.getDirectConversation() != null) {
            messagingTemplate.convertAndSend("/topic/dm." + msg.getDirectConversation().getId(), event);
        }
    }

    private void notifyChannelMentions(ChatChannel channel, User sender, Message message) {
        String lower = message.getContent().toLowerCase();
        if (!lower.contains("@")) {
            return;
        }
        List<WorkspaceMember> members = workspaceMemberRepository.findAllByWorkspaceIdWithUser(channel.getWorkspace().getId());
        for (WorkspaceMember wm : members) {
            User candidate = wm.getUser();
            if (candidate.getId().equals(sender.getId())) {
                continue;
            }
            if (channel.isPrivate() && !channelMemberRepository.existsByChannelIdAndUserId(channel.getId(), candidate.getId())) {
                continue;
            }
            String firstToken = "@" + candidate.getFullName().split("\\s+")[0].toLowerCase();
            String fullToken = "@" + candidate.getFullName().toLowerCase().replace(" ", "");
            if (lower.contains(firstToken) || lower.contains(fullToken)) {
                notificationService.notifyUser(
                        candidate,
                        channel.getWorkspace(),
                        NotificationType.USER_MENTIONED,
                        "Mentioned in #" + channel.getName(),
                        sender.getFullName() + ": " + truncate(message.getContent(), 100),
                        "CHANNEL",
                        channel.getId()
                );
            }
        }
    }

    private DirectConversationDto toDirectConversationDto(DirectConversation conv, UUID viewerId) {
        List<DirectConversationMember> members = directConversationMemberRepository.findAllByConversationIdWithUser(conv.getId());
        List<UserDto> participants = members.stream()
                .map(m -> mapper.toUserDto(m.getUser()))
                .toList();
        Instant lastRead = members.stream()
                .filter(m -> m.getUser().getId().equals(viewerId))
                .map(DirectConversationMember::getLastReadAt)
                .findFirst()
                .orElse(null);
        long unread = messageRepository.countUnreadDirectMessages(conv.getId(), viewerId, lastRead);
        return new DirectConversationDto(
                conv.getId(),
                conv.getWorkspace().getId(),
                conv.isGroup(),
                conv.getTitle(),
                participants,
                unread,
                conv.getUpdatedAt()
        );
    }

    private PageResponse<MessageDto> toMessagePage(Page<Message> result) {
        List<MessageDto> content = result.getContent().stream()
                .map(this::toMessageDtoWithReceipts)
                .toList();
        return new PageResponse<>(
                content,
                result.getNumber(),
                result.getSize(),
                result.getTotalElements(),
                result.getTotalPages(),
                result.isLast()
        );
    }

    private MessageDto toMessageDtoWithReceipts(Message m) {
        List<UUID> readBy = readReceiptRepository.findAllByMessageIdWithUser(m.getId()).stream()
                .map(r -> r.getUser().getId())
                .toList();
        return mapper.toMessageDto(m, readBy);
    }

    private String truncate(String text, int max) {
        return text.length() <= max ? text : text.substring(0, max - 3) + "...";
    }
}
