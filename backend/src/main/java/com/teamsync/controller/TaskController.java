package com.teamsync.controller;

import com.teamsync.dto.*;
import com.teamsync.entity.enums.TaskPriority;
import com.teamsync.entity.enums.TaskStatus;
import com.teamsync.security.TeamSyncUserDetails;
import com.teamsync.service.TaskService;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class TaskController {

    private final TaskService taskService;

    public TaskController(TaskService taskService) {
        this.taskService = taskService;
    }

    @PostMapping("/projects/{projectId}/tasks")
    public ResponseEntity<TaskDto> create(
            @PathVariable UUID projectId,
            @AuthenticationPrincipal TeamSyncUserDetails user,
            @Valid @RequestBody CreateTaskRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(taskService.createTask(projectId, user.getId(), request));
    }

    @GetMapping("/projects/{projectId}/tasks")
    public ResponseEntity<List<TaskDto>> listByProject(
            @PathVariable UUID projectId,
            @RequestParam(required = false) TaskStatus status,
            @RequestParam(required = false) TaskPriority priority,
            @RequestParam(required = false) UUID assigneeId,
            @RequestParam(required = false) String q,
            @AuthenticationPrincipal TeamSyncUserDetails user
    ) {
        return ResponseEntity.ok(taskService.getProjectTasks(projectId, user.getId(), status, priority, assigneeId, q));
    }

    @GetMapping("/workspaces/{workspaceId}/tasks")
    public ResponseEntity<List<TaskDto>> listByWorkspace(
            @PathVariable UUID workspaceId,
            @AuthenticationPrincipal TeamSyncUserDetails user
    ) {
        return ResponseEntity.ok(taskService.getWorkspaceTasks(workspaceId, user.getId()));
    }

    @GetMapping("/tasks/{id}")
    public ResponseEntity<TaskDto> getOne(
            @PathVariable UUID id,
            @AuthenticationPrincipal TeamSyncUserDetails user
    ) {
        return ResponseEntity.ok(taskService.getTask(id, user.getId()));
    }

    @PutMapping("/tasks/{id}")
    public ResponseEntity<TaskDto> update(
            @PathVariable UUID id,
            @AuthenticationPrincipal TeamSyncUserDetails user,
            @Valid @RequestBody UpdateTaskRequest request
    ) {
        return ResponseEntity.ok(taskService.updateTask(id, user.getId(), request));
    }

    @PatchMapping("/tasks/{id}/move")
    public ResponseEntity<TaskDto> move(
            @PathVariable UUID id,
            @AuthenticationPrincipal TeamSyncUserDetails user,
            @Valid @RequestBody MoveTaskRequest request
    ) {
        return ResponseEntity.ok(taskService.moveTask(id, user.getId(), request));
    }

    @DeleteMapping("/tasks/{id}")
    public ResponseEntity<Void> delete(
            @PathVariable UUID id,
            @AuthenticationPrincipal TeamSyncUserDetails user
    ) {
        taskService.deleteTask(id, user.getId());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/projects/{projectId}/labels")
    public ResponseEntity<List<TaskLabelDto>> labels(
            @PathVariable UUID projectId,
            @AuthenticationPrincipal TeamSyncUserDetails user
    ) {
        return ResponseEntity.ok(taskService.getProjectLabels(projectId, user.getId()));
    }

    @PostMapping("/projects/{projectId}/labels")
    public ResponseEntity<TaskLabelDto> createLabel(
            @PathVariable UUID projectId,
            @AuthenticationPrincipal TeamSyncUserDetails user,
            @Valid @RequestBody CreateLabelRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(taskService.createLabel(projectId, user.getId(), request));
    }

    @GetMapping("/tasks/{id}/comments")
    public ResponseEntity<List<TaskCommentDto>> comments(
            @PathVariable UUID id,
            @AuthenticationPrincipal TeamSyncUserDetails user
    ) {
        return ResponseEntity.ok(taskService.getComments(id, user.getId()));
    }

    @PostMapping("/tasks/{id}/comments")
    public ResponseEntity<TaskCommentDto> addComment(
            @PathVariable UUID id,
            @AuthenticationPrincipal TeamSyncUserDetails user,
            @Valid @RequestBody CreateCommentRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(taskService.addComment(id, user.getId(), request));
    }

    @GetMapping("/tasks/{id}/activity")
    public ResponseEntity<List<ActivityLogDto>> taskActivity(
            @PathVariable UUID id,
            @AuthenticationPrincipal TeamSyncUserDetails user
    ) {
        return ResponseEntity.ok(taskService.getTaskActivity(id, user.getId()));
    }
}
