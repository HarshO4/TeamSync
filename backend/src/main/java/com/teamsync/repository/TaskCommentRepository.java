package com.teamsync.repository;

import com.teamsync.entity.TaskComment;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface TaskCommentRepository extends JpaRepository<TaskComment, UUID> {
    @Query("SELECT c FROM TaskComment c JOIN FETCH c.author WHERE c.task.id = :taskId ORDER BY c.createdAt ASC")
    List<TaskComment> findAllByTaskIdWithAuthor(UUID taskId);
}
