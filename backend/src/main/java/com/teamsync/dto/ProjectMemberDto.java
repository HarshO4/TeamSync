package com.teamsync.dto;

import com.teamsync.entity.enums.ProjectRole;
import java.time.Instant;
import java.util.UUID;

public record ProjectMemberDto(
        UUID id,
        UUID userId,
        String fullName,
        String email,
        String avatarUrl,
        ProjectRole role,
        Instant joinedAt
) {}
