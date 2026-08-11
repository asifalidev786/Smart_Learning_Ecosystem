import { DatePipe } from '@angular/common';
import { HttpEventType } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AcademicCalendarEvent, Announcement, Assignment, Assessment, AssessmentAttempt, AssessmentQuestion, AttendanceRecord, AttendanceSummary, CourseNote, CourseSummary, DateSheet, FeeVoucher, LearningProgressResponse, Lecture, MessageThread, PolicyDocument, ResultOverview, SecurityNotice, Submission, SupportTicket, UniversityNotice } from '../../core/models';

@Component({
  selector: 'sle-student-portal',
  standalone: true,
  imports: [DatePipe, FormsModule],
  template: `
    <div class="page-title">
      <div>
        <span class="eyebrow">Student portal</span>
        <h1>Courses, attendance, exams, and AI tutoring</h1>
        <p>One workspace for learning progress, submissions, lectures, teacher messages, and career support.</p>
      </div>
      <div class="split-actions">
        <button class="app-button secondary" type="button" (click)="refresh()">Refresh</button>
        <select name="reportType" [(ngModel)]="reportType" aria-label="Report type">
          <option value="assignments">Assignment report</option>
          <option value="grades">Grades report</option>
          <option value="attendance">Attendance report</option>
          <option value="progress">Progress report</option>
        </select>
        <button class="app-button secondary" type="button" (click)="downloadSelectedReport()">Download PDF</button>
      </div>
    </div>
    <small class="eyebrow">{{ refreshing() ? 'Refreshing...' : 'Last updated: ' + lastUpdated }}</small>
    @if (message()) {
      <p class="action-message">{{ message() }}</p>
    }

    <section class="metric-grid">
      <article class="metric-card"><span>Open assignments</span><strong>{{ courseAssignments().length }}</strong><small>Loaded from SQL Server</small></article>
      <article class="metric-card"><span>Attendance</span><strong>{{ attendanceRate() }}%</strong><small>{{ attendanceSummary()?.warning || courseAttendance().length + ' records' }}</small></article>
      <article class="metric-card"><span>Upcoming exams</span><strong>{{ courseExams().length }}</strong><small>Quiz and exam schedule</small></article>
      <article class="metric-card"><span>Learning progress</span><strong>{{ progress()?.overallProgressPercentage || 0 }}%</strong><small>{{ progress()?.completedLectures || 0 }} completed, {{ progress()?.pendingLectures || 0 }} pending</small></article>
    </section>

    <section class="panel" style="margin-top: 16px;">
      <div class="panel-header">
        <div>
          <h2>Course workspace</h2>
          <small>Filter lectures, notes, assignments, results, and exams by course.</small>
        </div>
      </div>
      <form class="upload-form">
        <label>
          Selected course
          <select name="selectedCourseId" [(ngModel)]="selectedCourseId" (change)="onCourseChange()">
            @for (course of courses(); track course.id) {
              <option [value]="course.id">{{ course.code }} - {{ course.title }}</option>
            }
          </select>
        </label>
      </form>
    </section>

    <section class="panel" style="margin-top: 16px;">
      <div class="panel-header">
        <div>
          <h2>Student workflow</h2>
          <small>Use tabs like the teacher portal. All data stays filtered by your selected course.</small>
        </div>
      </div>
      <div class="workflow-tabs">
        <button class="app-button" type="button" [class.secondary]="studentWorkflow !== 'learning'" (click)="studentWorkflow = 'learning'">Learning</button>
        <button class="app-button" type="button" [class.secondary]="studentWorkflow !== 'assignments'" (click)="studentWorkflow = 'assignments'">Assignments</button>
        <button class="app-button" type="button" [class.secondary]="studentWorkflow !== 'assessments'" (click)="studentWorkflow = 'assessments'">Quizzes / Results</button>
        <button class="app-button" type="button" [class.secondary]="studentWorkflow !== 'services'" (click)="studentWorkflow = 'services'">Services</button>
      </div>
      <form class="upload-form" style="margin-top:12px;">
        <label>Search this student module
          <input name="studentModuleSearch" [(ngModel)]="moduleSearch" placeholder="Search videos, notes, assignments, exams, services, results">
        </label>
      </form>
      @if (moduleSearch.trim()) {
        <div class="search-top-panel">
          <div class="panel-header">
            <div>
              <h3>{{ studentSearchResults().length }} matching result(s)</h3>
              <small>Results stay in {{ studentWorkflow }} and open a preview with student actions.</small>
            </div>
            <div class="split-actions">
              <button class="app-button secondary" type="button" (click)="refresh()">Refresh results</button>
              <button class="app-button secondary" type="button" (click)="moduleSearch = ''">Clear search</button>
            </div>
          </div>
          <div class="click-grid">
            @for (result of studentSearchResults(); track result.id) {
              <button class="click-card" type="button" (click)="openStudentSearchResult(result)">
                <span class="result-type">{{ result.category }} - {{ result.status }}</span>
                <strong [innerHTML]="highlightSearch(result.title)"></strong>
                <small [innerHTML]="highlightSearch(result.description)"></small>
                <small>{{ result.date }}{{ result.related ? ' - ' + result.related : '' }}</small>
              </button>
            } @empty {
              <div class="empty-state"><strong>No matching records</strong><small>Try another assignment, lecture, exam, service, or result keyword.</small></div>
            }
          </div>
        </div>
      }
    </section>

    @if (studentWorkflow === 'services') {
    <section class="panel" style="margin-top: 16px;">
      <div class="panel-header">
        <div>
          <h2>University board records</h2>
          <small>Click any notice, date sheet, voucher, policy, or calendar item to preview details.</small>
        </div>
        <button class="app-button secondary" type="button" (click)="refresh()">Refresh</button>
      </div>
      <div class="click-grid">
        @if (!notices().length && !announcements().length) {
          <div class="empty-state"><strong>No active notices</strong><small>University announcements will appear here.</small></div>
        }
        @for (notice of filteredNotices(); track notice.id) {
          <button class="click-card" type="button" (click)="openStudentPreview('Notice', notice.title, notice.body, [
            ['Category', notice.category],
            ['Audience', notice.audience],
            ['Pinned', notice.isPinned ? 'Yes' : 'No'],
            ['Published', notice.publishedAt]
          ])">
            <span class="result-type">{{ notice.category }}</span>
            <strong>{{ notice.title }}</strong>
            <small>{{ notice.body }}</small>
          </button>
        }
        @for (announcement of filteredAnnouncements(); track announcement.id) {
          <button class="click-card" type="button" (click)="openStudentPreview('Announcement', announcement.title, announcement.body, [
            ['Audience', announcement.audience],
            ['Published', announcement.publishedAt],
            ['Status', 'Published'],
            ['Source', 'Administration']
          ])">
            <span class="result-type">Announcement</span>
            <strong>{{ announcement.title }}</strong>
            <small>{{ announcement.body }}</small>
          </button>
        }
        @for (sheet of filteredDateSheets(); track sheet.id) {
          <button class="click-card" type="button" (click)="openStudentPreview('Date sheet', sheet.examType, sheet.instructions, [
            ['Course', courseLabel(sheet.courseId)],
            ['Exam date', sheet.examDate],
            ['Start time', sheet.startTime],
            ['Mode', sheet.venueOrMode]
          ])">
            <span class="result-type">Date sheet</span>
            <strong>{{ sheet.examType }}</strong>
            <small>{{ courseLabel(sheet.courseId) }} - {{ sheet.examDate }}</small>
          </button>
        }
        @for (voucher of filteredFeeVouchers(); track voucher.id) {
          <button class="click-card" type="button" (click)="openStudentPreview('Fees', voucher.voucherNumber, 'Fee voucher and dues record.', [
            ['Semester', voucher.semester],
            ['Amount', voucher.amount],
            ['Due date', voucher.dueDate],
            ['Status', voucher.status]
          ])">
            <span class="result-type">Fees</span>
            <strong>{{ voucher.voucherNumber }}</strong>
            <small>{{ voucher.semester }} - {{ voucher.status }}</small>
          </button>
        }
        @for (policy of filteredPolicies(); track policy.id) {
          <button class="click-card" type="button" (click)="openStudentPreview('Policy', policy.title, policy.body, [
            ['Category', policy.category],
            ['Updated', policy.updatedAt],
            ['Access', 'Student handbook'],
            ['Status', 'Active']
          ])">
            <span class="result-type">{{ policy.category }}</span>
            <strong>{{ policy.title }}</strong>
            <small>{{ policy.body }}</small>
          </button>
        }
        @for (security of filteredSecurityNotices(); track security.id) {
          <button class="click-card" type="button" (click)="openStudentPreview('Security', security.title, security.body, [
            ['Severity', security.severity],
            ['Published', security.publishedAt],
            ['Action', 'Review account safety'],
            ['Status', 'Important']
          ])">
            <span class="result-type">{{ security.severity }}</span>
            <strong>{{ security.title }}</strong>
            <small>{{ security.body }}</small>
          </button>
        }
        @for (event of filteredCalendarEvents(); track event.id) {
          <button class="click-card" type="button" (click)="openStudentPreview('Calendar', event.title, event.description, [
            ['Category', event.category],
            ['Starts', event.startsAt],
            ['Ends', event.endsAt || 'Not set'],
            ['Status', 'Scheduled']
          ])">
            <span class="result-type">Calendar</span>
            <strong>{{ event.title }}</strong>
            <small>{{ event.category }} - {{ event.startsAt }}</small>
          </button>
        }
      </div>
    </section>

    <section class="content-grid" style="margin-top: 16px;">
      <article class="panel">
        <h2>Student services</h2>
        <div class="click-grid">
          <button class="click-card" type="button" (click)="openStudentPreview('Reports', 'Download reports', 'Choose a report type at the top and download the latest PDF from SQL Server.', [
            ['Assignment report', 'Available'],
            ['Attendance report', 'Available'],
            ['Grades report', 'Available'],
            ['Progress report', 'Available']
          ])">
            <span class="result-type">Reports</span>
            <strong>Academic reports</strong>
            <small>Assignments, grades, attendance, and progress PDFs.</small>
          </button>
          <button class="click-card" type="button" (click)="openStudentPreview('Support', 'Support tickets', 'Create a ticket from the form and track administration response.', [
            ['Open tickets', supportTickets().length],
            ['Category', ticketCategory],
            ['Status', 'Student service'],
            ['Action', 'Submit ticket']
          ])">
            <span class="result-type">Support</span>
            <strong>Help and requests</strong>
            <small>Academic, technical, fees, and account support.</small>
          </button>
        </div>
      </article>

      <article class="panel">
        <h2>Support ticket</h2>
        <form class="upload-form" (ngSubmit)="createTicket()">
          <label>Category <input name="ticketCategory" [(ngModel)]="ticketCategory"></label>
          <label>Subject <input name="ticketSubject" [(ngModel)]="ticketSubject"></label>
          <label>Description <textarea name="ticketDescription" rows="3" [(ngModel)]="ticketDescription"></textarea></label>
          <button class="app-button" type="submit">Submit ticket</button>
        </form>
      </article>

    </section>
    }

    @if (studentWorkflow === 'assignments' || studentWorkflow === 'learning') {
    <section class="content-grid">
      <article class="panel" [style.display]="studentWorkflow === 'assignments' ? '' : 'none'">
        <h2>Assignment upload</h2>
        <form class="upload-form" (ngSubmit)="uploadAssignmentFile()">
          <label>
            Assignment
            <select name="assignmentId" [(ngModel)]="assignmentId" required>
              @for (assignment of courseAssignments(); track assignment.id) {
                <option [value]="assignment.id">{{ assignment.title }}</option>
              }
            </select>
          </label>
          <label>
            Local file
            <input type="file" name="assignmentFile" required (change)="selectAssignmentFile($event)">
          </label>
          <progress max="100" [value]="uploadProgress()"></progress>
          <button class="app-button" type="submit">Upload assignment</button>
        </form>
      </article>

      <article class="panel" [style.display]="studentWorkflow === 'learning' ? '' : 'none'">
        <h2>Video lectures</h2>
        <div class="click-grid">
          @for (lecture of courseLectures(); track lecture.id) {
            <button class="click-card" type="button" (click)="openLecturePreview(lecture)">
              <span class="result-type">Video</span>
              <strong>{{ lecture.title }}</strong>
              <small>{{ lecture.durationMinutes }} minutes</small>
              <small>{{ lecturePlayable(lecture) ? 'Ready to watch' : 'File pending teacher upload' }}</small>
            </button>
          } @empty {
            <div class="empty-state"><strong>No video lectures</strong><small>Published course videos will appear here.</small></div>
          }
        </div>
      </article>
    </section>
    }

    @if (studentWorkflow === 'learning') {
    <section class="content-grid">
      <article class="panel">
        <h2>PDF notes</h2>
        <div class="click-grid">
          @for (note of courseNotes(); track note.id) {
            <button class="click-card" type="button" (click)="openNotePreview(note)">
              <span class="result-type">Notes</span>
              <strong>{{ note.title }}</strong>
              <small>{{ note.body }}</small>
              <span class="status-pill">{{ note.fileName ? 'PDF ready' : 'Text note' }}</span>
            </button>
          } @empty {
            <div class="empty-state"><strong>No notes</strong><small>Teacher-uploaded notes and PDFs will appear here.</small></div>
          }
        </div>
      </article>
    </section>
    }

    @if (studentWorkflow === 'assignments') {
    <section class="content-grid">
      <article class="panel">
        <h2>Assignments</h2>
        <div class="click-grid">
          @for (assignment of courseAssignments(); track assignment.id) {
            <button class="click-card" type="button" (click)="previewAssignment(assignment)">
              <span class="result-type">{{ assignment.status }}</span>
              <strong>{{ assignment.title }}</strong>
              <small>{{ assignment.instructions }} Due {{ assignment.dueAt | date:'mediumDate' }} - {{ assignment.maxScore }} points</small>
              <span class="status-pill">{{ assignment.fileName ? 'Paper attached' : 'Online task' }}</span>
            </button>
          } @empty {
            <div class="empty-state"><strong>No assignments</strong><small>Your published course assignments will appear here.</small></div>
          }
        </div>
      </article>
    </section>
    }

    @if (studentWorkflow === 'assessments') {
    <section class="content-grid">
      <article class="panel">
        <h2>Quizzes and exams</h2>
        <div class="click-grid">
          @for (exam of courseExams(); track exam.id) {
            <button class="click-card" type="button" (click)="previewExam(exam)">
              <span class="result-type">{{ exam.type }}</span>
              <strong>{{ exam.title }}</strong>
              <small>{{ exam.startsAt | date:'medium' }} - {{ exam.durationMinutes }} minutes</small>
              <small>Deadline: {{ exam.deadlineAt || 'Open' }}</small>
              <span class="status-pill">{{ exam.hasAttempted ? 'Submitted' : exam.isUnlocked === false ? 'Locked' : 'Available' }}</span>
            </button>
          } @empty {
            <div class="empty-state"><strong>No quizzes or exams</strong><small>Available assessments will appear after scheduling.</small></div>
          }
        </div>
      </article>

      <article class="panel">
        <h2>Upcoming notifications</h2>
        <ul class="item-list">
          @for (exam of courseExams().slice(0, 4); track exam.id) {
            <li class="item-row"><strong>{{ exam.type }} - {{ exam.title }}</strong><small>{{ exam.startsAt | date:'medium' }} - {{ exam.deadlineAt || 'No deadline' }}</small></li>
          } @empty {
            <li class="empty-state"><strong>No upcoming assessments</strong><small>Quiz and exam reminders will appear here.</small></li>
          }
        </ul>
      </article>

      <article class="panel">
        <h2>Results and teacher feedback</h2>
        @if (resultOverview()) {
          <div class="metric-grid" style="margin-bottom:12px;">
            <article class="metric-card"><span>Total</span><strong>{{ resultOverview()?.percentage }}%</strong><small>{{ resultOverview()?.grade }} - {{ resultOverview()?.status }}</small></article>
            <article class="metric-card"><span>GPA</span><strong>{{ resultOverview()?.gpa }}</strong><small>{{ resultOverview()?.totalMarks }} / {{ resultOverview()?.maxMarks }}</small></article>
            <article class="metric-card"><span>Exam eligibility</span><strong>{{ resultOverview()?.attendance?.isEligibleForExam ? 'Yes' : 'No' }}</strong><small>{{ resultOverview()?.attendance?.percentage }}% attendance</small></article>
          </div>
        }
        <ul class="item-list">
          @if (!courseResultRows().length && !messages().length) {
            <li class="empty-state"><strong>No published results</strong><small>Grades and teacher feedback appear after evaluation.</small></li>
          }
          @for (row of courseResultRows(); track row.itemTitle + row.submittedAt) {
            <li class="item-row">
              <strong>{{ row.itemType }} - {{ row.itemTitle }}</strong>
              <small>{{ row.published ? ('Score: ' + row.score + ' / ' + row.maxScore + ' - ' + row.grade) : 'Result pending' }}</small>
              <small>{{ row.feedback || 'Waiting for teacher feedback' }}</small>
              <button class="app-button secondary" type="button" (click)="openStudentPreview('Result', row.itemTitle, row.feedback || 'Result details', [
                ['Type', row.itemType],
                ['Score', row.published ? row.score + ' / ' + row.maxScore : 'Pending'],
                ['Grade', row.published ? row.grade : 'Pending'],
                ['Status', row.published ? 'Published' : 'Pending']
              ])">Preview</button>
            </li>
          }
          @for (thread of messages(); track thread.id) {
            <li class="item-row">
              <strong>{{ thread.subject }}</strong>
              <small>{{ thread.lastMessage }}</small>
              <button class="app-button secondary" type="button" (click)="openStudentPreview('Message', thread.subject, thread.lastMessage, [
                ['Thread', thread.id],
                ['Status', 'Teacher communication'],
                ['Course', selectedCourse()?.title || 'Selected course'],
                ['Action', 'Review feedback']
              ])">Open</button>
            </li>
          }
        </ul>
      </article>
    </section>
    }

    @if (selectedLecture) {
      <div class="modal-backdrop">
        <section class="modal-window" role="dialog" aria-modal="true">
          <header>
            <div>
              <h2>{{ selectedLecture.title }}</h2>
              <p>{{ selectedCourse()?.code }} - {{ selectedCourse()?.title }}</p>
            </div>
            <button class="app-button ghost" type="button" (click)="selectedLecture = null">Close</button>
          </header>
          <div class="detail-grid">
            <span><strong>Type</strong>Video lecture</span>
            <span><strong>Duration</strong>{{ selectedLecture.durationMinutes }} minutes</span>
            <span><strong>Published</strong>{{ selectedLecture.publishedAt }}</span>
            <span><strong>Status</strong>{{ lecturePlayable(selectedLecture) ? 'Ready' : 'Pending file' }}</span>
          </div>
          @if (lecturePlayable(selectedLecture)) {
            <video controls width="100%" [src]="lectureUrl(selectedLecture)" (timeupdate)="trackLecture(selectedLecture.id, $event)"></video>
          } @else {
            <p class="action-message">Video file is pending teacher upload.</p>
          }
          <div class="modal-actions">
            <button class="app-button secondary" type="button" (click)="refresh()">Refresh</button>
            <button class="app-button secondary" type="button" (click)="downloadLecture(selectedLecture)">Download</button>
            <button class="app-button" type="button" (click)="selectedLecture = null">Back</button>
          </div>
        </section>
      </div>
    }

    @if (selectedNote) {
      <div class="modal-backdrop">
        <section class="modal-window" role="dialog" aria-modal="true">
          <header>
            <div>
              <h2>{{ selectedNote.title }}</h2>
              <p>{{ selectedCourse()?.code }} - {{ selectedCourse()?.title }}</p>
            </div>
            <button class="app-button ghost" type="button" (click)="selectedNote = null">Close</button>
          </header>
          <div class="detail-grid">
            <span><strong>Type</strong>PDF notes</span>
            <span><strong>File</strong>{{ selectedNote.fileName || 'No file attached' }}</span>
            <span><strong>Published</strong>{{ selectedNote.publishedAt }}</span>
            <span><strong>Status</strong>{{ selectedNote.fileName ? 'Download ready' : 'Text only' }}</span>
          </div>
          <p class="action-message">{{ selectedNote.body }}</p>
          <div class="modal-actions">
            <button class="app-button secondary" type="button" (click)="previewNote(selectedNote)">Preview PDF</button>
            <button class="app-button secondary" type="button" (click)="downloadNote(selectedNote)">Download</button>
            <button class="app-button" type="button" (click)="selectedNote = null">Back</button>
          </div>
        </section>
      </div>
    }

    @if (studentPreview) {
      <div class="modal-backdrop">
        <section class="modal-window" role="dialog" aria-modal="true">
          <header>
            <div>
              <h2>{{ studentPreview.title }}</h2>
              <p>{{ studentPreview.description }}</p>
            </div>
            <button class="app-button ghost" type="button" (click)="studentPreview = null">Close</button>
          </header>
          <div class="detail-grid">
            @for (field of studentPreview.fields; track field[0]) {
              <span><strong>{{ field[0] }}</strong>{{ field[1] }}</span>
            }
          </div>
          <div class="modal-actions">
            <button class="app-button secondary" type="button" (click)="refresh()">Refresh</button>
            @if (studentPreview.kind === 'Reports') {
              <button class="app-button secondary" type="button" (click)="downloadSelectedReport()">Download selected PDF</button>
            }
            <button class="app-button" type="button" (click)="studentPreview = null">Back</button>
          </div>
        </section>
      </div>
    }

    @if (selectedAssignment) {
      <div class="modal-backdrop">
        <section class="modal-window" role="dialog" aria-modal="true">
          <header>
            <div>
              <h2>{{ selectedAssignment.title }}</h2>
              <p>Preview assignment details before opening or submitting.</p>
            </div>
            <button class="app-button ghost" type="button" (click)="selectedAssignment = null">Close</button>
          </header>
          <div class="detail-grid">
            <span><strong>Status</strong>{{ selectedAssignment.status }}</span>
            <span><strong>Marks</strong>{{ selectedAssignment.maxScore }}</span>
            <span><strong>Due date</strong>{{ selectedAssignment.dueAt | date:'mediumDate' }}</span>
            <span><strong>File</strong>{{ selectedAssignment.fileName || 'No file attached' }}</span>
          </div>
          <p class="action-message">{{ selectedAssignment.instructions }}</p>
          <div class="modal-actions">
            <button class="app-button secondary" type="button" (click)="previewAssignmentPaper(selectedAssignment)">Open paper</button>
            <button class="app-button secondary" type="button" (click)="downloadAssignmentPaper(selectedAssignment)">Download</button>
            <button class="app-button" type="button" (click)="assignmentId = selectedAssignment.id; selectedAssignment = null">Submit work</button>
          </div>
        </section>
      </div>
    }

    @if (selectedExam) {
      <div class="modal-backdrop">
        <section class="modal-window" role="dialog" aria-modal="true">
          <header>
            <div>
              <h2>{{ selectedExam.title }}</h2>
              <p>{{ selectedExam.type }} preview before starting.</p>
            </div>
            <button class="app-button ghost" type="button" (click)="selectedExam = null">Close</button>
          </header>
          <div class="detail-grid">
            <span><strong>Type</strong>{{ selectedExam.type }}</span>
            <span><strong>Duration</strong>{{ selectedExam.durationMinutes }} minutes</span>
            <span><strong>Questions</strong>{{ selectedExam.questionCount }}</span>
            <span><strong>Status</strong>{{ selectedExam.hasAttempted ? 'Submitted' : selectedExam.isUnlocked === false ? 'Locked' : 'Available' }}</span>
          </div>
          <p class="action-message">{{ selectedExam.lockReason || selectedExam.instructions || 'Read all questions carefully before submitting.' }}</p>
          <div class="modal-actions">
            <button class="app-button secondary" type="button" (click)="selectedExam = null">Back</button>
            <button class="app-button" type="button" [disabled]="selectedExam.hasAttempted || selectedExam.isUnlocked === false" (click)="openAssessment(selectedExam); selectedExam = null">Start attempt</button>
          </div>
        </section>
      </div>
    }

    @if (assessmentWindow()) {
      <div class="modal-backdrop">
        <section class="modal-window" role="dialog" aria-modal="true">
          <header>
            <div>
              <h2>{{ activeAssessment()?.type }} attempt window</h2>
              <p>{{ activeAssessment()?.title }} - {{ activeAssessment()?.subject || selectedCourse()?.title }}</p>
            </div>
            <strong>{{ remainingLabel() }}</strong>
          </header>
          <form class="upload-form" (ngSubmit)="submitAssessment()">
            <p class="action-message">{{ activeAssessment()?.description || activeAssessment()?.instructions }}</p>
            @for (question of questions(); track question.id) {
              <label>
                {{ question.prompt }} ({{ question.points }} marks)
                @if (question.type === 'Mcq' || question.type === 'TrueFalse') {
                  <select [name]="question.id" [(ngModel)]="answers[question.id]" (change)="persistAttemptDraft()">
                    <option value="">Choose answer</option>
                    @for (option of question.options || []; track option) {
                      <option [value]="option">{{ option }}</option>
                    }
                  </select>
                } @else {
                  <textarea rows="4" [name]="question.id" [(ngModel)]="answers[question.id]" (input)="persistAttemptDraft()"></textarea>
                }
              </label>
            }
            <div class="modal-actions">
              <button class="app-button secondary" type="button" (click)="closeAssessmentWindow()">Save progress and close</button>
              <button class="app-button" type="submit">Submit final attempt</button>
            </div>
          </form>
        </section>
      </div>
    }
  `
})
export class StudentPortalComponent {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  readonly message = signal('');
  readonly courses = signal<CourseSummary[]>([]);
  readonly assignments = signal<Assignment[]>([]);
  readonly lectures = signal<Lecture[]>([]);
  readonly notes = signal<CourseNote[]>([]);
  readonly announcements = signal<Announcement[]>([]);
  readonly notices = signal<UniversityNotice[]>([]);
  readonly dateSheets = signal<DateSheet[]>([]);
  readonly policies = signal<PolicyDocument[]>([]);
  readonly feeVouchers = signal<FeeVoucher[]>([]);
  readonly calendarEvents = signal<AcademicCalendarEvent[]>([]);
  readonly securityNotices = signal<SecurityNotice[]>([]);
  readonly supportTickets = signal<SupportTicket[]>([]);
  readonly attendance = signal<AttendanceRecord[]>([]);
  readonly attendanceSummary = signal<AttendanceSummary | null>(null);
  readonly exams = signal<Assessment[]>([]);
  readonly submissions = signal<Submission[]>([]);
  readonly attempts = signal<AssessmentAttempt[]>([]);
  readonly resultOverview = signal<ResultOverview | null>(null);
  readonly questions = signal<AssessmentQuestion[]>([]);
  readonly activeAssessment = signal<Assessment | null>(null);
  readonly assessmentWindow = signal(false);
  readonly messages = signal<MessageThread[]>([]);
  readonly progress = signal<LearningProgressResponse | null>(null);
  readonly uploadProgress = signal(0);
  readonly videoUrls = signal<Record<string, string>>({});
  readonly refreshing = signal(false);
  selectedCourseId = '';
  lastUpdated = 'Not refreshed yet';
  studentWorkflow: StudentWorkflow = 'learning';
  moduleSearch = '';
  reportType = 'assignments';
  assignmentId = '';
  selectedAssignment: Assignment | null = null;
  selectedExam: Assessment | null = null;
  selectedLecture: Lecture | null = null;
  selectedNote: CourseNote | null = null;
  studentPreview: StudentPreview | null = null;
  ticketCategory = 'Student Services';
  ticketSubject = 'Need support';
  ticketDescription = 'Please review my request.';
  answers: Record<string, string> = {};
  remainingSeconds = 0;
  private timerId: ReturnType<typeof setInterval> | null = null;
  private readonly pendingVideoLoads = new Set<string>();
  private selectedFile: File | null = null;
  private pendingNotificationAction: { workflow: StudentWorkflow; action: string; query: string } | null = null;

  constructor() {
    this.route.queryParamMap.subscribe(params => {
      const workflow = params.get('workflow');
      if (!this.isStudentWorkflow(workflow)) {
        return;
      }

      this.studentWorkflow = workflow;
      this.pendingNotificationAction = {
        workflow,
        action: params.get('notificationAction') || params.get('searchAction') || 'Open Related Item',
        query: params.get('notificationQuery') || params.get('searchQuery') || ''
      };
      setTimeout(() => this.applyNotificationAction(), 250);
    });
    this.load();
  }

  refresh(): void {
    this.refreshing.set(true);
    this.load();
  }

  selectedCourse(): CourseSummary | undefined {
    return this.courses().find(course => course.id === this.selectedCourseId) || this.courses()[0];
  }

  courseLabel(courseId: string): string {
    const course = this.courses().find(item => item.id === courseId);
    return course ? `${course.code} - ${course.title}` : courseId;
  }

  downloadSelectedReport(): void {
    this.downloadReport(this.reportType);
  }

  previewAssignment(assignment: Assignment): void {
    this.selectedAssignment = assignment;
  }

  previewExam(exam: Assessment): void {
    this.selectedExam = exam;
  }

  openLecturePreview(lecture: Lecture): void {
    this.selectedLecture = lecture;
  }

  openNotePreview(note: CourseNote): void {
    this.selectedNote = note;
  }

  openStudentPreview(kind: string, title: string, description: string, fields: Array<[string, string | number]>): void {
    this.studentPreview = { kind, title, description, fields };
  }

  private isStudentWorkflow(value: string | null): value is StudentWorkflow {
    return value === 'learning' || value === 'assignments' || value === 'assessments' || value === 'services';
  }

  private applyNotificationAction(): void {
    const pending = this.pendingNotificationAction;
    if (!pending) {
      return;
    }

    const query = pending.query.toLowerCase();
    if (pending.workflow === 'assignments') {
      const assignment = this.findAssignmentForNotification(query);
      if (assignment) {
        this.assignmentId = assignment.id;
        this.previewAssignment(assignment);
        this.pendingNotificationAction = null;
      }
      return;
    }

    if (pending.workflow === 'assessments') {
      if (pending.action.toLowerCase().includes('attendance') || query.includes('attendance')) {
        this.openStudentPreview('Attendance', 'Attendance details', 'Review your latest attendance status and report actions.', [
          ['Attendance rate', `${this.attendanceRate()}%`],
          ['Records', this.attendance().length],
          ['Action', 'View attendance report']
        ]);
        this.pendingNotificationAction = null;
        return;
      }

      const exam = this.findAssessmentForNotification(query);
      if (exam) {
        this.previewExam(exam);
        this.pendingNotificationAction = null;
        return;
      }

      const result = this.courseResultRows()[0];
      if (result) {
        this.openStudentPreview('Result', result.itemTitle, result.feedback || 'Published result details.', [
          ['Grade', result.grade || 'Pending'],
          ['Status', result.published ? 'Published' : 'Pending'],
          ['Course', this.courseLabel(result.courseId)]
        ]);
        this.pendingNotificationAction = null;
      }
      return;
    }

    if (pending.workflow === 'learning') {
      const lecture = this.filterByCourse(this.lectures()).find(item => this.notificationMatch(item.title, query)) || this.filterByCourse(this.lectures())[0];
      if (lecture) {
        this.openLecturePreview(lecture);
        this.pendingNotificationAction = null;
        return;
      }

      const note = this.filterByCourse(this.notes()).find(item => this.notificationMatch(`${item.title} ${item.body} ${item.fileName || ''}`, query)) || this.filterByCourse(this.notes())[0];
      if (note) {
        this.openNotePreview(note);
        this.pendingNotificationAction = null;
      }
      return;
    }

    if (pending.workflow === 'services') {
      const notice = this.notices().find(item => this.notificationMatch(`${item.title} ${item.body} ${item.category}`, query)) || this.notices()[0];
      if (notice) {
        this.openStudentPreview('Notice', notice.title, notice.body, [
          ['Category', notice.category],
          ['Date', notice.publishedAt],
          ['Status', notice.isPinned ? 'Pinned' : 'Published']
        ]);
        this.pendingNotificationAction = null;
      }
    }
  }

  private findAssignmentForNotification(query: string): Assignment | undefined {
    const assignments = this.filterByCourse(this.assignments());
    return assignments.find(item => this.notificationMatch(`${item.title} ${item.instructions} ${item.status}`, query)) || assignments[0];
  }

  private findAssessmentForNotification(query: string): Assessment | undefined {
    const assessments = this.filterByCourse(this.exams());
    return assessments.find(item => this.notificationMatch(`${item.title} ${item.type} ${item.description || ''} ${item.subject || ''}`, query)) || assessments[0];
  }

  private notificationMatch(value: string, query: string): boolean {
    if (!query) {
      return true;
    }

    const normalized = value.toLowerCase();
    return query.split(/\s+/).filter(term => term.length > 2).some(term => normalized.includes(term));
  }

  studentSearchResults(): PortalSearchResult[] {
    const query = this.moduleSearch.trim().toLowerCase();
    if (!query) {
      return [];
    }

    const results: PortalSearchResult[] = [];
    if (this.studentWorkflow === 'learning') {
      this.filterMatches(this.filterByCourse(this.lectures()), item => `${item.title} ${item.durationMinutes} ${item.publishedAt}`, query)
        .forEach(lecture => results.push({ id: `lecture-${lecture.id}`, category: 'Learning video', title: lecture.title, description: `${lecture.durationMinutes} minutes`, status: 'Available', date: lecture.publishedAt, related: this.courseLabel(lecture.courseId), source: lecture }));
      this.filterMatches(this.filterByCourse(this.notes()), item => `${item.title} ${item.body} ${item.fileName || ''}`, query)
        .forEach(note => results.push({ id: `note-${note.id}`, category: 'Notes', title: note.title, description: note.body, status: 'Published', date: note.publishedAt, related: this.courseLabel(note.courseId), source: note }));
    }
    if (this.studentWorkflow === 'assignments') {
      this.filterMatches(this.filterByCourse(this.assignments()), item => `${item.title} ${item.instructions} ${item.status} ${item.dueAt}`, query)
        .forEach(assignment => results.push({ id: `assignment-${assignment.id}`, category: 'Assignment', title: assignment.title, description: assignment.instructions, status: assignment.status, date: assignment.dueAt, related: this.courseLabel(assignment.courseId), source: assignment }));
    }
    if (this.studentWorkflow === 'assessments') {
      this.filterMatches(this.filterByCourse(this.exams()), item => `${item.title} ${item.type} ${item.status} ${item.subject || ''}`, query)
        .forEach(exam => results.push({ id: `exam-${exam.id}`, category: exam.type, title: exam.title, description: exam.description || exam.instructions || 'Assessment details', status: exam.status || 'Published', date: exam.startsAt, related: this.courseLabel(exam.courseId), source: exam }));
      this.filterMatches(this.resultOverview()?.rows || [], row => `${row.itemType} ${row.itemTitle} ${row.grade} ${row.feedback || ''}`, query)
        .forEach(row => results.push({ id: `result-${row.source}-${row.courseId}-${row.itemTitle}`, category: 'Result', title: row.itemTitle, description: row.feedback || 'Result details', status: row.published ? 'Published' : 'Pending', date: row.submittedAt, related: this.courseLabel(row.courseId), source: row }));
    }
    if (this.studentWorkflow === 'services') {
      this.filterMatches(this.notices(), item => `${item.category} ${item.title} ${item.body}`, query)
        .forEach(item => results.push({ id: `notice-${item.id}`, category: 'Notice', title: item.title, description: item.body, status: item.isPinned ? 'Pinned' : 'Published', date: item.publishedAt, related: item.category, source: item }));
      this.filterMatches(this.feeVouchers(), item => `${item.voucherNumber} ${item.semester} ${item.status} ${item.amount}`, query)
        .forEach(item => results.push({ id: `fee-${item.id}`, category: 'Fees', title: item.voucherNumber, description: item.semester, status: item.status, date: item.dueDate, related: String(item.amount), source: item }));
      this.filterMatches(this.supportTickets(), item => `${item.category} ${item.subject} ${item.description} ${item.status}`, query)
        .forEach(item => results.push({ id: `ticket-${item.id}`, category: 'Support', title: item.subject, description: item.description, status: item.status, date: item.createdAt, related: item.category, source: item }));
    }

    return Array.from(new Map(results.map(item => [item.id, item])).values()).slice(0, 12);
  }

  openStudentSearchResult(result: PortalSearchResult): void {
    if (result.category === 'Learning video') {
      this.openLecturePreview(result.source as Lecture);
      return;
    }
    if (result.category === 'Notes') {
      this.openNotePreview(result.source as CourseNote);
      return;
    }
    if (result.category === 'Assignment') {
      this.previewAssignment(result.source as Assignment);
      return;
    }
    if (['Quiz', 'Midterm', 'Final', 'Practice'].includes(result.category)) {
      this.previewExam(result.source as Assessment);
      return;
    }
    this.openStudentPreview(result.category, result.title, result.description, [
      ['Status', result.status],
      ['Date', result.date],
      ['Related', result.related || 'Current module'],
      ['Action', this.studentSearchAction(result.category)]
    ]);
  }

  studentSearchAction(category: string): string {
    return category === 'Assignment' ? 'Submit/upload/view feedback'
      : category === 'Result' ? 'View result/report'
      : category === 'Fees' ? 'View voucher/payment status'
      : category === 'Support' ? 'Track service request'
      : 'View/open';
  }

  courseAssignments(): Assignment[] {
    return this.filterBySearch(this.filterByCourse(this.assignments()), item => `${item.title} ${item.instructions} ${item.status} ${item.dueAt}`);
  }

  courseLectures(): Lecture[] {
    return this.filterBySearch(this.filterByCourse(this.lectures()), item => `${item.title} ${item.durationMinutes} ${item.publishedAt}`);
  }

  courseNotes(): CourseNote[] {
    return this.filterBySearch(this.filterByCourse(this.notes()), item => `${item.title} ${item.body} ${item.fileName || ''}`);
  }

  courseExams(): Assessment[] {
    return this.filterBySearch(this.filterByCourse(this.exams()), item => `${item.title} ${item.type} ${item.status} ${item.subject || ''}`);
  }

  courseAttendance(): AttendanceRecord[] {
    return this.filterByCourse(this.attendance());
  }

  courseSubmissions(): Submission[] {
    const assignmentIds = new Set(this.courseAssignments().map(assignment => assignment.id));
    return this.submissions().filter(submission => assignmentIds.has(submission.assignmentId));
  }

  courseAttempts(): AssessmentAttempt[] {
    const assessmentIds = new Set(this.courseExams().map(exam => exam.id));
    return this.attempts().filter(attempt => assessmentIds.has(attempt.assessmentId));
  }

  courseResultRows() {
    const courseId = this.selectedCourseId || this.courses()[0]?.id;
    return this.filterBySearch((this.resultOverview()?.rows || []).filter(row => !courseId || row.courseId === courseId), row => `${row.itemType} ${row.itemTitle} ${row.grade} ${row.feedback || ''}`);
  }

  filteredNotices(): UniversityNotice[] {
    return this.filterBySearch(this.notices(), item => `${item.category} ${item.title} ${item.body} ${item.audience}`);
  }

  filteredAnnouncements(): Announcement[] {
    return this.filterBySearch(this.announcements(), item => `${item.title} ${item.body} ${item.audience}`);
  }

  filteredDateSheets(): DateSheet[] {
    return this.filterBySearch(this.dateSheets(), item => `${item.examType} ${item.examDate} ${item.startTime} ${item.venueOrMode} ${this.courseLabel(item.courseId)}`);
  }

  filteredFeeVouchers(): FeeVoucher[] {
    return this.filterBySearch(this.feeVouchers(), item => `${item.voucherNumber} ${item.semester} ${item.status} ${item.amount}`);
  }

  filteredPolicies(): PolicyDocument[] {
    return this.filterBySearch(this.policies(), item => `${item.category} ${item.title} ${item.body}`);
  }

  filteredSecurityNotices(): SecurityNotice[] {
    return this.filterBySearch(this.securityNotices(), item => `${item.severity} ${item.title} ${item.body}`);
  }

  filteredCalendarEvents(): AcademicCalendarEvent[] {
    return this.filterBySearch(this.calendarEvents(), item => `${item.title} ${item.category} ${item.description} ${item.startsAt}`);
  }

  attendanceRate(): number {
    const records = this.attendance();
    if (!records.length) {
      return 0;
    }

    const present = records.filter(record => record.status === 'Present' || record.status === 'Late').length;
    return Math.round((present / records.length) * 100);
  }

  load(): void {
    this.refreshing.set(true);
    this.api.studentCourses().subscribe({
      next: value => {
        this.courses.set(value);
        if (!this.selectedCourseId || !value.some(course => course.id === this.selectedCourseId)) {
          this.selectedCourseId = value[0]?.id || '';
        }
        this.onCourseChange();
      },
      error: () => this.message.set('Could not load enrolled courses.')
    });
    this.api.studentAssignments().subscribe({
      next: value => {
        this.assignments.set(value);
        this.onCourseChange();
      },
      error: () => this.message.set('Could not load assignments.')
    });
    this.api.studentLectures().subscribe({
      next: value => {
        this.lectures.set(value);
        this.prepareLectureVideos(value);
      },
      error: () => this.message.set('Could not load lectures.')
    });
    this.api.studentNotes().subscribe({ next: value => this.notes.set(value), error: () => this.message.set('Could not load notes.') });
    this.api.studentAnnouncements().subscribe({ next: value => this.announcements.set(value), error: () => this.message.set('Could not load announcements.') });
    this.api.notices().subscribe({ next: value => this.notices.set(value), error: () => this.message.set('Could not load notices.') });
    this.api.dateSheets().subscribe({ next: value => this.dateSheets.set(value), error: () => this.message.set('Could not load date sheets.') });
    this.api.policies().subscribe({ next: value => this.policies.set(value), error: () => this.message.set('Could not load handbook.') });
    this.api.feeVouchers().subscribe({ next: value => this.feeVouchers.set(value), error: () => this.message.set('Could not load fee vouchers.') });
    this.api.calendarEvents().subscribe({ next: value => this.calendarEvents.set(value), error: () => this.message.set('Could not load calendar.') });
    this.api.securityNotices().subscribe({ next: value => this.securityNotices.set(value), error: () => this.message.set('Could not load security notices.') });
    this.api.supportTickets().subscribe({ next: value => this.supportTickets.set(value) });
    this.api.studentAttendance().subscribe({ next: value => this.attendance.set(value), error: () => this.message.set('Could not load attendance.') });
    this.api.studentAttendanceSummary().subscribe({ next: value => this.attendanceSummary.set(value) });
    this.api.studentExams().subscribe({ next: value => this.exams.set(value), error: () => this.message.set('Could not load exams.') });
    this.api.studentMessages().subscribe({ next: value => this.messages.set(value), error: () => this.message.set('Could not load messages.') });
    this.api.learningProgress().subscribe({ next: value => this.progress.set(value), error: () => this.message.set('Could not load progress.') });
    this.api.studentResults().subscribe({
      next: value => {
        this.resultOverview.set(value);
        this.lastUpdated = new Date().toLocaleTimeString();
        this.refreshing.set(false);
        this.applyNotificationAction();
      },
      error: () => {
        this.lastUpdated = new Date().toLocaleTimeString();
        this.refreshing.set(false);
        this.applyNotificationAction();
      }
    });
  }

  onCourseChange(): void {
    const firstAssignment = this.courseAssignments()[0];
    this.assignmentId = firstAssignment?.id || '';
  }

  selectAssignmentFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.selectedFile = input.files?.[0] || null;
  }

  uploadAssignmentFile(): void {
    const id = this.assignmentId || this.assignments()[0]?.id;
    if (!id || !this.selectedFile) {
      this.message.set('Choose an assignment and a local file first.');
      return;
    }

    this.uploadProgress.set(0);
    this.api.uploadAssignmentFile(id, this.selectedFile).subscribe({
      next: event => {
        if (event.type === HttpEventType.UploadProgress && event.total) {
          this.uploadProgress.set(Math.round((event.loaded / event.total) * 100));
        }

        if (event.type === HttpEventType.Response) {
          this.message.set('Assignment uploaded successfully.');
          this.load();
        }
      },
      error: error => this.message.set(error.error?.message || 'Upload failed. Check file type and size.')
    });
  }

  createTicket(): void {
    this.api.createSupportTicket(this.ticketCategory, this.ticketSubject, this.ticketDescription).subscribe({
      next: () => {
        this.message.set('Support ticket submitted.');
        this.load();
      },
      error: () => this.message.set('Could not submit support ticket.')
    });
  }

  lectureUrl(lecture: Lecture): string {
    return this.videoUrls()[lecture.id] || lecture.videoUrl;
  }

  lecturePlayable(lecture: Lecture): boolean {
    return Boolean(this.videoUrls()[lecture.id] || this.isPlayableExternalVideo(lecture.videoUrl));
  }

  previewNote(note: CourseNote): void {
    this.api.notePdf(note.id).subscribe({
      next: blob => this.openBlob(blob),
      error: () => this.message.set('Could not preview note PDF.')
    });
  }

  downloadNote(note: CourseNote): void {
    this.api.notePdf(note.id).subscribe({
      next: blob => this.downloadBlob(blob, note.fileName || `${note.title}.pdf`),
      error: () => this.message.set('Could not download note PDF.')
    });
  }

  previewAssignmentPaper(assignment: Assignment): void {
    this.api.assignmentPaperPdf(assignment.id).subscribe({
      next: blob => this.openBlob(blob),
      error: () => this.message.set('Could not preview assignment paper.')
    });
  }

  downloadAssignmentPaper(assignment: Assignment): void {
    this.api.assignmentPaperPdf(assignment.id).subscribe({
      next: blob => this.downloadBlob(blob, assignment.fileName || `${assignment.title}.pdf`),
      error: () => this.message.set('Could not download assignment paper.')
    });
  }

  downloadLecture(lecture: Lecture): void {
    if (this.isPlayableExternalVideo(lecture.videoUrl)) {
      window.open(lecture.videoUrl, '_blank', 'noopener');
      return;
    }

    this.api.lectureVideo(lecture.id).subscribe({
      next: blob => this.downloadBlob(blob, `${lecture.title}.mp4`),
      error: () => this.message.set('Could not download lecture video.')
    });
  }

  trackLecture(lectureId: string, event: Event): void {
    const video = event.target as HTMLVideoElement;
    if (!video.duration || Number.isNaN(video.duration)) {
      return;
    }

    this.api.updateLectureProgress(lectureId, Math.floor(video.currentTime), Math.floor(video.duration)).subscribe({
      next: () => this.api.learningProgress().subscribe({ next: value => this.progress.set(value) })
    });
  }

  downloadReport(type: string): void {
    this.api.reportPdf(type).subscribe({
      next: blob => this.downloadBlob(blob, `smart-learning-${type}.pdf`),
      error: () => this.message.set(`Could not download ${type} report.`)
    });
  }

  openAssessment(assessment: Assessment): void {
    this.activeAssessment.set(assessment);
    this.answers = this.restoreAttemptDraft(assessment.id);
    this.remainingSeconds = Math.max(assessment.durationMinutes * 60, 60);
    this.assessmentWindow.set(true);
    this.startAttemptTimer();
    this.api.assessmentQuestions(assessment.id).subscribe({
      next: questions => {
        this.questions.set(questions);
        this.message.set(`${assessment.title} attempt started.`);
      },
      error: () => this.message.set('This assessment is locked or has no questions yet.')
    });
  }

  submitAssessment(): void {
    const assessment = this.activeAssessment();
    if (!assessment) {
      return;
    }

    this.api.submitAssessmentAttempt(assessment.id, this.answers).subscribe({
      next: () => {
        this.message.set('Assessment submitted for teacher review.');
        this.clearAttemptDraft(assessment.id);
        this.assessmentWindow.set(false);
        this.activeAssessment.set(null);
        this.questions.set([]);
        this.stopAttemptTimer();
        this.load();
      },
      error: error => this.message.set(error.error?.status || 'Assessment submission failed.')
    });
  }

  closeAssessmentWindow(): void {
    this.persistAttemptDraft();
    this.assessmentWindow.set(false);
    this.activeAssessment.set(null);
    this.questions.set([]);
    this.stopAttemptTimer();
  }

  remainingLabel(): string {
    const minutes = Math.floor(this.remainingSeconds / 60).toString().padStart(2, '0');
    const seconds = Math.floor(this.remainingSeconds % 60).toString().padStart(2, '0');
    return `${minutes}:${seconds}`;
  }

  persistAttemptDraft(): void {
    const assessment = this.activeAssessment();
    if (assessment) {
      localStorage.setItem(`sle-attempt-${assessment.id}`, JSON.stringify(this.answers));
    }
  }

  private restoreAttemptDraft(assessmentId: string): Record<string, string> {
    const value = localStorage.getItem(`sle-attempt-${assessmentId}`);
    try {
      return value ? JSON.parse(value) : {};
    } catch {
      return {};
    }
  }

  private clearAttemptDraft(assessmentId: string): void {
    localStorage.removeItem(`sle-attempt-${assessmentId}`);
  }

  private startAttemptTimer(): void {
    this.stopAttemptTimer();
    this.timerId = setInterval(() => {
      this.remainingSeconds -= 1;
      this.persistAttemptDraft();
      if (this.remainingSeconds <= 0) {
        this.submitAssessment();
      }
    }, 1000);
  }

  private stopAttemptTimer(): void {
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  private downloadBlob(blob: Blob, fileName: string): void {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  private openBlob(blob: Blob): void {
    window.open(URL.createObjectURL(blob), '_blank', 'noopener');
  }

  private prepareLectureVideos(lectures: Lecture[]): void {
    for (const lecture of lectures) {
      if (this.isPlayableExternalVideo(lecture.videoUrl) || this.videoUrls()[lecture.id] || this.pendingVideoLoads.has(lecture.id)) {
        continue;
      }

      this.pendingVideoLoads.add(lecture.id);
      this.api.lectureVideo(lecture.id).subscribe({
        next: blob => {
          const currentUrl = this.videoUrls()[lecture.id];
          if (currentUrl) {
            URL.revokeObjectURL(currentUrl);
          }

          this.videoUrls.update(urls => ({ ...urls, [lecture.id]: URL.createObjectURL(blob) }));
          this.pendingVideoLoads.delete(lecture.id);
        },
        error: () => this.pendingVideoLoads.delete(lecture.id)
      });
    }
  }

  private isPlayableExternalVideo(videoUrl: string): boolean {
    return videoUrl.startsWith('http') && !videoUrl.includes('.local');
  }

  private filterByCourse<T extends { courseId: string }>(items: T[]): T[] {
    const courseId = this.selectedCourseId || this.courses()[0]?.id;
    return courseId ? items.filter(item => item.courseId === courseId) : items;
  }

  private filterBySearch<T>(items: T[], selector: (item: T) => string): T[] {
    const query = this.moduleSearch.trim().toLowerCase();
    return query ? items.filter(item => selector(item).toLowerCase().includes(query)) : items;
  }

  private filterMatches<T>(items: T[], selector: (item: T) => string, query: string): T[] {
    return items.filter(item => selector(item).toLowerCase().includes(query));
  }

  highlightSearch(value: string): string {
    const query = this.moduleSearch.trim();
    const escaped = this.escapeHtml(value || '');
    if (!query) {
      return escaped;
    }

    const pattern = query.split(/\s+/).filter(Boolean).map(term => this.escapeRegExp(term)).join('|');
    return pattern ? escaped.replace(new RegExp(`(${pattern})`, 'gi'), '<mark>$1</mark>') : escaped;
  }

  private escapeHtml(value: string): string {
    return value.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[character] || character));
  }

  private escapeRegExp(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
}

interface StudentPreview {
  kind: string;
  title: string;
  description: string;
  fields: Array<[string, string | number]>;
}

interface PortalSearchResult {
  id: string;
  category: string;
  title: string;
  description: string;
  status: string;
  date: string;
  related?: string;
  source: unknown;
}

type StudentWorkflow = 'learning' | 'assignments' | 'assessments' | 'services';
