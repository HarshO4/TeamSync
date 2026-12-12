package com.teamsync.dto;

import com.teamsync.entity.enums.PresenceStatus;
import java.util.UUID;

public record PresenceEventDto(
        UUID userId,
        PresenceStatus status
) {}
