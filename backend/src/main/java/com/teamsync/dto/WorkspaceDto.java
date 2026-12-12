package com.teamsync.dto;

import com.teamsync.entity.enums.WorkspaceRole;
import java.time.Instant;
import java.util.UUID;

public record WorkspaceDto(
        UUID id,
        String name,
        String slug,
        String description,
        UUID ownerId,
        WorkspaceRole currentUserRole,
        long memberCount,
        long projectCount,
        Instant createdAt,
        Instant updatedAt
) {}
