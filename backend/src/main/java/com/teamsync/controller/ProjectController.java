package com.teamsync.controller;

import com.teamsync.dto.*;
import com.teamsync.entity.enums.ProjectStatus;
import com.teamsync.security.TeamSyncUserDetails;
import com.teamsync.service.ActivityLogService;
import com.teamsync.service.ProjectService;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class ProjectController {

    private final ProjectService projectService;
    private final ActivityLogService activityLogService;

    public ProjectController(ProjectService projectService, ActivityLogService activityLogService) {
        this.projectService = projectService;
        this.activityLogService = activityLogService;
    }

    @PostMapping("/workspaces/{workspaceId}/projects")
    public ResponseEntity<ProjectDto> create(
            @PathVariable UUID workspaceId,
            @AuthenticationPrincipal TeamSyncUserDetails user,
            @Valid @RequestBody CreateProjectRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(projectService.createProject(workspaceId, user.getId(), request));
    }

    @GetMapping("/workspaces/{workspaceId}/projects")
    public ResponseEntity<List<ProjectDto>> listByWorkspace(
            @PathVariable UUID workspaceId,
            @RequestParam(required = false) ProjectStatus status,
            @AuthenticationPrincipal TeamSyncUserDetails user
    ) {
        return ResponseEntity.ok(projectService.getWorkspaceProjects(workspaceId, user.getId(), status));
    }

    @GetMapping("/projects/{id}")
    public ResponseEntity<ProjectDto> getOne(
            @PathVariable UUID id,
            @AuthenticationPrincipal TeamSyncUserDetails user
    ) {
        return ResponseEntity.ok(projectService.getProject(id, user.getId()));
    }

    @PutMapping("/projects/{id}")
    public ResponseEntity<ProjectDto> update(
            @PathVariable UUID id,
            @AuthenticationPrincipal TeamSyncUserDetails user,
            @Valid @RequestBody UpdateProjectRequest request
    ) {
        return ResponseEntity.ok(projectService.updateProject(id, user.getId(), request));
    }

    @DeleteMapping("/projects/{id}")
    public ResponseEntity<Void> delete(
            @PathVariable UUID id,
            @AuthenticationPrincipal TeamSyncUserDetails user
    ) {
        projectService.deleteProject(id, user.getId());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/projects/{id}/members")
    public ResponseEntity<List<ProjectMemberDto>> members(
            @PathVariable UUID id,
            @AuthenticationPrincipal TeamSyncUserDetails user
    ) {
        return ResponseEntity.ok(projectService.getProjectMembers(id, user.getId()));
    }

    @PostMapping("/projects/{id}/members")
    public ResponseEntity<ProjectMemberDto> addMember(
            @PathVariable UUID id,
            @AuthenticationPrincipal TeamSyncUserDetails user,
            @Valid @RequestBody AddProjectMemberRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(projectService.addProjectMember(id, user.getId(), request));
    }

    @DeleteMapping("/projects/{id}/members/{userId}")
    public ResponseEntity<Void> removeMember(
            @PathVariable UUID id,
            @PathVariable UUID userId,
            @AuthenticationPrincipal TeamSyncUserDetails actor
    ) {
        projectService.removeProjectMember(id, userId, actor.getId());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/projects/{id}/activity")
    public ResponseEntity<List<ActivityLogDto>> activity(
            @PathVariable UUID id,
            @RequestParam(defaultValue = "20") int limit,
            @AuthenticationPrincipal TeamSyncUserDetails user
    ) {
        return ResponseEntity.ok(activityLogService.getProjectActivity(id, user.getId(), limit));
    }
}
