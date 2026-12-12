package com.teamsync.repository;

import com.teamsync.entity.Project;
import com.teamsync.entity.enums.ProjectStatus;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface ProjectRepository extends JpaRepository<Project, UUID> {
    boolean existsByWorkspaceIdAndProjectKeyIgnoreCase(UUID workspaceId, String projectKey);

    @Query("SELECT p FROM Project p LEFT JOIN FETCH p.lead LEFT JOIN FETCH p.createdBy WHERE p.id = :id")
    Optional<Project> findByIdWithUsers(UUID id);

    @Query("SELECT p FROM Project p LEFT JOIN FETCH p.lead WHERE p.workspace.id = :workspaceId AND (:status IS NULL OR p.status = :status) ORDER BY p.createdAt DESC")
    List<Project> findAllByWorkspaceIdAndOptionalStatus(UUID workspaceId, ProjectStatus status);

    Page<Project> findByWorkspaceId(UUID workspaceId, Pageable pageable);

    @Query("SELECT p FROM Project p WHERE p.workspace.id = :workspaceId AND (LOWER(p.name) LIKE LOWER(CONCAT('%', :query, '%')) OR LOWER(p.projectKey) LIKE LOWER(CONCAT('%', :query, '%')))")
    List<Project> searchByWorkspaceId(UUID workspaceId, String query);

    long countByWorkspaceId(UUID workspaceId);
    long countByWorkspaceIdAndStatus(UUID workspaceId, ProjectStatus status);
}
