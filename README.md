# TeamSync — Real-Time Collaboration Platform

TeamSync is a full-stack SaaS collaboration platform built with **Spring Boot 3**, **Java 21**, **React**, **TypeScript**, **PostgreSQL**, and **STOMP over WebSocket**. It brings together multi-workspace team management, Kanban project tracking, real-time channels & direct messaging, live user presence, in-app notifications, and workspace analytics.

---

## Key Features

- **Authentication & Security**
  - User registration and login with BCrypt password hashing (`strength 12`)
  - Short-lived JWT access tokens kept strictly in memory on the frontend
  - `HttpOnly` refresh token cookies with SHA-256 server-side storage & rotation on refresh
  - Rate limiting on authentication endpoints and Spring Security RBAC (`SUPER_ADMIN`, `WORKSPACE_ADMIN`, `PROJECT_MANAGER`, `MEMBER`)
- **Workspaces & Teams**
  - Multi-workspace support with instant workspace switching
  - Invite code generation, pending invitations view, and role assignment
  - Workspace-level authorization enforced on both REST APIs and WebSocket STOMP subscriptions
- **Projects & Kanban Task Management**
  - Project creation with keys, leads, timelines, and statuses (`PLANNING`, `ACTIVE`, `ON_HOLD`, `COMPLETED`, `ARCHIVED`)
  - Drag-and-drop Kanban board (`TODO`, `IN_PROGRESS`, `IN_REVIEW`, `DONE`) persisted in PostgreSQL
  - Real-time task sync across connected users, priorities, labels, comments, `@mentions`, and task activity history
- **Real-Time Chat & Presence**
  - Workspace channels, auto-provisioned project channels, private/group channels, and 1-to-1 / group direct messages
  - Live message delivery, editing, soft deletion, read receipts, unread counts, and typing indicators
  - Live user presence (`ONLINE`, `AWAY`, `OFFLINE`) isolated behind a `PresenceService` interface (`InMemoryPresenceService` by default, ready for a Redis implementation)
- **Notifications & Analytics Dashboard**
  - Real-time notifications (`TASK_ASSIGNED`, `TASK_STATUS_CHANGED`, `NEW_MESSAGE`, `USER_MENTIONED`, `PROJECT_INVITATION`, `WORKSPACE_INVITATION`, `TASK_DEADLINE`)
  - Live database-calculated KPIs, Recharts workflow/priority charts, project progress bars, upcoming deadlines, and workspace activity feed

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Backend** | Java 21, Spring Boot 3.4, Spring Web, Spring Security, Spring Data JPA, Hibernate, Spring WebSocket + STOMP, Flyway, JJWT, Springdoc OpenAPI, Actuator |
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, Zustand, Axios, `@dnd-kit/core`, Recharts, `@stomp/stompjs`, SockJS, Lucide Icons |
| **Database** | PostgreSQL 16 (Flyway migrations), optional Redis |
| **Testing** | JUnit 5, Mockito, Spring Boot Test (`@SpringBootTest` + STOMP client), Vitest, React Testing Library |
| **DevOps** | Docker, Docker Compose, GitHub Actions CI, Render (`render.yaml`), Vercel (`vercel.json`), Neon PostgreSQL |

---

## Architecture Overview

```text
+--------------------------+        HTTPS / REST        +-----------------------------------+
|  React + Vite Frontend   | -------------------------> |  Spring Boot 3 Backend (Java 21)  |
|  (Vercel / Nginx)        | <------------------------- |  (Render / Docker)                |
|                          |   STOMP / SockJS (/ws)     |                                   |
|  - In-Memory JWT         | <========================> |  - JWT + HttpOnly Refresh Cookies |
|  - Zustand + Query       |                            |  - STOMP Auth & Topic Guards      |
+--------------------------+                            |  - Flyway + JPA + Services        |
                                                        +-----------------+-----------------+
                                                                          |
                                                                          | JDBC / SSL
                                                                          v
                                                        +-----------------------------------+
                                                        |  PostgreSQL 16 (Neon / Docker)    |
                                                        +-----------------------------------+
```

### Database Overview

Schema managed cleanly by Flyway ([`V1__init_schema.sql`](backend/src/main/resources/db/migration/V1__init_schema.sql)) with UUID primary keys, foreign keys, unique constraints, and performance indexes across:
`users`, `refresh_tokens`, `workspaces`, `workspace_members`, `workspace_invitations`, `projects`, `project_members`, `tasks`, `task_labels`, `task_label_assignments`, `task_comments`, `chat_channels`, `channel_members`, `direct_conversations`, `direct_conversation_members`, `messages`, `message_read_receipts`, `notifications`, and `activity_logs`.

---

## Prerequisites

- **Java 21** (Temurin / OpenJDK 21)
- **Node.js 22+** and **npm 10+**
- **Docker Desktop** (for `docker compose up --build` and PostgreSQL container) or a local/Neon PostgreSQL 16 database

---

## Local Installation & Running

### Option 1: Full Stack with Docker Compose (Recommended)

```bash
cp .env.example .env
docker compose up --build
```

- Frontend: `http://localhost:3000`
- Backend API: `http://localhost:8080/api`
- Swagger UI: `http://localhost:8080/swagger-ui.html`
- Health Check: `http://localhost:8080/actuator/health`

### Option 2: Run PostgreSQL in Docker + Backend & Frontend Locally

1. Copy environment variables:
   ```bash
   cp .env.example .env
   ```
2. Start PostgreSQL:
   ```bash
   docker compose up -d postgres
   ```
3. Run the Spring Boot backend (`dev` profile seeds demo data automatically when `users` is empty):
   ```bash
   cd backend
   ./mvnw spring-boot:run
   ```
   *(On Windows PowerShell: `.\mvnw.cmd spring-boot:run`)*
4. Run the React frontend:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   Open `http://localhost:5173`.

---

## Demo Credentials (Local Development Only)

When `SPRING_PROFILES_ACTIVE=dev` and `TEAMSYNC_SEED_ENABLED=true`, [`DevDataSeeder.java`](backend/src/main/java/com/teamsync/config/DevDataSeeder.java) seeds one demo workspace (**Acme Engineering**) with sample projects, Kanban tasks, channels, messages, and notifications if the database is empty.

| Name | Email | Password | Workspace Role |
| --- | --- | --- | --- |
| Alex Rivera | `alex@teamsync.dev` | `Demo@1234` | `WORKSPACE_ADMIN` |
| Maya Chen | `maya@teamsync.dev` | `Demo@1234` | `PROJECT_MANAGER` |
| Liam Patel | `liam@teamsync.dev` | `Demo@1234` | `MEMBER` |
| Sofia Kim | `sofia@teamsync.dev` | `Demo@1234` | `MEMBER` |

> Demo seeding is disabled by default in `prod` (`TEAMSYNC_SEED_ENABLED=false`).

---

## Environment Variables

See [`.env.example`](.env.example) for the complete list:

- `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD`
- `JWT_SECRET`, `JWT_ACCESS_EXPIRATION_MS`, `JWT_REFRESH_EXPIRATION_MS`
- `COOKIE_SECURE`, `COOKIE_SAME_SITE`, `CORS_ALLOWED_ORIGINS`
- `TEAMSYNC_SEED_ENABLED`
- `VITE_API_BASE_URL`, `VITE_WS_URL`

---

## API & WebSocket Documentation

Interactive OpenAPI documentation is available when the backend is running at:
`http://localhost:8080/swagger-ui.html`

### Key REST Endpoints

- **Auth:** `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/refresh`, `POST /api/auth/logout`
- **Users:** `GET /api/users/me`, `PUT /api/users/me`, `PUT /api/users/me/password`, `GET /api/users/{id}`
- **Workspaces:** `POST /api/workspaces`, `GET /api/workspaces`, `GET /api/workspaces/{id}`, `PUT /api/workspaces/{id}`, `DELETE /api/workspaces/{id}`, `GET /api/workspaces/{id}/dashboard`, `GET /api/workspaces/{id}/search`, `POST /api/workspaces/{id}/invitations`, `POST /api/invitations/accept`
- **Projects:** `POST /api/workspaces/{workspaceId}/projects`, `GET /api/workspaces/{workspaceId}/projects`, `GET /api/projects/{id}`, `PUT /api/projects/{id}`, `DELETE /api/projects/{id}`
- **Tasks:** `POST /api/projects/{projectId}/tasks`, `GET /api/projects/{projectId}/tasks`, `GET /api/tasks/{id}`, `PUT /api/tasks/{id}`, `PATCH /api/tasks/{id}/move`, `DELETE /api/tasks/{id}`, `POST /api/tasks/{id}/comments`
- **Chat:** `GET /api/workspaces/{workspaceId}/channels`, `POST /api/workspaces/{workspaceId}/channels`, `GET /api/channels/{channelId}/messages`, `POST /api/channels/{channelId}/messages`, `GET /api/workspaces/{workspaceId}/direct-conversations`, `POST /api/workspaces/{workspaceId}/direct-conversations`, `PUT /api/messages/{messageId}`, `DELETE /api/messages/{messageId}`
- **Notifications:** `GET /api/notifications`, `GET /api/notifications/unread-count`, `PATCH /api/notifications/{id}/read`, `PATCH /api/notifications/read-all`

### STOMP WebSocket Channels

- **Endpoint:** `/ws` (SockJS + STOMP; pass `Authorization: Bearer <jwt>` in `CONNECT` headers)
- **Subscriptions (authorized per user/member):**
  - `/topic/channel.{channelId}` & `/topic/channel.{channelId}.typing`
  - `/topic/dm.{conversationId}` & `/topic/dm.{conversationId}.typing`
  - `/topic/workspace.{workspaceId}.presence` & `/topic/workspace.{workspaceId}.tasks`
  - `/topic/project.{projectId}.tasks`
  - `/topic/user.{userId}.notifications`
- **Publish Destinations:**
  - `/app/chat.channel.{channelId}.send` & `/app/chat.channel.{channelId}.typing`
  - `/app/chat.dm.{conversationId}.send` & `/app/chat.dm.{conversationId}.typing`
  - `/app/presence.status`

---

## Running Tests

### Backend (JUnit 5, Mockito, Spring Boot + STOMP Integration Tests)

```bash
cd backend
./mvnw test
```

### Frontend (Vitest + React Testing Library)

```bash
cd frontend
npm test
npm run build
```

---

## Cloud Deployment

See [`DEPLOYMENT.md`](DEPLOYMENT.md) for full instructions on deploying to **Neon PostgreSQL**, **Render**, and **Vercel**.

---

## Future Enhancements

- Redis-backed `PresenceService` and external STOMP broker relay for multi-instance horizontal scaling
- File attachments & image previews stored in S3/Cloudflare R2
- Threaded replies and emoji reactions in chat
- Email delivery adapter for workspace invitations

---

## License

Licensed under the [MIT License](LICENSE).
