# Contributing to TeamSync

Thank you for your interest in contributing to TeamSync!

## Development Workflow

1. Fork the repository and create a feature branch (`git checkout -b feat/your-feature`).
2. Keep backend business logic inside `com.teamsync.service` classes, never in controllers.
3. Always use DTOs for API boundaries; never return JPA entities directly.
4. Add Flyway migration scripts (`V<n>__description.sql`) for any schema changes.
5. Add unit/integration tests for new endpoints or UI workflows.
6. Ensure both test suites pass before opening a pull request:
   - Backend: `cd backend && ./mvnw test`
   - Frontend: `cd frontend && npm test && npm run build`

## Code Style

- Java 21 with constructor injection and Bean Validation.
- TypeScript strict mode with Tailwind CSS utility styling.
- Never commit `.env` files, database passwords, or JWT secrets.
