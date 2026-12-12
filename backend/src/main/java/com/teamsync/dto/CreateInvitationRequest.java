package com.teamsync.dto;

import com.teamsync.entity.enums.WorkspaceRole;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotNull;

public record CreateInvitationRequest(
        @Email(message = "Please enter a valid email address")
        String email,

        @NotNull(message = "Role is required")
        WorkspaceRole role
) {}
