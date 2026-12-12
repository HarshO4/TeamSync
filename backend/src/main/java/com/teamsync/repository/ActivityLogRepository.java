package com.teamsync.repository;

import com.teamsync.entity.ActivityLog;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface ActivityLogRepository extends JpaRepository<ActivityLog, UUID> {
    @Query("SELECT a FROM ActivityLog a JOIN FETCH a.actor WHERE a.workspace.id = :workspaceId ORDER BY a.createdAt DESC")
    List<ActivityLog> findRecentByWorkspaceId(UUID workspaceId, Pageable pageable);

    @Query("SELECT a FROM ActivityLog a JOIN FETCH a.actor WHERE a.project.id = :projectId ORDER BY a.createdAt DESC")
    List<ActivityLog> findRecentByProjectId(UUID projectId, Pageable pageable);

    @Query("SELECT a FROM ActivityLog a JOIN FETCH a.actor WHERE a.entityType = 'TASK' AND a.entityId = :taskId ORDER BY a.createdAt DESC")
    List<ActivityLog> findByTaskId(UUID taskId);
}
