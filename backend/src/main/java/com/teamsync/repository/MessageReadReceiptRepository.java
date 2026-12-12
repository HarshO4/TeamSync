package com.teamsync.repository;

import com.teamsync.entity.MessageReadReceipt;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface MessageReadReceiptRepository extends JpaRepository<MessageReadReceipt, UUID> {
    boolean existsByMessageIdAndUserId(UUID messageId, UUID userId);

    @Query("SELECT r FROM MessageReadReceipt r JOIN FETCH r.user WHERE r.message.id = :messageId")
    List<MessageReadReceipt> findAllByMessageIdWithUser(UUID messageId);
}
