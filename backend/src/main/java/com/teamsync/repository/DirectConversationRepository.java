package com.teamsync.repository;

import com.teamsync.entity.DirectConversation;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface DirectConversationRepository extends JpaRepository<DirectConversation, UUID> {

    @Query("SELECT d FROM DirectConversation d JOIN DirectConversationMember m ON m.conversation.id = d.id " +
           "WHERE d.workspace.id = :workspaceId AND m.user.id = :userId ORDER BY d.updatedAt DESC")
    List<DirectConversation> findAllByWorkspaceIdAndUserId(UUID workspaceId, UUID userId);

    @Query("SELECT d FROM DirectConversation d " +
           "WHERE d.workspace.id = :workspaceId AND d.isGroup = false " +
           "AND EXISTS (SELECT 1 FROM DirectConversationMember m1 WHERE m1.conversation.id = d.id AND m1.user.id = :userOneId) " +
           "AND EXISTS (SELECT 1 FROM DirectConversationMember m2 WHERE m2.conversation.id = d.id AND m2.user.id = :userTwoId)")
    Optional<DirectConversation> findOneToOneConversation(UUID workspaceId, UUID userOneId, UUID userTwoId);
}
