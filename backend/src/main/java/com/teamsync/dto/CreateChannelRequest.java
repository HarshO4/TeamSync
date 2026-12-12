package com.teamsync.dto;

import com.teamsync.entity.enums.ChannelType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;

public record CreateChannelRequest(
        @NotBlank(message = "Channel name is required")
        @Size(min = 2, max = 100, message = "Channel name must be between 2 and 100 characters")
        String name,

        @Size(max = 500, message = "Description must be at most 500 characters")
        String description,

        ChannelType type,
        boolean isPrivate,
        UUID projectId,
        List<UUID> memberIds
) {}
