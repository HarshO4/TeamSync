package com.teamsync.dto;

import com.teamsync.entity.enums.PresenceStatus;
import com.teamsync.entity.enums.WorkspaceRole;
import java.time.Instant;
import java.util.UUID;

public record WorkspaceMemberDto(
        UUID id,
        UUID userId,
        String fullName,
        String email,
        String avatarUrl,
        String jobTitle,
        WorkspaceRole role,
        PresenceStatus presence,
        Instant joinedAt
) {}
