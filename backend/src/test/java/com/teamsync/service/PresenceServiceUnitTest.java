package com.teamsync.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.teamsync.entity.enums.PresenceStatus;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class PresenceServiceUnitTest {

    private final InMemoryPresenceService presenceService = new InMemoryPresenceService();

    @Test
    void tracksMultipleSessionsAndManualAwayStatus() {
        UUID userId = UUID.randomUUID();
        assertThat(presenceService.getStatus(userId)).isEqualTo(PresenceStatus.OFFLINE);

        assertThat(presenceService.sessionConnected(userId, "sess-1")).isEqualTo(PresenceStatus.ONLINE);
        assertThat(presenceService.sessionConnected(userId, "sess-2")).isEqualTo(PresenceStatus.ONLINE);

        assertThat(presenceService.setManualStatus(userId, PresenceStatus.AWAY)).isEqualTo(PresenceStatus.AWAY);

        // Disconnecting one session keeps user connected (still AWAY until last session closes)
        assertThat(presenceService.sessionDisconnected(userId, "sess-1")).isEqualTo(PresenceStatus.AWAY);

        // Disconnecting last session marks user OFFLINE
        assertThat(presenceService.sessionDisconnected(userId, "sess-2")).isEqualTo(PresenceStatus.OFFLINE);
    }
}
