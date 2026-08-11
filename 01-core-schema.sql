CREATE DATABASE SmartLearningEcosystem;
GO

USE SmartLearningEcosystem;
GO

CREATE SCHEMA identity_access;
GO
CREATE SCHEMA academic;
GO
CREATE SCHEMA content;
GO
CREATE SCHEMA assessment;
GO
CREATE SCHEMA attendance;
GO
CREATE SCHEMA communication;
GO
CREATE SCHEMA ai;
GO
CREATE SCHEMA jobs;
GO
CREATE SCHEMA analytics;
GO
CREATE SCHEMA admin;
GO

CREATE TABLE identity_access.Roles (
    RoleId UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_Roles PRIMARY KEY DEFAULT NEWID(),
    Name NVARCHAR(40) NOT NULL CONSTRAINT UQ_Roles_Name UNIQUE,
    Description NVARCHAR(200) NULL
);

CREATE TABLE identity_access.Users (
    UserId UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_Users PRIMARY KEY DEFAULT NEWID(),
    TenantId NVARCHAR(80) NOT NULL,
    FullName NVARCHAR(160) NOT NULL,
    Email NVARCHAR(256) NOT NULL,
    PasswordHash NVARCHAR(512) NOT NULL,
    Department NVARCHAR(120) NULL,
    IsActive BIT NOT NULL CONSTRAINT DF_Users_IsActive DEFAULT 1,
    CreatedAt DATETIME2 NOT NULL CONSTRAINT DF_Users_CreatedAt DEFAULT SYSUTCDATETIME(),
    UpdatedAt DATETIME2 NULL,
    CONSTRAINT UQ_Users_Tenant_Email UNIQUE (TenantId, Email)
);

CREATE TABLE identity_access.UserRoles (
    UserId UNIQUEIDENTIFIER NOT NULL,
    RoleId UNIQUEIDENTIFIER NOT NULL,
    AssignedAt DATETIME2 NOT NULL CONSTRAINT DF_UserRoles_AssignedAt DEFAULT SYSUTCDATETIME(),
    CONSTRAINT PK_UserRoles PRIMARY KEY (UserId, RoleId),
    CONSTRAINT FK_UserRoles_Users FOREIGN KEY (UserId) REFERENCES identity_access.Users(UserId),
    CONSTRAINT FK_UserRoles_Roles FOREIGN KEY (RoleId) REFERENCES identity_access.Roles(RoleId)
);

CREATE TABLE identity_access.RefreshTokens (
    RefreshTokenId UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_RefreshTokens PRIMARY KEY DEFAULT NEWID(),
    UserId UNIQUEIDENTIFIER NOT NULL,
    TokenHash NVARCHAR(512) NOT NULL,
    ExpiresAt DATETIME2 NOT NULL,
    RevokedAt DATETIME2 NULL,
    CreatedAt DATETIME2 NOT NULL CONSTRAINT DF_RefreshTokens_CreatedAt DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_RefreshTokens_Users FOREIGN KEY (UserId) REFERENCES identity_access.Users(UserId)
);

CREATE TABLE academic.Courses (
    CourseId UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_Courses PRIMARY KEY DEFAULT NEWID(),
    TenantId NVARCHAR(80) NOT NULL,
    Code NVARCHAR(40) NOT NULL,
    Title NVARCHAR(180) NOT NULL,
    Department NVARCHAR(120) NOT NULL,
    TeacherId UNIQUEIDENTIFIER NULL,
    Credits DECIMAL(4, 1) NOT NULL CONSTRAINT DF_Courses_Credits DEFAULT 3,
    IsPublished BIT NOT NULL CONSTRAINT DF_Courses_IsPublished DEFAULT 0,
    CreatedAt DATETIME2 NOT NULL CONSTRAINT DF_Courses_CreatedAt DEFAULT SYSUTCDATETIME(),
    CONSTRAINT UQ_Courses_Tenant_Code UNIQUE (TenantId, Code),
    CONSTRAINT FK_Courses_Teacher FOREIGN KEY (TeacherId) REFERENCES identity_access.Users(UserId)
);

CREATE TABLE academic.CourseEnrollments (
    EnrollmentId UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_CourseEnrollments PRIMARY KEY DEFAULT NEWID(),
    CourseId UNIQUEIDENTIFIER NOT NULL,
    StudentId UNIQUEIDENTIFIER NOT NULL,
    EnrolledAt DATETIME2 NOT NULL CONSTRAINT DF_CourseEnrollments_EnrolledAt DEFAULT SYSUTCDATETIME(),
    Status NVARCHAR(30) NOT NULL CONSTRAINT DF_CourseEnrollments_Status DEFAULT 'Active',
    CONSTRAINT UQ_CourseEnrollments_Course_Student UNIQUE (CourseId, StudentId),
    CONSTRAINT FK_CourseEnrollments_Courses FOREIGN KEY (CourseId) REFERENCES academic.Courses(CourseId),
    CONSTRAINT FK_CourseEnrollments_Students FOREIGN KEY (StudentId) REFERENCES identity_access.Users(UserId)
);

CREATE TABLE content.Lectures (
    LectureId UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_Lectures PRIMARY KEY DEFAULT NEWID(),
    CourseId UNIQUEIDENTIFIER NOT NULL,
    Title NVARCHAR(180) NOT NULL,
    VideoUrl NVARCHAR(1000) NULL,
    TranscriptUrl NVARCHAR(1000) NULL,
    DurationMinutes INT NULL,
    PublishedAt DATETIME2 NULL,
    CreatedBy UNIQUEIDENTIFIER NOT NULL,
    CONSTRAINT FK_Lectures_Courses FOREIGN KEY (CourseId) REFERENCES academic.Courses(CourseId),
    CONSTRAINT FK_Lectures_CreatedBy FOREIGN KEY (CreatedBy) REFERENCES identity_access.Users(UserId)
);

CREATE TABLE content.Materials (
    MaterialId UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_Materials PRIMARY KEY DEFAULT NEWID(),
    CourseId UNIQUEIDENTIFIER NOT NULL,
    Title NVARCHAR(180) NOT NULL,
    FileUrl NVARCHAR(1000) NOT NULL,
    MaterialType NVARCHAR(40) NOT NULL,
    CreatedAt DATETIME2 NOT NULL CONSTRAINT DF_Materials_CreatedAt DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_Materials_Courses FOREIGN KEY (CourseId) REFERENCES academic.Courses(CourseId)
);

CREATE TABLE assessment.Assignments (
    AssignmentId UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_Assignments PRIMARY KEY DEFAULT NEWID(),
    CourseId UNIQUEIDENTIFIER NOT NULL,
    Title NVARCHAR(180) NOT NULL,
    Instructions NVARCHAR(MAX) NULL,
    DueAt DATETIME2 NOT NULL,
    MaxScore DECIMAL(8, 2) NOT NULL,
    Status NVARCHAR(30) NOT NULL CONSTRAINT DF_Assignments_Status DEFAULT 'Open',
    CONSTRAINT FK_Assignments_Courses FOREIGN KEY (CourseId) REFERENCES academic.Courses(CourseId)
);

CREATE TABLE assessment.AssignmentSubmissions (
    SubmissionId UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_AssignmentSubmissions PRIMARY KEY DEFAULT NEWID(),
    AssignmentId UNIQUEIDENTIFIER NOT NULL,
    StudentId UNIQUEIDENTIFIER NOT NULL,
    FileUrl NVARCHAR(1000) NOT NULL,
    SubmittedAt DATETIME2 NOT NULL CONSTRAINT DF_AssignmentSubmissions_SubmittedAt DEFAULT SYSUTCDATETIME(),
    Score DECIMAL(8, 2) NULL,
    Feedback NVARCHAR(MAX) NULL,
    GradedBy UNIQUEIDENTIFIER NULL,
    GradedAt DATETIME2 NULL,
    CONSTRAINT FK_AssignmentSubmissions_Assignments FOREIGN KEY (AssignmentId) REFERENCES assessment.Assignments(AssignmentId),
    CONSTRAINT FK_AssignmentSubmissions_Students FOREIGN KEY (StudentId) REFERENCES identity_access.Users(UserId),
    CONSTRAINT FK_AssignmentSubmissions_Graders FOREIGN KEY (GradedBy) REFERENCES identity_access.Users(UserId)
);

CREATE TABLE assessment.Assessments (
    AssessmentId UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_Assessments PRIMARY KEY DEFAULT NEWID(),
    CourseId UNIQUEIDENTIFIER NOT NULL,
    Title NVARCHAR(180) NOT NULL,
    AssessmentType NVARCHAR(30) NOT NULL,
    StartsAt DATETIME2 NOT NULL,
    EndsAt DATETIME2 NULL,
    DurationMinutes INT NOT NULL,
    MaxAttempts INT NOT NULL CONSTRAINT DF_Assessments_MaxAttempts DEFAULT 1,
    CONSTRAINT FK_Assessments_Courses FOREIGN KEY (CourseId) REFERENCES academic.Courses(CourseId)
);

CREATE TABLE assessment.Questions (
    QuestionId UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_Questions PRIMARY KEY DEFAULT NEWID(),
    AssessmentId UNIQUEIDENTIFIER NOT NULL,
    Prompt NVARCHAR(MAX) NOT NULL,
    QuestionType NVARCHAR(40) NOT NULL,
    Points DECIMAL(8, 2) NOT NULL,
    SortOrder INT NOT NULL,
    CONSTRAINT FK_Questions_Assessments FOREIGN KEY (AssessmentId) REFERENCES assessment.Assessments(AssessmentId)
);

CREATE TABLE assessment.ExamAttempts (
    AttemptId UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_ExamAttempts PRIMARY KEY DEFAULT NEWID(),
    AssessmentId UNIQUEIDENTIFIER NOT NULL,
    StudentId UNIQUEIDENTIFIER NOT NULL,
    StartedAt DATETIME2 NOT NULL CONSTRAINT DF_ExamAttempts_StartedAt DEFAULT SYSUTCDATETIME(),
    SubmittedAt DATETIME2 NULL,
    Score DECIMAL(8, 2) NULL,
    IntegrityStatus NVARCHAR(40) NOT NULL CONSTRAINT DF_ExamAttempts_IntegrityStatus DEFAULT 'NotReviewed',
    CONSTRAINT FK_ExamAttempts_Assessments FOREIGN KEY (AssessmentId) REFERENCES assessment.Assessments(AssessmentId),
    CONSTRAINT FK_ExamAttempts_Students FOREIGN KEY (StudentId) REFERENCES identity_access.Users(UserId)
);

CREATE TABLE attendance.AttendanceSessions (
    AttendanceSessionId UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_AttendanceSessions PRIMARY KEY DEFAULT NEWID(),
    CourseId UNIQUEIDENTIFIER NOT NULL,
    ClassDate DATE NOT NULL,
    OpensAt DATETIME2 NOT NULL,
    ClosesAt DATETIME2 NOT NULL,
    Mode NVARCHAR(40) NOT NULL,
    CONSTRAINT FK_AttendanceSessions_Courses FOREIGN KEY (CourseId) REFERENCES academic.Courses(CourseId)
);

CREATE TABLE attendance.AttendanceRecords (
    AttendanceRecordId UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_AttendanceRecords PRIMARY KEY DEFAULT NEWID(),
    AttendanceSessionId UNIQUEIDENTIFIER NOT NULL,
    StudentId UNIQUEIDENTIFIER NOT NULL,
    Status NVARCHAR(30) NOT NULL,
    MarkedAt DATETIME2 NOT NULL CONSTRAINT DF_AttendanceRecords_MarkedAt DEFAULT SYSUTCDATETIME(),
    MarkedBy UNIQUEIDENTIFIER NULL,
    CONSTRAINT UQ_AttendanceRecords_Session_Student UNIQUE (AttendanceSessionId, StudentId),
    CONSTRAINT FK_AttendanceRecords_Sessions FOREIGN KEY (AttendanceSessionId) REFERENCES attendance.AttendanceSessions(AttendanceSessionId),
    CONSTRAINT FK_AttendanceRecords_Students FOREIGN KEY (StudentId) REFERENCES identity_access.Users(UserId),
    CONSTRAINT FK_AttendanceRecords_MarkedBy FOREIGN KEY (MarkedBy) REFERENCES identity_access.Users(UserId)
);

CREATE TABLE communication.MessageThreads (
    ThreadId UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_MessageThreads PRIMARY KEY DEFAULT NEWID(),
    CourseId UNIQUEIDENTIFIER NULL,
    Subject NVARCHAR(180) NOT NULL,
    CreatedAt DATETIME2 NOT NULL CONSTRAINT DF_MessageThreads_CreatedAt DEFAULT SYSUTCDATETIME(),
    UpdatedAt DATETIME2 NOT NULL CONSTRAINT DF_MessageThreads_UpdatedAt DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_MessageThreads_Courses FOREIGN KEY (CourseId) REFERENCES academic.Courses(CourseId)
);

CREATE TABLE communication.Messages (
    MessageId UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_Messages PRIMARY KEY DEFAULT NEWID(),
    ThreadId UNIQUEIDENTIFIER NOT NULL,
    SenderId UNIQUEIDENTIFIER NOT NULL,
    Body NVARCHAR(MAX) NOT NULL,
    SentAt DATETIME2 NOT NULL CONSTRAINT DF_Messages_SentAt DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_Messages_Threads FOREIGN KEY (ThreadId) REFERENCES communication.MessageThreads(ThreadId),
    CONSTRAINT FK_Messages_Senders FOREIGN KEY (SenderId) REFERENCES identity_access.Users(UserId)
);

CREATE TABLE ai.AiSessions (
    AiSessionId UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_AiSessions PRIMARY KEY DEFAULT NEWID(),
    UserId UNIQUEIDENTIFIER NOT NULL,
    CourseId UNIQUEIDENTIFIER NULL,
    SessionType NVARCHAR(40) NOT NULL,
    CreatedAt DATETIME2 NOT NULL CONSTRAINT DF_AiSessions_CreatedAt DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_AiSessions_Users FOREIGN KEY (UserId) REFERENCES identity_access.Users(UserId),
    CONSTRAINT FK_AiSessions_Courses FOREIGN KEY (CourseId) REFERENCES academic.Courses(CourseId)
);

CREATE TABLE ai.AiMessages (
    AiMessageId UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_AiMessages PRIMARY KEY DEFAULT NEWID(),
    AiSessionId UNIQUEIDENTIFIER NOT NULL,
    Sender NVARCHAR(30) NOT NULL,
    Body NVARCHAR(MAX) NOT NULL,
    SafetyStatus NVARCHAR(40) NOT NULL CONSTRAINT DF_AiMessages_SafetyStatus DEFAULT 'Unchecked',
    CreatedAt DATETIME2 NOT NULL CONSTRAINT DF_AiMessages_CreatedAt DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_AiMessages_Sessions FOREIGN KEY (AiSessionId) REFERENCES ai.AiSessions(AiSessionId)
);

CREATE TABLE jobs.Resumes (
    ResumeId UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_Resumes PRIMARY KEY DEFAULT NEWID(),
    StudentId UNIQUEIDENTIFIER NOT NULL,
    TargetRole NVARCHAR(160) NOT NULL,
    ResumeJson NVARCHAR(MAX) NOT NULL,
    GeneratedAt DATETIME2 NOT NULL CONSTRAINT DF_Resumes_GeneratedAt DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_Resumes_Students FOREIGN KEY (StudentId) REFERENCES identity_access.Users(UserId)
);

CREATE TABLE jobs.JobPosts (
    JobPostId UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_JobPosts PRIMARY KEY DEFAULT NEWID(),
    Provider NVARCHAR(80) NOT NULL,
    ExternalId NVARCHAR(160) NULL,
    Title NVARCHAR(180) NOT NULL,
    Company NVARCHAR(180) NOT NULL,
    Location NVARCHAR(180) NULL,
    WorkMode NVARCHAR(40) NULL,
    ApplyUrl NVARCHAR(1000) NOT NULL,
    PostedAt DATETIME2 NULL
);

CREATE TABLE jobs.JobRecommendations (
    JobRecommendationId UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_JobRecommendations PRIMARY KEY DEFAULT NEWID(),
    StudentId UNIQUEIDENTIFIER NOT NULL,
    JobPostId UNIQUEIDENTIFIER NOT NULL,
    MatchScore DECIMAL(5, 2) NOT NULL,
    ReasonJson NVARCHAR(MAX) NULL,
    CreatedAt DATETIME2 NOT NULL CONSTRAINT DF_JobRecommendations_CreatedAt DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_JobRecommendations_Students FOREIGN KEY (StudentId) REFERENCES identity_access.Users(UserId),
    CONSTRAINT FK_JobRecommendations_JobPosts FOREIGN KEY (JobPostId) REFERENCES jobs.JobPosts(JobPostId)
);

CREATE TABLE jobs.LinkedInConnections (
    LinkedInConnectionId UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_LinkedInConnections PRIMARY KEY DEFAULT NEWID(),
    UserId UNIQUEIDENTIFIER NOT NULL,
    LinkedInMemberId NVARCHAR(160) NOT NULL,
    AccessTokenEncrypted VARBINARY(MAX) NOT NULL,
    RefreshTokenEncrypted VARBINARY(MAX) NULL,
    ExpiresAt DATETIME2 NULL,
    LastSyncedAt DATETIME2 NULL,
    CONSTRAINT FK_LinkedInConnections_Users FOREIGN KEY (UserId) REFERENCES identity_access.Users(UserId)
);

CREATE TABLE analytics.ReportSnapshots (
    ReportSnapshotId UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_ReportSnapshots PRIMARY KEY DEFAULT NEWID(),
    TenantId NVARCHAR(80) NOT NULL,
    ReportType NVARCHAR(80) NOT NULL,
    SnapshotJson NVARCHAR(MAX) NOT NULL,
    CreatedAt DATETIME2 NOT NULL CONSTRAINT DF_ReportSnapshots_CreatedAt DEFAULT SYSUTCDATETIME()
);

CREATE TABLE admin.Settings (
    SettingId UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_Settings PRIMARY KEY DEFAULT NEWID(),
    TenantId NVARCHAR(80) NOT NULL,
    SettingKey NVARCHAR(160) NOT NULL,
    SettingValue NVARCHAR(MAX) NOT NULL,
    UpdatedAt DATETIME2 NOT NULL CONSTRAINT DF_Settings_UpdatedAt DEFAULT SYSUTCDATETIME(),
    CONSTRAINT UQ_Settings_Tenant_Key UNIQUE (TenantId, SettingKey)
);

CREATE TABLE admin.AuditLogs (
    AuditLogId UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_AuditLogs PRIMARY KEY DEFAULT NEWID(),
    TenantId NVARCHAR(80) NOT NULL,
    ActorUserId UNIQUEIDENTIFIER NULL,
    Action NVARCHAR(120) NOT NULL,
    EntityName NVARCHAR(120) NOT NULL,
    EntityId NVARCHAR(120) NULL,
    MetadataJson NVARCHAR(MAX) NULL,
    IpAddress NVARCHAR(80) NULL,
    CreatedAt DATETIME2 NOT NULL CONSTRAINT DF_AuditLogs_CreatedAt DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_AuditLogs_Users FOREIGN KEY (ActorUserId) REFERENCES identity_access.Users(UserId)
);

CREATE INDEX IX_Users_Tenant_RoleLookup ON identity_access.Users (TenantId, Email) INCLUDE (FullName, Department, IsActive);
CREATE INDEX IX_Courses_Tenant_Department ON academic.Courses (TenantId, Department, IsPublished);
CREATE INDEX IX_Enrollments_Student ON academic.CourseEnrollments (StudentId, Status);
CREATE INDEX IX_Assignments_Course_Due ON assessment.Assignments (CourseId, DueAt, Status);
CREATE INDEX IX_Submissions_Student ON assessment.AssignmentSubmissions (StudentId, SubmittedAt);
CREATE INDEX IX_AttendanceRecords_Student ON attendance.AttendanceRecords (StudentId, Status);
CREATE INDEX IX_Messages_Thread_SentAt ON communication.Messages (ThreadId, SentAt);
CREATE INDEX IX_AiSessions_User_Course ON ai.AiSessions (UserId, CourseId, SessionType);
CREATE INDEX IX_JobRecommendations_Student ON jobs.JobRecommendations (StudentId, MatchScore DESC);
CREATE INDEX IX_ReportSnapshots_Tenant_Type ON analytics.ReportSnapshots (TenantId, ReportType, CreatedAt DESC);
GO
