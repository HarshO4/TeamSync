package com.teamsync.repository;

import com.teamsync.entity.WorkspaceMember;
import com.teamsync.entity.enums.WorkspaceRole;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface WorkspaceMemberRepository extends JpaRepository<WorkspaceMember, UUID> {
    Optional<WorkspaceMember> findByWorkspaceIdAndUserId(UUID workspaceId, UUID userId);
    boolean existsByWorkspaceIdAndUserId(UUID workspaceId, UUID userId);
    long countByWorkspaceIdAndRole(UUID workspaceId, WorkspaceRole role);

    @Query("SELECT wm FROM WorkspaceMember wm JOIN FETCH wm.user WHERE wm.workspace.id = :workspaceId ORDER BY wm.joinedAt ASC")
    List<WorkspaceMember> findAllByWorkspaceIdWithUser(UUID workspaceId);

    @Query("SELECT wm FROM WorkspaceMember wm JOIN FETCH wm.user WHERE wm.workspace.id = :workspaceId AND (LOWER(wm.user.fullName) LIKE LOWER(CONCAT('%', :query, '%')) OR LOWER(wm.user.email) LIKE LOWER(CONCAT('%', :query, '%')))")
    List<WorkspaceMember> searchByWorkspaceId(UUID workspaceId, String query);
}
