package com.teamsync.dto;

import com.teamsync.entity.enums.ChannelType;
import java.time.Instant;
import java.util.UUID;

public record ChatChannelDto(
        UUID id,
        UUID workspaceId,
        UUID projectId,
        String name,
        String description,
        ChannelType type,
        boolean isPrivate,
        long unreadCount,
        Instant createdAt
) {}
