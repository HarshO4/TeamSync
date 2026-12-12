package com.teamsync.repository;

import com.teamsync.entity.DirectConversationMember;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface DirectConversationMemberRepository extends JpaRepository<DirectConversationMember, UUID> {
    Optional<DirectConversationMember> findByConversationIdAndUserId(UUID conversationId, UUID userId);
    boolean existsByConversationIdAndUserId(UUID conversationId, UUID userId);

    @Query("SELECT m FROM DirectConversationMember m JOIN FETCH m.user WHERE m.conversation.id = :conversationId")
    List<DirectConversationMember> findAllByConversationIdWithUser(UUID conversationId);
}
