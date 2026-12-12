package com.teamsync.service;

import com.teamsync.entity.enums.PresenceStatus;
import java.util.Map;
import java.util.UUID;

public interface PresenceService {
    PresenceStatus sessionConnected(UUID userId, String sessionId);
    PresenceStatus sessionDisconnected(UUID userId, String sessionId);
    PresenceStatus setManualStatus(UUID userId, PresenceStatus status);
    PresenceStatus getStatus(UUID userId);
    Map<UUID, PresenceStatus> getAllStatuses();
}
