package com.teamsync.dto;

import com.teamsync.entity.enums.TaskPriority;
import com.teamsync.entity.enums.TaskStatus;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public record TaskDto(
        UUID id,
        UUID projectId,
        String projectName,
        String projectKey,
        String title,
        String description,
        TaskStatus status,
        TaskPriority priority,
        Integer position,
        UUID assigneeId,
        String assigneeName,
        String assigneeAvatarUrl,
        UUID reporterId,
        String reporterName,
        LocalDate dueDate,
        List<TaskLabelDto> labels,
        Instant createdAt,
        Instant updatedAt
) {}
