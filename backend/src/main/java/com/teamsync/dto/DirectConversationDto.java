package com.teamsync.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record DirectConversationDto(
        UUID id,
        UUID workspaceId,
        boolean isGroup,
        String title,
        List<UserDto> participants,
        long unreadCount,
        Instant updatedAt
) {}
