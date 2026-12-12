package com.teamsync.websocket;

import com.teamsync.security.CustomUserDetailsService;
import com.teamsync.security.JwtService;
import com.teamsync.security.TeamSyncUserDetails;
import com.teamsync.service.AuthorizationService;
import java.security.Principal;
import java.util.UUID;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.MessagingException;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.stereotype.Component;

@Component
public class WebSocketAuthChannelInterceptor implements ChannelInterceptor {

    private final JwtService jwtService;
    private final CustomUserDetailsService userDetailsService;
    private final AuthorizationService authorizationService;

    public WebSocketAuthChannelInterceptor(
            JwtService jwtService,
            CustomUserDetailsService userDetailsService,
            AuthorizationService authorizationService
    ) {
        this.jwtService = jwtService;
        this.userDetailsService = userDetailsService;
        this.authorizationService = authorizationService;
    }

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (accessor == null || accessor.getCommand() == null) {
            return message;
        }

        if (StompCommand.CONNECT.equals(accessor.getCommand())) {
            String authHeader = accessor.getFirstNativeHeader("Authorization");
            if (authHeader == null || !authHeader.startsWith("Bearer ")) {
                throw new MessagingException("Missing Authorization header for WebSocket connection");
            }
            String token = authHeader.substring(7);
            if (!jwtService.isValid(token)) {
                throw new MessagingException("Invalid or expired JWT token");
            }
            UUID userId = jwtService.extractUserId(token);
            TeamSyncUserDetails userDetails = userDetailsService.loadUserById(userId);
            if (!userDetails.isEnabled()) {
                throw new MessagingException("User account is disabled");
            }
            UsernamePasswordAuthenticationToken auth = new UsernamePasswordAuthenticationToken(
                    userDetails, null, userDetails.getAuthorities());
            accessor.setUser(auth);
        } else if (StompCommand.SUBSCRIBE.equals(accessor.getCommand())) {
            UUID userId = requireAuthenticatedUserId(accessor.getUser());
            String dest = accessor.getDestination();
            if (dest != null) {
                authorizeSubscription(dest, userId);
            }
        } else if (StompCommand.SEND.equals(accessor.getCommand())) {
            requireAuthenticatedUserId(accessor.getUser());
        }

        return message;
    }

    private UUID requireAuthenticatedUserId(Principal principal) {
        if (principal instanceof UsernamePasswordAuthenticationToken auth
                && auth.getPrincipal() instanceof TeamSyncUserDetails userDetails) {
            return userDetails.getId();
        }
        throw new MessagingException("Unauthenticated WebSocket operation");
    }

    private void authorizeSubscription(String destination, UUID userId) {
        try {
            if (destination.startsWith("/topic/channel.")) {
                String rawId = destination.substring("/topic/channel.".length()).split("\\.")[0];
                authorizationService.requireChannelAccess(UUID.fromString(rawId), userId);
            } else if (destination.startsWith("/topic/dm.")) {
                String rawId = destination.substring("/topic/dm.".length()).split("\\.")[0];
                authorizationService.requireDirectConversationAccess(UUID.fromString(rawId), userId);
            } else if (destination.startsWith("/topic/workspace.")) {
                String rawId = destination.substring("/topic/workspace.".length()).split("\\.")[0];
                authorizationService.requireWorkspaceMembership(UUID.fromString(rawId), userId);
            } else if (destination.startsWith("/topic/project.")) {
                String rawId = destination.substring("/topic/project.".length()).split("\\.")[0];
                authorizationService.requireProjectAccess(UUID.fromString(rawId), userId);
            } else if (destination.startsWith("/topic/user.")) {
                String rawId = destination.substring("/topic/user.".length()).split("\\.")[0];
                if (!UUID.fromString(rawId).equals(userId)) {
                    throw new MessagingException("Cannot subscribe to another user's private feed");
                }
            } else {
                throw new MessagingException("Unknown subscription destination: " + destination);
            }
        } catch (MessagingException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new MessagingException("Unauthorized subscription to " + destination + ": " + ex.getMessage());
        }
    }
}
