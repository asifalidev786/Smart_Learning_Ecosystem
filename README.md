q# Smart Learning Ecosystem

Smart Learning Ecosystem is an enterprise LMS blueprint and starter implementation for educational institutions. It includes an Angular frontend, a .NET 8.0 Web API backend, SQL Server database modules, and architecture documents for secure, scalable deployment.

## Solution Structure

```text
SmartLearningEcosystem.sln
SmartLearningEcosystem.Api/              .NET 8.0 REST API starter
frontend/smart-learning-ecosystem/       Angular responsive UI shell
database/sql-server/                     SQL Server schemas and modules
docs/                                    Architecture, API, UI, deployment, roadmap
```

## Implemented Starter Modules

- Role-based login for Admin, Teacher, and Student.
- JWT-style bearer token authentication with role policies.
- Student portal endpoints for dashboard, courses, lectures, assignments, attendance, exams, and messages.
- Teacher portal endpoints for dashboard, courses, grading, attendance, and assessments.
- Admin portal endpoints for users, courses, reports, settings, and system metrics.
- AI endpoints for chatbot and course-aware tutor workflows.
- Job portal endpoints for AI resume builder, recommended jobs, and LinkedIn status.
- Angular pages for dashboards, portals, AI tutor, job portal, profile, and dark/light mode.
- SQL Server schema modules for identity, academics, content, assessments, attendance, communication, AI, jobs, analytics, and admin controls.

## Local Development

Backend:

```powershell
dotnet build SmartLearningEcosystem.sln --no-restore
dotnet run --project SmartLearningEcosystem.Api
```

Database:

- The API connects to `Server=localhost\SQLEXPRESS01;Database=SmartLearningEcosystem`.
- The backend uses EF Core code-first migrations through `SmartLearningDbContext`.
- Migration files are stored in [Data/Migrations](<C:/Users/Administrator/Documents/New project 3/SmartLearningEcosystem.Api/Data/Migrations>).
- On startup, the API runs `Database.Migrate()` and seeds demo records if users do not exist.
- Runtime actions persist to SQL Server: login lookup, dashboards, user/course retrieval, assignment upload, grading, attendance, assessment creation, AI history, resume generation, job retrieval, and admin settings.

Migration commands:

```powershell
dotnet ef migrations add InitialCreate --project SmartLearningEcosystem.Api --startup-project SmartLearningEcosystem.Api --context SmartLearningDbContext --output-dir Data\Migrations
dotnet ef database update --project SmartLearningEcosystem.Api --startup-project SmartLearningEcosystem.Api --context SmartLearningDbContext
```

Frontend:

```powershell
cd frontend/smart-learning-ecosystem
npm install
npm start
```

The Angular app expects the API at `http://localhost:5059/api`.

## Demo Accounts

All demo accounts use the password `P@ssw0rd!`.

| Role | Email |
| --- | --- |
| Admin | admin@sle.edu |
| Teacher | teacher@sle.edu |
| Student | student@sle.edu |

## Production Notes

- Move `Jwt:SigningKey` to a cloud secret store.
- Replace the in-memory `AppRepository` with EF Core and SQL Server repositories.
- Add refresh tokens, MFA, account lockout, password rotation, and audit exports.
- Use blob storage for lecture videos, materials, assignment submissions, and generated resumes.
- Integrate a real AI provider behind the AI service layer with prompt logging, safety filters, and institution policy controls.
- Use LinkedIn APIs through a secure OAuth integration owned by the jobs module.

## Integration Guide

For the full dynamic setup, database migration commands, API startup, Angular startup, and demo credentials, see [INTEGRATION-STEPS.md](<C:/Users/Administrator/Documents/New project 3/docs/INTEGRATION-STEPS.md>).

For upload/download, video lectures, lecture progress, CV PDF, and PDF reports, see [UPLOAD-PROGRESS-CV-REPORTS.md](<C:/Users/Administrator/Documents/New project 3/docs/UPLOAD-PROGRESS-CV-REPORTS.md>).
