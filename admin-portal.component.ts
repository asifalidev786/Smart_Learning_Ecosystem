import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AcademicCalendarEvent, Announcement, CourseSummary, DateSheet, FeeVoucher, PolicyDocument, SecurityNotice, SupportTicket, UniversityNotice, UserProfile, UserRole } from '../../core/models';
import { ProfileAvatarService } from '../../core/profile-avatar.service';

type AdminWorkflow = 'users' | 'courses' | 'communications' | 'university';

@Component({
  selector: 'sle-admin-portal',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="page-title">
      <div>
        <span class="eyebrow">Admin portal</span>
        <h1>Full system management</h1>
        <p>Control users, roles, courses, reports, settings, integrations, and governance workflows.</p>
      </div>
      <button class="app-button secondary" type="button" (click)="refresh()">Refresh</button>
    </div>
    <small class="eyebrow">{{ refreshing() ? 'Refreshing...' : 'Last updated: ' + lastUpdated }}</small>
    @if (message()) {
      <p class="action-message">{{ message() }}</p>
    }

    <section class="metric-grid">
      <article class="metric-card"><span>Active users</span><strong>{{ users().length }}</strong><small>{{ teacherCount() }} teachers, {{ studentCount() }} students</small></article>
      <article class="metric-card"><span>Courses</span><strong>{{ courses().length }}</strong><small>SQL Server catalog</small></article>
      <article class="metric-card"><span>Settings</span><strong>{{ settingKeys().length }}</strong><small>Tenant controls</small></article>
      <article class="metric-card"><span>System health</span><strong>{{ systemHealth() }}</strong><small>{{ healthDetail() }}</small></article>
    </section>

    <section class="panel" style="margin-top: 16px;">
      <div class="panel-header">
        <div>
          <h2>Admin workflow</h2>
          <small>Choose one management area at a time, similar to the teacher portal.</small>
        </div>
      </div>
      <div class="workflow-tabs">
        <button class="app-button" type="button" [class.secondary]="adminWorkflow !== 'users'" (click)="adminWorkflow = 'users'">Users</button>
        <button class="app-button" type="button" [class.secondary]="adminWorkflow !== 'courses'" (click)="adminWorkflow = 'courses'">Courses</button>
        <button class="app-button" type="button" [class.secondary]="adminWorkflow !== 'communications'" (click)="adminWorkflow = 'communications'">Announcements</button>
        <button class="app-button" type="button" [class.secondary]="adminWorkflow !== 'university'" (click)="adminWorkflow = 'university'">University services</button>
      </div>
      <form class="upload-form" style="margin-top:12px;">
        <label>Search this admin module
          <input name="adminModuleSearch" [(ngModel)]="moduleSearch" placeholder="Search users, courses, settings, tickets, notices, fees, calendar">
        </label>
      </form>
      @if (moduleSearch.trim()) {
        <div class="search-top-panel">
          <div class="panel-header">
            <div>
              <h3>{{ adminSearchResults().length }} matching result(s)</h3>
              <small>Results stay in {{ adminWorkflow }} and open management previews with admin actions.</small>
            </div>
            <div class="split-actions">
              <button class="app-button secondary" type="button" (click)="refresh()">Refresh results</button>
              <button class="app-button secondary" type="button" (click)="moduleSearch = ''">Clear search</button>
            </div>
          </div>
          <div class="click-grid">
            @for (result of adminSearchResults(); track result.id) {
              <button class="click-card" type="button" (click)="openAdminSearchResult(result)">
                <span class="result-type">{{ result.category }} - {{ result.status }}</span>
                <strong [innerHTML]="highlightSearch(result.title)"></strong>
                <small [innerHTML]="highlightSearch(result.description)"></small>
                <small>{{ result.date }}{{ result.related ? ' - ' + result.related : '' }}</small>
              </button>
            } @empty {
              <div class="empty-state"><strong>No matching records</strong><small>Try another user, course, ticket, notice, fee, or setting keyword.</small></div>
            }
          </div>
        </div>
      }
    </section>

    <section class="content-grid">
      <article class="panel" [style.display]="adminWorkflow === 'users' ? '' : 'none'">
        <h2>Manual user creation</h2>
        <form class="upload-form" (ngSubmit)="createUser()">
          <label>Role
            <select name="newRole" [(ngModel)]="newRole">
              <option value="Admin">Admin</option>
              <option value="Teacher">Teacher</option>
              <option value="Student">Student</option>
            </select>
          </label>
          <label>Unique ID <input name="newInstitutionalId" [(ngModel)]="newInstitutionalId"></label>
          <label>Full name <input name="newFullName" [(ngModel)]="newFullName" required></label>
          <label>Email <input name="newEmail" type="email" [(ngModel)]="newEmail" required></label>
          <label>Password <input name="newPassword" type="password" [(ngModel)]="newPassword" required></label>
          <label>Department <input name="newDepartment" [(ngModel)]="newDepartment" required></label>
          <label>Contact <input name="newContact" [(ngModel)]="newContact"></label>
          <label>Address <textarea name="newAddress" rows="3" [(ngModel)]="newAddress"></textarea></label>
          <button class="app-button" type="submit">Save user</button>
        </form>
      </article>

      <article class="panel" [style.display]="adminWorkflow === 'communications' ? '' : 'none'">
        <h2>Global announcement</h2>
        <form class="upload-form" (ngSubmit)="createAnnouncement()">
          <label>Audience
            <select name="announcementAudience" [(ngModel)]="announcementAudience">
              <option value="All">All</option>
              <option value="TeachersAndStudents">Teachers and students</option>
              <option value="Teacher">Teachers only</option>
              <option value="Student">Students only</option>
              <option value="Admin">Admins only</option>
            </select>
          </label>
          <label>Title <input name="announcementTitle" [(ngModel)]="announcementTitle" required></label>
          <label>Message <textarea name="announcementBody" rows="4" [(ngModel)]="announcementBody" required></textarea></label>
          <button class="app-button" type="submit">Publish announcement</button>
        </form>
      </article>

      <article class="panel" [style.display]="adminWorkflow === 'communications' ? '' : 'none'">
        <h2>Notification broadcast</h2>
        <form class="upload-form" (ngSubmit)="sendNotification()">
          <label>Type
            <select name="notificationType" [(ngModel)]="notificationType">
              <option>SystemAnnouncement</option><option>CourseUpdate</option><option>QuizAssigned</option><option>ResultPublished</option><option>AttendanceWarning</option><option>PaymentUpdate</option><option>JobPortal</option>
            </select>
          </label>
          <label>Audience
            <select name="notificationAudience" [(ngModel)]="notificationAudience">
              <option value="All">All</option><option value="Student">Students</option><option value="Teacher">Teachers</option><option value="Admin">Admins</option>
            </select>
          </label>
          <label>Course
            <select name="notificationCourseId" [(ngModel)]="notificationCourseId">
              <option value="">Any course</option>
              @for (course of filteredCourses(); track course.id) {
                <option [value]="course.id">{{ course.code }} - {{ course.title }}</option>
              }
            </select>
          </label>
          <label>Individual user
            <select name="notificationUserId" [(ngModel)]="notificationUserId">
              <option value="">No individual target</option>
              @for (user of filteredUsers(); track user.id) {
                <option [value]="user.id">{{ user.institutionalId }} - {{ user.fullName }}</option>
              }
            </select>
          </label>
          <label>Schedule <input type="datetime-local" name="notificationScheduledAt" [(ngModel)]="notificationScheduledAt"></label>
          <label>Title <input name="notificationTitle" [(ngModel)]="notificationTitle"></label>
          <label>Message <textarea rows="3" name="notificationBody" [(ngModel)]="notificationBody"></textarea></label>
          <button class="app-button" type="submit">Send notification</button>
        </form>
      </article>

      <article class="panel" [style.display]="adminWorkflow === 'courses' ? '' : 'none'">
        <h2>Course implementation</h2>
        <form class="upload-form" (ngSubmit)="createCourse()">
          <label>Course code <input name="courseCode" [(ngModel)]="courseCode"></label>
          <label>Course title <input name="courseTitle" [(ngModel)]="courseTitle"></label>
          <label>Department <input name="courseDepartment" [(ngModel)]="courseDepartment"></label>
          <label>Teacher
            <select name="courseTeacherId" [(ngModel)]="courseTeacherId">
              @for (teacher of teacherUsers(); track teacher.id) {
                <option [value]="teacher.id">{{ teacher.institutionalId }} - {{ teacher.fullName }}</option>
              }
            </select>
          </label>
          <button class="app-button" type="submit">Create course</button>
        </form>
        <details class="collapsible-form">
          <summary>Teacher and student relationships</summary>
          <form class="upload-form" (ngSubmit)="assignTeacherToCourse()">
            <label>Course
              <select name="relationCourseId" [(ngModel)]="relationCourseId">
                @for (course of filteredCourses(); track course.id) {
                  <option [value]="course.id">{{ course.code }} - {{ course.title }}</option>
                }
              </select>
            </label>
            <label>Assign teacher
              <select name="relationTeacherId" [(ngModel)]="relationTeacherId">
                @for (teacher of teacherUsers(); track teacher.id) {
                  <option [value]="teacher.id">{{ teacher.fullName }}</option>
                }
              </select>
            </label>
            <button class="app-button secondary" type="submit">Assign teacher</button>
          </form>
          <form class="upload-form" (ngSubmit)="enrollStudentInCourse()" style="margin-top:12px;">
            <label>Enroll student
              <select name="relationStudentId" [(ngModel)]="relationStudentId">
                @for (student of studentUsers(); track student.id) {
                  <option [value]="student.id">{{ student.institutionalId }} - {{ student.fullName }}</option>
                }
              </select>
            </label>
            <button class="app-button secondary" type="submit">Link student to course</button>
          </form>
        </details>
      </article>
    </section>

    <section class="content-grid">
      <article class="panel" [style.display]="adminWorkflow === 'university' ? '' : 'none'">
        <h2>Notice board and handbook</h2>
        <form class="upload-form" (ngSubmit)="createNotice()">
          <label>Category
            <select name="noticeCategory" [(ngModel)]="noticeCategory">
              <option>Exams</option><option>Fees</option><option>Results</option><option>Scholarships</option><option>General</option><option>Technical</option>
            </select>
          </label>
          <label>Title <input name="noticeTitle" [(ngModel)]="noticeTitle"></label>
          <label>Notice <textarea name="noticeBody" rows="3" [(ngModel)]="noticeBody"></textarea></label>
          <button class="app-button" type="submit">Publish notice</button>
        </form>
        <details class="collapsible-form">
          <summary>Add handbook policy</summary>
          <form class="upload-form" (ngSubmit)="createPolicy()">
            <label>Policy title <input name="policyTitle" [(ngModel)]="policyTitle"></label>
            <label>Policy text <textarea name="policyBody" rows="3" [(ngModel)]="policyBody"></textarea></label>
            <button class="app-button secondary" type="submit">Add handbook policy</button>
          </form>
        </details>
      </article>

      <article class="panel" [style.display]="adminWorkflow === 'university' ? '' : 'none'">
        <h2>Date sheet, fees, calendar</h2>
        <form class="upload-form" (ngSubmit)="createDateSheet()">
          <label>Course
            <select name="dateCourseId" [(ngModel)]="dateCourseId">
              @for (course of filteredCourses(); track course.id) {
                <option [value]="course.id">{{ course.code }}</option>
              }
            </select>
          </label>
          <label>Exam type <input name="examType" [(ngModel)]="examType"></label>
          <label>Exam date <input type="date" name="examDate" [(ngModel)]="examDate"></label>
          <button class="app-button" type="submit">Add date sheet</button>
        </form>
        <details class="collapsible-form">
          <summary>Fees and calendar</summary>
          <form class="upload-form" (ngSubmit)="createFeeVoucher()">
            <label>Student
              <select name="feeStudentId" [(ngModel)]="feeStudentId">
                @for (user of studentUsers(); track user.id) {
                  <option [value]="user.id">{{ user.institutionalId }} - {{ user.fullName }}</option>
                }
              </select>
            </label>
            <label>Amount <input type="number" name="feeAmount" [(ngModel)]="feeAmount"></label>
            <button class="app-button secondary" type="submit">Create fee voucher</button>
          </form>
          <form class="upload-form" (ngSubmit)="createCalendarEvent()" style="margin-top:12px;">
            <label>Calendar event <input name="calendarTitle" [(ngModel)]="calendarTitle"></label>
            <label>Date <input type="date" name="calendarDate" [(ngModel)]="calendarDate"></label>
            <button class="app-button secondary" type="submit">Add calendar event</button>
          </form>
        </details>
      </article>

      <article class="panel" [style.display]="adminWorkflow === 'university' ? '' : 'none'">
        <h2>Support and security</h2>
        <form class="upload-form" (ngSubmit)="createSecurityNotice()">
          <label>Security title <input name="securityTitle" [(ngModel)]="securityTitle"></label>
          <label>Security message <textarea name="securityBody" rows="3" [(ngModel)]="securityBody"></textarea></label>
          <button class="app-button" type="submit">Publish security notice</button>
        </form>
        <ul class="item-list">
          @for (ticket of filteredTickets(); track ticket.id) {
            <li class="item-row">
              <strong>{{ ticket.subject }}</strong>
              <small>{{ ticket.status }} - {{ ticket.description }}</small>
              <button class="app-button secondary" type="button" (click)="openAdminPreview('ticket', ticket.subject, ticket.description, [
                ['Category', ticket.category],
                ['Status', ticket.status],
                ['Created', ticket.createdAt],
                ['Response', ticket.response || 'No response yet']
              ], ticket)">Preview</button>
              <button class="app-button secondary" type="button" (click)="closeTicket(ticket)">Close</button>
            </li>
          } @empty {
            <li class="empty-state"><strong>No support tickets</strong><small>Student and teacher requests will appear here.</small></li>
          }
        </ul>
      </article>

      <article class="panel" [style.display]="adminWorkflow === 'users' ? '' : 'none'">
        <h2>Account status</h2>
        <ul class="item-list">
          @for (user of filteredUsers(); track user.id) {
            <li class="item-row">
              <div class="profile-card">
                @if (avatar.avatarFor(user)) {
                  <img class="avatar" [src]="avatar.avatarFor(user)" alt="Profile picture">
                } @else {
                  <span class="avatar">{{ initials(user.fullName) }}</span>
                }
                <div>
                  <strong>{{ user.fullName }}</strong>
                  <small>{{ user.role }} - {{ user.institutionalId }}</small>
                </div>
              </div>
              <small>{{ user.role }} - {{ user.email }}</small>
              <button class="app-button secondary" type="button" (click)="openAdminPreview('user', user.fullName, user.email, [
                ['Role', user.role],
                ['Unique ID', user.institutionalId],
                ['Department', user.department],
                ['Status', user.isActive ? 'Active' : 'Blocked']
              ], user)">View</button>
              <button class="app-button secondary" type="button" (click)="openUserWindow(user)">Edit</button>
              <button class="app-button secondary" type="button" (click)="openDeleteUserWindow(user)">Delete</button>
              @if (user.isActive) {
                <button class="app-button secondary" type="button" (click)="setAccountStatus(user, false)">Block</button>
              } @else {
                <button class="app-button secondary" type="button" (click)="setAccountStatus(user, true)">Unblock</button>
              }
            </li>
          } @empty {
            <li class="empty-state"><strong>No users found</strong><small>Create an admin, teacher, or student account to begin.</small></li>
          }
        </ul>
      </article>
    </section>

    <section class="content-grid">
      <article class="panel" [style.display]="adminWorkflow === 'courses' ? '' : 'none'">
        <h2>Course management</h2>
        <h3>Courses</h3>
        <ul class="item-list">
          @for (course of filteredCourses(); track course.id) {
            <li class="item-row">
              <strong>{{ course.code }} - {{ course.title }}</strong>
              <small>{{ course.department }} - {{ course.enrolledStudents }} learners - {{ course.completionRate }}%</small>
              <button class="app-button secondary" type="button" (click)="openAdminPreview('course', course.code + ' - ' + course.title, course.department, [
                ['Learners', course.enrolledStudents],
                ['Completion', course.completionRate + '%'],
                ['Course ID', course.id],
                ['Status', 'Active']
              ], course)">View</button>
              <button class="app-button secondary" type="button" (click)="openCourseWindow(course)">Edit</button>
              <button class="app-button secondary" type="button" (click)="openDeleteCourseWindow(course)">Delete</button>
            </li>
          } @empty {
            <li class="empty-state"><strong>No courses found</strong><small>Create a course and assign a teacher.</small></li>
          }
        </ul>
      </article>

      <article class="panel" [style.display]="adminWorkflow === 'communications' ? '' : 'none'">
        <h2>Announcements and settings</h2>
        <ul class="item-list">
          @for (announcement of filteredAnnouncements(); track announcement.id) {
            <li class="item-row">
              <strong>{{ announcement.title }}</strong>
              <small>{{ announcement.audience }} - {{ announcement.body }}</small>
              <button class="app-button secondary" type="button" (click)="openAdminPreview('announcement', announcement.title, announcement.body, [
                ['Audience', announcement.audience],
                ['Published', announcement.publishedAt],
                ['Created by', announcement.createdByUserId],
                ['Status', 'Published']
              ], announcement)">Preview</button>
            </li>
          } @empty {
            <li class="empty-state"><strong>No announcements</strong><small>Published announcements will appear here.</small></li>
          }
        </ul>
        <ul class="item-list">
          @for (key of settingKeys(); track key) {
            <li class="item-row">
              <strong>{{ key }}</strong>
              <small>{{ settings()[key] }}</small>
              <button class="app-button secondary" type="button" (click)="openAdminPreview('setting', key, settings()[key], [
                ['Setting group', key],
                ['Value', settings()[key]],
                ['Access', 'Admin only'],
                ['Status', 'Configured']
              ])">Open</button>
            </li>
          } @empty {
            <li class="empty-state"><strong>No settings loaded</strong><small>Tenant settings appear after the API responds.</small></li>
          }
        </ul>
      </article>
    </section>

    @if (adminWorkflow === 'university') {
      <section class="content-grid">
        <article class="panel">
          <h2>University board records</h2>
          <div class="click-grid">
            @for (notice of filteredNotices(); track notice.id) {
              <button class="click-card" type="button" (click)="openAdminPreview('notice', notice.title, notice.body, [
                ['Category', notice.category],
                ['Audience', notice.audience],
                ['Pinned', notice.isPinned ? 'Yes' : 'No'],
                ['Published', notice.publishedAt]
              ], notice)">
                <span class="result-type">{{ notice.category }}</span>
                <strong>{{ notice.title }}</strong>
                <small>{{ notice.body }}</small>
              </button>
            }
            @for (sheet of filteredDateSheets(); track sheet.id) {
              <button class="click-card" type="button" (click)="openAdminPreview('date-sheet', sheet.examType, sheet.instructions, [
                ['Course', courseLabel(sheet.courseId)],
                ['Exam date', sheet.examDate],
                ['Start time', sheet.startTime],
                ['Mode', sheet.venueOrMode]
              ], sheet)">
                <span class="result-type">Date sheet</span>
                <strong>{{ sheet.examType }}</strong>
                <small>{{ courseLabel(sheet.courseId) }} - {{ sheet.examDate }}</small>
              </button>
            }
            @for (voucher of filteredVouchers(); track voucher.id) {
              <button class="click-card" type="button" (click)="openAdminPreview('fee', voucher.voucherNumber, 'Fee voucher and dues record.', [
                ['Student', studentLabel(voucher.studentId)],
                ['Semester', voucher.semester],
                ['Amount', voucher.amount],
                ['Status', voucher.status]
              ], voucher)">
                <span class="result-type">Fees</span>
                <strong>{{ voucher.voucherNumber }}</strong>
                <small>{{ studentLabel(voucher.studentId) }} - {{ voucher.status }}</small>
              </button>
            }
            @for (event of filteredEvents(); track event.id) {
              <button class="click-card" type="button" (click)="openAdminPreview('calendar', event.title, event.description, [
                ['Category', event.category],
                ['Starts', event.startsAt],
                ['Ends', event.endsAt || 'Not set'],
                ['Status', 'Scheduled']
              ], event)">
                <span class="result-type">Calendar</span>
                <strong>{{ event.title }}</strong>
                <small>{{ event.category }} - {{ event.startsAt }}</small>
              </button>
            }
          </div>
        </article>
      </section>
    }

    @if (adminPreview) {
      <div class="modal-backdrop">
        <section class="modal-window" role="dialog" aria-modal="true">
          <header>
            <div>
              <h2>{{ adminPreview.title }}</h2>
              <p>{{ adminPreview.description }}</p>
            </div>
            <button class="app-button ghost" type="button" (click)="adminPreview = null">Close</button>
          </header>
          <div class="detail-grid">
            @for (field of adminPreview.fields; track field[0]) {
              <span><strong>{{ field[0] }}</strong>{{ field[1] }}</span>
            }
          </div>
          <div class="modal-actions">
            <button class="app-button secondary" type="button" (click)="refresh()">Refresh</button>
            @if (adminPreview.kind === 'user') {
              <button class="app-button secondary" type="button" (click)="openUserWindow(adminPreview.source)">Edit</button>
            }
            @if (adminPreview.kind === 'course') {
              <button class="app-button secondary" type="button" (click)="openCourseWindow(adminPreview.source)">Edit course</button>
            }
            @if (adminPreview.kind === 'ticket') {
              <button class="app-button secondary" type="button" (click)="closeTicket(adminPreview.source); adminPreview = null">Close ticket</button>
            }
            <button class="app-button" type="button" (click)="adminPreview = null">Back</button>
          </div>
        </section>
      </div>
    }

    @if (dmlWindow() === 'user') {
      <div class="modal-backdrop">
        <section class="modal-window" role="dialog" aria-modal="true">
          <header>
            <div>
              <h2>User management</h2>
              <p>Edit the selected account and save changes to SQL Server.</p>
            </div>
            <button class="app-button ghost" type="button" (click)="closeDmlWindow()">Close</button>
          </header>
          <form class="upload-form" (ngSubmit)="saveUserWindow()">
            <label>Unique ID <input name="editUserInstitutionalId" [(ngModel)]="editUserInstitutionalId"></label>
            <label>Full name <input name="editUserFullName" [(ngModel)]="editUserFullName" required></label>
            <label>Email <input name="editUserEmail" type="email" [(ngModel)]="editUserEmail" required></label>
            <label>Role
              <select name="editUserRole" [(ngModel)]="editUserRole">
                <option value="Admin">Admin</option>
                <option value="Teacher">Teacher</option>
                <option value="Student">Student</option>
              </select>
            </label>
            <label>Department <input name="editUserDepartment" [(ngModel)]="editUserDepartment"></label>
            <label>Tenant <input name="editUserTenantId" [(ngModel)]="editUserTenantId"></label>
            <label>Contact <input name="editUserContact" [(ngModel)]="editUserContact"></label>
            <label>Address <textarea name="editUserAddress" rows="3" [(ngModel)]="editUserAddress"></textarea></label>
            <label>Account status
              <select name="editUserIsActive" [(ngModel)]="editUserIsActive">
                <option [ngValue]="true">Active</option>
                <option [ngValue]="false">Blocked</option>
              </select>
            </label>
            <div class="modal-actions">
              <button class="app-button secondary" type="button" (click)="closeDmlWindow()">Cancel</button>
              <button class="app-button" type="submit">Save user</button>
            </div>
          </form>
        </section>
      </div>
    }

    @if (dmlWindow() === 'course') {
      <div class="modal-backdrop">
        <section class="modal-window" role="dialog" aria-modal="true">
          <header>
            <div>
              <h2>Course management</h2>
              <p>Edit course implementation, teacher assignment, and catalog metadata.</p>
            </div>
            <button class="app-button ghost" type="button" (click)="closeDmlWindow()">Close</button>
          </header>
          <form class="upload-form" (ngSubmit)="saveCourseWindow()">
            <label>Course code <input name="editCourseCode" [(ngModel)]="editCourseCode" required></label>
            <label>Course title <input name="editCourseTitle" [(ngModel)]="editCourseTitle" required></label>
            <label>Department <input name="editCourseDepartment" [(ngModel)]="editCourseDepartment" required></label>
            <label>Teacher
              <select name="editCourseTeacherId" [(ngModel)]="editCourseTeacherId">
                @for (teacher of teacherUsers(); track teacher.id) {
                  <option [value]="teacher.id">{{ teacher.institutionalId }} - {{ teacher.fullName }}</option>
                }
              </select>
            </label>
            <label>Completion rate <input name="editCourseCompletionRate" type="number" min="0" max="100" [(ngModel)]="editCourseCompletionRate"></label>
            <label>Tenant <input name="editCourseTenantId" [(ngModel)]="editCourseTenantId"></label>
            <div class="modal-actions">
              <button class="app-button secondary" type="button" (click)="closeDmlWindow()">Cancel</button>
              <button class="app-button" type="submit">Save course</button>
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
export class AdminPortalComponent {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  readonly avatar = inject(ProfileAvatarService);
  readonly message = signal('');
  readonly users = signal<UserProfile[]>([]);
  readonly courses = signal<CourseSummary[]>([]);
  readonly settings = signal<Record<string, string>>({});
  readonly announcements = signal<Announcement[]>([]);
  readonly notices = signal<UniversityNotice[]>([]);
  readonly dateSheets = signal<DateSheet[]>([]);
  readonly policies = signal<PolicyDocument[]>([]);
  readonly vouchers = signal<FeeVoucher[]>([]);
  readonly events = signal<AcademicCalendarEvent[]>([]);
  readonly security = signal<SecurityNotice[]>([]);
  readonly tickets = signal<SupportTicket[]>([]);
  readonly dmlWindow = signal<'user' | 'course' | 'delete' | ''>('');
  readonly refreshing = signal(false);
  adminPreview: AdminPreview | null = null;
  adminWorkflow: AdminWorkflow = 'users';
  moduleSearch = '';
  lastUpdated = 'Not refreshed yet';
  newRole: UserRole = 'Student';
  newInstitutionalId = '';
  newFullName = 'New Student';
  newEmail = `new.user.${Date.now()}@sle.edu`;
  newPassword = 'P@ssw0rd!';
  newDepartment = 'Computer Science';
  newContact = '+92 300 0000000';
  newAddress = 'Campus residence';
  announcementAudience = 'TeachersAndStudents';
  announcementTitle = 'Academic notice';
  announcementBody = 'Please check your portal for uploaded notes, assignments, quizzes, and results.';
  notificationType = 'SystemAnnouncement';
  notificationAudience = 'All';
  notificationCourseId = '';
  notificationUserId = '';
  notificationScheduledAt = '';
  notificationTitle = 'Smart Learning Ecosystem update';
  notificationBody = 'A new LMS update is available in your portal.';
  noticeCategory = 'General';
  noticeTitle = 'University notice';
  noticeBody = 'A new university notice has been published.';
  policyTitle = 'Student handbook policy';
  policyBody = 'Students must follow official LMS academic and security policies.';
  dateCourseId = '';
  examType = 'Final Term';
  examDate = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
  feeStudentId = '';
  feeAmount = 25000;
  calendarTitle = 'Academic deadline';
  calendarDate = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
  securityTitle = 'Protect your LMS account';
  securityBody = 'Never share your LMS password or reset code with anyone.';
  courseCode = `SLE${Math.floor(Math.random() * 900 + 100)}`;
  courseTitle = 'New Smart Learning Course';
  courseDepartment = 'Computer Science';
  courseTeacherId = '';
  relationCourseId = '';
  relationTeacherId = '';
  relationStudentId = '';
  editUserId = '';
  editUserInstitutionalId = '';
  editUserFullName = '';
  editUserEmail = '';
  editUserRole: UserRole = 'Student';
  editUserDepartment = '';
  editUserTenantId = 'north-campus';
  editUserContact = '';
  editUserAddress = '';
  editUserIsActive = true;
  editCourseId = '';
  editCourseCode = '';
  editCourseTitle = '';
  editCourseDepartment = '';
  editCourseTeacherId = '';
  editCourseCompletionRate = 0;
  editCourseTenantId = 'north-campus';
  deleteKind: 'user' | 'course' | '' = '';
  deleteId = '';
  deleteMessage = '';
  private pendingSearchAction = false;

  constructor() {
    this.route.queryParamMap.subscribe(params => {
      const workflow = params.get('workflow');
      if (this.isAdminWorkflow(workflow)) {
        this.adminWorkflow = workflow;
        this.moduleSearch = params.get('notificationQuery') || params.get('searchQuery') || this.moduleSearch;
        this.pendingSearchAction = Boolean(params.get('searchAction') || params.get('notificationAction'));
        setTimeout(() => this.applyPendingSearchAction(), 250);
      }
    });
    this.load();
  }

  private isAdminWorkflow(value: string | null): value is AdminWorkflow {
    return value === 'users' || value === 'courses' || value === 'communications' || value === 'university';
  }

  refresh(): void {
    this.refreshing.set(true);
    this.load();
  }

  load(): void {
    this.refreshing.set(true);
    this.api.adminUsers().subscribe({ next: value => this.users.set(value), error: () => this.message.set('Could not load users.') });
    this.api.adminCourses().subscribe({ next: value => this.courses.set(value), error: () => this.message.set('Could not load courses.') });
    this.api.adminSettings().subscribe({ next: value => this.settings.set(value), error: () => this.message.set('Could not load settings.') });
    this.api.adminAnnouncements().subscribe({ next: value => this.announcements.set(value), error: () => this.message.set('Could not load announcements.') });
    this.api.notices().subscribe({ next: value => this.notices.set(value) });
    this.api.dateSheets().subscribe({ next: value => this.dateSheets.set(value) });
    this.api.policies().subscribe({ next: value => this.policies.set(value) });
    this.api.feeVouchers().subscribe({ next: value => this.vouchers.set(value) });
    this.api.calendarEvents().subscribe({ next: value => this.events.set(value) });
    this.api.securityNotices().subscribe({ next: value => this.security.set(value) });
    this.api.supportTickets().subscribe({ next: value => { this.tickets.set(value); this.lastUpdated = new Date().toLocaleTimeString(); this.refreshing.set(false); this.applyPendingSearchAction(); }, error: () => this.refreshing.set(false) });
  }

  private applyPendingSearchAction(): void {
    if (!this.pendingSearchAction) {
      return;
    }

    const result = this.adminSearchResults()[0];
    if (result) {
      this.openAdminSearchResult(result);
      this.pendingSearchAction = false;
    }
  }

  settingKeys(): string[] {
    return Object.keys(this.settings());
  }

  teacherCount(): number {
    return this.users().filter(user => user.role === 'Teacher').length;
  }

  studentCount(): number {
    return this.users().filter(user => user.role === 'Student').length;
  }

  systemHealth(): string {
    return this.users().length || this.courses().length ? 'Online' : 'Checking';
  }

  healthDetail(): string {
    return this.message().startsWith('Could not') ? 'Review API/database connection' : 'API and database connected';
  }

  studentUsers(): UserProfile[] {
    return this.users().filter(user => user.role === 'Student');
  }

  teacherUsers(): UserProfile[] {
    return this.users().filter(user => user.role === 'Teacher');
  }

  filteredUsers(): UserProfile[] {
    return this.filterBySearch(this.users(), user => `${user.fullName} ${user.email} ${user.role} ${user.institutionalId} ${user.department} ${user.isActive ? 'Active' : 'Blocked'}`);
  }

  filteredCourses(): CourseSummary[] {
    return this.filterBySearch(this.courses(), course => `${course.code} ${course.title} ${course.department} ${course.enrolledStudents} ${course.completionRate}`);
  }

  filteredTickets(): SupportTicket[] {
    return this.filterBySearch(this.tickets(), ticket => `${ticket.category} ${ticket.subject} ${ticket.description} ${ticket.status}`);
  }

  filteredAnnouncements(): Announcement[] {
    return this.filterBySearch(this.announcements(), item => `${item.title} ${item.body} ${item.audience}`);
  }

  filteredNotices(): UniversityNotice[] {
    return this.filterBySearch(this.notices(), item => `${item.category} ${item.title} ${item.body} ${item.audience}`);
  }

  filteredDateSheets(): DateSheet[] {
    return this.filterBySearch(this.dateSheets(), item => `${item.examType} ${item.examDate} ${item.startTime} ${item.venueOrMode} ${this.courseLabel(item.courseId)}`);
  }

  filteredVouchers(): FeeVoucher[] {
    return this.filterBySearch(this.vouchers(), item => `${item.voucherNumber} ${item.semester} ${item.status} ${item.amount} ${this.studentLabel(item.studentId)}`);
  }

  filteredEvents(): AcademicCalendarEvent[] {
    return this.filterBySearch(this.events(), item => `${item.title} ${item.category} ${item.description} ${item.startsAt}`);
  }

  courseLabel(courseId: string): string {
    const course = this.courses().find(item => item.id === courseId);
    return course ? `${course.code} - ${course.title}` : courseId;
  }

  studentLabel(studentId: string): string {
    const student = this.studentUsers().find(item => item.id === studentId);
    return student ? `${student.institutionalId} - ${student.fullName}` : studentId;
  }

  initials(name: string): string {
    return name.split(' ').map(part => part[0]).join('').slice(0, 2).toUpperCase();
  }

  openAdminPreview(kind: string, title: string, description: string, fields: Array<[string, string | number]>, source?: any): void {
    this.adminPreview = { kind, title, description, fields, source };
  }

  adminSearchResults(): AdminSearchResult[] {
    const query = this.moduleSearch.trim().toLowerCase();
    if (!query) {
      return [];
    }

    const results: AdminSearchResult[] = [];
    if (this.adminWorkflow === 'users') {
      this.filterMatches(this.users(), user => `${user.fullName} ${user.email} ${user.role} ${user.institutionalId} ${user.department}`, query)
        .forEach(user => results.push({ id: `user-${user.id}`, category: 'User', title: user.fullName, description: `${user.institutionalId} - ${user.email}`, status: user.isActive ? 'Active' : 'Blocked', date: user.role, related: user.department, source: user }));
    }
    if (this.adminWorkflow === 'courses') {
      this.filterMatches(this.courses(), course => `${course.code} ${course.title} ${course.department}`, query)
        .forEach(course => results.push({ id: `course-${course.id}`, category: 'Course', title: `${course.code} - ${course.title}`, description: course.department, status: `${course.enrolledStudents} learners`, date: `${course.completionRate}% complete`, related: 'Course catalog', source: course }));
    }
    if (this.adminWorkflow === 'communications') {
      this.filterMatches(this.announcements(), item => `${item.title} ${item.body} ${item.audience}`, query)
        .forEach(item => results.push({ id: `announcement-${item.id}`, category: 'Announcement', title: item.title, description: item.body, status: 'Published', date: item.publishedAt, related: item.audience, source: item }));
    }
    if (this.adminWorkflow === 'university') {
      this.filterMatches(this.tickets(), item => `${item.category} ${item.subject} ${item.description} ${item.status}`, query)
        .forEach(item => results.push({ id: `ticket-${item.id}`, category: 'Ticket', title: item.subject, description: item.description, status: item.status, date: item.createdAt, related: item.category, source: item }));
      this.filterMatches(this.notices(), item => `${item.category} ${item.title} ${item.body}`, query)
        .forEach(item => results.push({ id: `notice-${item.id}`, category: 'Notice', title: item.title, description: item.body, status: item.isPinned ? 'Pinned' : 'Published', date: item.publishedAt, related: item.category, source: item }));
      this.filterMatches(this.vouchers(), item => `${item.voucherNumber} ${item.semester} ${item.status} ${item.amount}`, query)
        .forEach(item => results.push({ id: `fee-${item.id}`, category: 'Fee', title: item.voucherNumber, description: this.studentLabel(item.studentId), status: item.status, date: item.dueDate, related: String(item.amount), source: item }));
      this.filterMatches(this.events(), item => `${item.title} ${item.category} ${item.description}`, query)
        .forEach(item => results.push({ id: `calendar-${item.id}`, category: 'Calendar', title: item.title, description: item.description, status: 'Scheduled', date: item.startsAt, related: item.category, source: item }));
    }
    return Array.from(new Map(results.map(item => [item.id, item])).values()).slice(0, 12);
  }

  openAdminSearchResult(result: AdminSearchResult): void {
    if (result.category === 'User') {
      const user = result.source as UserProfile;
      this.openAdminPreview('user', user.fullName, user.email, [
        ['ID', user.institutionalId], ['Role', user.role], ['Department', user.department], ['Status', user.isActive ? 'Active' : 'Blocked']
      ], user);
      return;
    }
    if (result.category === 'Course') {
      const course = result.source as CourseSummary;
      this.openAdminPreview('course', `${course.code} - ${course.title}`, course.department, [
        ['Students', course.enrolledStudents], ['Completion', `${course.completionRate}%`], ['Action', 'Edit/delete/manage relationships'], ['Status', 'Active']
      ], course);
      return;
    }
    this.openAdminPreview(result.category.toLowerCase(), result.title, result.description, [
      ['Status', result.status], ['Date', result.date], ['Related', result.related || 'Admin module'], ['Action', 'Preview/edit/manage']
    ], result.source);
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

  createUser(): void {
    const institutionalId = this.newInstitutionalId || `${this.newRole.substring(0, 3).toUpperCase()}-${Date.now()}`;
    this.message.set('Creating user...');
    this.api.createUser(this.newFullName, this.newEmail, this.newPassword, this.newRole, this.newDepartment, 'north-campus', institutionalId, this.newContact, this.newAddress).subscribe({
      next: user => {
        this.message.set(`Created ${user.fullName} (${user.institutionalId}).`);
        this.newEmail = `new.user.${Date.now()}@sle.edu`;
        this.newInstitutionalId = '';
        this.load();
      },
      error: () => this.message.set('User creation failed. Please confirm the API is running.')
    });
  }

  createAnnouncement(): void {
    this.api.createAnnouncement(this.announcementTitle, this.announcementBody, this.announcementAudience).subscribe({
      next: announcement => {
        this.message.set(`Announcement published to ${announcement.audience}.`);
        this.load();
      },
      error: () => this.message.set('Announcement publishing failed.')
    });
  }

  sendNotification(): void {
    this.api.sendNotification(
      this.notificationType,
      this.notificationTitle,
      this.notificationBody,
      this.notificationAudience,
      this.notificationUserId,
      this.notificationCourseId,
      this.notificationScheduledAt ? new Date(this.notificationScheduledAt).toISOString() : '',
      '/dashboard'
    ).subscribe({
      next: () => this.message.set('Notification delivered to the selected audience.'),
      error: () => this.message.set('Notification delivery failed.')
    });
  }

  createCourse(): void {
    const teacherId = this.courseTeacherId || this.teacherUsers()[0]?.id;
    if (!teacherId) { this.message.set('Create or select a teacher first.'); return; }
    this.api.createCourse(this.courseCode, this.courseTitle, this.courseDepartment, teacherId).subscribe({
      next: course => {
        this.message.set(`Course ${course.code} created and assigned.`);
        this.relationCourseId = course.id;
        this.load();
      },
      error: () => this.message.set('Course creation failed.')
    });
  }

  assignTeacherToCourse(): void {
    const courseId = this.relationCourseId || this.courses()[0]?.id;
    const teacherId = this.relationTeacherId || this.teacherUsers()[0]?.id;
    if (!courseId || !teacherId) { this.message.set('Select a course and teacher.'); return; }
    this.api.assignTeacherToCourse(courseId, teacherId).subscribe({
      next: course => { this.message.set(`${course.code} teacher assignment updated.`); this.load(); },
      error: () => this.message.set('Teacher assignment failed.')
    });
  }

  enrollStudentInCourse(): void {
    const courseId = this.relationCourseId || this.courses()[0]?.id;
    const studentId = this.relationStudentId || this.studentUsers()[0]?.id;
    if (!courseId || !studentId) { this.message.set('Select a course and student.'); return; }
    this.api.enrollStudentInCourse(courseId, studentId).subscribe({
      next: () => { this.message.set('Student-course relationship saved.'); this.load(); },
      error: () => this.message.set('Student enrollment failed.')
    });
  }

  createNotice(): void {
    this.api.createNotice(this.noticeCategory, this.noticeTitle, this.noticeBody, 'All', true).subscribe({ next: () => { this.message.set('Notice published.'); this.load(); }, error: () => this.message.set('Notice failed.') });
  }

  createPolicy(): void {
    this.api.createPolicy('Student Handbook', this.policyTitle, this.policyBody).subscribe({ next: () => { this.message.set('Policy saved.'); this.load(); }, error: () => this.message.set('Policy failed.') });
  }

  createDateSheet(): void {
    const courseId = this.dateCourseId || this.courses()[0]?.id;
    if (!courseId) { this.message.set('Create a course first.'); return; }
    this.api.createDateSheet(courseId, this.examType, new Date(this.examDate).toISOString(), '09:00 AM', 'Online', 'Follow official exam instructions.').subscribe({ next: () => { this.message.set('Date sheet added.'); this.load(); }, error: () => this.message.set('Date sheet failed.') });
  }

  createFeeVoucher(): void {
    const studentId = this.feeStudentId || this.studentUsers()[0]?.id;
    if (!studentId) { this.message.set('Create a student first.'); return; }
    this.api.createFeeVoucher(studentId, 'Current Semester', this.feeAmount, new Date(Date.now() + 10 * 86400000).toISOString(), 'Unpaid').subscribe({ next: () => { this.message.set('Fee voucher created.'); this.load(); }, error: () => this.message.set('Fee voucher failed.') });
  }

  createCalendarEvent(): void {
    this.api.createCalendarEvent(this.calendarTitle, 'Academic', new Date(this.calendarDate).toISOString(), null, 'Academic calendar event.').subscribe({ next: () => { this.message.set('Calendar event added.'); this.load(); }, error: () => this.message.set('Calendar event failed.') });
  }

  createSecurityNotice(): void {
    this.api.createSecurityNotice(this.securityTitle, this.securityBody, 'Important').subscribe({ next: () => { this.message.set('Security notice published.'); this.load(); }, error: () => this.message.set('Security notice failed.') });
  }

  closeTicket(ticket: SupportTicket): void {
    this.api.respondTicket(ticket.id, 'Closed', 'Resolved by administration.').subscribe({ next: () => { this.message.set('Ticket closed.'); this.load(); }, error: () => this.message.set('Ticket update failed.') });
  }

  setAccountStatus(user: UserProfile, isActive: boolean): void {
    this.api.updateAccountStatus(user.id, isActive, isActive ? 'Account restored' : 'Blocked for administrative review').subscribe({ next: () => { this.message.set(`${user.fullName} account updated.`); this.load(); }, error: () => this.message.set('Account status update failed.') });
  }

  openUserWindow(user: UserProfile): void {
    this.editUserId = user.id;
    this.editUserInstitutionalId = user.institutionalId;
    this.editUserFullName = user.fullName;
    this.editUserEmail = user.email;
    this.editUserRole = user.role;
    this.editUserDepartment = user.department;
    this.editUserTenantId = user.tenantId;
    this.editUserContact = '';
    this.editUserAddress = '';
    this.editUserIsActive = user.isActive;
    this.dmlWindow.set('user');
  }

  saveUserWindow(): void {
    this.api.updateUser(this.editUserId, {
      institutionalId: this.editUserInstitutionalId,
      fullName: this.editUserFullName,
      email: this.editUserEmail,
      role: this.editUserRole,
      department: this.editUserDepartment,
      tenantId: this.editUserTenantId,
      contactNumber: this.editUserContact,
      address: this.editUserAddress,
      isActive: this.editUserIsActive
    }).subscribe({
      next: updated => { this.message.set(`${updated.fullName} updated.`); this.load(); },
      error: () => this.message.set('User update failed.')
    });
    this.closeDmlWindow();
  }

  openDeleteUserWindow(user: UserProfile): void {
    this.deleteKind = 'user';
    this.deleteId = user.id;
    this.deleteMessage = `Delete ${user.fullName}? Related student records are removed where allowed. Teachers assigned to active courses must be reassigned first.`;
    this.dmlWindow.set('delete');
  }

  openCourseWindow(course: CourseSummary): void {
    this.editCourseId = course.id;
    this.editCourseCode = course.code;
    this.editCourseTitle = course.title;
    this.editCourseDepartment = course.department;
    this.editCourseTeacherId = this.relationTeacherId || this.teacherUsers()[0]?.id || '';
    this.editCourseCompletionRate = course.completionRate;
    this.editCourseTenantId = 'north-campus';
    this.dmlWindow.set('course');
  }

  saveCourseWindow(): void {
    if (!this.editCourseTeacherId) { this.message.set('Select a teacher before saving course.'); return; }
    this.api.updateCourse(this.editCourseId, this.editCourseCode, this.editCourseTitle, this.editCourseDepartment, this.editCourseTeacherId, this.editCourseCompletionRate, this.editCourseTenantId).subscribe({
      next: updated => { this.message.set(`${updated.code} updated.`); this.load(); },
      error: () => this.message.set('Course update failed.')
    });
    this.closeDmlWindow();
  }

  openDeleteCourseWindow(course: CourseSummary): void {
    this.deleteKind = 'course';
    this.deleteId = course.id;
    this.deleteMessage = `Delete course ${course.code}? This removes related content, enrollments, assessments, attendance, and files.`;
    this.dmlWindow.set('delete');
  }

  confirmDeleteWindow(): void {
    if (this.deleteKind === 'user') {
      this.api.deleteUser(this.deleteId).subscribe({
        next: () => { this.message.set('User deleted.'); this.load(); },
        error: () => this.message.set('User delete failed. Reassign teacher courses first if needed.')
      });
    }

    if (this.deleteKind === 'course') {
      this.api.deleteCourse(this.deleteId).subscribe({
        next: () => { this.message.set('Course deleted.'); this.load(); },
        error: () => this.message.set('Course delete failed.')
      });
    }

    this.closeDmlWindow();
  }

  closeDmlWindow(): void {
    this.dmlWindow.set('');
  }
}

interface AdminPreview {
  kind: string;
  title: string;
  description: string;
  fields: Array<[string, string | number]>;
  source?: any;
}

interface AdminSearchResult {
  id: string;
  category: string;
  title: string;
  description: string;
  status: string;
  date: string;
  related?: string;
  source: unknown;
}
