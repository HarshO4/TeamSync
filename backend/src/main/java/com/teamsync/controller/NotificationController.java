package com.teamsync.controller;

import com.teamsync.dto.NotificationDto;
import com.teamsync.dto.PageResponse;
import com.teamsync.security.TeamSyncUserDetails;
import com.teamsync.service.NotificationService;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

    private final NotificationService notificationService;

    public NotificationController(NotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @GetMapping
    public ResponseEntity<PageResponse<NotificationDto>> list(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "30") int size,
            @AuthenticationPrincipal TeamSyncUserDetails user
    ) {
        return ResponseEntity.ok(notificationService.getMyNotifications(user.getId(), page, size));
    }

    @GetMapping("/unread-count")
    public ResponseEntity<Map<String, Long>> unreadCount(@AuthenticationPrincipal TeamSyncUserDetails user) {
        return ResponseEntity.ok(Map.of("count", notificationService.getUnreadCount(user.getId())));
    }

    @PatchMapping("/{id}/read")
    public ResponseEntity<NotificationDto> markRead(
            @PathVariable UUID id,
            @AuthenticationPrincipal TeamSyncUserDetails user
    ) {
        return ResponseEntity.ok(notificationService.markAsRead(id, user.getId()));
    }

    @PatchMapping("/read-all")
    public ResponseEntity<Map<String, Integer>> markAllRead(@AuthenticationPrincipal TeamSyncUserDetails user) {
        int updated = notificationService.markAllAsRead(user.getId());
        return ResponseEntity.ok(Map.of("updated", updated));
    }
}
