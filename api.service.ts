import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { HttpEvent } from '@angular/common/http';
import { AcademicCalendarEvent, AiAttendanceDraftResponse, AiMessage, AiTutorChatResponse, Announcement, Assignment, Assessment, AssessmentAttempt, AssessmentQuestion, AttendanceRecord, AttendanceSummary, AuthResponse, ChatResponse, CourseActionSummary, CourseNote, CourseSummary, CvProfile, DashboardResponse, DateSheet, FeeVoucher, JobApplication, JobPost, JobSearchResponse, LearningProgressResponse, Lecture, LectureProgressResponse, LoginRequest, MessageThread, NotificationItem, PolicyDocument, ResultOverview, SearchResponse, SecurityNotice, Submission, SupportTicket, TeacherGradebook, UniversityNotice, UserProfile } from './models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = 'http://localhost:5059/api';

  login(request: LoginRequest) {
    return this.http.post<AuthResponse>(`${this.baseUrl}/auth/login`, request);
  }

  updateProfile(fullName: string, department: string) {
    return this.http.patch<UserProfile>(`${this.baseUrl}/auth/profile`, { fullName, department });
  }

  profilePictureUrl(userId: string) {
    return `${this.baseUrl}/auth/users/${userId}/profile-picture`;
  }

  uploadProfilePicture(file: File) {
    const form = new FormData();
    form.append('file', file);
    return this.http.post<{ downloadUrl: string; message: string }>(`${this.baseUrl}/auth/profile-picture`, form);
  }

  removeProfilePicture() {
    return this.http.delete(`${this.baseUrl}/auth/profile-picture`);
  }

  me() {
    return this.http.get<UserProfile>(`${this.baseUrl}/auth/me`);
  }

  dashboard(role: string) {
    const segment = role.toLowerCase();
    return this.http.get<DashboardResponse>(`${this.baseUrl}/${segment}/dashboard`);
  }

  notifications(type = '', query = '', unreadOnly = false) {
    const params = new URLSearchParams();
    if (type) { params.set('type', type); }
    if (query) { params.set('query', query); }
    if (unreadOnly) { params.set('unreadOnly', 'true'); }
    const suffix = params.toString() ? `?${params.toString()}` : '';
    return this.http.get<NotificationItem[]>(`${this.baseUrl}/platform/notifications${suffix}`);
  }

  unreadNotifications() {
    return this.http.get<{ unread: number }>(`${this.baseUrl}/platform/notifications/unread-count`);
  }

  notification(notificationId: string) {
    return this.http.get<NotificationItem>(`${this.baseUrl}/platform/notifications/${notificationId}`);
  }

  sendNotification(type: string, title: string, body: string, audience: string, recipientUserId = '', courseId = '', scheduledAt = '', actionUrl = '/dashboard') {
    return this.http.post<NotificationItem>(`${this.baseUrl}/platform/notifications`, {
      type,
      title,
      body,
      audience,
      recipientUserId: recipientUserId || null,
      courseId: courseId || null,
      scheduledAt: scheduledAt || null,
      actionUrl
    });
  }

  markNotificationRead(notificationId: string) {
    return this.http.patch(`${this.baseUrl}/platform/notifications/${notificationId}/read`, {});
  }

  markNotificationUnread(notificationId: string) {
    return this.http.patch(`${this.baseUrl}/platform/notifications/${notificationId}/unread`, {});
  }

  markAllNotificationsRead() {
    return this.http.patch(`${this.baseUrl}/platform/notifications/read-all`, {});
  }

  deleteNotification(notificationId: string) {
    return this.http.delete(`${this.baseUrl}/platform/notifications/${notificationId}`);
  }

  globalSearch(query: string, category = 'All', courseId = '', status = 'All', page = 1, pageSize = 20) {
    const params = new URLSearchParams({ q: query, category, status, page: String(page), pageSize: String(pageSize) });
    if (courseId) { params.set('courseId', courseId); }
    return this.http.get<SearchResponse>(`${this.baseUrl}/platform/search?${params.toString()}`);
  }

  aiTutor(message: string, courseId?: string) {
    return this.http.post<ChatResponse>(`${this.baseUrl}/ai/tutor`, { message, courseId });
  }

  aiTutorChat(message: string, courseId?: string, studentId?: string, chatSessionId?: string) {
    return this.http.post<AiTutorChatResponse>(`${this.baseUrl}/ai-tutor/chat`, { message, courseId, studentId, chatSessionId });
  }

  aiHistory() {
    return this.http.get<AiMessage[]>(`${this.baseUrl}/ai/history`);
  }

  clearAiHistory() {
    return this.http.delete(`${this.baseUrl}/ai/history`);
  }

  studentAssignments() {
    return this.http.get<Assignment[]>(`${this.baseUrl}/student/assignments`);
  }

  studentCourses() {
    return this.http.get<CourseSummary[]>(`${this.baseUrl}/student/courses`);
  }

  studentLectures() {
    return this.http.get<Lecture[]>(`${this.baseUrl}/student/lectures`);
  }

  studentAttendance() {
    return this.http.get<AttendanceRecord[]>(`${this.baseUrl}/student/attendance`);
  }

  studentAttendanceSummary() {
    return this.http.get<AttendanceSummary>(`${this.baseUrl}/student/attendance/summary`);
  }

  studentExams() {
    return this.http.get<Assessment[]>(`${this.baseUrl}/student/exams`);
  }

  studentNotes() {
    return this.http.get<CourseNote[]>(`${this.baseUrl}/student/notes`);
  }

  studentAnnouncements() {
    return this.http.get<Announcement[]>(`${this.baseUrl}/student/announcements`);
  }

  studentResults() {
    return this.http.get<ResultOverview>(`${this.baseUrl}/student/results`);
  }

  assessmentQuestions(assessmentId: string) {
    return this.http.get<AssessmentQuestion[]>(`${this.baseUrl}/student/assessments/${assessmentId}/questions`);
  }

  submitAssessmentAttempt(assessmentId: string, answers: Record<string, string>) {
    return this.http.post<AssessmentAttempt>(`${this.baseUrl}/student/assessments/${assessmentId}/attempts`, { answers });
  }

  studentMessages() {
    return this.http.get<MessageThread[]>(`${this.baseUrl}/student/messages`);
  }

  uploadAssignment(assignmentId: string, fileName: string, storageUrl: string) {
    return this.http.post<Submission>(`${this.baseUrl}/student/assignments/upload`, { assignmentId, fileName, storageUrl });
  }

  uploadAssignmentFile(assignmentId: string, file: File) {
    const form = new FormData();
    form.append('file', file);
    return this.http.post<HttpEvent<unknown>>(`${this.baseUrl}/files/assignments/${assignmentId}`, form, {
      reportProgress: true,
      observe: 'events'
    });
  }

  teacherCourses() {
    return this.http.get<CourseSummary[]>(`${this.baseUrl}/teacher/courses`);
  }

  teacherCourseStudents(courseId: string) {
    return this.http.get<UserProfile[]>(`${this.baseUrl}/teacher/courses/${courseId}/students`);
  }

  teacherGradebook(courseId?: string) {
    const suffix = courseId ? `?courseId=${courseId}` : '';
    return this.http.get<TeacherGradebook>(`${this.baseUrl}/teacher/gradebook${suffix}`);
  }

  teacherCourseActions() {
    return this.http.get<CourseActionSummary[]>(`${this.baseUrl}/teacher/course-actions`);
  }

  teacherResults(courseId?: string) {
    const suffix = courseId ? `?courseId=${courseId}` : '';
    return this.http.get<ResultOverview>(`${this.baseUrl}/teacher/results${suffix}`);
  }

  teacherAttendance(courseId?: string) {
    const suffix = courseId ? `?courseId=${courseId}` : '';
    return this.http.get<AttendanceRecord[]>(`${this.baseUrl}/teacher/attendance${suffix}`);
  }

  markAttendance(courseId: string, studentId: string, classDate: string, status: string) {
    return this.http.post(`${this.baseUrl}/teacher/attendance`, { courseId, studentId, classDate, status });
  }

  bulkAttendance(courseId: string, classDate: string, students: Array<{ studentId: string; status: string }>, session = 'Regular class', reason = 'Marked by teacher') {
    return this.http.post(`${this.baseUrl}/teacher/attendance/bulk`, { courseId, classDate, session, reason, students });
  }

  aiAttendanceDraft(courseId: string, classDate: string, session: string, method: string, observations: Array<{ studentId?: string; institutionalId?: string; confidence: number; evidence: string }>) {
    return this.http.post<AiAttendanceDraftResponse>(`${this.baseUrl}/teacher/attendance/ai-draft`, { courseId, classDate, session, method, observations });
  }

  teacherLectures() {
    return this.http.get<Lecture[]>(`${this.baseUrl}/teacher/lectures`);
  }

  uploadLecture(courseId: string, title: string, videoUrl: string, durationMinutes: number) {
    return this.http.post(`${this.baseUrl}/teacher/lectures`, { courseId, title, videoUrl, durationMinutes });
  }

  updateLecture(lectureId: string, title: string, videoUrl: string, durationMinutes: number) {
    return this.http.put(`${this.baseUrl}/teacher/lectures/${lectureId}`, { title, videoUrl, durationMinutes });
  }

  deleteLecture(lectureId: string) {
    return this.http.delete(`${this.baseUrl}/teacher/lectures/${lectureId}`);
  }

  uploadLectureFile(courseId: string, title: string, durationMinutes: number, file: File) {
    const form = new FormData();
    form.append('courseId', courseId);
    form.append('title', title);
    form.append('durationMinutes', String(durationMinutes));
    form.append('file', file);
    return this.http.post<HttpEvent<unknown>>(`${this.baseUrl}/files/lectures`, form, {
      reportProgress: true,
      observe: 'events'
    });
  }

  uploadNotePdf(courseId: string, title: string, body: string, file: File) {
    const form = new FormData();
    form.append('courseId', courseId);
    form.append('title', title);
    form.append('body', body);
    form.append('file', file);
    return this.http.post<HttpEvent<unknown>>(`${this.baseUrl}/files/notes`, form, {
      reportProgress: true,
      observe: 'events'
    });
  }

  uploadAssignmentPaper(courseId: string, title: string, instructions: string, dueAt: string, maxScore: number, file: File) {
    const form = new FormData();
    form.append('courseId', courseId);
    form.append('title', title);
    form.append('instructions', instructions);
    form.append('dueAt', dueAt);
    form.append('maxScore', String(maxScore));
    form.append('file', file);
    return this.http.post<HttpEvent<unknown>>(`${this.baseUrl}/files/assignment-papers`, form, {
      reportProgress: true,
      observe: 'events'
    });
  }

  updateLectureProgress(lectureId: string, watchedSeconds: number, durationSeconds: number) {
    return this.http.post<LectureProgressResponse>(`${this.baseUrl}/progress/lectures/${lectureId}`, { watchedSeconds, durationSeconds });
  }

  learningProgress() {
    return this.http.get<LearningProgressResponse>(`${this.baseUrl}/progress/lectures`);
  }

  reportPdf(type: string) {
    return this.http.get(`${this.baseUrl}/reports/${type}/pdf`, { responseType: 'blob' });
  }

  notePdf(noteId: string) {
    return this.http.get(`${this.baseUrl}/files/notes/${noteId}/download`, { responseType: 'blob' });
  }

  assignmentPaperPdf(assignmentId: string) {
    return this.http.get(`${this.baseUrl}/files/assignments/${assignmentId}/download`, { responseType: 'blob' });
  }

  submissionFile(submissionId: string) {
    return this.http.get(`${this.baseUrl}/files/submissions/${submissionId}/download`, { responseType: 'blob' });
  }

  lectureVideo(lectureId: string) {
    return this.http.get(`${this.baseUrl}/files/lectures/${lectureId}/download`, { responseType: 'blob' });
  }

  createAssessment(courseId: string, title: string, type: string, startsAt: string, durationMinutes: number, questionCount: number, options?: {
    subject?: string;
    description?: string;
    deadlineAt?: string;
    passingMarks?: number;
    randomizeQuestions?: boolean;
    randomizeOptions?: boolean;
    status?: string;
    questions?: Array<{ prompt: string; correctAnswer: string; points: number; type: string; options?: string[] }>;
  }) {
    return this.http.post(`${this.baseUrl}/teacher/assessments`, {
      courseId,
      relatedLectureId: null,
      title,
      type,
      startsAt,
      durationMinutes,
      questionCount,
      maxScore: options?.questions?.reduce((sum, question) => sum + question.points, 0) || 100,
      passingMarks: options?.passingMarks ?? 50,
      instructions: 'Answer all questions and submit for teacher review.',
      subject: options?.subject ?? '',
      description: options?.description ?? '',
      deadlineAt: options?.deadlineAt ?? new Date(Date.now() + 7 * 86400000).toISOString(),
      randomizeQuestions: options?.randomizeQuestions ?? false,
      randomizeOptions: options?.randomizeOptions ?? false,
      status: options?.status ?? 'Published',
      questions: options?.questions ?? [
        { prompt: 'Explain the core concept from the lecture.', correctAnswer: 'Reviewed by teacher', points: 50, type: 'Long' },
        { prompt: 'Apply it to a Smart Learning Ecosystem scenario.', correctAnswer: 'Reviewed by teacher', points: 50, type: 'Long' }
      ]
    });
  }

  teacherAssessments() {
    return this.http.get<Assessment[]>(`${this.baseUrl}/teacher/assessments`);
  }

  updateAssessment(assessmentId: string, courseId: string, title: string, type: string, startsAt: string, durationMinutes: number, questionCount: number, maxScore = 100, instructions = 'Updated by teacher.', options?: {
    subject?: string;
    description?: string;
    deadlineAt?: string;
    passingMarks?: number;
    randomizeQuestions?: boolean;
    randomizeOptions?: boolean;
    status?: string;
    questions?: Array<{ prompt: string; correctAnswer: string; points: number; type: string; options?: string[] }>;
  }) {
    return this.http.put<Assessment>(`${this.baseUrl}/teacher/assessments/${assessmentId}`, {
      courseId,
      relatedLectureId: null,
      title,
      type,
      startsAt,
      durationMinutes,
      questionCount,
      maxScore,
      passingMarks: options?.passingMarks ?? Math.round(maxScore * 0.5),
      instructions,
      subject: options?.subject ?? '',
      description: options?.description ?? '',
      deadlineAt: options?.deadlineAt ?? new Date(Date.now() + 7 * 86400000).toISOString(),
      randomizeQuestions: options?.randomizeQuestions ?? false,
      randomizeOptions: options?.randomizeOptions ?? false,
      status: options?.status ?? 'Published',
      questions: options?.questions ?? []
    });
  }

  deleteAssessment(assessmentId: string) {
    return this.http.delete(`${this.baseUrl}/teacher/assessments/${assessmentId}`);
  }

  teacherAssignments() {
    return this.http.get<Assignment[]>(`${this.baseUrl}/teacher/assignments`);
  }

  createAssignment(courseId: string, title: string, instructions: string, dueAt: string, maxScore: number) {
    return this.http.post<Assignment>(`${this.baseUrl}/teacher/assignments`, { courseId, title, instructions, dueAt, maxScore });
  }

  updateAssignment(assignmentId: string, title: string, instructions: string, dueAt: string, maxScore: number, status: string) {
    return this.http.put<Assignment>(`${this.baseUrl}/teacher/assignments/${assignmentId}`, { title, instructions, dueAt, maxScore, status });
  }

  deleteAssignment(assignmentId: string) {
    return this.http.delete(`${this.baseUrl}/teacher/assignments/${assignmentId}`);
  }

  teacherNotes() {
    return this.http.get<CourseNote[]>(`${this.baseUrl}/teacher/notes`);
  }

  teacherAnnouncements() {
    return this.http.get<Announcement[]>(`${this.baseUrl}/teacher/announcements`);
  }

  createNote(courseId: string, title: string, body: string) {
    return this.http.post<CourseNote>(`${this.baseUrl}/teacher/notes`, { courseId, title, body });
  }

  updateNote(noteId: string, title: string, body: string) {
    return this.http.put<CourseNote>(`${this.baseUrl}/teacher/notes/${noteId}`, { title, body });
  }

  deleteNote(noteId: string) {
    return this.http.delete(`${this.baseUrl}/teacher/notes/${noteId}`);
  }

  teacherSubmissions() {
    return this.http.get<Submission[]>(`${this.baseUrl}/teacher/submissions`);
  }

  teacherAttempts() {
    return this.http.get<AssessmentAttempt[]>(`${this.baseUrl}/teacher/attempts`);
  }

  gradeSubmission(submissionId: string, score: number, feedback: string) {
    return this.http.post(`${this.baseUrl}/teacher/submissions/grade`, { submissionId, score, feedback });
  }

  gradeAttempt(attemptId: string, score: number, feedback: string, corrections: string) {
    return this.http.post(`${this.baseUrl}/teacher/attempts/grade`, { attemptId, score, feedback, corrections });
  }

  evaluateAttempt(attemptId: string, score: number | null, feedback: string, corrections: string, approveResult: boolean) {
    return this.http.post(`${this.baseUrl}/teacher/attempts/evaluate`, { attemptId, score, feedback, corrections, approveResult });
  }

  publishAttemptResult(attemptId: string, feedback: string, corrections: string, adjustmentReason: string, publish: boolean) {
    return this.http.patch(`${this.baseUrl}/teacher/attempts/${attemptId}/publish`, { feedback, corrections, adjustmentReason, publish });
  }

  assessmentResults(assessmentId: string) {
    return this.http.get<unknown[]>(`${this.baseUrl}/teacher/assessments/${assessmentId}/results`);
  }

  exportAssessmentResults(assessmentId: string) {
    return this.http.get(`${this.baseUrl}/teacher/assessments/${assessmentId}/results/export`, { responseType: 'blob' });
  }

  createUser(fullName: string, email: string, password: string, role: string, department: string, tenantId: string, institutionalId = '', contactNumber = '', address = '') {
    return this.http.post<UserProfile>(`${this.baseUrl}/admin/users`, { institutionalId, fullName, email, password, role, department, tenantId, contactNumber, address });
  }

  updateUser(userId: string, profile: Partial<UserProfile> & { contactNumber?: string; address?: string; isActive?: boolean }) {
    return this.http.put<UserProfile>(`${this.baseUrl}/admin/users/${userId}`, {
      institutionalId: profile.institutionalId || '',
      fullName: profile.fullName || '',
      email: profile.email || '',
      role: profile.role || 'Student',
      department: profile.department || '',
      tenantId: profile.tenantId || 'north-campus',
      contactNumber: profile.contactNumber || '',
      address: profile.address || '',
      isActive: profile.isActive ?? true
    });
  }

  deleteUser(userId: string) {
    return this.http.delete(`${this.baseUrl}/admin/users/${userId}`);
  }

  adminUsers() {
    return this.http.get<UserProfile[]>(`${this.baseUrl}/admin/users`);
  }

  adminCourses() {
    return this.http.get<CourseSummary[]>(`${this.baseUrl}/admin/courses`);
  }

  adminAttendance(courseId?: string) {
    const suffix = courseId ? `?courseId=${courseId}` : '';
    return this.http.get<AttendanceRecord[]>(`${this.baseUrl}/admin/attendance${suffix}`);
  }

  adminAttendanceRules() {
    return this.http.get<{ tenantId: string; minimumPercentage: number; examEligibilityEnabled: boolean }>(`${this.baseUrl}/admin/attendance/rules`);
  }

  saveAttendanceRules(tenantId: string, minimumPercentage: number, examEligibilityEnabled: boolean) {
    return this.http.put(`${this.baseUrl}/admin/attendance/rules`, { tenantId, minimumPercentage, examEligibilityEnabled });
  }

  createCourse(code: string, title: string, department: string, teacherId: string, tenantId = 'north-campus') {
    return this.http.post<CourseSummary>(`${this.baseUrl}/admin/courses`, {
      code,
      title,
      department,
      teacherId,
      enrolledStudents: 0,
      completionRate: 0,
      tenantId
    });
  }

  updateCourse(courseId: string, code: string, title: string, department: string, teacherId: string, completionRate: number, tenantId = 'north-campus') {
    return this.http.put<CourseSummary>(`${this.baseUrl}/admin/courses/${courseId}`, {
      code,
      title,
      department,
      teacherId,
      completionRate,
      tenantId
    });
  }

  deleteCourse(courseId: string) {
    return this.http.delete(`${this.baseUrl}/admin/courses/${courseId}`);
  }

  assignTeacherToCourse(courseId: string, teacherId: string) {
    return this.http.put<CourseSummary>(`${this.baseUrl}/admin/courses/${courseId}/teacher`, { teacherId });
  }

  enrollStudentInCourse(courseId: string, studentId: string) {
    return this.http.post(`${this.baseUrl}/admin/courses/${courseId}/students`, { studentId });
  }

  adminSettings() {
    return this.http.get<Record<string, string>>(`${this.baseUrl}/admin/settings`);
  }

  adminAnnouncements() {
    return this.http.get<Announcement[]>(`${this.baseUrl}/admin/announcements`);
  }

  createAnnouncement(title: string, body: string, audience: string) {
    return this.http.post<Announcement>(`${this.baseUrl}/admin/announcements`, { title, body, audience });
  }

  notices() {
    return this.http.get<UniversityNotice[]>(`${this.baseUrl}/university/notices`);
  }

  createNotice(category: string, title: string, body: string, audience: string, isPinned: boolean) {
    return this.http.post<UniversityNotice>(`${this.baseUrl}/admin/university/notices`, { category, title, body, audience, isPinned });
  }

  dateSheets() {
    return this.http.get<DateSheet[]>(`${this.baseUrl}/university/date-sheets`);
  }

  createDateSheet(courseId: string, examType: string, examDate: string, startTime: string, venueOrMode: string, instructions: string) {
    return this.http.post<DateSheet>(`${this.baseUrl}/admin/university/date-sheets`, { courseId, examType, examDate, startTime, venueOrMode, instructions });
  }

  policies() {
    return this.http.get<PolicyDocument[]>(`${this.baseUrl}/university/policies`);
  }

  createPolicy(category: string, title: string, body: string) {
    return this.http.post<PolicyDocument>(`${this.baseUrl}/admin/university/policies`, { category, title, body });
  }

  supportTickets() {
    return this.http.get<SupportTicket[]>(`${this.baseUrl}/university/support/tickets`);
  }

  createSupportTicket(category: string, subject: string, description: string) {
    return this.http.post<SupportTicket>(`${this.baseUrl}/university/support/tickets`, { category, subject, description });
  }

  respondTicket(ticketId: string, status: string, response: string) {
    return this.http.post(`${this.baseUrl}/admin/university/support/tickets/${ticketId}/response`, { status, response });
  }

  feeVouchers() {
    return this.http.get<FeeVoucher[]>(`${this.baseUrl}/university/fees`);
  }

  createFeeVoucher(studentId: string, semester: string, amount: number, dueDate: string, status: string) {
    return this.http.post<FeeVoucher>(`${this.baseUrl}/admin/university/fees`, { studentId, semester, amount, dueDate, status });
  }

  calendarEvents() {
    return this.http.get<AcademicCalendarEvent[]>(`${this.baseUrl}/university/calendar`);
  }

  createCalendarEvent(title: string, category: string, startsAt: string, endsAt: string | null, description: string) {
    return this.http.post<AcademicCalendarEvent>(`${this.baseUrl}/admin/university/calendar`, { title, category, startsAt, endsAt, description });
  }

  securityNotices() {
    return this.http.get<SecurityNotice[]>(`${this.baseUrl}/university/security-notices`);
  }

  createSecurityNotice(title: string, body: string, severity: string) {
    return this.http.post<SecurityNotice>(`${this.baseUrl}/admin/university/security-notices`, { title, body, severity });
  }

  updateAccountStatus(userId: string, isActive: boolean, reason: string) {
    return this.http.patch(`${this.baseUrl}/admin/university/users/${userId}/account-status`, { isActive, reason });
  }

  requestPasswordReset(email: string) {
    return this.http.post(`${this.baseUrl}/university/password-reset/request`, { email });
  }

  confirmPasswordReset(email: string, resetCode: string, newPassword: string) {
    return this.http.post(`${this.baseUrl}/university/password-reset/confirm`, { email, resetCode, newPassword });
  }

  updateSetting(settingKey: string, settingValue: string, tenantId = 'north-campus') {
    return this.http.put(`${this.baseUrl}/admin/settings`, { settingKey, settingValue, tenantId });
  }

  chatbot(message: string) {
    return this.http.post<ChatResponse>(`${this.baseUrl}/ai/chatbot`, { message });
  }

  recommendedJobs() {
    return this.http.get<JobPost[]>(`${this.baseUrl}/jobs/recommended`);
  }

  searchJobs(keyword: string, location: string, jobType: string, experienceLevel: string, workMode: string) {
    const params = new URLSearchParams({ keyword, location, jobType, experienceLevel, workMode });
    return this.http.get<JobSearchResponse>(`${this.baseUrl}/jobs/search?${params.toString()}`);
  }

  jobApplications() {
    return this.http.get<JobApplication[]>(`${this.baseUrl}/jobs/applications`);
  }

  applyForJob(job: JobPost, resumeProfileId = '', coverNote = 'Application submitted from SLE Job Portal.') {
    return this.http.post<JobApplication>(`${this.baseUrl}/jobs/applications`, {
      jobPostId: job.source && job.source !== 'Internal SLE' ? null : job.id,
      jobTitle: job.title,
      company: job.company,
      location: job.location,
      source: job.source || 'Internal SLE',
      applyUrl: job.applyUrl,
      resumeProfileId,
      coverNote
    });
  }

  withdrawJobApplication(applicationId: string) {
    return this.http.patch<JobApplication>(`${this.baseUrl}/jobs/applications/${applicationId}/withdraw`, {});
  }

  updateJobApplicationStatus(applicationId: string, status: string, note: string) {
    return this.http.patch<JobApplication>(`${this.baseUrl}/jobs/applications/${applicationId}/status`, { status, note });
  }

  linkedInStatus() {
    return this.http.get<{ connected: boolean; provider: string; syncMode: string; status: string; lastSyncedAt: string }>(`${this.baseUrl}/jobs/linkedin/status`);
  }

  resumeBuilder(targetRole: string, summary: string, skills: string[]) {
    return this.http.post(`${this.baseUrl}/jobs/resume-builder`, { targetRole, summary, skills });
  }

  getCv() {
    return this.http.get<CvProfile>(`${this.baseUrl}/jobs/cv`);
  }

  saveCv(profile: Omit<CvProfile, 'id' | 'updatedAt'>) {
    return this.http.put<CvProfile>(`${this.baseUrl}/jobs/cv`, profile);
  }

  downloadCvPdf(template = 'Modern') {
    return this.http.get(`${this.baseUrl}/jobs/cv/pdf?template=${encodeURIComponent(template)}`, { responseType: 'blob' });
  }
}
