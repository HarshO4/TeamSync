package com.teamsync.dto;

import com.teamsync.entity.enums.ProjectStatus;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record ProjectDto(
        UUID id,
        UUID workspaceId,
        String name,
        String projectKey,
        String description,
        ProjectStatus status,
        LocalDate startDate,
        LocalDate dueDate,
        UUID leadId,
        String leadName,
        long totalTasks,
        long completedTasks,
        Instant createdAt,
        Instant updatedAt
) {}
