# TeamSync Cloud Deployment Guide

This guide walks through deploying **TeamSync** to production using:

- **Database:** [Neon PostgreSQL](https://neon.tech)
- **Backend + WebSockets:** [Render](https://render.com) (Docker Web Service)
- **Frontend:** [Vercel](https://vercel.com)

---

## 1. Push Repository to GitHub

```bash
cd D:\Work\Projects\TeamSync
git init
git add .
git commit -m "feat: initial TeamSync platform"
git branch -M main
git remote add origin https://github.com/<your-username>/teamsync.git
git push -u origin main
```

---

## 2. Provision Neon PostgreSQL

1. Create a free Neon project at [console.neon.tech](https://console.neon.tech).
2. Create a database named `teamsync` (or use the default `neondb`).
3. Copy the PostgreSQL connection details (host, database, username, password).
4. Construct the JDBC URL with SSL enabled:
   ```text
   jdbc:postgresql://<neon-host>/<db-name>?sslmode=require
   ```
5. Flyway migrations (`backend/src/main/resources/db/migration/V1__init_schema.sql`) run automatically on backend startup. Do **not** enable `spring.jpa.hibernate.ddl-auto=create` or `update` in production.

---

## 3. Deploy Spring Boot Backend to Render

TeamSync includes [`render.yaml`](render.yaml) configured for Docker deployment with WebSocket support.

1. In Render, click **New + -> Web Service** (or **Blueprint** to import `render.yaml`) and connect your GitHub repository.
2. Confirm the settings:
   - **Runtime:** Docker
   - **Dockerfile Path:** `./backend/Dockerfile`
   - **Docker Context:** `./backend`
   - **Health Check Path:** `/actuator/health`
3. Set the following **Environment Variables** in Render:

| Variable | Value |
| --- | --- |
| `SPRING_PROFILES_ACTIVE` | `prod` |
| `SERVER_PORT` | `8080` |
| `SPRING_DATASOURCE_URL` | `jdbc:postgresql://<neon-host>/<db-name>?sslmode=require` |
| `SPRING_DATASOURCE_USERNAME` | `<neon-user>` |
| `SPRING_DATASOURCE_PASSWORD` | `<neon-password>` |
| `JWT_SECRET` | Strong Base64 secret (>= 32 bytes; e.g., `openssl rand -base64 48`) |
| `CORS_ALLOWED_ORIGINS` | `https://<your-app>.vercel.app` |
| `COOKIE_SECURE` | `true` |
| `COOKIE_SAME_SITE` | `None` |
| `TEAMSYNC_SEED_ENABLED` | `false` |

4. Deploy and verify the health endpoint:
   ```text
   https://<your-backend>.onrender.com/actuator/health
   ```
   Expected response: `{"status":"UP"}`.

> **Note on Cookies across Vercel & Render:** Because the frontend (`*.vercel.app`) and backend (`*.onrender.com`) are on different domains, `COOKIE_SECURE=true` and `COOKIE_SAME_SITE=None` are required so the browser attaches the `HttpOnly` refresh-token cookie over HTTPS.

---

## 4. Deploy React Frontend to Vercel

TeamSync includes [`vercel.json`](vercel.json) with SPA rewrites and security headers.

1. In Vercel, click **Add New Project** and import your GitHub repository.
2. Configure Project Settings:
   - **Root Directory:** `frontend`
   - **Framework Preset:** Vite
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Add **Environment Variables**:

| Variable | Value |
| --- | --- |
| `VITE_API_BASE_URL` | `https://<your-backend>.onrender.com/api` |
| `VITE_WS_URL` | `https://<your-backend>.onrender.com/ws` |

4. Click **Deploy**.
5. Copy the live `https://<your-app>.vercel.app` URL and ensure it matches `CORS_ALLOWED_ORIGINS` on Render (without a trailing slash).

---

## 5. Post-Deployment Verification Checklist

1. Open `https://<your-app>.vercel.app` and verify the landing page loads.
2. Register two separate user accounts in two browser sessions (e.g., normal window and incognito window).
3. Create a workspace in Session A, generate an invite code, and join from Session B.
4. Create a project and assign a task to Session B's user; confirm the notification arrives in real time.
5. Drag a task on the Kanban board in Session A and verify Session B updates automatically and persists across page reloads.
6. Send messages in `#general` and via Direct Messages; verify instant WebSocket delivery and typing indicators between both sessions.
