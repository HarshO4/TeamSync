package com.teamsync.service;

import com.teamsync.entity.enums.PresenceStatus;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Service;

/**
 * In-memory presence tracker isolated behind {@link PresenceService}
 * so a Redis-backed implementation can replace it later without changing callers.
 */
@Service
public class InMemoryPresenceService implements PresenceService {

    private final Map<UUID, Set<String>> userSessions = new ConcurrentHashMap<>();
    private final Map<UUID, PresenceStatus> manualOverrides = new ConcurrentHashMap<>();

    @Override
    public PresenceStatus sessionConnected(UUID userId, String sessionId) {
        userSessions.computeIfAbsent(userId, k -> ConcurrentHashMap.newKeySet()).add(sessionId);
        manualOverrides.remove(userId);
        return PresenceStatus.ONLINE;
    }

    @Override
    public PresenceStatus sessionDisconnected(UUID userId, String sessionId) {
        Set<String> sessions = userSessions.get(userId);
        if (sessions != null) {
            sessions.remove(sessionId);
            if (sessions.isEmpty()) {
                userSessions.remove(userId);
                manualOverrides.remove(userId);
                return PresenceStatus.OFFLINE;
            }
        }
        return getStatus(userId);
    }

    @Override
    public PresenceStatus setManualStatus(UUID userId, PresenceStatus status) {
        if (status == PresenceStatus.OFFLINE) {
            manualOverrides.put(userId, PresenceStatus.OFFLINE);
        } else if (status == PresenceStatus.AWAY) {
            manualOverrides.put(userId, PresenceStatus.AWAY);
        } else {
            manualOverrides.remove(userId);
        }
        return getStatus(userId);
    }

    @Override
    public PresenceStatus getStatus(UUID userId) {
        Set<String> sessions = userSessions.get(userId);
        if (sessions == null || sessions.isEmpty()) {
            return PresenceStatus.OFFLINE;
        }
        return manualOverrides.getOrDefault(userId, PresenceStatus.ONLINE);
    }

    @Override
    public Map<UUID, PresenceStatus> getAllStatuses() {
        Map<UUID, PresenceStatus> snapshot = new ConcurrentHashMap<>();
        userSessions.keySet().forEach(userId -> snapshot.put(userId, getStatus(userId)));
        return snapshot;
    }
}
