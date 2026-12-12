package com.teamsync.websocket;

import com.teamsync.dto.SendMessageRequest;
import com.teamsync.dto.TypingEventDto;
import com.teamsync.entity.User;
import com.teamsync.entity.enums.PresenceStatus;
import com.teamsync.security.TeamSyncUserDetails;
import com.teamsync.service.AuthorizationService;
import com.teamsync.service.ChatService;
import com.teamsync.service.PresenceService;
import jakarta.validation.Valid;
import java.security.Principal;
import java.util.UUID;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.stereotype.Controller;

@Controller
public class StompChatController {

    private final ChatService chatService;
    private final AuthorizationService authorizationService;
    private final PresenceService presenceService;
    private final WebSocketPresenceListener presenceListener;
    private final SimpMessagingTemplate messagingTemplate;

    public StompChatController(
            ChatService chatService,
            AuthorizationService authorizationService,
            PresenceService presenceService,
            WebSocketPresenceListener presenceListener,
            SimpMessagingTemplate messagingTemplate
    ) {
        this.chatService = chatService;
        this.authorizationService = authorizationService;
        this.presenceService = presenceService;
        this.presenceListener = presenceListener;
        this.messagingTemplate = messagingTemplate;
    }

    public record TypingPayload(boolean typing) {}
    public record PresenceUpdatePayload(PresenceStatus status) {}

    @MessageMapping("/chat.channel.{channelId}.send")
    public void sendChannelMessage(
            @DestinationVariable UUID channelId,
            @Valid @Payload SendMessageRequest request,
            Principal principal
    ) {
        UUID userId = requireUserId(principal);
        chatService.sendChannelMessage(channelId, userId, request);
    }

    @MessageMapping("/chat.dm.{conversationId}.send")
    public void sendDirectMessage(
            @DestinationVariable UUID conversationId,
            @Valid @Payload SendMessageRequest request,
            Principal principal
    ) {
        UUID userId = requireUserId(principal);
        chatService.sendDirectMessage(conversationId, userId, request);
    }

    @MessageMapping("/chat.channel.{channelId}.typing")
    public void sendChannelTyping(
            @DestinationVariable UUID channelId,
            @Payload TypingPayload payload,
            Principal principal
    ) {
        UUID userId = requireUserId(principal);
        authorizationService.requireChannelAccess(channelId, userId);
        User user = authorizationService.requireUser(userId);
        messagingTemplate.convertAndSend(
                "/topic/channel." + channelId + ".typing",
                new TypingEventDto(channelId, "CHANNEL", userId, user.getFullName(), payload.typing())
        );
    }

    @MessageMapping("/chat.dm.{conversationId}.typing")
    public void sendDirectTyping(
            @DestinationVariable UUID conversationId,
            @Payload TypingPayload payload,
            Principal principal
    ) {
        UUID userId = requireUserId(principal);
        authorizationService.requireDirectConversationAccess(conversationId, userId);
        User user = authorizationService.requireUser(userId);
        messagingTemplate.convertAndSend(
                "/topic/dm." + conversationId + ".typing",
                new TypingEventDto(conversationId, "DM", userId, user.getFullName(), payload.typing())
        );
    }

    @MessageMapping("/presence.status")
    public void updatePresence(@Payload PresenceUpdatePayload payload, Principal principal) {
        UUID userId = requireUserId(principal);
        PresenceStatus updated = presenceService.setManualStatus(userId, payload.status());
        presenceListener.broadcastPresence(userId, updated);
    }

    private UUID requireUserId(Principal principal) {
        if (principal instanceof UsernamePasswordAuthenticationToken auth
                && auth.getPrincipal() instanceof TeamSyncUserDetails details) {
            return details.getId();
        }
        throw new IllegalStateException("Authenticated principal required");
    }
}
