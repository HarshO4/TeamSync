package com.teamsync.repository;

import com.teamsync.entity.TaskLabel;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TaskLabelRepository extends JpaRepository<TaskLabel, UUID> {
    List<TaskLabel> findAllByProjectIdOrderByNameAsc(UUID projectId);
    Optional<TaskLabel> findByProjectIdAndNameIgnoreCase(UUID projectId, String name);
}
