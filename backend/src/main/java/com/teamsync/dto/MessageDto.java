package com.teamsync.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record MessageDto(
        UUID id,
        UUID channelId,
        UUID directConversationId,
        UUID senderId,
        String senderName,
        String senderAvatarUrl,
        String content,
        boolean edited,
        boolean deleted,
        List<UUID> readByUserIds,
        Instant createdAt,
        Instant updatedAt
) {}
