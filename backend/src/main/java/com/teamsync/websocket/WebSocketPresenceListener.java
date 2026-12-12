package com.teamsync.websocket;

import com.teamsync.dto.PresenceEventDto;
import com.teamsync.entity.Workspace;
import com.teamsync.entity.enums.PresenceStatus;
import com.teamsync.repository.WorkspaceRepository;
import com.teamsync.security.TeamSyncUserDetails;
import com.teamsync.service.PresenceService;
import java.security.Principal;
import java.util.List;
import java.util.UUID;
import org.springframework.context.event.EventListener;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.messaging.SessionConnectedEvent;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;

@Component
public class WebSocketPresenceListener {

    private final PresenceService presenceService;
    private final WorkspaceRepository workspaceRepository;
    private final SimpMessagingTemplate messagingTemplate;

    public WebSocketPresenceListener(
            PresenceService presenceService,
            WorkspaceRepository workspaceRepository,
            SimpMessagingTemplate messagingTemplate
    ) {
        this.presenceService = presenceService;
        this.workspaceRepository = workspaceRepository;
        this.messagingTemplate = messagingTemplate;
    }

    @EventListener
    public void handleSessionConnected(SessionConnectedEvent event) {
        StompHeaderAccessor accessor = StompHeaderAccessor.wrap(event.getMessage());
        UUID userId = extractUserId(accessor.getUser());
        String sessionId = accessor.getSessionId();
        if (userId != null && sessionId != null) {
            PresenceStatus status = presenceService.sessionConnected(userId, sessionId);
            broadcastPresence(userId, status);
        }
    }

    @EventListener
    public void handleSessionDisconnected(SessionDisconnectEvent event) {
        StompHeaderAccessor accessor = StompHeaderAccessor.wrap(event.getMessage());
        UUID userId = extractUserId(accessor.getUser());
        String sessionId = accessor.getSessionId();
        if (userId != null && sessionId != null) {
            PresenceStatus status = presenceService.sessionDisconnected(userId, sessionId);
            broadcastPresence(userId, status);
        }
    }

    public void broadcastPresence(UUID userId, PresenceStatus status) {
        List<Workspace> workspaces = workspaceRepository.findAllByMemberUserId(userId);
        PresenceEventDto payload = new PresenceEventDto(userId, status);
        for (Workspace ws : workspaces) {
            messagingTemplate.convertAndSend("/topic/workspace." + ws.getId() + ".presence", payload);
        }
    }

    private UUID extractUserId(Principal principal) {
        if (principal instanceof UsernamePasswordAuthenticationToken auth
                && auth.getPrincipal() instanceof TeamSyncUserDetails userDetails) {
            return userDetails.getId();
        }
        return null;
    }
}
