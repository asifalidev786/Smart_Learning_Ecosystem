import { HttpEventType } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AiAttendanceDraftRow, Assignment, Assessment, AssessmentAttempt, AttendanceRecord, CourseNote, CourseSummary, Lecture, Submission, TeacherGradebook, TeacherGradebookRow, UserProfile } from '../../core/models';
import { ProfileAvatarService } from '../../core/profile-avatar.service';

type TeacherWorkflow = 'assignments' | 'assessments' | 'attendance' | 'students' | 'reports';

@Component({
  selector: 'sle-teacher-portal',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="page-title">
      <div>
        <span class="eyebrow">Teacher portal</span>
        <h1>Teaching operations and learner performance</h1>
        <p>Manage lectures, materials, quizzes, exams, attendance, grading, and course-level analytics.</p>
      </div>
      <div class="split-actions">
        <button class="app-button secondary" type="button" (click)="refresh()">Refresh</button>
        <button class="app-button secondary" type="button" (click)="focusUpload()">Upload material</button>
        <button class="app-button" type="button" (click)="openNewAssessmentWindow('Quiz')">Create quiz/exam</button>
      </div>
    </div>
    <small class="eyebrow">{{ refreshing() ? 'Refreshing...' : 'Last updated: ' + lastUpdated }}</small>
    @if (message()) {
      <p class="action-message">{{ message() }}</p>
    }

    <section class="metric-grid">
      <article class="metric-card"><span>Courses</span><strong>{{ courses().length }}</strong><small>{{ learners() }} active learners</small></article>
      <article class="metric-card"><span>Pending grading</span><strong>{{ pendingGrading() }}</strong><small>Loaded from submissions</small></article>
      <article class="metric-card"><span>Assessment alerts</span><strong>{{ assessmentAlerts() }}</strong><small>Pending manual checking</small></article>
      <article class="metric-card"><span>Avg completion</span><strong>{{ completion() }}%</strong><small>Course average</small></article>
    </section>

    <section class="panel" style="margin-top: 16px;">
      <div class="panel-header">
        <div>
          <h2>Teacher workflow</h2>
          <small>Select a course, then click the work area you want to manage.</small>
        </div>
        <select name="selectedCourseId" [(ngModel)]="selectedCourseId" (change)="onTeacherCourseChange()">
          @for (course of courses(); track course.id) {
            <option [value]="course.id">{{ course.code }} - {{ course.title }}</option>
          }
        </select>
      </div>
      <div class="workflow-tabs">
        <button class="app-button" type="button" [class.secondary]="teacherWorkflow !== 'assignments'" (click)="teacherWorkflow = 'assignments'">Assignments</button>
        <button class="app-button" type="button" [class.secondary]="teacherWorkflow !== 'assessments'" (click)="teacherWorkflow = 'assessments'">Quiz / Exams</button>
        <button class="app-button" type="button" [class.secondary]="teacherWorkflow !== 'attendance'" (click)="teacherWorkflow = 'attendance'">Attendance</button>
        <button class="app-button" type="button" [class.secondary]="teacherWorkflow !== 'students'" (click)="teacherWorkflow = 'students'">Students</button>
        <button class="app-button" type="button" [class.secondary]="teacherWorkflow !== 'reports'" (click)="teacherWorkflow = 'reports'">Reports</button>
      </div>
      <form class="upload-form" style="margin-top:12px;">
        <label>Search this teacher module
          <input name="teacherModuleSearch" [(ngModel)]="moduleSearch" placeholder="Search students, submissions, exams, attendance, materials, reports">
        </label>
      </form>
      @if (moduleSearch.trim()) {
        <div class="search-top-panel">
          <div class="panel-header">
            <div>
              <h3>{{ teacherSearchResults().length }} matching result(s)</h3>
              <small>Results stay in {{ teacherWorkflow }} and open checking, attendance, profile, or report actions.</small>
            </div>
            <div class="split-actions">
              <button class="app-button secondary" type="button" (click)="loadCourseContext()">Refresh results</button>
              <button class="app-button secondary" type="button" (click)="moduleSearch = ''">Clear search</button>
            </div>
          </div>
          <div class="click-grid">
            @for (result of teacherSearchResults(); track result.id) {
              <button class="click-card" type="button" (click)="openTeacherSearchResult(result)">
                <span class="result-type">{{ result.category }} - {{ result.status }}</span>
                <strong [innerHTML]="highlightSearch(result.title)"></strong>
                <small [innerHTML]="highlightSearch(result.description)"></small>
                <small>{{ result.date }}{{ result.related ? ' - ' + result.related : '' }}</small>
              </button>
            } @empty {
              <div class="empty-state"><strong>No matching records</strong><small>Try another learner, submission, exam, attendance date, material, or report keyword.</small></div>
            }
          </div>
        </div>
      }
    </section>

    @if (teacherWorkflow === 'assignments') {
      <section class="panel" style="margin-top: 16px;">
        <div class="panel-header">
          <div>
            <h2>Assignment assessment</h2>
            <small>Click a submission to open checking, marks, feedback, preview, and download.</small>
          </div>
          <span class="status-pill">{{ assignmentRows().length }} submissions</span>
        </div>
        <div class="click-grid">
          @for (row of assignmentRows(); track row.id) {
            <button class="click-card" type="button" (click)="openAssignmentChecking(row)">
              <span class="result-type">{{ row.isChecked ? 'Checked' : 'Pending' }}</span>
              <strong>{{ row.itemTitle }}</strong>
              <small>{{ row.institutionalId }} - {{ row.studentName }}</small>
              <small>{{ row.fileName || 'Online submission' }}</small>
              <span class="status-pill">{{ row.score ?? 'Pending' }} / {{ row.maxScore }}</span>
            </button>
          } @empty {
            <div class="empty-state"><strong>No assignment submissions</strong><small>Student uploads will appear here for checking.</small></div>
          }
        </div>
      </section>
    }

    @if (teacherWorkflow === 'assessments') {
      <section class="content-grid" style="margin-top: 16px;">
        <article class="panel">
          <div class="panel-header">
            <div>
              <h2>Quiz and exam assessment</h2>
              <small>Choose an assessment type, then click a student attempt to check.</small>
            </div>
            <button class="app-button secondary" type="button" (click)="openNewAssessmentWindow(selectedAssessmentType)">Create {{ assessmentTypeLabel(selectedAssessmentType) }}</button>
          </div>
          <div class="workflow-tabs">
            <button class="app-button" type="button" [class.secondary]="selectedAssessmentType !== 'Quiz'" (click)="selectedAssessmentType = 'Quiz'">Quiz</button>
            <button class="app-button" type="button" [class.secondary]="selectedAssessmentType !== 'Midterm'" (click)="selectedAssessmentType = 'Midterm'">Midterm</button>
            <button class="app-button" type="button" [class.secondary]="selectedAssessmentType !== 'Final'" (click)="selectedAssessmentType = 'Final'">Final exam</button>
          </div>
          <div class="click-grid">
            @for (row of filteredAssessmentRows(); track row.id) {
              <button class="click-card" type="button" (click)="openAssessmentChecking(row)">
                <span class="result-type">{{ row.itemType }}</span>
                <strong>{{ row.itemTitle }}</strong>
                <small>{{ row.institutionalId }} - {{ row.studentName }}</small>
                <small>{{ row.submittedAt }}</small>
                <span class="status-pill">{{ row.score ?? 'Pending' }} / {{ row.maxScore }}</span>
              </button>
            } @empty {
              <div class="empty-state"><strong>No {{ assessmentTypeLabel(selectedAssessmentType) }} attempts</strong><small>Student submissions appear here after attempts are submitted.</small></div>
            }
          </div>
        </article>

        <article class="panel">
          <h2>Assessment management</h2>
          <ul class="item-list">
            @for (assessment of assessmentsByType(); track assessment.id) {
              <li class="item-row">
                <strong>{{ assessment.title }}</strong>
                <small>{{ assessment.startsAt }} - {{ assessment.durationMinutes }} minutes - {{ assessment.maxScore }} marks</small>
                <button class="app-button secondary" type="button" (click)="openAssessmentWindow(assessment)">Edit</button>
              </li>
            } @empty {
              <li class="empty-state"><strong>No {{ assessmentTypeLabel(selectedAssessmentType) }} papers</strong><small>Create one from the button above.</small></li>
            }
          </ul>
        </article>
      </section>
    }

    @if (teacherWorkflow === 'attendance') {
      <section class="content-grid" style="margin-top: 16px;">
        <article class="panel">
          <div class="panel-header">
            <div>
              <h2>Attendance marking</h2>
              <small>Click Present, Absent, or Late for each learner, then save once.</small>
            </div>
            <label class="compact-label">Date <input type="date" name="attendanceDate" [(ngModel)]="attendanceDate"></label>
          </div>
          <div class="preview" style="margin-bottom:12px;">
            <strong>AI attendance draft</strong>
            <small>Paste QR/face import lines like STU-33333333,0.92. AI suggests attendance only; you review and save manually.</small>
            <div class="inline-fields" style="margin-top:10px;">
              <label>Method
                <select name="aiAttendanceMethod" [(ngModel)]="aiAttendanceMethod">
                  <option>QR code</option>
                  <option>Face recognition import</option>
                  <option>Smart attendance prediction</option>
                </select>
              </label>
              <label>Session
                <input name="aiAttendanceSession" [(ngModel)]="aiAttendanceSession">
              </label>
            </div>
            <label style="margin-top:10px;">AI import data
              <textarea name="aiAttendanceInput" [(ngModel)]="aiAttendanceInput" rows="3" placeholder="STU-33333333,0.92&#10;STU-22222222,0.48"></textarea>
            </label>
            <div class="modal-actions">
              <button class="app-button secondary" type="button" (click)="generateAiAttendanceDraft()">Generate AI draft</button>
              <button class="app-button secondary" type="button" (click)="applyAiAttendanceDraft()" [disabled]="!aiAttendanceRows.length">Apply draft to list</button>
            </div>
            @if (aiAttendanceRows.length) {
              <div class="click-grid" style="margin-top:10px;">
                @for (row of aiAttendanceRows; track row.studentId) {
                  <button class="click-card" type="button" (click)="setAttendance(row.studentId, row.suggestedStatus)">
                    <span class="result-type">{{ row.suggestedStatus }} - {{ confidencePercent(row.confidence) }}%</span>
                    <strong>{{ row.studentName }}</strong>
                    <small>{{ row.institutionalId }}</small>
                    <small>{{ row.reason }}</small>
                  </button>
                }
              </div>
            }
          </div>
          <div class="click-grid">
            @for (student of filteredCourseStudents(); track student.id) {
              <div class="click-card attendance-card">
                <div class="profile-card">
                  @if (avatar.avatarFor(student)) {
                    <img class="avatar" [src]="avatar.avatarFor(student)" alt="Profile picture">
                  } @else {
                    <span class="avatar">{{ initials(student.fullName) }}</span>
                  }
                  <div>
                    <strong>{{ student.fullName }}</strong>
                    <small>{{ student.institutionalId }} - {{ student.department }}</small>
                  </div>
                </div>
                <div class="segmented-actions">
                  <button class="app-button" type="button" [class.secondary]="attendanceDraft[student.id] !== 'Present'" (click)="setAttendance(student.id, 'Present')">Present</button>
                  <button class="app-button" type="button" [class.secondary]="attendanceDraft[student.id] !== 'Absent'" (click)="setAttendance(student.id, 'Absent')">Absent</button>
                  <button class="app-button" type="button" [class.secondary]="attendanceDraft[student.id] !== 'Late'" (click)="setAttendance(student.id, 'Late')">Late</button>
                  <button class="app-button secondary" type="button" (click)="openStudentProfile(student)">Profile</button>
                </div>
              </div>
            } @empty {
              <div class="empty-state"><strong>No students assigned</strong><small>Admin must enroll students before attendance can be marked.</small></div>
            }
          </div>
          <div class="modal-actions">
            <button class="app-button secondary" type="button" (click)="markAllAttendance('Present')">Mark all present</button>
            <button class="app-button" type="button" (click)="saveAttendanceDraft()">Save attendance</button>
          </div>
        </article>

        <article class="panel">
          <h2>Previous attendance</h2>
          <ul class="item-list">
            @for (record of attendanceRecords(); track record.id) {
              <li class="item-row">
                <strong>{{ studentName(record.studentId) }}</strong>
                <small>{{ record.classDate }} - {{ record.status }}</small>
                <button class="app-button secondary" type="button" (click)="openAttendanceRecord(record)">Open</button>
              </li>
            } @empty {
              <li class="empty-state"><strong>No attendance history</strong><small>Saved attendance records will appear here.</small></li>
            }
          </ul>
        </article>
      </section>
    }

    @if (teacherWorkflow === 'students') {
      <section class="panel" style="margin-top: 16px;">
        <div class="panel-header">
          <div>
            <h2>Course students</h2>
            <small>Click a learner to open academic profile, submissions, attendance, and performance signals.</small>
          </div>
          <button class="app-button secondary" type="button" (click)="loadCourseContext()">Refresh students</button>
        </div>
        <div class="click-grid">
          @for (student of filteredCourseStudents(); track student.id) {
            <button class="click-card" type="button" (click)="openStudentProfile(student)">
              @if (avatar.avatarFor(student)) {
                <img class="avatar" [src]="avatar.avatarFor(student)" alt="Profile picture">
              } @else {
                <span class="avatar">{{ initials(student.fullName) }}</span>
              }
              <strong>{{ student.fullName }}</strong>
              <small>{{ student.institutionalId }} - {{ student.department }}</small>
              <span class="status-pill">{{ student.isActive ? 'Active' : 'Blocked' }}</span>
            </button>
          } @empty {
            <div class="empty-state"><strong>No students assigned</strong><small>Admin course enrollment controls the students shown here.</small></div>
          }
        </div>
      </section>
    }

    @if (teacherWorkflow === 'reports') {
      <section class="panel" style="margin-top: 16px;">
        <div class="panel-header">
          <div>
            <h2>Reports and exports</h2>
            <small>Open a report preview before downloading PDF or refreshing live data.</small>
          </div>
          <button class="app-button secondary" type="button" (click)="loadCourseContext()">Refresh reports</button>
        </div>
        <div class="click-grid">
          @for (report of teacherReports(); track report.type) {
            <button class="click-card" type="button" (click)="openTeacherReport(report)">
              <span class="result-type">{{ report.type }}</span>
              <strong>{{ report.title }}</strong>
              <small>{{ report.description }}</small>
              <span class="status-pill">{{ report.count }} records</span>
            </button>
          }
        </div>
      </section>
    }

    <section class="content-grid" style="margin-top: 16px;">
      <article class="panel">
        <h2>Material management</h2>
        <div class="split-actions" style="margin-bottom:12px;">
          <select name="materialFilterType" [(ngModel)]="materialFilterType">
            <option value="All">All types</option>
            <option value="Video">Video</option>
            <option value="Assignment">Assignment</option>
            <option value="Notes">Notes/PDF</option>
          </select>
          <button class="app-button secondary" type="button" (click)="focusUpload()">Upload material</button>
        </div>
        <ul class="item-list">
          @for (material of materialItems(); track material.id + material.type) {
            <li class="item-row">
              <strong>{{ material.type }} - {{ material.title }}</strong>
              <small>{{ material.course }} - {{ material.status }} - {{ material.date }}</small>
              <button class="app-button secondary" type="button" (click)="openMaterial(material)">Preview</button>
              <button class="app-button secondary" type="button" (click)="downloadMaterial(material)">Download</button>
              @if (material.type === 'Video') {
                <button class="app-button secondary" type="button" (click)="openLectureWindow(material.source)">Edit</button>
              }
              @if (material.type === 'Assignment') {
                <button class="app-button secondary" type="button" (click)="openAssignmentWindow(material.source)">Edit</button>
              }
              @if (material.type === 'Notes') {
                <button class="app-button secondary" type="button" (click)="openNoteWindow(material.source)">Edit</button>
              }
              <button class="app-button secondary" type="button" (click)="deleteMaterial(material)">Delete</button>
            </li>
          } @empty {
            <li class="empty-state"><strong>No materials uploaded</strong><small>Upload lectures, assignments, notes, links, or supporting files for your courses.</small></li>
          }
        </ul>
      </article>

      <article class="panel">
        <h2>Upload options</h2>
        <ul class="item-list">
          @for (option of uploadOptions; track option.type) {
            <li class="item-row">
              <strong>{{ option.label }}</strong>
              <small>{{ option.description }}</small>
              <button class="app-button secondary" type="button" (click)="openMaterialUpload(option.type)">Select</button>
            </li>
          }
        </ul>
      </article>
    </section>

    @if (checkingWindow() === 'assignment' && selectedAssignmentRow) {
      <div class="modal-backdrop">
        <section class="modal-window" role="dialog" aria-modal="true">
          <header>
            <div>
              <h2>Assignment checking</h2>
              <p>{{ selectedAssignmentRow.itemTitle }}</p>
            </div>
            <button class="app-button ghost" type="button" (click)="closeCheckingWindow()">Close</button>
          </header>
          <div class="detail-grid">
            <span><strong>Student</strong>{{ selectedAssignmentRow.studentName }}</span>
            <span><strong>Roll number</strong>{{ selectedAssignmentRow.institutionalId }}</span>
            <span><strong>File</strong>{{ selectedAssignmentRow.fileName || 'Online submission' }}</span>
            <span><strong>Status</strong>{{ selectedAssignmentRow.isChecked ? 'Checked' : 'Pending' }}</span>
            <span><strong>Current score</strong>{{ selectedAssignmentRow.score ?? 'Pending' }} / {{ selectedAssignmentRow.maxScore }}</span>
            <span><strong>Submitted</strong>{{ selectedAssignmentRow.submittedAt }}</span>
          </div>
          <div class="split-actions" style="margin: 14px 0;">
            <button class="app-button secondary" type="button" (click)="previewSubmissionById(selectedAssignmentRow)">Open submission</button>
            <button class="app-button secondary" type="button" (click)="downloadSubmissionById(selectedAssignmentRow)">Download</button>
          </div>
          <form class="upload-form" (ngSubmit)="saveAssignmentChecking()">
            <label>Marks <input type="number" name="gradeScore" min="0" [max]="selectedAssignmentRow.maxScore" [(ngModel)]="gradeScore"></label>
            <label>Feedback <textarea name="gradeFeedback" rows="4" [(ngModel)]="gradeFeedback"></textarea></label>
            <div class="modal-actions">
              <button class="app-button secondary" type="button" (click)="closeCheckingWindow()">Cancel</button>
              <button class="app-button" type="submit">Save marks</button>
            </div>
          </form>
        </section>
      </div>
    }

    @if (checkingWindow() === 'assessment' && selectedAssessmentRow) {
      <div class="modal-backdrop">
        <section class="modal-window" role="dialog" aria-modal="true">
          <header>
            <div>
              <h2>{{ selectedAssessmentRow.itemType }} checking</h2>
              <p>{{ selectedAssessmentRow.itemTitle }}</p>
            </div>
            <button class="app-button ghost" type="button" (click)="closeCheckingWindow()">Close</button>
          </header>
          <div class="detail-grid">
            <span><strong>Student</strong>{{ selectedAssessmentRow.studentName }}</span>
            <span><strong>Roll number</strong>{{ selectedAssessmentRow.institutionalId }}</span>
            <span><strong>Assessment</strong>{{ selectedAssessmentRow.itemType }}</span>
            <span><strong>Status</strong>{{ selectedAssessmentRow.isChecked ? 'Checked' : 'Pending' }}</span>
            <span><strong>Current score</strong>{{ selectedAssessmentRow.score ?? 'Pending' }} / {{ selectedAssessmentRow.maxScore }}</span>
            <span><strong>Submitted</strong>{{ selectedAssessmentRow.submittedAt }}</span>
          </div>
          <form class="upload-form" (ngSubmit)="saveAssessmentChecking()">
            <label>Marks <input type="number" name="attemptScore" min="0" [max]="selectedAssessmentRow.maxScore" [(ngModel)]="attemptScore"></label>
            <label>Feedback <textarea name="attemptFeedback" rows="4" [(ngModel)]="attemptFeedback"></textarea></label>
            <label>Corrections <textarea name="attemptCorrections" rows="3" [(ngModel)]="attemptCorrections"></textarea></label>
            <div class="modal-actions">
              <button class="app-button secondary" type="button" (click)="closeCheckingWindow()">Cancel</button>
              <button class="app-button" type="submit">Save result</button>
            </div>
          </form>
        </section>
      </div>
    }

    @if (selectedStudent) {
      <div class="modal-backdrop">
        <section class="modal-window" role="dialog" aria-modal="true">
          <header>
            <div class="profile-card">
              @if (avatar.avatarFor(selectedStudent)) {
                <img class="avatar" [src]="avatar.avatarFor(selectedStudent)" alt="Profile picture">
              } @else {
                <span class="avatar">{{ initials(selectedStudent.fullName) }}</span>
              }
              <div>
                <h2>{{ selectedStudent.fullName }}</h2>
                <p>{{ selectedStudent.institutionalId }} - {{ selectedStudent.department }}</p>
              </div>
            </div>
            <button class="app-button ghost" type="button" (click)="selectedStudent = null">Close</button>
          </header>
          <div class="detail-grid">
            <span><strong>Email</strong>{{ selectedStudent.email }}</span>
            <span><strong>Role</strong>{{ selectedStudent.role }}</span>
            <span><strong>Status</strong>{{ selectedStudent.isActive ? 'Active' : 'Blocked' }}</span>
            <span><strong>Attendance today</strong>{{ attendanceDraft[selectedStudent.id] || 'Not marked' }}</span>
            <span><strong>Assignment submissions</strong>{{ assignmentRowsForStudent(selectedStudent.id).length }}</span>
            <span><strong>Assessment attempts</strong>{{ assessmentRowsForStudent(selectedStudent.id).length }}</span>
          </div>
          <div class="modal-actions">
            <button class="app-button secondary" type="button" (click)="teacherWorkflow = 'assignments'; selectedStudent = null">View assignments</button>
            <button class="app-button secondary" type="button" (click)="teacherWorkflow = 'assessments'; selectedStudent = null">View exams</button>
            <button class="app-button secondary" type="button" (click)="teacherWorkflow = 'attendance'; selectedStudent = null">Mark attendance</button>
            <button class="app-button" type="button" (click)="selectedStudent = null">Back</button>
          </div>
        </section>
      </div>
    }

    @if (selectedAttendanceRecord) {
      <div class="modal-backdrop">
        <section class="modal-window" role="dialog" aria-modal="true">
          <header>
            <div>
              <h2>Attendance record</h2>
              <p>{{ studentName(selectedAttendanceRecord.studentId) }}</p>
            </div>
            <button class="app-button ghost" type="button" (click)="selectedAttendanceRecord = null">Close</button>
          </header>
          <div class="detail-grid">
            <span><strong>Course</strong>{{ selectedCourseLabel() }}</span>
            <span><strong>Date</strong>{{ selectedAttendanceRecord.classDate }}</span>
            <span><strong>Status</strong>{{ selectedAttendanceRecord.status }}</span>
            <span><strong>Record ID</strong>{{ selectedAttendanceRecord.id }}</span>
          </div>
          <div class="modal-actions">
            <button class="app-button secondary" type="button" (click)="teacherWorkflow = 'attendance'; selectedAttendanceRecord = null">Edit attendance</button>
            <button class="app-button" type="button" (click)="selectedAttendanceRecord = null">Back</button>
          </div>
        </section>
      </div>
    }

    @if (selectedTeacherReport) {
      <div class="modal-backdrop">
        <section class="modal-window" role="dialog" aria-modal="true">
          <header>
            <div>
              <h2>{{ selectedTeacherReport.title }}</h2>
              <p>{{ selectedTeacherReport.description }}</p>
            </div>
            <button class="app-button ghost" type="button" (click)="selectedTeacherReport = null">Close</button>
          </header>
          <div class="detail-grid">
            <span><strong>Course</strong>{{ selectedCourseLabel() }}</span>
            <span><strong>Records</strong>{{ selectedTeacherReport.count }}</span>
            <span><strong>Generated</strong>{{ lastUpdated }}</span>
            <span><strong>Status</strong>Ready</span>
          </div>
          <div class="modal-actions">
            <button class="app-button secondary" type="button" (click)="loadCourseContext()">Refresh</button>
            <button class="app-button secondary" type="button" (click)="downloadTeacherReport(selectedTeacherReport)">Download PDF</button>
            <button class="app-button" type="button" (click)="selectedTeacherReport = null">Back</button>
          </div>
        </section>
      </div>
    }

    @if (uploadMaterialWindow()) {
      <div class="modal-backdrop">
        <section class="modal-window" role="dialog" aria-modal="true">
          <header>
            <div>
              <h2>Upload Material</h2>
              <p>{{ selectedMaterialType }} for selected course, batch, section, visibility, and notifications.</p>
            </div>
            <button class="app-button ghost" type="button" (click)="uploadMaterialWindow.set(false)">Close</button>
          </header>
          <div class="split-actions" style="margin-bottom:12px;">
            @for (option of uploadOptions; track option.type) {
              <button class="app-button secondary" type="button" (click)="selectedMaterialType = option.type">{{ option.label }}</button>
            }
          </div>
          <form class="upload-form" (ngSubmit)="submitMaterialUpload()">
            <label>Course
              <select name="materialCourseId" [(ngModel)]="materialCourseId">
                @for (course of courses(); track course.id) {
                  <option [value]="course.id">{{ course.code }} - {{ course.title }}</option>
                }
              </select>
            </label>
            <label>Batch/section <input name="materialSection" [(ngModel)]="materialSection"></label>
            <label>Title <input name="materialTitle" [(ngModel)]="materialTitle" required></label>
            <label>Description <textarea name="materialDescription" rows="3" [(ngModel)]="materialDescription"></textarea></label>
            <label>Publish status
              <select name="materialStatus" [(ngModel)]="materialStatus">
                <option>Published</option>
                <option>Draft</option>
              </select>
            </label>
            <label>Availability date <input type="datetime-local" name="materialAvailableAt" [(ngModel)]="materialAvailableAt"></label>
            @if (selectedMaterialType === 'Assignment') {
              <label>Deadline <input type="date" name="materialDeadline" [(ngModel)]="materialDeadline"></label>
              <label>Marks <input type="number" min="1" name="materialMaxScore" [(ngModel)]="materialMaxScore"></label>
            }
            <label>Visibility
              <select name="materialVisibility" [(ngModel)]="materialVisibility">
                <option>All students</option>
                <option>Specific batch</option>
                <option>Specific section</option>
              </select>
            </label>
            <label><input type="checkbox" name="materialAllowDownload" [(ngModel)]="materialAllowDownload"> Allow download</label>
            <label><input type="checkbox" name="materialNotifyStudents" [(ngModel)]="materialNotifyStudents"> Notify students when published</label>
            @if (selectedMaterialType === 'ExternalLink' || selectedMaterialType === 'YouTubeDrive') {
              <label>External link <input name="materialLink" [(ngModel)]="materialLink" placeholder="https://"></label>
            } @else {
              <label>File
                <input type="file" name="materialFile" (change)="selectMaterialFile($event)" [accept]="materialAccept()">
              </label>
            }
            @if (uploadProgress()) {
              <progress max="100" [value]="uploadProgress()"></progress>
            }
            <div class="modal-actions">
              <button class="app-button secondary" type="button" (click)="uploadMaterialWindow.set(false)">Cancel</button>
              <button class="app-button" type="submit">{{ materialSubmitLabel() }}</button>
            </div>
          </form>
        </section>
      </div>
    }

    @if (dmlWindow() === 'lecture') {
      <div class="modal-backdrop">
        <section class="modal-window" role="dialog" aria-modal="true">
          <header>
            <div>
              <h2>Lecture details</h2>
              <p>Edit video lecture metadata for the selected course.</p>
            </div>
            <button class="app-button ghost" type="button" (click)="closeDmlWindow()">Close</button>
          </header>
          <form class="upload-form" (ngSubmit)="saveLectureWindow()">
            <label>Lecture title <input name="editLectureTitle" [(ngModel)]="editLectureTitle" required></label>
            <label>Video URL or stored path <input name="editLectureVideoUrl" [(ngModel)]="editLectureVideoUrl" required></label>
            <label>Duration minutes <input name="editLectureDuration" type="number" min="1" [(ngModel)]="editLectureDuration" required></label>
            <div class="modal-actions">
              <button class="app-button secondary" type="button" (click)="closeDmlWindow()">Cancel</button>
              <button class="app-button" type="submit">Save lecture</button>
            </div>
          </form>
        </section>
      </div>
    }

    @if (dmlWindow() === 'note') {
      <div class="modal-backdrop">
        <section class="modal-window" role="dialog" aria-modal="true">
          <header>
            <div>
              <h2>Note details</h2>
              <p>Edit the note title and description. PDF file replacement remains in the upload section.</p>
            </div>
            <button class="app-button ghost" type="button" (click)="closeDmlWindow()">Close</button>
          </header>
          <form class="upload-form" (ngSubmit)="saveNoteWindow()">
            <label>Note title <input name="editNoteTitle" [(ngModel)]="editNoteTitle" required></label>
            <label>Description <textarea name="editNoteBody" rows="5" [(ngModel)]="editNoteBody"></textarea></label>
            <div class="modal-actions">
              <button class="app-button secondary" type="button" (click)="closeDmlWindow()">Cancel</button>
              <button class="app-button" type="submit">Save note</button>
            </div>
          </form>
        </section>
      </div>
    }

    @if (dmlWindow() === 'assignment') {
      <div class="modal-backdrop">
        <section class="modal-window" role="dialog" aria-modal="true">
          <header>
            <div>
              <h2>Assignment details</h2>
              <p>Update assignment instructions, due date, marks, and status.</p>
            </div>
            <button class="app-button ghost" type="button" (click)="closeDmlWindow()">Close</button>
          </header>
          <form class="upload-form" (ngSubmit)="saveAssignmentWindow()">
            <label>Assignment title <input name="editAssignmentTitle" [(ngModel)]="editAssignmentTitle" required></label>
            <label>Instructions <textarea name="editAssignmentInstructions" rows="5" [(ngModel)]="editAssignmentInstructions"></textarea></label>
            <label>Due date <input name="editAssignmentDueAt" type="date" [(ngModel)]="editAssignmentDueAt" required></label>
            <label>Max score <input name="editAssignmentMaxScore" type="number" min="1" [(ngModel)]="editAssignmentMaxScore" required></label>
            <label>Status
              <select name="editAssignmentStatus" [(ngModel)]="editAssignmentStatus">
                <option>Open</option>
                <option>Submitted</option>
                <option>Graded</option>
                <option>Closed</option>
              </select>
            </label>
            <div class="modal-actions">
              <button class="app-button secondary" type="button" (click)="closeDmlWindow()">Cancel</button>
              <button class="app-button" type="submit">Save assignment</button>
            </div>
          </form>
        </section>
      </div>
    }

    @if (dmlWindow() === 'assessment') {
      <div class="modal-backdrop">
        <section class="modal-window" role="dialog" aria-modal="true">
          <header>
            <div>
              <h2>Assessment details</h2>
              <p>Update quiz, mid term, final exam, or practice assessment settings.</p>
            </div>
            <button class="app-button ghost" type="button" (click)="closeDmlWindow()">Close</button>
          </header>
          <form class="upload-form" (ngSubmit)="saveAssessmentWindow()">
            <label>Assessment title <input name="editAssessmentTitle" [(ngModel)]="editAssessmentTitle" required></label>
            <label>Subject <input name="editAssessmentSubject" [(ngModel)]="editAssessmentSubject"></label>
            <label>Description <textarea name="editAssessmentDescription" rows="3" [(ngModel)]="editAssessmentDescription"></textarea></label>
            <label>Type
              <select name="editAssessmentType" [(ngModel)]="editAssessmentType">
                <option value="Quiz">Quiz</option>
                <option value="Midterm">Mid term</option>
                <option value="Final">Final exam</option>
                <option value="Practice">Practice</option>
              </select>
            </label>
            <label>Start date <input name="editAssessmentStartsAt" type="datetime-local" [(ngModel)]="editAssessmentStartsAt" required></label>
            <label>Duration minutes <input name="editAssessmentDuration" type="number" min="1" [(ngModel)]="editAssessmentDuration" required></label>
            <label>Question count <input name="editAssessmentQuestionCount" type="number" min="1" [(ngModel)]="editAssessmentQuestionCount" required></label>
            <label>Max score <input name="editAssessmentMaxScore" type="number" min="1" [(ngModel)]="editAssessmentMaxScore" required></label>
            <label>Passing marks <input name="editAssessmentPassingMarks" type="number" min="1" [(ngModel)]="editAssessmentPassingMarks" required></label>
            <label>Deadline <input name="editAssessmentDeadlineAt" type="datetime-local" [(ngModel)]="editAssessmentDeadlineAt" required></label>
            <label>Status
              <select name="editAssessmentStatus" [(ngModel)]="editAssessmentStatus">
                <option value="Draft">Draft</option>
                <option value="Published">Published</option>
                <option value="Closed">Closed</option>
              </select>
            </label>
            <label><input type="checkbox" name="editRandomizeQuestions" [(ngModel)]="editRandomizeQuestions"> Randomize questions</label>
            <label><input type="checkbox" name="editRandomizeOptions" [(ngModel)]="editRandomizeOptions"> Randomize MCQ/True-False options</label>
            <label>Instructions <textarea name="editAssessmentInstructions" rows="4" [(ngModel)]="editAssessmentInstructions"></textarea></label>
            <div class="panel">
              <h2>Question builder</h2>
              <label>Question type
                <select name="builderQuestionType" [(ngModel)]="builderQuestionType">
                  <option value="Mcq">MCQ</option>
                  <option value="TrueFalse">True/False</option>
                  <option value="Short">Short question</option>
                  <option value="Long">Long question</option>
                </select>
              </label>
              <label>Prompt <textarea name="builderPrompt" rows="3" [(ngModel)]="builderPrompt"></textarea></label>
              <label>Options comma separated <input name="builderOptions" [(ngModel)]="builderOptions"></label>
              <label>Correct answer <input name="builderCorrectAnswer" [(ngModel)]="builderCorrectAnswer"></label>
              <label>Marks <input name="builderPoints" type="number" min="1" [(ngModel)]="builderPoints"></label>
              <button class="app-button secondary" type="button" (click)="addBuilderQuestion()">Add question</button>
              <ul class="item-list" style="margin-top:12px;">
                @for (question of builderQuestions; track question.prompt) {
                  <li class="item-row">
                    <strong>{{ question.type }} - {{ question.prompt }}</strong>
                    <small>{{ question.points }} marks - {{ question.options?.join(', ') }}</small>
                    <button class="app-button secondary" type="button" (click)="removeBuilderQuestion(question.prompt)">Remove</button>
                  </li>
                }
              </ul>
            </div>
            <div class="modal-actions">
              <button class="app-button secondary" type="button" (click)="closeDmlWindow()">Cancel</button>
              <button class="app-button" type="submit">Save assessment</button>
            </div>
          </form>
        </section>
      </div>
    }

    @if (dmlWindow() === 'delete') {
      <div class="modal-backdrop">
        <section class="modal-window" role="dialog" aria-modal="true">
          <header>
            <div>
              <h2>Confirm deletion</h2>
              <p>{{ deleteMessage }}</p>
            </div>
            <button class="app-button ghost" type="button" (click)="closeDmlWindow()">Close</button>
          </header>
          <div class="modal-actions">
            <button class="app-button secondary" type="button" (click)="closeDmlWindow()">Cancel</button>
            <button class="app-button" type="button" (click)="confirmDeleteWindow()">Confirm delete</button>
          </div>
        </section>
      </div>
    }
  `
})
export class TeacherPortalComponent {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  readonly avatar = inject(ProfileAvatarService);
  readonly message = signal('');
  readonly courses = signal<CourseSummary[]>([]);
  readonly submissions = signal<Submission[]>([]);
  readonly attempts = signal<AssessmentAttempt[]>([]);
  readonly notes = signal<CourseNote[]>([]);
  readonly lectures = signal<Lecture[]>([]);
  readonly assignments = signal<Assignment[]>([]);
  readonly assessments = signal<Assessment[]>([]);
  readonly courseStudents = signal<UserProfile[]>([]);
  readonly gradebook = signal<TeacherGradebook | null>(null);
  readonly attendanceRecords = signal<AttendanceRecord[]>([]);
  readonly uploadProgress = signal(0);
  readonly refreshing = signal(false);
  readonly uploadMaterialWindow = signal(false);
  readonly checkingWindow = signal<'assignment' | 'assessment' | ''>('');
  readonly dmlWindow = signal<'lecture' | 'note' | 'assignment' | 'assessment' | 'delete' | ''>('');
  readonly uploadOptions = [
    { type: 'Video', label: 'Upload Video Lecture', description: 'Upload MP4/WebM/QuickTime or attach a course video.' },
    { type: 'Assignment', label: 'Upload Assignment', description: 'Create assignment paper, deadline, marks, and submission rules.' },
    { type: 'Notes', label: 'Upload Notes/PDF', description: 'Upload PDF, document, slides, or image-based course notes.' },
    { type: 'Presentation', label: 'Upload Presentation', description: 'Attach slides or classroom presentation material.' },
    { type: 'QuizMaterial', label: 'Upload Quiz Material', description: 'Attach reference material for quiz preparation.' },
    { type: 'SupportingFiles', label: 'Upload Supporting Files', description: 'Attach supporting files for the selected course module.' },
    { type: 'ExternalLink', label: 'Add External Link', description: 'Add an external learning resource link.' },
    { type: 'YouTubeDrive', label: 'Add YouTube/Drive Link', description: 'Add a YouTube, Drive, or hosted video link.' }
  ];
  selectedCourseId = '';
  lastUpdated = 'Not refreshed yet';
  teacherWorkflow: TeacherWorkflow = 'assignments';
  moduleSearch = '';
  selectedAssessmentType: 'Quiz' | 'Midterm' | 'Final' = 'Quiz';
  selectedAssignmentRow: TeacherGradebookRow | null = null;
  selectedAssessmentRow: TeacherGradebookRow | null = null;
  selectedStudent: UserProfile | null = null;
  selectedAttendanceRecord: AttendanceRecord | null = null;
  selectedTeacherReport: TeacherReportPreview | null = null;
  attendanceDraft: Record<string, string> = {};
  selectedMaterialType = 'Video';
  materialCourseId = '';
  materialSection = 'BSCS-2026 / Section A';
  materialTitle = 'New learning material';
  materialDescription = 'Course material uploaded through Smart Learning Ecosystem.';
  materialStatus = 'Published';
  materialAvailableAt = new Date().toISOString().slice(0, 16);
  materialDeadline = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
  materialMaxScore = 100;
  materialVisibility = 'All students';
  materialAllowDownload = true;
  materialNotifyStudents = true;
  materialLink = '';
  materialFilterType = 'All';
  durationMinutes = 30;
  gradeScore = 95;
  gradeFeedback = '';
  attemptScore = 88;
  attemptFeedback = '';
  attemptCorrections = '';
  attendanceDate = new Date().toISOString().slice(0, 10);
  aiAttendanceMethod = 'QR code';
  aiAttendanceSession = 'Regular class';
  aiAttendanceInput = '';
  aiAttendanceRows: AiAttendanceDraftRow[] = [];
  editLectureId = '';
  editLectureTitle = '';
  editLectureVideoUrl = '';
  editLectureDuration = 1;
  editNoteId = '';
  editNoteTitle = '';
  editNoteBody = '';
  editAssignmentId = '';
  editAssignmentTitle = '';
  editAssignmentInstructions = '';
  editAssignmentDueAt = '';
  editAssignmentMaxScore = 100;
  editAssignmentStatus = 'Open';
  editAssessmentId = '';
  editAssessmentCourseId = '';
  editAssessmentTitle = '';
  editAssessmentSubject = '';
  editAssessmentDescription = '';
  editAssessmentType = 'Quiz';
  editAssessmentStartsAt = '';
  editAssessmentDeadlineAt = '';
  editAssessmentDuration = 30;
  editAssessmentQuestionCount = 10;
  editAssessmentMaxScore = 100;
  editAssessmentPassingMarks = 50;
  editAssessmentInstructions = '';
  editAssessmentStatus = 'Published';
  editRandomizeQuestions = false;
  editRandomizeOptions = false;
  builderQuestionType = 'Mcq';
  builderPrompt = 'New question';
  builderOptions = 'Option A, Option B, Option C, Option D';
  builderCorrectAnswer = 'Option A';
  builderPoints = 5;
  builderQuestions: Array<{ prompt: string; correctAnswer: string; points: number; type: string; options?: string[] }> = [];
  deleteKind: 'lecture' | 'note' | 'assignment' | 'assessment' | '' = '';
  deleteId = '';
  deleteMessage = '';
  private selectedMaterialFile: File | null = null;
  private pendingSearchAction = false;

  constructor() {
    this.route.queryParamMap.subscribe(params => {
      const workflow = params.get('workflow');
      if (this.isTeacherWorkflow(workflow)) {
        this.teacherWorkflow = workflow;
        this.moduleSearch = params.get('notificationQuery') || params.get('searchQuery') || this.moduleSearch;
        this.pendingSearchAction = Boolean(params.get('searchAction') || params.get('notificationAction'));
        setTimeout(() => this.applyPendingSearchAction(), 250);
      }
    });
    this.load();
  }

  private isTeacherWorkflow(value: string | null): value is TeacherWorkflow {
    return value === 'assignments' || value === 'assessments' || value === 'attendance' || value === 'students' || value === 'reports';
  }

  refresh(): void {
    this.refreshing.set(true);
    this.load();
  }

  load(): void {
    this.refreshing.set(true);
    this.api.teacherCourses().subscribe({
      next: value => {
        this.courses.set(value);
        this.selectedCourseId ||= value[0]?.id || '';
        this.loadCourseContext();
        this.lastUpdated = new Date().toLocaleTimeString();
        this.refreshing.set(false);
      },
      error: () => { this.message.set('Could not load courses.'); this.refreshing.set(false); }
    });
    this.api.teacherSubmissions().subscribe({ next: value => this.submissions.set(value), error: () => this.message.set('Could not load submissions.') });
    this.api.teacherAttempts().subscribe({ next: value => this.attempts.set(value), error: () => this.message.set('Could not load assessment attempts.') });
    this.api.teacherNotes().subscribe({ next: value => this.notes.set(value), error: () => this.message.set('Could not load notes.') });
    this.api.teacherLectures().subscribe({ next: value => this.lectures.set(value), error: () => this.message.set('Could not load videos.') });
    this.api.teacherAssignments().subscribe({ next: value => this.assignments.set(value), error: () => this.message.set('Could not load assignments.') });
    this.api.teacherAssessments().subscribe({ next: value => this.assessments.set(value), error: () => this.message.set('Could not load assessments.') });
  }

  loadCourseContext(): void {
    if (!this.selectedCourseId) {
      this.courseStudents.set([]);
      this.gradebook.set(null);
      this.attendanceRecords.set([]);
      return;
    }

    this.api.teacherCourseStudents(this.selectedCourseId).subscribe({
      next: value => {
        this.courseStudents.set(value);
        this.attendanceDraft = Object.fromEntries(value.map(student => [student.id, this.attendanceDraft[student.id] || 'Present']));
        this.applyPendingSearchAction();
      },
      error: () => this.message.set('Could not load course students.')
    });
    this.api.teacherGradebook(this.selectedCourseId).subscribe({ next: value => { this.gradebook.set(value); this.applyPendingSearchAction(); }, error: () => this.message.set('Could not load course gradebook.') });
    this.api.teacherAttendance(this.selectedCourseId).subscribe({ next: value => { this.attendanceRecords.set(value); this.applyPendingSearchAction(); }, error: () => this.message.set('Could not load attendance history.') });
  }

  private applyPendingSearchAction(): void {
    if (!this.pendingSearchAction) {
      return;
    }

    const result = this.teacherSearchResults()[0];
    if (result) {
      this.openTeacherSearchResult(result);
      this.pendingSearchAction = false;
    }
  }

  learners(): number {
    return this.courses().reduce((sum, course) => sum + course.enrolledStudents, 0);
  }

  pendingGrading(): number {
    return this.gradebook()?.pendingAssignments ?? this.submissions().filter(submission => submission.score === null || submission.score === undefined).length;
  }

  assessmentAlerts(): number {
    return this.gradebook()?.pendingAssessments ?? this.attempts().filter(attempt => attempt.score === null || attempt.score === undefined).length;
  }

  completion(): number {
    const courses = this.courses();
    if (!courses.length) {
      return 0;
    }

    return Math.round(courses.reduce((sum, course) => sum + course.completionRate, 0) / courses.length);
  }

  onTeacherCourseChange(): void {
    this.loadCourseContext();
  }

  selectedCourseLabel(): string {
    const course = this.courses().find(item => item.id === this.selectedCourseId);
    return course ? `${course.code} - ${course.title}` : 'Selected course';
  }

  assessmentTypeLabel(type: string): string {
    return type === 'Midterm' ? 'Midterm' : type === 'Final' ? 'Final exam' : 'Quiz';
  }

  filteredAssessmentRows(): TeacherGradebookRow[] {
    return this.assessmentRows().filter(row => row.itemType === this.selectedAssessmentType);
  }

  assessmentsByType(): Assessment[] {
    return this.assessments().filter(assessment => assessment.courseId === this.selectedCourseId && assessment.type === this.selectedAssessmentType);
  }

  openAssignmentChecking(row: TeacherGradebookRow): void {
    this.selectedAssignmentRow = row;
    this.gradeScore = row.score ?? 0;
    this.gradeFeedback = row.feedback || '';
    this.checkingWindow.set('assignment');
  }

  saveAssignmentChecking(): void {
    if (!this.selectedAssignmentRow) {
      return;
    }

    this.gradeGradebookAssignment(this.selectedAssignmentRow);
    this.closeCheckingWindow();
  }

  openAssessmentChecking(row: TeacherGradebookRow): void {
    this.selectedAssessmentRow = row;
    this.attemptScore = row.score ?? 0;
    this.attemptFeedback = row.feedback || '';
    this.attemptCorrections = row.corrections || '';
    this.checkingWindow.set('assessment');
  }

  saveAssessmentChecking(): void {
    if (!this.selectedAssessmentRow) {
      return;
    }

    this.gradeGradebookAssessment(this.selectedAssessmentRow);
    this.closeCheckingWindow();
  }

  closeCheckingWindow(): void {
    this.checkingWindow.set('');
    this.selectedAssignmentRow = null;
    this.selectedAssessmentRow = null;
  }

  setAttendance(studentId: string, status: string): void {
    this.attendanceDraft = { ...this.attendanceDraft, [studentId]: status };
  }

  markAllAttendance(status: string): void {
    this.attendanceDraft = Object.fromEntries(this.courseStudents().map(student => [student.id, status]));
  }

  saveAttendanceDraft(): void {
    if (!this.selectedCourseId || !this.courseStudents().length) {
      this.message.set('Select a course with enrolled students before saving attendance.');
      return;
    }

    const students = this.courseStudents().map(student => ({ studentId: student.id, status: this.attendanceDraft[student.id] || 'Present' }));
    this.api.bulkAttendance(this.selectedCourseId, this.attendanceDate, students, this.aiAttendanceSession, 'Teacher reviewed and confirmed attendance').subscribe({
      next: () => {
        this.message.set(`Attendance saved for ${students.length} learner(s).`);
        this.aiAttendanceRows = [];
        this.loadCourseContext();
      },
      error: () => this.message.set('Could not save attendance.')
    });
  }

  generateAiAttendanceDraft(): void {
    if (!this.selectedCourseId) {
      this.message.set('Select a course before generating AI attendance.');
      return;
    }

    const observations = this.aiAttendanceInput
      .split(/\r?\n/)
      .map(line => line.trim())
      .filter(Boolean)
      .map(line => {
        const [identifier, confidenceText, ...evidenceParts] = line.split(',').map(part => part.trim());
        const confidence = Math.max(0, Math.min(1, Number(confidenceText || 0)));
        const isGuid = /^[0-9a-f-]{36}$/i.test(identifier || '');
        return {
          studentId: isGuid ? identifier : undefined,
          institutionalId: isGuid ? undefined : identifier,
          confidence,
          evidence: evidenceParts.join(', ') || 'Imported attendance signal'
        };
      });

    this.api.aiAttendanceDraft(this.selectedCourseId, this.attendanceDate, this.aiAttendanceSession, this.aiAttendanceMethod, observations).subscribe({
      next: draft => {
        this.aiAttendanceRows = draft.students;
        this.message.set(draft.reviewRequiredMessage);
      },
      error: () => this.message.set('AI attendance draft could not be generated.')
    });
  }

  applyAiAttendanceDraft(): void {
    this.attendanceDraft = {
      ...this.attendanceDraft,
      ...Object.fromEntries(this.aiAttendanceRows.map(row => [row.studentId, row.suggestedStatus]))
    };
    this.message.set('AI draft applied. Review each learner before saving.');
  }

  confidencePercent(value: number): number {
    return Math.round((value || 0) * 100);
  }

  openStudentProfile(student: UserProfile): void {
    this.selectedStudent = student;
  }

  openAttendanceRecord(record: AttendanceRecord): void {
    this.selectedAttendanceRecord = record;
  }

  assignmentRowsForStudent(studentId: string): TeacherGradebookRow[] {
    return this.assignmentRows().filter(row => row.studentId === studentId);
  }

  assessmentRowsForStudent(studentId: string): TeacherGradebookRow[] {
    return this.assessmentRows().filter(row => row.studentId === studentId);
  }

  teacherReports(): TeacherReportPreview[] {
    return [
      {
        type: 'Assignments',
        title: 'Assignment grading report',
        description: 'Submitted, pending, checked, and feedback-ready assignment records.',
        count: this.assignmentRows().length,
        pdfType: 'assignments'
      },
      {
        type: 'Assessments',
        title: 'Quiz and exam result report',
        description: 'Quiz, midterm, final exam attempts, marks, remarks, and pending checks.',
        count: this.assessmentRows().length,
        pdfType: 'grades'
      },
      {
        type: 'Attendance',
        title: 'Attendance report',
        description: 'Present, absent, late, and attendance history for the selected course.',
        count: this.attendanceRecords().length,
        pdfType: 'attendance'
      }
    ];
  }

  openTeacherReport(report: TeacherReportPreview): void {
    this.selectedTeacherReport = report;
  }

  downloadTeacherReport(report: TeacherReportPreview): void {
    this.api.reportPdf(report.pdfType).subscribe({
      next: blob => this.downloadBlob(blob, `sle-${report.pdfType}-report.pdf`),
      error: () => this.message.set('Could not download report PDF.')
    });
  }

  focusUpload(): void {
    this.openMaterialUpload('Video');
  }

  openMaterialUpload(type: string): void {
    const course = this.courses().find(item => item.id === this.selectedCourseId) || this.courses()[0];
    this.selectedMaterialType = type;
    this.materialCourseId = course?.id || '';
    this.materialTitle = type === 'Assignment' ? 'New assignment paper' : type === 'Notes' ? 'New course notes' : type === 'Video' ? 'New video lecture' : 'New learning material';
    this.materialDescription = 'Course material uploaded through Smart Learning Ecosystem.';
    this.uploadProgress.set(0);
    this.selectedMaterialFile = null;
    this.uploadMaterialWindow.set(true);
  }

  selectMaterialFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.selectedMaterialFile = input.files?.[0] || null;
  }

  materialAccept(): string {
    if (this.selectedMaterialType === 'Video') {
      return 'video/mp4,video/webm,video/quicktime';
    }

    if (this.selectedMaterialType === 'Assignment' || this.selectedMaterialType === 'Notes' || this.selectedMaterialType === 'Presentation') {
      return 'application/pdf,.doc,.docx,.ppt,.pptx,image/*';
    }

    return 'application/pdf,.doc,.docx,.ppt,.pptx,image/*,.zip';
  }

  materialSubmitLabel(): string {
    return this.selectedMaterialType === 'ExternalLink' || this.selectedMaterialType === 'YouTubeDrive'
      ? 'Save link'
      : `Upload ${this.selectedMaterialType}`;
  }

  submitMaterialUpload(): void {
    const courseId = this.materialCourseId || this.selectedCourseId || this.courses()[0]?.id;
    if (!courseId || !this.materialTitle.trim()) {
      this.message.set('Select a course and enter a material title.');
      return;
    }

    if (this.selectedMaterialType === 'ExternalLink' || this.selectedMaterialType === 'YouTubeDrive') {
      if (!this.materialLink.trim()) {
        this.message.set('Paste a valid external, YouTube, or Drive link.');
        return;
      }

      this.api.uploadLecture(courseId, this.materialTitle, this.materialLink, this.durationMinutes).subscribe({
        next: () => {
          this.message.set(`${this.selectedMaterialType} saved and attached to course.`);
          this.uploadMaterialWindow.set(false);
          this.load();
        },
        error: () => this.message.set('Could not save external material link.')
      });
      return;
    }

    if (!this.selectedMaterialFile) {
      this.message.set('Choose a file from your PC first.');
      return;
    }

    if (this.selectedMaterialType === 'Video') {
      this.uploadProgress.set(0);
      this.api.uploadLectureFile(courseId, this.materialTitle, this.durationMinutes, this.selectedMaterialFile).subscribe({
        next: event => this.handleMaterialUploadEvent(event, 'Video lecture uploaded and students notified.'),
        error: error => this.message.set(error.error?.message || 'Video upload failed.')
      });
      return;
    }

    if (this.selectedMaterialType === 'Assignment') {
      this.api.uploadAssignmentPaper(courseId, this.materialTitle, this.materialDescription, new Date(this.materialDeadline).toISOString(), this.materialMaxScore, this.selectedMaterialFile).subscribe({
        next: event => this.handleMaterialUploadEvent(event, 'Assignment uploaded and opened for submissions.'),
        error: error => this.message.set(error.error?.message || 'Assignment upload failed.')
      });
      return;
    }

    this.api.uploadNotePdf(courseId, this.materialTitle, `${this.materialDescription}\nType: ${this.selectedMaterialType}\nSection: ${this.materialSection}\nVisibility: ${this.materialVisibility}`, this.selectedMaterialFile).subscribe({
      next: event => this.handleMaterialUploadEvent(event, `${this.selectedMaterialType} uploaded and attached to course.`),
      error: error => this.message.set(error.error?.message || 'Material upload failed.')
    });
  }

  private handleMaterialUploadEvent(event: any, successMessage: string): void {
    if (event.type === HttpEventType.UploadProgress && event.total) {
      this.uploadProgress.set(Math.round((event.loaded / event.total) * 100));
    }

    if (event.type === HttpEventType.Response) {
      this.message.set(successMessage);
      this.uploadMaterialWindow.set(false);
      this.load();
    }
  }

  materialItems(): Array<{ id: string; type: 'Video' | 'Assignment' | 'Notes'; title: string; course: string; status: string; date: string; source: any }> {
    const courses = new Map(this.courses().map(course => [course.id, `${course.code} - ${course.title}`]));
    const videos = this.lectures().map(item => ({ id: item.id, type: 'Video' as const, title: item.title, course: courses.get(item.courseId) || 'Course', status: 'Published', date: item.publishedAt, source: item }));
    const assignments = this.assignments().map(item => ({ id: item.id, type: 'Assignment' as const, title: item.title, course: courses.get(item.courseId) || 'Course', status: item.status, date: item.dueAt, source: item }));
    const notes = this.notes().map(item => ({ id: item.id, type: 'Notes' as const, title: item.title, course: courses.get(item.courseId) || 'Course', status: 'Published', date: item.publishedAt, source: item }));
    return this.filterBySearch([...videos, ...assignments, ...notes].filter(item => this.materialFilterType === 'All' || item.type === this.materialFilterType), item => `${item.type} ${item.title} ${item.course} ${item.status} ${item.date}`);
  }

  openMaterial(material: { type: string; source: any }): void {
    if (material.type === 'Video') {
      this.openLecture(material.source);
    } else if (material.type === 'Assignment') {
      this.previewAssignmentPaper(material.source);
    } else {
      this.previewNote(material.source);
    }
  }

  downloadMaterial(material: { type: string; source: any }): void {
    if (material.type === 'Video') {
      this.downloadLecture(material.source);
    } else if (material.type === 'Assignment') {
      this.api.assignmentPaperPdf(material.source.id).subscribe({
        next: blob => this.downloadBlob(blob, material.source.fileName || `${material.source.title}.pdf`),
        error: () => this.message.set('Could not download assignment paper.')
      });
    } else {
      this.downloadNote(material.source);
    }
  }

  deleteMaterial(material: { type: string; source: any }): void {
    if (material.type === 'Video') {
      this.openDeleteWindow('lecture', material.source.id, material.source.title);
      return;
    }

    if (material.type === 'Assignment') {
      this.openDeleteWindow('assignment', material.source.id, material.source.title);
      return;
    }

    this.openDeleteWindow('note', material.source.id, material.source.title);
  }

  openLectureWindow(lecture: Lecture): void {
    this.editLectureId = lecture.id;
    this.editLectureTitle = lecture.title;
    this.editLectureVideoUrl = lecture.videoUrl;
    this.editLectureDuration = lecture.durationMinutes;
    this.dmlWindow.set('lecture');
  }

  saveLectureWindow(): void {
    this.api.updateLecture(this.editLectureId, this.editLectureTitle, this.editLectureVideoUrl, this.editLectureDuration).subscribe({
      next: () => { this.message.set('Lecture updated.'); this.load(); },
      error: () => this.message.set('Lecture update failed.')
    });
    this.closeDmlWindow();
  }

  openNoteWindow(note: CourseNote): void {
    this.editNoteId = note.id;
    this.editNoteTitle = note.title;
    this.editNoteBody = note.body;
    this.dmlWindow.set('note');
  }

  saveNoteWindow(): void {
    this.api.updateNote(this.editNoteId, this.editNoteTitle, this.editNoteBody).subscribe({
      next: () => { this.message.set('Note updated.'); this.load(); },
      error: () => this.message.set('Note update failed.')
    });
    this.closeDmlWindow();
  }

  openAssignmentWindow(assignment: Assignment): void {
    this.editAssignmentId = assignment.id;
    this.editAssignmentTitle = assignment.title;
    this.editAssignmentInstructions = assignment.instructions;
    this.editAssignmentDueAt = assignment.dueAt.slice(0, 10);
    this.editAssignmentMaxScore = assignment.maxScore;
    this.editAssignmentStatus = assignment.status;
    this.dmlWindow.set('assignment');
  }

  saveAssignmentWindow(): void {
    this.api.updateAssignment(this.editAssignmentId, this.editAssignmentTitle, this.editAssignmentInstructions, new Date(this.editAssignmentDueAt).toISOString(), this.editAssignmentMaxScore, this.editAssignmentStatus).subscribe({
      next: () => { this.message.set('Assignment updated.'); this.load(); },
      error: () => this.message.set('Assignment update failed.')
    });
    this.closeDmlWindow();
  }

  openAssessmentWindow(assessment: Assessment): void {
    this.editAssessmentId = assessment.id;
    this.editAssessmentCourseId = assessment.courseId;
    this.editAssessmentTitle = assessment.title;
    this.editAssessmentSubject = assessment.subject || '';
    this.editAssessmentDescription = assessment.description || '';
    this.editAssessmentType = assessment.type;
    this.editAssessmentStartsAt = assessment.startsAt.slice(0, 16);
    this.editAssessmentDeadlineAt = (assessment.deadlineAt || new Date(Date.now() + 7 * 86400000).toISOString()).slice(0, 16);
    this.editAssessmentDuration = assessment.durationMinutes;
    this.editAssessmentQuestionCount = assessment.questionCount;
    this.editAssessmentMaxScore = assessment.maxScore;
    this.editAssessmentPassingMarks = assessment.passingMarks || Math.round(assessment.maxScore * 0.5);
    this.editAssessmentInstructions = assessment.instructions || '';
    this.editAssessmentStatus = assessment.status || 'Published';
    this.editRandomizeQuestions = Boolean(assessment.randomizeQuestions);
    this.editRandomizeOptions = Boolean(assessment.randomizeOptions);
    this.builderQuestions = [];
    this.dmlWindow.set('assessment');
  }

  saveAssessmentWindow(): void {
    if (!this.editAssessmentId) {
      this.api.createAssessment(
        this.editAssessmentCourseId,
        this.editAssessmentTitle,
        this.editAssessmentType,
        new Date(this.editAssessmentStartsAt).toISOString(),
        this.editAssessmentDuration,
        this.editAssessmentQuestionCount,
        {
          subject: this.editAssessmentSubject,
          description: this.editAssessmentDescription,
          deadlineAt: new Date(this.editAssessmentDeadlineAt).toISOString(),
          passingMarks: this.editAssessmentPassingMarks,
          randomizeQuestions: this.editRandomizeQuestions,
          randomizeOptions: this.editRandomizeOptions,
          status: this.editAssessmentStatus,
          questions: this.builderQuestions
        }
      ).subscribe({
        next: () => { this.message.set('Assessment created.'); this.load(); },
        error: () => this.message.set('Assessment creation failed.')
      });
      this.closeDmlWindow();
      return;
    }

    this.api.updateAssessment(
      this.editAssessmentId,
      this.editAssessmentCourseId,
      this.editAssessmentTitle,
      this.editAssessmentType,
      new Date(this.editAssessmentStartsAt).toISOString(),
      this.editAssessmentDuration,
      this.editAssessmentQuestionCount,
      this.editAssessmentMaxScore,
      this.editAssessmentInstructions,
      {
        subject: this.editAssessmentSubject,
        description: this.editAssessmentDescription,
        deadlineAt: new Date(this.editAssessmentDeadlineAt).toISOString(),
        passingMarks: this.editAssessmentPassingMarks,
        randomizeQuestions: this.editRandomizeQuestions,
        randomizeOptions: this.editRandomizeOptions,
        status: this.editAssessmentStatus,
        questions: this.builderQuestions
      }
    ).subscribe({
      next: () => { this.message.set('Assessment updated.'); this.load(); },
      error: () => this.message.set('Assessment update failed.')
    });
    this.closeDmlWindow();
  }

  openDeleteWindow(kind: 'lecture' | 'note' | 'assignment' | 'assessment', id: string, title: string): void {
    this.deleteKind = kind;
    this.deleteId = id;
    this.deleteMessage = `Delete ${kind} "${title}"? This operation updates the database and related records where required.`;
    this.dmlWindow.set('delete');
  }

  confirmDeleteWindow(): void {
    const handlers = {
      lecture: () => this.api.deleteLecture(this.deleteId),
      note: () => this.api.deleteNote(this.deleteId),
      assignment: () => this.api.deleteAssignment(this.deleteId),
      assessment: () => this.api.deleteAssessment(this.deleteId)
    };
    if (!this.deleteKind) { return; }
    handlers[this.deleteKind]().subscribe({
      next: () => { this.message.set(`${this.deleteKind} deleted.`); this.load(); },
      error: () => this.message.set(`${this.deleteKind} delete failed.`)
    });
    this.closeDmlWindow();
  }

  closeDmlWindow(): void {
    this.dmlWindow.set('');
  }

  createQuiz(): void {
    this.openNewAssessmentWindow('Quiz');
  }

  openNewAssessmentWindow(type: string): void {
    const course = this.courses().find(item => item.id === this.selectedCourseId) || this.courses()[0];
    if (!course) {
      this.message.set('Select a course before creating quiz or exam.');
      return;
    }

    this.editAssessmentId = '';
    this.editAssessmentCourseId = course.id;
    this.editAssessmentTitle = `${type} ${new Date().toLocaleDateString()}`;
    this.editAssessmentSubject = course.title;
    this.editAssessmentDescription = 'Online assessment created in Smart Learning Ecosystem.';
    this.editAssessmentType = type;
    this.editAssessmentStartsAt = new Date(Date.now() + 3600000).toISOString().slice(0, 16);
    this.editAssessmentDeadlineAt = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 16);
    this.editAssessmentDuration = type === 'Quiz' ? 30 : 120;
    this.editAssessmentQuestionCount = 1;
    this.editAssessmentMaxScore = 5;
    this.editAssessmentPassingMarks = 3;
    this.editAssessmentInstructions = 'Answer all questions before the timer ends.';
    this.editAssessmentStatus = 'Draft';
    this.editRandomizeQuestions = true;
    this.editRandomizeOptions = true;
    this.builderQuestions = [];
    this.dmlWindow.set('assessment');
  }

  addBuilderQuestion(): void {
    const options = this.builderQuestionType === 'Mcq'
      ? this.builderOptions.split(',').map(item => item.trim()).filter(Boolean)
      : this.builderQuestionType === 'TrueFalse' ? ['True', 'False'] : [];
    this.builderQuestions = [...this.builderQuestions, {
      prompt: this.builderPrompt,
      correctAnswer: this.builderCorrectAnswer,
      points: this.builderPoints,
      type: this.builderQuestionType,
      options
    }];
    this.editAssessmentQuestionCount = this.builderQuestions.length;
    this.editAssessmentMaxScore = this.builderQuestions.reduce((sum, question) => sum + question.points, 0);
  }

  removeBuilderQuestion(prompt: string): void {
    this.builderQuestions = this.builderQuestions.filter(question => question.prompt !== prompt);
    this.editAssessmentQuestionCount = this.builderQuestions.length;
    this.editAssessmentMaxScore = this.builderQuestions.reduce((sum, question) => sum + question.points, 0);
  }

  assignmentRows(): TeacherGradebookRow[] {
    return this.filterBySearch(this.gradebook()?.assignments ?? [], row => `${row.itemTitle} ${row.studentName} ${row.institutionalId} ${row.fileName} ${row.feedback || ''}`);
  }

  teacherSearchResults(): TeacherSearchResult[] {
    const query = this.moduleSearch.trim().toLowerCase();
    if (!query) {
      return [];
    }

    const results: TeacherSearchResult[] = [];
    if (this.teacherWorkflow === 'assignments') {
      this.filterMatches(this.gradebook()?.assignments ?? [], row => `${row.itemTitle} ${row.studentName} ${row.institutionalId} ${row.fileName} ${row.feedback || ''}`, query)
        .forEach(row => results.push({ id: `assignment-${row.id}`, category: 'Assignment submission', title: row.itemTitle, description: `${row.institutionalId} - ${row.studentName} - ${row.fileName || 'Online submission'}`, status: row.isChecked ? 'Checked' : 'Pending', date: row.submittedAt, related: String(row.score ?? 'Needs grading'), source: row }));
    }
    if (this.teacherWorkflow === 'assessments') {
      this.filterMatches(this.gradebook()?.assessments ?? [], row => `${row.itemType} ${row.itemTitle} ${row.studentName} ${row.institutionalId} ${row.feedback || ''}`, query)
        .forEach(row => results.push({ id: `assessment-${row.id}`, category: row.itemType, title: row.itemTitle, description: `${row.institutionalId} - ${row.studentName}`, status: row.isChecked ? 'Checked' : 'Pending', date: row.submittedAt, related: String(row.score ?? 'Needs grading'), source: row }));
      this.filterMatches(this.assessments(), item => `${item.type} ${item.title} ${item.subject || ''} ${item.status || ''}`, query)
        .forEach(item => results.push({ id: `paper-${item.id}`, category: 'Assessment paper', title: item.title, description: item.description || item.instructions || 'Assessment management', status: item.status || 'Published', date: item.startsAt, related: item.type, source: item }));
    }
    if (this.teacherWorkflow === 'attendance') {
      this.filterMatches(this.courseStudents(), student => `${student.fullName} ${student.institutionalId} ${student.email} ${student.department}`, query)
        .forEach(student => results.push({ id: `student-attendance-${student.id}`, category: 'Attendance learner', title: student.fullName, description: `${student.institutionalId} - ${this.attendanceDraft[student.id] || 'Not marked'}`, status: this.attendanceDraft[student.id] || 'Pending', date: this.attendanceDate, related: student.department, source: student }));
      this.filterMatches(this.attendanceRecords(), record => `${this.studentName(record.studentId)} ${record.classDate} ${record.status}`, query)
        .forEach(record => results.push({ id: `attendance-${record.id}`, category: 'Attendance record', title: this.studentName(record.studentId), description: record.status, status: record.status, date: record.classDate, related: this.selectedCourseLabel(), source: record }));
    }
    if (this.teacherWorkflow === 'students') {
      this.filterMatches(this.courseStudents(), student => `${student.fullName} ${student.institutionalId} ${student.email} ${student.department}`, query)
        .forEach(student => results.push({ id: `student-${student.id}`, category: 'Student', title: student.fullName, description: `${student.institutionalId} - ${student.email}`, status: student.isActive ? 'Active' : 'Blocked', date: 'Current course', related: student.department, source: student }));
    }
    if (this.teacherWorkflow === 'reports') {
      this.filterMatches(this.teacherReports(), report => `${report.type} ${report.title} ${report.description}`, query)
        .forEach(report => results.push({ id: `report-${report.type}`, category: 'Report', title: report.title, description: report.description, status: 'Ready', date: `${report.count} records`, related: report.type, source: report }));
      this.filterMatches(this.materialItems(), item => `${item.type} ${item.title} ${item.course} ${item.status}`, query)
        .forEach(item => results.push({ id: `material-${item.type}-${item.id}`, category: item.type, title: item.title, description: item.course, status: item.status, date: item.date, related: 'Material', source: item }));
    }
    return Array.from(new Map(results.map(item => [item.id, item])).values()).slice(0, 12);
  }

  openTeacherSearchResult(result: TeacherSearchResult): void {
    if (result.category === 'Assignment submission') {
      this.openAssignmentChecking(result.source as TeacherGradebookRow);
      return;
    }
    if (['Quiz', 'Midterm', 'Final', 'Practice'].includes(result.category)) {
      this.openAssessmentChecking(result.source as TeacherGradebookRow);
      return;
    }
    if (result.category === 'Assessment paper') {
      this.openAssessmentWindow(result.source as Assessment);
      return;
    }
    if (result.category.includes('Attendance learner') || result.category === 'Student') {
      this.openStudentProfile(result.source as UserProfile);
      return;
    }
    if (result.category === 'Attendance record') {
      this.openAttendanceRecord(result.source as AttendanceRecord);
      return;
    }
    if (result.category === 'Report') {
      this.openTeacherReport(result.source as TeacherReportPreview);
      return;
    }
    this.openMaterial(result.source as { type: string; source: any });
  }

  gradeGradebookAssignment(row: TeacherGradebookRow): void {
    this.api.gradeSubmission(row.id, this.gradeScore, this.gradeFeedback).subscribe({
      next: () => {
        this.message.set(`Assignment marks returned to ${row.studentName}.`);
        this.loadCourseContext();
      },
      error: () => this.message.set('Could not save assignment marks.')
    });
  }

  assessmentRows(): TeacherGradebookRow[] {
    return this.filterBySearch(this.gradebook()?.assessments ?? [], row => `${row.itemType} ${row.itemTitle} ${row.studentName} ${row.institutionalId} ${row.feedback || ''}`);
  }

  filteredCourseStudents(): UserProfile[] {
    return this.filterBySearch(this.courseStudents(), student => `${student.fullName} ${student.institutionalId} ${student.email} ${student.department} ${student.isActive ? 'Active' : 'Blocked'}`);
  }

  gradeGradebookAssessment(row: TeacherGradebookRow): void {
    this.api.gradeAttempt(row.id, this.attemptScore, this.attemptFeedback, this.attemptCorrections).subscribe({
      next: () => {
        this.message.set(`${row.itemType} marks returned to ${row.studentName}.`);
        this.loadCourseContext();
      },
      error: () => this.message.set('Could not save individual assessment marks.')
    });
  }

  studentName(studentId: string): string {
    const student = this.courseStudents().find(item => item.id === studentId);
    return student ? `${student.institutionalId} - ${student.fullName}` : studentId;
  }

  initials(name: string): string {
    return name.split(' ').map(part => part[0]).join('').slice(0, 2).toUpperCase();
  }

  previewNote(note: CourseNote): void {
    this.api.notePdf(note.id).subscribe({
      next: blob => this.openBlob(blob),
      error: () => this.message.set('Could not preview note.')
    });
  }

  downloadNote(note: CourseNote): void {
    this.api.notePdf(note.id).subscribe({
      next: blob => this.downloadBlob(blob, note.fileName || `${note.title}.pdf`),
      error: () => this.message.set('Could not download note.')
    });
  }

  previewAssignmentPaper(assignment: Assignment): void {
    this.api.assignmentPaperPdf(assignment.id).subscribe({
      next: blob => this.openBlob(blob),
      error: () => this.message.set('Could not preview assignment paper.')
    });
  }

  openLecture(lecture: Lecture): void {
    if (lecture.videoUrl.startsWith('http') && !lecture.videoUrl.includes('.local')) {
      window.open(lecture.videoUrl, '_blank', 'noopener');
      return;
    }

    this.api.lectureVideo(lecture.id).subscribe({
      next: blob => this.openBlob(blob),
      error: () => this.message.set('Could not open lecture video.')
    });
  }

  downloadLecture(lecture: Lecture): void {
    if (lecture.videoUrl.startsWith('http') && !lecture.videoUrl.includes('.local')) {
      window.open(lecture.videoUrl, '_blank', 'noopener');
      return;
    }

    this.api.lectureVideo(lecture.id).subscribe({
      next: blob => this.downloadBlob(blob, `${lecture.title}.mp4`),
      error: () => this.message.set('Could not download lecture video.')
    });
  }

  previewSubmission(submission: Submission): void {
    this.api.submissionFile(submission.id).subscribe({
      next: blob => this.openBlob(blob),
      error: () => this.message.set('Could not open submitted assignment.')
    });
  }

  previewSubmissionById(row: TeacherGradebookRow): void {
    this.api.submissionFile(row.id).subscribe({
      next: blob => this.openBlob(blob),
      error: () => this.message.set('Could not open submitted assignment.')
    });
  }

  downloadSubmission(submission: Submission): void {
    this.api.submissionFile(submission.id).subscribe({
      next: blob => this.downloadBlob(blob, submission.fileName),
      error: () => this.message.set('Could not download submitted assignment.')
    });
  }

  downloadSubmissionById(row: TeacherGradebookRow): void {
    this.api.submissionFile(row.id).subscribe({
      next: blob => this.downloadBlob(blob, row.fileName),
      error: () => this.message.set('Could not download submitted assignment.')
    });
  }

  private openBlob(blob: Blob): void {
    window.open(URL.createObjectURL(blob), '_blank', 'noopener');
  }

  private downloadBlob(blob: Blob, fileName: string): void {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(link.href);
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

interface TeacherReportPreview {
  type: string;
  title: string;
  description: string;
  count: number;
  pdfType: string;
}

interface TeacherSearchResult {
  id: string;
  category: string;
  title: string;
  description: string;
  status: string;
  date: string;
  related?: string;
  source: unknown;
}
