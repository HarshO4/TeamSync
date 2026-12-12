package com.teamsync.dto;

import com.teamsync.entity.enums.EntityType;
import java.time.Instant;
import java.util.UUID;

public record ActivityLogDto(
        UUID id,
        UUID workspaceId,
        UUID projectId,
        UUID actorId,
        String actorName,
        String actorAvatarUrl,
        EntityType entityType,
        UUID entityId,
        String action,
        String details,
        Instant createdAt
) {}
