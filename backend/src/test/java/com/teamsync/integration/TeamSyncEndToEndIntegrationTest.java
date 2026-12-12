package com.teamsync.integration;

import static org.assertj.core.api.Assertions.assertThat;

import com.teamsync.dto.*;
import com.teamsync.entity.enums.ProjectStatus;
import com.teamsync.entity.enums.TaskPriority;
import com.teamsync.entity.enums.TaskStatus;
import com.teamsync.entity.enums.WorkspaceRole;
import java.lang.reflect.Type;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.LinkedBlockingDeque;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.*;
import org.springframework.messaging.converter.MappingJackson2MessageConverter;
import org.springframework.messaging.simp.stomp.*;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.web.socket.WebSocketHttpHeaders;
import org.springframework.web.socket.client.standard.StandardWebSocketClient;
import org.springframework.web.socket.messaging.WebSocketStompClient;
import org.springframework.web.socket.sockjs.client.SockJsClient;
import org.springframework.web.socket.sockjs.client.WebSocketTransport;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
class TeamSyncEndToEndIntegrationTest {

    @LocalServerPort
    private int port;

    @Autowired
    private TestRestTemplate restTemplate;

    @Test
    void fullCollaborationFlowAndAuthorizationAndRealtimeChat() throws Exception {
        // 1. Register Alice, Bob, and unauthorized outsider Charlie
        AuthResponse aliceAuth = register("Alice Admin", "alice.e2e@teamsync.dev", "StrongPass1");
        AuthResponse bobAuth = register("Bob Member", "bob.e2e@teamsync.dev", "StrongPass1");
        AuthResponse charlieAuth = register("Charlie Outsider", "charlie.e2e@teamsync.dev", "StrongPass1");

        // Verify login works
        ResponseEntity<AuthResponse> loginRes = restTemplate.postForEntity(
                "/api/auth/login",
                new LoginRequest("alice.e2e@teamsync.dev", "StrongPass1"),
                AuthResponse.class
        );
        assertThat(loginRes.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(loginRes.getHeaders().get(HttpHeaders.SET_COOKIE)).isNotEmpty();

        // 2. Alice creates a workspace
        ResponseEntity<WorkspaceDto> wsRes = restTemplate.exchange(
                "/api/workspaces",
                HttpMethod.POST,
                new HttpEntity<>(new CreateWorkspaceRequest("E2E Engineering", "Integration workspace"), authHeaders(aliceAuth.accessToken())),
                WorkspaceDto.class
        );
        assertThat(wsRes.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        UUID workspaceId = wsRes.getBody().id();

        // 3. Alice invites Bob and Bob accepts
        ResponseEntity<WorkspaceInvitationDto> invRes = restTemplate.exchange(
                "/api/workspaces/" + workspaceId + "/invitations",
                HttpMethod.POST,
                new HttpEntity<>(new CreateInvitationRequest("bob.e2e@teamsync.dev", WorkspaceRole.MEMBER), authHeaders(aliceAuth.accessToken())),
                WorkspaceInvitationDto.class
        );
        assertThat(invRes.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        String inviteCode = invRes.getBody().inviteCode();

        ResponseEntity<WorkspaceDto> acceptRes = restTemplate.exchange(
                "/api/invitations/accept",
                HttpMethod.POST,
                new HttpEntity<>(new AcceptInvitationRequest(inviteCode), authHeaders(bobAuth.accessToken())),
                WorkspaceDto.class
        );
        assertThat(acceptRes.getStatusCode()).isEqualTo(HttpStatus.OK);

        // 4. Alice creates a project
        ResponseEntity<ProjectDto> projRes = restTemplate.exchange(
                "/api/workspaces/" + workspaceId + "/projects",
                HttpMethod.POST,
                new HttpEntity<>(new CreateProjectRequest("Realtime Core", "RTC", "Core build", ProjectStatus.ACTIVE, null, null, null), authHeaders(aliceAuth.accessToken())),
                ProjectDto.class
        );
        assertThat(projRes.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        UUID projectId = projRes.getBody().id();

        // 5. Alice creates and assigns a task to Bob
        ResponseEntity<TaskDto> taskRes = restTemplate.exchange(
                "/api/projects/" + projectId + "/tasks",
                HttpMethod.POST,
                new HttpEntity<>(new CreateTaskRequest("Verify WebSocket delivery", "Test task", TaskStatus.TODO, TaskPriority.HIGH, bobAuth.user().id(), null, List.of()), authHeaders(aliceAuth.accessToken())),
                TaskDto.class
        );
        assertThat(taskRes.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        UUID taskId = taskRes.getBody().id();

        // 6. Bob moves the task on Kanban board and verifies persistence + dashboard metrics
        ResponseEntity<TaskDto> moveRes = restTemplate.exchange(
                "/api/tasks/" + taskId + "/move",
                HttpMethod.PATCH,
                new HttpEntity<>(new MoveTaskRequest(TaskStatus.DONE, 0), authHeaders(bobAuth.accessToken())),
                TaskDto.class
        );
        assertThat(moveRes.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(moveRes.getBody().status()).isEqualTo(TaskStatus.DONE);

        ResponseEntity<DashboardDto> dashRes = restTemplate.exchange(
                "/api/workspaces/" + workspaceId + "/dashboard",
                HttpMethod.GET,
                new HttpEntity<>(authHeaders(aliceAuth.accessToken())),
                DashboardDto.class
        );
        assertThat(dashRes.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(dashRes.getBody().completedTasks()).isEqualTo(1L);

        // 7 & 8. Real-time STOMP WebSocket chat between Alice and Bob
        ResponseEntity<ChatChannelDto[]> channelsRes = restTemplate.exchange(
                "/api/workspaces/" + workspaceId + "/channels",
                HttpMethod.GET,
                new HttpEntity<>(authHeaders(aliceAuth.accessToken())),
                ChatChannelDto[].class
        );
        UUID generalChannelId = channelsRes.getBody()[0].id();

        BlockingQueue<Map> bobReceivedMessages = new LinkedBlockingDeque<>();
        WebSocketStompClient bobStomp = createStompClient();
        StompHeaders bobConnectHeaders = new StompHeaders();
        bobConnectHeaders.add("Authorization", "Bearer " + bobAuth.accessToken());

        StompSession bobSession = bobStomp.connectAsync(
                "http://localhost:" + port + "/ws",
                new WebSocketHttpHeaders(),
                bobConnectHeaders,
                new StompSessionHandlerAdapter() {}
        ).get(5, TimeUnit.SECONDS);

        bobSession.subscribe("/topic/channel." + generalChannelId, new StompFrameHandler() {
            @Override
            public Type getPayloadType(StompHeaders headers) {
                return Map.class;
            }

            @Override
            public void handleFrame(StompHeaders headers, Object payload) {
                bobReceivedMessages.offer((Map) payload);
            }
        });

        // Give broker a moment to register subscription before Alice sends
        Thread.sleep(300);

        ResponseEntity<MessageDto> msgRes = restTemplate.exchange(
                "/api/channels/" + generalChannelId + "/messages",
                HttpMethod.POST,
                new HttpEntity<>(new SendMessageRequest("Hello Bob from real-time test!"), authHeaders(aliceAuth.accessToken())),
                MessageDto.class
        );
        assertThat(msgRes.getStatusCode()).isEqualTo(HttpStatus.CREATED);

        Map received = bobReceivedMessages.poll(5, TimeUnit.SECONDS);
        assertThat(received).isNotNull();
        assertThat(received.get("eventType")).isEqualTo("MESSAGE_CREATED");
        bobSession.disconnect();

        // 9. Bob received persisted TASK_ASSIGNED notification
        ResponseEntity<Map> notifRes = restTemplate.exchange(
                "/api/notifications",
                HttpMethod.GET,
                new HttpEntity<>(authHeaders(bobAuth.accessToken())),
                Map.class
        );
        assertThat(notifRes.getStatusCode()).isEqualTo(HttpStatus.OK);
        List content = (List) notifRes.getBody().get("content");
        assertThat(content).isNotEmpty();

        // 10. Unauthorized outsider Charlie receives 403 Forbidden
        ResponseEntity<String> forbiddenWs = restTemplate.exchange(
                "/api/workspaces/" + workspaceId,
                HttpMethod.GET,
                new HttpEntity<>(authHeaders(charlieAuth.accessToken())),
                String.class
        );
        assertThat(forbiddenWs.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);

        ResponseEntity<String> forbiddenTask = restTemplate.exchange(
                "/api/tasks/" + taskId,
                HttpMethod.GET,
                new HttpEntity<>(authHeaders(charlieAuth.accessToken())),
                String.class
        );
        assertThat(forbiddenTask.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
    }

    private AuthResponse register(String fullName, String email, String password) {
        ResponseEntity<AuthResponse> res = restTemplate.postForEntity(
                "/api/auth/register",
                new RegisterRequest(fullName, email, password, "Engineer"),
                AuthResponse.class
        );
        assertThat(res.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        return res.getBody();
    }

    private HttpHeaders authHeaders(String token) {
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(token);
        headers.setContentType(MediaType.APPLICATION_JSON);
        return headers;
    }

    private WebSocketStompClient createStompClient() {
        SockJsClient sockJsClient = new SockJsClient(List.of(new WebSocketTransport(new StandardWebSocketClient())));
        WebSocketStompClient client = new WebSocketStompClient(sockJsClient);
        client.setMessageConverter(new MappingJackson2MessageConverter());
        return client;
    }
}
