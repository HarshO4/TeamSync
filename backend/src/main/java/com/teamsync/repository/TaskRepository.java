package com.teamsync.repository;

import com.teamsync.entity.Task;
import com.teamsync.entity.enums.TaskPriority;
import com.teamsync.entity.enums.TaskStatus;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface TaskRepository extends JpaRepository<Task, UUID> {

    @Query("SELECT DISTINCT t FROM Task t LEFT JOIN FETCH t.assignee LEFT JOIN FETCH t.reporter LEFT JOIN FETCH t.labels JOIN FETCH t.project WHERE t.id = :id")
    Optional<Task> findByIdWithDetails(UUID id);

    @Query("SELECT DISTINCT t FROM Task t LEFT JOIN FETCH t.assignee LEFT JOIN FETCH t.reporter LEFT JOIN FETCH t.labels " +
           "WHERE t.project.id = :projectId " +
           "AND (:status IS NULL OR t.status = :status) " +
           "AND (:priority IS NULL OR t.priority = :priority) " +
           "AND (:assigneeId IS NULL OR t.assignee.id = :assigneeId) " +
           "ORDER BY t.position ASC, t.createdAt ASC")
    List<Task> findAllByProjectWithFilters(UUID projectId, TaskStatus status, TaskPriority priority, UUID assigneeId);

    @Query("SELECT DISTINCT t FROM Task t LEFT JOIN FETCH t.assignee LEFT JOIN FETCH t.reporter LEFT JOIN FETCH t.labels JOIN FETCH t.project " +
           "WHERE t.project.workspace.id = :workspaceId " +
           "ORDER BY t.updatedAt DESC")
    List<Task> findAllByWorkspaceId(UUID workspaceId);

    Page<Task> findByProjectWorkspaceId(UUID workspaceId, Pageable pageable);

    @Query("SELECT COALESCE(MAX(t.position), -1) FROM Task t WHERE t.project.id = :projectId AND t.status = :status")
    Integer findMaxPositionByProjectAndStatus(UUID projectId, TaskStatus status);

    @Query("SELECT t FROM Task t JOIN FETCH t.project WHERE t.project.workspace.id = :workspaceId AND t.dueDate IS NOT NULL AND t.dueDate >= :fromDate AND t.status <> 'DONE' ORDER BY t.dueDate ASC")
    List<Task> findUpcomingDeadlines(UUID workspaceId, LocalDate fromDate, Pageable pageable);

    @Query("SELECT t FROM Task t JOIN FETCH t.project WHERE t.project.workspace.id = :workspaceId AND (LOWER(t.title) LIKE LOWER(CONCAT('%', :query, '%')) OR LOWER(COALESCE(t.description, '')) LIKE LOWER(CONCAT('%', :query, '%')))")
    List<Task> searchByWorkspaceId(UUID workspaceId, String query);

    @Query("SELECT t FROM Task t WHERE t.dueDate = :targetDate AND t.status <> 'DONE' AND t.assignee IS NOT NULL")
    List<Task> findTasksWithDueDateAndAssignee(LocalDate targetDate);

    long countByProjectId(UUID projectId);
    long countByProjectIdAndStatus(UUID projectId, TaskStatus status);
    long countByProjectWorkspaceId(UUID workspaceId);
    long countByProjectWorkspaceIdAndStatus(UUID workspaceId, TaskStatus status);
    long countByProjectWorkspaceIdAndPriority(UUID workspaceId, TaskPriority priority);
    long countByProjectWorkspaceIdAndDueDateBeforeAndStatusNot(UUID workspaceId, LocalDate date, TaskStatus status);
    long countByProjectWorkspaceIdAndAssigneeIdAndStatusNot(UUID workspaceId, UUID assigneeId, TaskStatus status);
}
