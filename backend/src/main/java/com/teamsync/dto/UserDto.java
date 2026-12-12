package com.teamsync.dto;

import com.teamsync.entity.enums.GlobalRole;
import com.teamsync.entity.enums.PresenceStatus;
import java.time.Instant;
import java.util.UUID;

public record UserDto(
        UUID id,
        String email,
        String fullName,
        String avatarUrl,
        String jobTitle,
        String bio,
        GlobalRole globalRole,
        PresenceStatus presence,
        Instant createdAt
) {}
