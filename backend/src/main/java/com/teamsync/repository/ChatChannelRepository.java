package com.teamsync.repository;

import com.teamsync.entity.ChatChannel;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface ChatChannelRepository extends JpaRepository<ChatChannel, UUID> {
    @Query("SELECT c FROM ChatChannel c LEFT JOIN FETCH c.project WHERE c.workspace.id = :workspaceId ORDER BY c.createdAt ASC")
    List<ChatChannel> findAllByWorkspaceId(UUID workspaceId);

    Optional<ChatChannel> findByProjectId(UUID projectId);

    @Query("SELECT c FROM ChatChannel c WHERE c.workspace.id = :workspaceId AND (c.isPrivate = false OR EXISTS (SELECT 1 FROM ChannelMember cm WHERE cm.channel.id = c.id AND cm.user.id = :userId)) ORDER BY c.createdAt ASC")
    List<ChatChannel> findAccessibleChannels(UUID workspaceId, UUID userId);
}
