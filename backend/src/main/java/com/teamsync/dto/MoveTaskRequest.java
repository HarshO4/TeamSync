package com.teamsync.dto;

import com.teamsync.entity.enums.TaskStatus;
import jakarta.validation.constraints.NotNull;

public record MoveTaskRequest(
        @NotNull(message = "Target status is required")
        TaskStatus status,

        Integer position
) {}
