package com.teamsync.controller;

import com.teamsync.dto.*;
import com.teamsync.security.TeamSyncUserDetails;
import com.teamsync.service.ActivityLogService;
import com.teamsync.service.DashboardService;
import com.teamsync.service.WorkspaceService;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class WorkspaceController {

    private final WorkspaceService workspaceService;
    private final DashboardService dashboardService;
    private final ActivityLogService activityLogService;

    public WorkspaceController(
            WorkspaceService workspaceService,
            DashboardService dashboardService,
            ActivityLogService activityLogService
    ) {
        this.workspaceService = workspaceService;
        this.dashboardService = dashboardService;
        this.activityLogService = activityLogService;
    }

    @PostMapping("/workspaces")
    public ResponseEntity<WorkspaceDto> create(
            @AuthenticationPrincipal TeamSyncUserDetails user,
            @Valid @RequestBody CreateWorkspaceRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(workspaceService.createWorkspace(user.getId(), request));
    }

    @GetMapping("/workspaces")
    public ResponseEntity<List<WorkspaceDto>> listMine(@AuthenticationPrincipal TeamSyncUserDetails user) {
        return ResponseEntity.ok(workspaceService.getMyWorkspaces(user.getId()));
    }

    @GetMapping("/workspaces/{id}")
    public ResponseEntity<WorkspaceDto> getOne(
            @PathVariable UUID id,
            @AuthenticationPrincipal TeamSyncUserDetails user
    ) {
        return ResponseEntity.ok(workspaceService.getWorkspace(id, user.getId()));
    }

    @PutMapping("/workspaces/{id}")
    public ResponseEntity<WorkspaceDto> update(
            @PathVariable UUID id,
            @AuthenticationPrincipal TeamSyncUserDetails user,
            @Valid @RequestBody UpdateWorkspaceRequest request
    ) {
        return ResponseEntity.ok(workspaceService.updateWorkspace(id, user.getId(), request));
    }

    @DeleteMapping("/workspaces/{id}")
    public ResponseEntity<Void> delete(
            @PathVariable UUID id,
            @AuthenticationPrincipal TeamSyncUserDetails user
    ) {
        workspaceService.deleteWorkspace(id, user.getId());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/workspaces/{id}/members")
    public ResponseEntity<List<WorkspaceMemberDto>> members(
            @PathVariable UUID id,
            @AuthenticationPrincipal TeamSyncUserDetails user
    ) {
        return ResponseEntity.ok(workspaceService.getMembers(id, user.getId()));
    }

    @PatchMapping("/workspaces/{id}/members/{userId}/role")
    public ResponseEntity<WorkspaceMemberDto> updateMemberRole(
            @PathVariable UUID id,
            @PathVariable UUID userId,
            @AuthenticationPrincipal TeamSyncUserDetails actor,
            @Valid @RequestBody UpdateMemberRoleRequest request
    ) {
        return ResponseEntity.ok(workspaceService.updateMemberRole(id, userId, actor.getId(), request));
    }

    @DeleteMapping("/workspaces/{id}/members/{userId}")
    public ResponseEntity<Void> removeMember(
            @PathVariable UUID id,
            @PathVariable UUID userId,
            @AuthenticationPrincipal TeamSyncUserDetails actor
    ) {
        workspaceService.removeMember(id, userId, actor.getId());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/workspaces/{id}/invitations")
    public ResponseEntity<WorkspaceInvitationDto> createInvitation(
            @PathVariable UUID id,
            @AuthenticationPrincipal TeamSyncUserDetails actor,
            @Valid @RequestBody CreateInvitationRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(workspaceService.createInvitation(id, actor.getId(), request));
    }

    @GetMapping("/workspaces/{id}/invitations")
    public ResponseEntity<List<WorkspaceInvitationDto>> getPendingInvitations(
            @PathVariable UUID id,
            @AuthenticationPrincipal TeamSyncUserDetails actor
    ) {
        return ResponseEntity.ok(workspaceService.getPendingInvitations(id, actor.getId()));
    }

    @DeleteMapping("/workspaces/{id}/invitations/{invitationId}")
    public ResponseEntity<Void> revokeInvitation(
            @PathVariable UUID id,
            @PathVariable UUID invitationId,
            @AuthenticationPrincipal TeamSyncUserDetails actor
    ) {
        workspaceService.revokeInvitation(id, invitationId, actor.getId());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/invitations/me")
    public ResponseEntity<List<WorkspaceInvitationDto>> getMyInvitations(
            @AuthenticationPrincipal TeamSyncUserDetails user
    ) {
        return ResponseEntity.ok(workspaceService.getMyPendingInvitations(user.getId()));
    }

    @PostMapping("/invitations/accept")
    public ResponseEntity<WorkspaceDto> acceptInvitation(
            @AuthenticationPrincipal TeamSyncUserDetails user,
            @Valid @RequestBody AcceptInvitationRequest request
    ) {
        return ResponseEntity.ok(workspaceService.acceptInvitation(user.getId(), request));
    }

    @GetMapping("/workspaces/{id}/dashboard")
    public ResponseEntity<DashboardDto> dashboard(
            @PathVariable UUID id,
            @AuthenticationPrincipal TeamSyncUserDetails user
    ) {
        return ResponseEntity.ok(dashboardService.getWorkspaceDashboard(id, user.getId()));
    }

    @GetMapping("/workspaces/{id}/activity")
    public ResponseEntity<List<ActivityLogDto>> activity(
            @PathVariable UUID id,
            @RequestParam(defaultValue = "25") int limit,
            @AuthenticationPrincipal TeamSyncUserDetails user
    ) {
        return ResponseEntity.ok(activityLogService.getWorkspaceActivity(id, user.getId(), limit));
    }

    @GetMapping("/workspaces/{id}/search")
    public ResponseEntity<SearchResultDto> search(
            @PathVariable UUID id,
            @RequestParam(defaultValue = "") String q,
            @AuthenticationPrincipal TeamSyncUserDetails user
    ) {
        return ResponseEntity.ok(dashboardService.searchWorkspace(id, user.getId(), q));
    }
}
