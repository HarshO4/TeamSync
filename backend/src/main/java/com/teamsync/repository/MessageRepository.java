package com.teamsync.repository;

import com.teamsync.entity.Message;
import java.time.Instant;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface MessageRepository extends JpaRepository<Message, UUID> {

    @Query("SELECT m FROM Message m JOIN FETCH m.sender WHERE m.channel.id = :channelId ORDER BY m.createdAt DESC")
    Page<Message> findByChannelIdOrderByCreatedAtDesc(UUID channelId, Pageable pageable);

    @Query("SELECT m FROM Message m JOIN FETCH m.sender WHERE m.directConversation.id = :conversationId ORDER BY m.createdAt DESC")
    Page<Message> findByDirectConversationIdOrderByCreatedAtDesc(UUID conversationId, Pageable pageable);

    @Query("SELECT COUNT(m) FROM Message m WHERE m.channel.id = :channelId AND m.deleted = false AND m.sender.id <> :userId AND (:since IS NULL OR m.createdAt > :since)")
    long countUnreadChannelMessages(UUID channelId, UUID userId, Instant since);

    @Query("SELECT COUNT(m) FROM Message m WHERE m.directConversation.id = :conversationId AND m.deleted = false AND m.sender.id <> :userId AND (:since IS NULL OR m.createdAt > :since)")
    long countUnreadDirectMessages(UUID conversationId, UUID userId, Instant since);
}
