package com.teamsync.dto;

import java.util.UUID;

public record TypingEventDto(
        UUID targetId,
        String targetType,
        UUID userId,
        String userName,
        boolean typing
) {}
