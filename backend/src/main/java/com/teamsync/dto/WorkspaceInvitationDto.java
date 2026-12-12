package com.teamsync.dto;

import com.teamsync.entity.enums.InvitationStatus;
import com.teamsync.entity.enums.WorkspaceRole;
import java.time.Instant;
import java.util.UUID;

public record WorkspaceInvitationDto(
        UUID id,
        UUID workspaceId,
        String workspaceName,
        String inviteCode,
        String email,
        WorkspaceRole role,
        InvitationStatus status,
        String createdByName,
        Instant expiresAt,
        Instant createdAt
) {}
