package com.teamsync.dto;

import com.teamsync.entity.enums.NotificationType;
import java.time.Instant;
import java.util.UUID;

public record NotificationDto(
        UUID id,
        UUID workspaceId,
        NotificationType type,
        String title,
        String message,
        String referenceType,
        UUID referenceId,
        boolean isRead,
        Instant createdAt
) {}
