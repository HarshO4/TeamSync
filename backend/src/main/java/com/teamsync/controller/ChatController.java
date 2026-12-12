package com.teamsync.controller;

import com.teamsync.dto.*;
import com.teamsync.security.TeamSyncUserDetails;
import com.teamsync.service.ChatService;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class ChatController {

    private final ChatService chatService;

    public ChatController(ChatService chatService) {
        this.chatService = chatService;
    }

    @GetMapping("/workspaces/{workspaceId}/channels")
    public ResponseEntity<List<ChatChannelDto>> getChannels(
            @PathVariable UUID workspaceId,
            @AuthenticationPrincipal TeamSyncUserDetails user
    ) {
        return ResponseEntity.ok(chatService.getWorkspaceChannels(workspaceId, user.getId()));
    }

    @PostMapping("/workspaces/{workspaceId}/channels")
    public ResponseEntity<ChatChannelDto> createChannel(
            @PathVariable UUID workspaceId,
            @AuthenticationPrincipal TeamSyncUserDetails user,
            @Valid @RequestBody CreateChannelRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(chatService.createChannel(workspaceId, user.getId(), request));
    }

    @PostMapping("/channels/{channelId}/read")
    public ResponseEntity<Void> markChannelRead(
            @PathVariable UUID channelId,
            @AuthenticationPrincipal TeamSyncUserDetails user
    ) {
        chatService.markChannelRead(channelId, user.getId());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/channels/{channelId}/messages")
    public ResponseEntity<PageResponse<MessageDto>> getChannelMessages(
            @PathVariable UUID channelId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "40") int size,
            @AuthenticationPrincipal TeamSyncUserDetails user
    ) {
        return ResponseEntity.ok(chatService.getChannelMessages(channelId, user.getId(), page, size));
    }

    @PostMapping("/channels/{channelId}/messages")
    public ResponseEntity<MessageDto> sendChannelMessage(
            @PathVariable UUID channelId,
            @AuthenticationPrincipal TeamSyncUserDetails user,
            @Valid @RequestBody SendMessageRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(chatService.sendChannelMessage(channelId, user.getId(), request));
    }

    @GetMapping("/workspaces/{workspaceId}/direct-conversations")
    public ResponseEntity<List<DirectConversationDto>> getDirectConversations(
            @PathVariable UUID workspaceId,
            @AuthenticationPrincipal TeamSyncUserDetails user
    ) {
        return ResponseEntity.ok(chatService.getDirectConversations(workspaceId, user.getId()));
    }

    @PostMapping("/workspaces/{workspaceId}/direct-conversations")
    public ResponseEntity<DirectConversationDto> createDirectConversation(
            @PathVariable UUID workspaceId,
            @AuthenticationPrincipal TeamSyncUserDetails user,
            @Valid @RequestBody CreateDirectConversationRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(chatService.createOrGetDirectConversation(workspaceId, user.getId(), request));
    }

    @PostMapping("/direct-conversations/{conversationId}/read")
    public ResponseEntity<Void> markDirectRead(
            @PathVariable UUID conversationId,
            @AuthenticationPrincipal TeamSyncUserDetails user
    ) {
        chatService.markDirectConversationRead(conversationId, user.getId());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/direct-conversations/{conversationId}/messages")
    public ResponseEntity<PageResponse<MessageDto>> getDirectMessages(
            @PathVariable UUID conversationId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "40") int size,
            @AuthenticationPrincipal TeamSyncUserDetails user
    ) {
        return ResponseEntity.ok(chatService.getDirectMessages(conversationId, user.getId(), page, size));
    }

    @PostMapping("/direct-conversations/{conversationId}/messages")
    public ResponseEntity<MessageDto> sendDirectMessage(
            @PathVariable UUID conversationId,
            @AuthenticationPrincipal TeamSyncUserDetails user,
            @Valid @RequestBody SendMessageRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(chatService.sendDirectMessage(conversationId, user.getId(), request));
    }

    @PutMapping("/messages/{messageId}")
    public ResponseEntity<MessageDto> editMessage(
            @PathVariable UUID messageId,
            @AuthenticationPrincipal TeamSyncUserDetails user,
            @Valid @RequestBody EditMessageRequest request
    ) {
        return ResponseEntity.ok(chatService.editMessage(messageId, user.getId(), request));
    }

    @DeleteMapping("/messages/{messageId}")
    public ResponseEntity<MessageDto> deleteMessage(
            @PathVariable UUID messageId,
            @AuthenticationPrincipal TeamSyncUserDetails user
    ) {
        return ResponseEntity.ok(chatService.deleteMessage(messageId, user.getId()));
    }

    @PostMapping("/messages/{messageId}/read")
    public ResponseEntity<MessageDto> markMessageRead(
            @PathVariable UUID messageId,
            @AuthenticationPrincipal TeamSyncUserDetails user
    ) {
        return ResponseEntity.ok(chatService.markMessageRead(messageId, user.getId()));
    }
}
