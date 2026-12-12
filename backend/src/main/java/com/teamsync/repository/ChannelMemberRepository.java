package com.teamsync.repository;

import com.teamsync.entity.ChannelMember;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface ChannelMemberRepository extends JpaRepository<ChannelMember, UUID> {
    Optional<ChannelMember> findByChannelIdAndUserId(UUID channelId, UUID userId);
    boolean existsByChannelIdAndUserId(UUID channelId, UUID userId);

    @Query("SELECT cm FROM ChannelMember cm JOIN FETCH cm.user WHERE cm.channel.id = :channelId")
    List<ChannelMember> findAllByChannelIdWithUser(UUID channelId);
}
