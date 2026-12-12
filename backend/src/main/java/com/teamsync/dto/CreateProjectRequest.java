package com.teamsync.dto;

import com.teamsync.entity.enums.ProjectStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.UUID;

public record CreateProjectRequest(
        @NotBlank(message = "Project name is required")
        @Size(min = 2, max = 150, message = "Project name must be between 2 and 150 characters")
        String name,

        @NotBlank(message = "Project key is required")
        @Pattern(regexp = "^[A-Z0-9]{2,10}$", message = "Project key must be 2-10 uppercase letters or digits")
        String projectKey,

        @Size(max = 2000, message = "Description must be at most 2000 characters")
        String description,

        ProjectStatus status,
        LocalDate startDate,
        LocalDate dueDate,
        UUID leadId
) {}
