package com.teamsync.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record UpdateProfileRequest(
        @NotBlank(message = "Full name is required")
        @Size(min = 2, max = 120, message = "Full name must be between 2 and 120 characters")
        String fullName,

        @Size(max = 512, message = "Avatar URL must be at most 512 characters")
        String avatarUrl,

        @Size(max = 120, message = "Job title must be at most 120 characters")
        String jobTitle,

        @Size(max = 500, message = "Bio must be at most 500 characters")
        String bio
) {}
