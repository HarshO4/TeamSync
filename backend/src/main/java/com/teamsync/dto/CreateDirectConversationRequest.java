package com.teamsync.dto;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;

public record CreateDirectConversationRequest(
        @NotEmpty(message = "At least one participant is required")
        List<UUID> participantIds,

        @Size(max = 150, message = "Title must be at most 150 characters")
        String title
) {}
