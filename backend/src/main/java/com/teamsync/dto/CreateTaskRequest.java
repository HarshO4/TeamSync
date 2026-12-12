package com.teamsync.dto;

import com.teamsync.entity.enums.TaskPriority;
import com.teamsync.entity.enums.TaskStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public record CreateTaskRequest(
        @NotBlank(message = "Task title is required")
        @Size(min = 2, max = 255, message = "Task title must be between 2 and 255 characters")
        String title,

        @Size(max = 5000, message = "Description must be at most 5000 characters")
        String description,

        TaskStatus status,
        TaskPriority priority,
        UUID assigneeId,
        LocalDate dueDate,
        List<UUID> labelIds
) {}
