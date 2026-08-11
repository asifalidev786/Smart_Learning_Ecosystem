export type UserRole = 'Admin' | 'Teacher' | 'Student';

export interface LoginRequest {
  email: string;
  password: string;
  role: UserRole;
}

export interface UserProfile {
  id: string;
  institutionalId: string;
  fullName: string;
  email: string;
  role: UserRole;
  department: string;
  tenantId: string;
  isActive: boolean;
  profileImageUrl?: string;
}

export interface AuthResponse {
  accessToken: string;
  expiresAt: string;
  profile: UserProfile;
}

export interface AnalyticsMetric {
  label: string;
  value: number;
  unit: string;
  changePercent: number;
}

export interface CourseSummary {
  id: string;
  code: string;
  title: string;
  department: string;
  completionRate: number;
  enrolledStudents: number;
}

export interface ActivityItem {
  type: string;
  title: string;
  detail: string;
  occurredAt: string;
}

export interface DashboardResponse {
  profile: UserProfile;
  metrics: AnalyticsMetric[];
  courses: CourseSummary[];
  recentActivity: ActivityItem[];
}

export interface Lecture {
  id: string;
  courseId: string;
  title: string;
  videoUrl: string;
  durationMinutes: number;
  publishedAt: string;
}

export interface LectureProgressResponse {
  lectureId: string;
  watchedSeconds: number;
  durationSeconds: number;
  progressPercentage: number;
  isCompleted: boolean;
}

export interface LearningProgressResponse {
  totalLectures: number;
  completedLectures: number;
  pendingLectures: number;
  overallProgressPercentage: number;
  lectures: LectureProgressResponse[];
}

export interface ChatResponse {
  assistant: string;
  suggestedActions: string[];
}

export interface AiMessage {
  id: string;
  courseId?: string;
  sessionType: string;
  userMessage: string;
  assistantMessage: string;
  createdAt: string;
}

export interface JobPost {
  id: string;
  title: string;
  company: string;
  location: string;
  workMode: string;
  requiredSkills: string[];
  matchScore: number;
  applyUrl: string;
  description?: string;
  salary?: string;
  jobType?: string;
  postedAt?: string;
  source?: string;
}

export interface JobSearchResponse {
  jobs: JobPost[];
  linkedInSearchUrl: string;
  externalProviderUsed: boolean;
}

export interface JobApplication {
  id: string;
  studentId: string;
  jobPostId?: string;
  jobTitle: string;
  company: string;
  location: string;
  source: string;
  applyUrl: string;
  resumeProfileId: string;
  status: string;
  note: string;
  appliedAt: string;
  updatedAt: string;
}

export interface Assignment {
  id: string;
  courseId: string;
  title: string;
  instructions: string;
  fileName?: string;
  dueAt: string;
  status: string;
  maxScore: number;
}

export interface Submission {
  id: string;
  assignmentId: string;
  studentId: string;
  fileName: string;
  submittedAt: string;
  score?: number;
  feedback?: string;
  corrections?: string;
}

export interface AttendanceRecord {
  id: string;
  courseId: string;
  studentId: string;
  classDate: string;
  status: string;
}

export interface AttendanceSummary {
  totalClasses: number;
  present: number;
  late: number;
  absent: number;
  leave: number;
  percentage: number;
  minimumPercentage: number;
  examEligibilityEnabled: boolean;
  isEligibleForExam: boolean;
  warning: string;
}

export interface AiAttendanceDraftRow {
  studentId: string;
  institutionalId: string;
  studentName: string;
  suggestedStatus: string;
  confidence: number;
  reason: string;
}

export interface AiAttendanceDraftResponse {
  courseId: string;
  classDate: string;
  session: string;
  method: string;
  students: AiAttendanceDraftRow[];
  reviewRequiredMessage: string;
}

export interface Assessment {
  id: string;
  courseId: string;
  relatedLectureId?: string;
  title: string;
  type: string;
  subject?: string;
  description?: string;
  startsAt: string;
  deadlineAt?: string;
  durationMinutes: number;
  questionCount: number;
  maxScore: number;
  passingMarks?: number;
  instructions?: string;
  status?: string;
  randomizeQuestions?: boolean;
  randomizeOptions?: boolean;
  isUnlocked?: boolean;
  lockReason?: string;
  hasAttempted?: boolean;
}

export interface CourseNote {
  id: string;
  courseId: string;
  teacherId: string;
  title: string;
  body: string;
  fileName?: string;
  publishedAt: string;
}

export interface Announcement {
  id: string;
  createdByUserId: string;
  title: string;
  body: string;
  audience: string;
  publishedAt: string;
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  actionUrl: string;
  createdAt: string;
  scheduledAt?: string;
  isRead: boolean;
  createdByUserId?: string;
  courseId?: string;
  senderName?: string;
  relatedCourse?: string;
  priority?: string;
}

export interface SearchResultItem {
  id: string;
  category: string;
  resultType: string;
  title: string;
  detail: string;
  summary: string;
  status: string;
  relatedCourse: string;
  canOpen: boolean;
  isLocked: boolean;
  lockedReason: string;
  action: string;
  actionUrl: string;
  date?: string;
  highlights: string[];
  actions: string[];
}

export interface SearchResponse {
  query: string;
  results: SearchResultItem[];
  suggestions: string[];
  recentSearches: string[];
  popularSearches: string[];
  total: number;
}

export interface AiTutorChatResponse {
  aiMessage: string;
  sessionId: string;
  timestamp: string;
}

export interface UniversityNotice {
  id: string;
  category: string;
  title: string;
  body: string;
  audience: string;
  isPinned: boolean;
  publishedAt: string;
}

export interface DateSheet {
  id: string;
  courseId: string;
  examType: string;
  examDate: string;
  startTime: string;
  venueOrMode: string;
  instructions: string;
}

export interface PolicyDocument {
  id: string;
  category: string;
  title: string;
  body: string;
  updatedAt: string;
}

export interface SupportTicket {
  id: string;
  category: string;
  subject: string;
  description: string;
  status: string;
  response?: string;
  createdAt: string;
  updatedAt: string;
}

export interface FeeVoucher {
  id: string;
  studentId: string;
  voucherNumber: string;
  semester: string;
  amount: number;
  dueDate: string;
  status: string;
}

export interface AcademicCalendarEvent {
  id: string;
  title: string;
  category: string;
  startsAt: string;
  endsAt?: string;
  description: string;
}

export interface SecurityNotice {
  id: string;
  title: string;
  body: string;
  severity: string;
  publishedAt: string;
}

export interface AssessmentQuestion {
  id: string;
  assessmentId: string;
  type: string;
  prompt: string;
  options?: string[];
  points: number;
  sortOrder: number;
}

export interface AssessmentAttempt {
  attemptId: string;
  assessmentId: string;
  studentId: string;
  answers: Record<string, string>;
  score?: number;
  feedback?: string;
  corrections?: string;
  submittedAt: string;
  gradedAt?: string;
}

export interface TeacherGradebookRow {
  id: string;
  source: 'Assignment' | 'Assessment';
  courseId: string;
  itemId: string;
  itemTitle: string;
  itemType: string;
  studentId: string;
  studentName: string;
  institutionalId: string;
  submittedAt: string;
  fileName: string;
  score?: number;
  maxScore: number;
  feedback?: string;
  corrections?: string;
  isChecked: boolean;
}

export interface TeacherGradebook {
  courseId?: string;
  assignments: TeacherGradebookRow[];
  assessments: TeacherGradebookRow[];
  pendingAssignments: number;
  pendingAssessments: number;
}

export interface CourseActionSummary {
  courseId: string;
  pendingSubmissions: number;
  ungradedQuizzes: number;
  ungradedExams: number;
  lateSubmissions: number;
  completedLearners: number;
  totalLearners: number;
  averageAttendance: number;
  hasExamSubmissions: boolean;
}

export interface ResultRow {
  source: string;
  courseId: string;
  itemTitle: string;
  itemType: string;
  studentId: string;
  studentName: string;
  institutionalId: string;
  score?: number;
  maxScore: number;
  percentage: number;
  grade: string;
  feedback?: string;
  corrections?: string;
  isChecked: boolean;
  published: boolean;
  submittedAt: string;
}

export interface ResultOverview {
  generatedAt: string;
  totalMarks: number;
  maxMarks: number;
  percentage: number;
  grade: string;
  gpa: number;
  status: string;
  quizMarks: number;
  assignmentMarks: number;
  midtermMarks: number;
  finalMarks: number;
  projectMarks: number;
  attendance: AttendanceSummary;
  rows: ResultRow[];
}

export interface MessageThread {
  id: string;
  courseId: string;
  studentId: string;
  teacherId: string;
  subject: string;
  lastMessage: string;
  updatedAt: string;
}

export interface CvProfile {
  id: string;
  fullName: string;
  email: string;
  contact: string;
  address: string;
  headline: string;
  targetRole: string;
  summary: string;
  skills: string[];
  education: string;
  courses: string;
  experience: string;
  projects: string;
  interests: string;
  updatedAt: string;
}
