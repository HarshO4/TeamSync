package com.teamsync.repository;

import com.teamsync.entity.WorkspaceInvitation;
import com.teamsync.entity.enums.InvitationStatus;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface WorkspaceInvitationRepository extends JpaRepository<WorkspaceInvitation, UUID> {
    Optional<WorkspaceInvitation> findByInviteCode(String inviteCode);

    @Query("SELECT i FROM WorkspaceInvitation i JOIN FETCH i.createdBy WHERE i.workspace.id = :workspaceId AND i.status = :status ORDER BY i.createdAt DESC")
    List<WorkspaceInvitation> findAllByWorkspaceIdAndStatus(UUID workspaceId, InvitationStatus status);

    @Query("SELECT i FROM WorkspaceInvitation i JOIN FETCH i.workspace JOIN FETCH i.createdBy WHERE LOWER(i.email) = LOWER(:email) AND i.status = :status ORDER BY i.createdAt DESC")
    List<WorkspaceInvitation> findAllByEmailIgnoreCaseAndStatus(String email, InvitationStatus status);
}
