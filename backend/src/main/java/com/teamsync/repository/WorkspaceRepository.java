package com.teamsync.repository;

import com.teamsync.entity.Workspace;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface WorkspaceRepository extends JpaRepository<Workspace, UUID> {
    Optional<Workspace> findBySlug(String slug);
    boolean existsBySlug(String slug);

    @Query("SELECT wm.workspace FROM WorkspaceMember wm WHERE wm.user.id = :userId ORDER BY wm.workspace.createdAt ASC")
    List<Workspace> findAllByMemberUserId(UUID userId);
}
