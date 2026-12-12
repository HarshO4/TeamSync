package com.teamsync.dto;

import jakarta.validation.constraints.NotBlank;

public record AcceptInvitationRequest(
        @NotBlank(message = "Invite code is required")
        String inviteCode
) {}
