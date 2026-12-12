package com.teamsync.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CreateLabelRequest(
        @NotBlank(message = "Label name is required")
        @Size(min = 1, max = 64, message = "Label name must be at most 64 characters")
        String name,

        @NotBlank(message = "Label color is required")
        @Size(max = 32, message = "Label color must be at most 32 characters")
        String color
) {}
