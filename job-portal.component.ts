import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { JobApplication, JobPost } from '../../core/models';

type JobWorkflow = 'jobs' | 'cv' | 'saved' | 'applications' | 'interviews';

@Component({
  selector: 'sle-job-portal',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="page-title">
      <div>
        <span class="eyebrow">Job portal</span>
        <h1>Career readiness and internship matching</h1>
        <p>Generate resumes, review recommended roles, and manage LinkedIn integration from the LMS.</p>
      </div>
      <div class="split-actions">
        <button class="app-button" type="button" (click)="loadJobs()">Refresh matches</button>
        <button class="app-button secondary" type="button" (click)="searchOnLinkedIn()" [disabled]="!linkedInSearchUrl">Search on LinkedIn</button>
        <button class="app-button secondary" type="button" (click)="jobWorkflow = 'cv'">Open CV builder</button>
      </div>
    </div>
    <small class="eyebrow">{{ refreshing() ? 'Refreshing...' : 'Last updated: ' + lastUpdated }}</small>

    @if (resumePreview()) {
      <p class="action-message">{{ resumePreview() }}</p>
    }

    <section class="panel" style="margin-bottom:16px;">
      <div class="panel-header">
        <div>
          <h2>Career workflow</h2>
          <small>Use click-based tabs to preview jobs, edit your CV, and track saved roles.</small>
        </div>
      </div>
      <div class="workflow-tabs">
        <button class="app-button" type="button" [class.secondary]="jobWorkflow !== 'jobs'" (click)="jobWorkflow = 'jobs'">Jobs</button>
        <button class="app-button" type="button" [class.secondary]="jobWorkflow !== 'cv'" (click)="jobWorkflow = 'cv'">CV builder</button>
        <button class="app-button" type="button" [class.secondary]="jobWorkflow !== 'saved'" (click)="jobWorkflow = 'saved'">Saved jobs</button>
        <button class="app-button" type="button" [class.secondary]="jobWorkflow !== 'applications'" (click)="jobWorkflow = 'applications'">Applications</button>
        <button class="app-button" type="button" [class.secondary]="jobWorkflow !== 'interviews'" (click)="jobWorkflow = 'interviews'">Interviews</button>
      </div>
      <form class="resume-form" style="margin-top:12px;">
        <label>Search career module
          <input name="jobModuleSearch" [(ngModel)]="moduleSearch" placeholder="Search jobs, companies, skills, applications, interviews, CV">
        </label>
        <div class="inline-fields">
          <label>Job title / keyword <input name="jobKeyword" [(ngModel)]="jobKeyword" placeholder="AI intern, Angular, data analyst"></label>
          <label>Location <input name="jobLocation" [(ngModel)]="jobLocation" placeholder="Lahore, Remote, London"></label>
          <label>Job type
            <select name="jobTypeFilter" [(ngModel)]="jobTypeFilter">
              <option value="">Any</option><option>Internship</option><option>Full-time</option><option>Part-time</option><option>Contract</option>
            </select>
          </label>
          <label>Experience
            <select name="experienceLevel" [(ngModel)]="experienceLevel">
              <option value="">Any</option><option>Internship</option><option>Entry level</option><option>Associate</option><option>Mid-Senior level</option>
            </select>
          </label>
          <label>Mode
            <select name="workModeFilter" [(ngModel)]="workModeFilter">
              <option value="">Any</option><option>Remote</option><option>On-site</option><option>Hybrid</option>
            </select>
          </label>
        </div>
        <div class="split-actions">
          <button class="app-button" type="button" (click)="loadJobs()">Search jobs</button>
          <button class="app-button secondary" type="button" (click)="searchOnLinkedIn()" [disabled]="!linkedInSearchUrl">Search on LinkedIn</button>
        </div>
      </form>
      @if (moduleSearch.trim()) {
        <div class="search-top-panel">
          <div class="panel-header">
            <div>
              <h3>{{ jobSearchResults().length }} matching result(s)</h3>
              <small>Results stay in {{ jobWorkflow }} and open job, application, interview, or CV actions.</small>
            </div>
            <div class="split-actions">
              <button class="app-button secondary" type="button" (click)="loadJobs()">Refresh results</button>
              <button class="app-button secondary" type="button" (click)="moduleSearch = ''">Clear search</button>
            </div>
          </div>
          <div class="click-grid">
            @for (result of jobSearchResults(); track result.id) {
              <button class="click-card" type="button" (click)="openJobSearchResult(result)">
                <span class="result-type">{{ result.category }} - {{ result.status }}</span>
                <strong [innerHTML]="highlightSearch(result.title)"></strong>
                <small [innerHTML]="highlightSearch(result.description)"></small>
                <small>{{ result.date }}{{ result.related ? ' - ' + result.related : '' }}</small>
              </button>
            } @empty {
              <div class="empty-state"><strong>No career matches</strong><small>Try job title, company, application status, skill, or CV keyword.</small></div>
            }
          </div>
        </div>
      }
    </section>

    @if (jobWorkflow === 'cv') {
    <section class="content-grid">
      <article class="panel">
        <h2>CV builder and editor</h2>
        <div class="item-row">
          <strong>LinkedIn integration</strong>
          <small>{{ linkedInStatus() }}</small>
        </div>
        <form class="resume-form" (ngSubmit)="buildResume()">
          <label>
            Target role
            <input name="targetRole" [(ngModel)]="targetRole">
          </label>
          <label>
            Professional summary
            <textarea name="summary" [(ngModel)]="summary" rows="5"></textarea>
          </label>
          <label>
            Skills
            <input name="skills" [(ngModel)]="skills">
          </label>
          <button class="app-button" type="submit">Build resume</button>
        </form>
        <form class="resume-form cv-form" (ngSubmit)="saveCv()">
          <label>
            Full name
            <input name="fullName" [(ngModel)]="fullName">
          </label>
          <label>
            Email
            <input name="email" [(ngModel)]="email">
          </label>
          <label>
            Contact
            <input name="contact" [(ngModel)]="contact">
          </label>
          <label>
            Address
            <input name="address" [(ngModel)]="address">
          </label>
          <label>
            CV headline
            <input name="cvHeadline" [(ngModel)]="cvHeadline">
          </label>
          <label>
            Completed courses
            <textarea name="courses" [(ngModel)]="courses" rows="3"></textarea>
          </label>
          <label>
            Education
            <textarea name="education" [(ngModel)]="education" rows="3"></textarea>
          </label>
          <label>
            Experience
            <textarea name="experience" [(ngModel)]="experience" rows="3"></textarea>
          </label>
          <label>
            Projects
            <textarea name="projects" [(ngModel)]="projects" rows="3"></textarea>
          </label>
          <label>
            Personal interests
            <textarea name="interests" [(ngModel)]="interests" rows="3"></textarea>
          </label>
          <label>
            CV template
            <select name="cvTemplate" [(ngModel)]="cvTemplate">
              <option value="Modern">Modern</option>
              <option value="Classic">Classic</option>
            </select>
          </label>
          <div class="split-actions">
            <button class="app-button" type="submit">Save CV</button>
            <button class="app-button secondary" type="button" (click)="downloadCv()">Download CV PDF</button>
          </div>
        </form>
        <div class="preview">
          <strong>CV preview</strong>
          <p>{{ fullName }} - {{ cvHeadline }}</p>
          <p>{{ summary }}</p>
          <small>{{ skills }}</small>
          <div class="split-actions" style="margin-top:12px;">
            <button class="app-button secondary" type="button" (click)="previewCv()">Open CV preview</button>
            <button class="app-button secondary" type="button" (click)="downloadCv()">Download CV PDF</button>
          </div>
        </div>
      </article>
    </section>
    }

    @if (jobWorkflow === 'jobs') {
    <section class="content-grid">
      <article class="panel">
        <h2>Recommended jobs and internships</h2>
        <div class="click-grid">
          @for (job of filteredJobs(); track job.title) {
            <button class="click-card" type="button" (click)="previewJob(job)">
              <span class="result-type">{{ job.matchScore }}% match</span>
              <strong>{{ job.title }}</strong>
              <small>{{ job.company }} - {{ job.location }} - {{ job.jobType || job.workMode }}</small>
              <small>{{ job.source || 'Internal SLE' }}{{ job.postedAt ? ' - ' + job.postedAt : '' }}</small>
              <small>{{ job.requiredSkills.join(', ') }}</small>
            </button>
          } @empty {
            <div class="empty-state"><strong>No job matches</strong><small>Refresh matches or update your CV skills.</small></div>
          }
        </div>
      </article>
    </section>
    }

    @if (jobWorkflow === 'saved') {
      <section class="panel">
        <h2>Saved jobs and applications</h2>
        <div class="click-grid">
          @for (job of filteredSavedJobs(); track job.id) {
            <button class="click-card" type="button" (click)="previewJob(job)">
              <span class="result-type">Saved</span>
              <strong>{{ job.title }}</strong>
              <small>{{ job.company }} - {{ job.location }}</small>
              <span class="status-pill">{{ hasApplied(job) ? 'Applied' : 'Ready to apply' }}</span>
            </button>
          } @empty {
            <div class="empty-state"><strong>No saved jobs</strong><small>Save a job from recommendations to track it here.</small></div>
          }
        </div>
      </section>
    }

    @if (jobWorkflow === 'applications') {
      <section class="panel">
        <h2>Applications</h2>
        <div class="click-grid">
          @for (application of filteredApplications(); track application.id) {
            <button class="click-card" type="button" (click)="previewApplication(application)">
              <span class="result-type">{{ application.status }}</span>
              <strong>{{ application.jobTitle }}</strong>
              <small>{{ application.company }} - {{ application.appliedAt }}</small>
              <small>{{ application.note }}</small>
            </button>
          } @empty {
            <div class="empty-state"><strong>No applications yet</strong><small>Apply from a job preview to track status here.</small></div>
          }
        </div>
      </section>
    }

    @if (jobWorkflow === 'interviews') {
      <section class="panel">
        <h2>Interviews</h2>
        <div class="click-grid">
          @for (interview of filteredInterviews(); track interview.id) {
            <button class="click-card" type="button" (click)="previewInterview(interview)">
              <span class="result-type">{{ interview.status }}</span>
              <strong>{{ interview.title }}</strong>
              <small>{{ interview.company }} - {{ interview.scheduledAt }}</small>
              <small>{{ interview.mode }}</small>
            </button>
          } @empty {
            <div class="empty-state"><strong>No interviews scheduled</strong><small>Shortlisted applications will appear here.</small></div>
          }
        </div>
      </section>
    }

    @if (selectedJob) {
      <div class="modal-backdrop">
        <section class="modal-window" role="dialog" aria-modal="true">
          <header>
            <div>
              <h2>{{ selectedJob.title }}</h2>
              <p>{{ selectedJob.company }} - {{ selectedJob.location }} - {{ selectedJob.workMode }}</p>
            </div>
            <button class="app-button ghost" type="button" (click)="selectedJob = null">Close</button>
          </header>
          <div class="detail-grid">
            <span><strong>Match</strong>{{ selectedJob.matchScore }}%</span>
            <span><strong>Skills</strong>{{ selectedJob.requiredSkills.join(', ') }}</span>
            <span><strong>Source</strong>{{ selectedJob.source || 'Internal SLE' }}</span>
            <span><strong>Job type</strong>{{ selectedJob.jobType || selectedJob.workMode }}</span>
            <span><strong>Posted</strong>{{ selectedJob.postedAt || 'Not provided' }}</span>
            <span><strong>Salary</strong>{{ selectedJob.salary || 'Not provided' }}</span>
            <span><strong>Status</strong>{{ isSaved(selectedJob) ? 'Saved' : 'Not saved' }}</span>
            <span><strong>Action</strong>{{ isExternalJob(selectedJob) ? 'Open original source' : 'Apply through SLE workflow' }}</span>
          </div>
          <p class="action-message">{{ selectedJob.description || 'No detailed job description was provided by the source.' }}</p>
          <div class="modal-actions">
            <button class="app-button secondary" type="button" (click)="saveJob(selectedJob)">Save job</button>
            <button class="app-button secondary" type="button" (click)="shareJob(selectedJob)">Share</button>
            <button class="app-button secondary" type="button" (click)="openSource(selectedJob)">Open source</button>
            <button class="app-button" type="button" (click)="openJob(selectedJob)">Apply</button>
          </div>
        </section>
      </div>
    }

    @if (selectedApplication) {
      <div class="modal-backdrop">
        <section class="modal-window" role="dialog" aria-modal="true">
          <header>
            <div>
              <h2>{{ selectedApplication.jobTitle }}</h2>
              <p>{{ selectedApplication.company }} application status</p>
            </div>
            <button class="app-button ghost" type="button" (click)="selectedApplication = null">Close</button>
          </header>
          <div class="detail-grid">
            <span><strong>Status</strong>{{ selectedApplication.status }}</span>
            <span><strong>Submitted</strong>{{ selectedApplication.appliedAt }}</span>
            <span><strong>Source</strong>{{ selectedApplication.source }}</span>
            <span><strong>Note</strong>{{ selectedApplication.note }}</span>
          </div>
          <div class="modal-actions">
            <button class="app-button secondary" type="button" (click)="withdrawApplication(selectedApplication)">Withdraw</button>
            <button class="app-button secondary" type="button" (click)="downloadCv()">Download CV</button>
            <button class="app-button" type="button" (click)="selectedApplication = null">Back</button>
          </div>
        </section>
      </div>
    }

    @if (selectedInterview) {
      <div class="modal-backdrop">
        <section class="modal-window" role="dialog" aria-modal="true">
          <header>
            <div>
              <h2>{{ selectedInterview.title }}</h2>
              <p>{{ selectedInterview.company }} interview details</p>
            </div>
            <button class="app-button ghost" type="button" (click)="selectedInterview = null">Close</button>
          </header>
          <div class="detail-grid">
            <span><strong>Status</strong>{{ selectedInterview.status }}</span>
            <span><strong>Schedule</strong>{{ selectedInterview.scheduledAt }}</span>
            <span><strong>Mode</strong>{{ selectedInterview.mode }}</span>
            <span><strong>Contact</strong>{{ email }}</span>
          </div>
          <div class="modal-actions">
            <button class="app-button secondary" type="button" (click)="resumePreview.set('Interview reminder saved.')">Save reminder</button>
            <button class="app-button" type="button" (click)="selectedInterview = null">Back</button>
          </div>
        </section>
      </div>
    }

    @if (cvPreviewOpen) {
      <div class="modal-backdrop">
        <section class="modal-window" role="dialog" aria-modal="true">
          <header>
            <div>
              <h2>{{ fullName }}</h2>
              <p>{{ cvHeadline }} - {{ targetRole }}</p>
            </div>
            <button class="app-button ghost" type="button" (click)="cvPreviewOpen = false">Close</button>
          </header>
          <div class="detail-grid">
            <span><strong>Email</strong>{{ email }}</span>
            <span><strong>Contact</strong>{{ contact }}</span>
            <span><strong>Address</strong>{{ address }}</span>
            <span><strong>Template</strong>{{ cvTemplate }}</span>
          </div>
          <div class="preview">
            <strong>Professional summary</strong>
            <p>{{ summary }}</p>
            <strong>Skills</strong>
            <p>{{ skills }}</p>
            <strong>Projects</strong>
            <p>{{ projects }}</p>
          </div>
          <div class="modal-actions">
            <button class="app-button secondary" type="button" (click)="jobWorkflow = 'cv'; cvPreviewOpen = false">Edit CV</button>
            <button class="app-button" type="button" (click)="downloadCv()">Download PDF</button>
          </div>
        </section>
      </div>
    }
  `,
  styles: [`
    .resume-form {
      display: grid;
      gap: 12px;
    }

    .cv-form {
      border-top: 1px solid var(--border);
      margin-top: 16px;
      padding-top: 16px;
    }

    label {
      color: var(--muted);
      display: grid;
      gap: 7px;
      font-weight: 800;
    }

    input,
    select,
    textarea {
      background: var(--surface-muted);
      border: 1px solid var(--border);
      border-radius: 8px;
      color: var(--text);
      min-height: 44px;
      padding: 10px 12px;
      resize: vertical;
      width: 100%;
    }

    .preview {
      background: var(--surface-muted);
      border: 1px solid var(--border);
      border-radius: 8px;
      margin-top: 14px;
      padding: 12px;
    }

    .preview p {
      color: var(--muted);
      margin-bottom: 0;
    }
  `]
})
export class JobPortalComponent {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);

  readonly jobs = signal<JobPost[]>([]);
  readonly resumePreview = signal('');
  readonly linkedInStatus = signal('Checking LinkedIn sync status...');
  readonly refreshing = signal(false);
  jobWorkflow: JobWorkflow = 'jobs';
  lastUpdated = 'Not refreshed yet';
  moduleSearch = '';
  selectedJob: JobPost | null = null;
  selectedApplication: JobApplication | null = null;
  selectedInterview: JobInterviewPreview | null = null;
  cvPreviewOpen = false;
  savedJobs: JobPost[] = [];
  applications: JobApplication[] = [];
  interviews: JobInterviewPreview[] = [];

  targetRole = 'Junior AI Learning Analyst';
  summary = 'Computer science student focused on learning analytics, AI tutoring, and dashboard reporting.';
  skills = 'AI, SQL, Analytics, Communication';
  fullName = 'Smart Learning Student';
  email = 'student@sle.edu';
  contact = '+92 300 0000000';
  address = 'Lahore, Pakistan';
  cvHeadline = 'Junior AI Learning Analyst';
  education = 'BS Computer Science, Smart Learning Institute';
  courses = 'Applied AI for Learning Systems, Data Analytics and Reporting';
  experience = 'Internship and academic LMS analytics projects.';
  projects = 'AI tutor prompts, SQL Server analytics dashboard, Angular LMS modules.';
  interests = 'Educational technology, analytics, mentoring, professional communication';
  cvTemplate = 'Modern';
  jobKeyword = 'AI learning analyst intern';
  jobLocation = '';
  jobTypeFilter = '';
  experienceLevel = '';
  workModeFilter = '';
  linkedInSearchUrl = '';
  private pendingNotificationAction: { workflow: JobWorkflow; action: string; query: string } | null = null;

  constructor() {
    this.route.queryParamMap.subscribe(params => {
      const workflow = params.get('workflow');
      if (!this.isJobWorkflow(workflow)) {
        return;
      }

      this.jobWorkflow = workflow;
      this.pendingNotificationAction = {
        workflow,
        action: params.get('notificationAction') || params.get('searchAction') || 'Open Related Item',
        query: params.get('notificationQuery') || params.get('searchQuery') || ''
      };
      setTimeout(() => this.applyNotificationAction(), 250);
    });
    this.loadJobs();
    this.loadApplications();
    this.loadCv();
    this.loadLinkedInStatus();
  }

  loadJobs(): void {
    this.refreshing.set(true);
    this.api.searchJobs(this.jobKeyword, this.jobLocation, this.jobTypeFilter, this.experienceLevel, this.workModeFilter).subscribe({
      next: response => {
        this.jobs.set(Array.from(new Map(response.jobs.map(job => [job.id || `${job.source}-${job.title}-${job.company}`, job])).values()));
        this.linkedInSearchUrl = response.linkedInSearchUrl;
        this.lastUpdated = new Date().toLocaleTimeString();
        this.refreshing.set(false);
        this.resumePreview.set(response.externalProviderUsed ? 'Live internal and external job results loaded.' : 'Internal SLE jobs loaded. Configure a legal external provider for live external listings.');
        this.applyNotificationAction();
      },
      error: () => { this.resumePreview.set('The API is not reachable. Start the API to load live job matches.'); this.refreshing.set(false); }
    });
  }

  loadLinkedInStatus(): void {
    this.api.linkedInStatus().subscribe({
      next: status => this.linkedInStatus.set(`${status.provider}: ${status.status} (${status.syncMode})`),
      error: () => this.linkedInStatus.set('LinkedIn sync status is unavailable.')
    });
  }

  loadApplications(): void {
    this.api.jobApplications().subscribe({
      next: applications => {
        this.applications = applications;
        this.applyNotificationAction();
      },
      error: () => this.resumePreview.set('Applications could not be loaded from SLE.')
    });
  }

  private isJobWorkflow(value: string | null): value is JobWorkflow {
    return value === 'jobs' || value === 'cv' || value === 'saved' || value === 'applications' || value === 'interviews';
  }

  private applyNotificationAction(): void {
    const pending = this.pendingNotificationAction;
    if (!pending) {
      return;
    }

    const query = pending.query.toLowerCase();
    if (pending.workflow === 'applications' || pending.action.toLowerCase().includes('track')) {
      const application = this.applications.find(item => this.notificationMatch(`${item.jobTitle} ${item.company} ${item.status} ${item.note}`, query)) || this.applications[0];
      if (application) {
        this.previewApplication(application);
        this.pendingNotificationAction = null;
      }
      return;
    }

    if (pending.workflow === 'cv') {
      this.previewCv();
      this.pendingNotificationAction = null;
      return;
    }

    const jobs = pending.workflow === 'saved' ? this.savedJobs : this.jobs();
    const job = jobs.find(item => this.notificationMatch(`${item.title} ${item.company} ${item.location} ${item.description || ''}`, query)) || jobs[0];
    if (job) {
      this.previewJob(job);
      this.pendingNotificationAction = null;
    }
  }

  private notificationMatch(value: string, query: string): boolean {
    if (!query) {
      return true;
    }

    const normalized = value.toLowerCase();
    return query.split(/\s+/).filter(term => term.length > 2).some(term => normalized.includes(term));
  }

  buildResume(): void {
    const skills = this.skills.split(',').map(skill => skill.trim()).filter(Boolean);
    this.api.resumeBuilder(this.targetRole, this.summary, skills).subscribe({
      next: response => this.resumePreview.set(JSON.stringify(response, null, 2)),
      error: () => this.resumePreview.set('Resume builder request could not reach the API server.')
    });
  }

  loadCv(): void {
    this.api.getCv().subscribe({
      next: cv => {
        this.fullName = cv.fullName;
        this.email = cv.email;
        this.contact = cv.contact;
        this.address = cv.address;
        this.targetRole = cv.targetRole || cv.headline || this.targetRole;
        this.cvHeadline = cv.headline;
        this.summary = cv.summary;
        this.skills = cv.skills.join(', ');
        this.education = cv.education;
        this.courses = cv.courses;
        this.experience = cv.experience;
        this.projects = cv.projects;
        this.interests = cv.interests;
      }
    });
  }

  saveCv(): void {
    const skills = this.skills.split(',').map(skill => skill.trim()).filter(Boolean);
    this.api.saveCv({
      fullName: this.fullName,
      email: this.email,
      contact: this.contact,
      address: this.address,
      headline: this.cvHeadline,
      targetRole: this.targetRole,
      summary: this.summary,
      skills,
      education: this.education,
      courses: this.courses,
      experience: this.experience,
      projects: this.projects,
      interests: this.interests
    }).subscribe({
      next: cv => this.resumePreview.set(`CV saved for ${cv.fullName}. You can download the PDF now.`),
      error: () => this.resumePreview.set('Could not save CV. Please check required fields.')
    });
  }

  downloadCv(): void {
    this.api.downloadCvPdf(this.cvTemplate).subscribe({
      next: blob => this.downloadBlob(blob, 'smart-learning-cv.pdf'),
      error: () => this.resumePreview.set('Create and save a CV before downloading PDF.')
    });
  }

  openJob(job: JobPost): void {
    if (!window.confirm(`Apply for ${job.title} at ${job.company}?`)) {
      return;
    }

    if (this.isExternalJob(job)) {
      this.openSource(job);
      this.selectedJob = null;
      return;
    }

    this.api.applyForJob(job, this.cvTemplate, `Applicant CV: ${this.fullName} - ${this.targetRole}`).subscribe({
      next: application => {
        this.applications = [application, ...this.applications.filter(item => item.id !== application.id)];
        window.open(job.applyUrl, '_blank', 'noopener');
        this.resumePreview.set(`Application submitted for ${job.title}.`);
        this.selectedJob = null;
        this.jobWorkflow = 'applications';
      },
      error: () => this.resumePreview.set('Application could not be submitted. Please save your CV and try again.')
    });
  }

  previewJob(job: JobPost): void {
    this.selectedJob = job;
  }

  saveJob(job: JobPost): void {
    if (!this.isSaved(job)) {
      this.savedJobs = [...this.savedJobs, job];
    }
    this.resumePreview.set(`${job.title} saved for tracking.`);
  }

  isSaved(job: JobPost): boolean {
    return this.savedJobs.some(item => item.id === job.id || item.title === job.title);
  }

  hasApplied(job: JobPost): boolean {
    return this.applications.some(item => (job.id && item.jobPostId === job.id) || (item.jobTitle === job.title && item.company === job.company));
  }

  isExternalJob(job: JobPost): boolean {
    return Boolean(job.source && job.source !== 'Internal SLE');
  }

  openSource(job: JobPost): void {
    window.open(job.applyUrl, '_blank', 'noopener');
    this.resumePreview.set(`Opened ${job.source || 'job source'} for ${job.title}.`);
  }

  searchOnLinkedIn(): void {
    if (this.linkedInSearchUrl) {
      window.open(this.linkedInSearchUrl, '_blank', 'noopener');
      this.resumePreview.set('Opened LinkedIn job search with your selected filters.');
    }
  }

  shareJob(job: JobPost): void {
    const text = `${job.title} at ${job.company} (${job.location}) - ${job.applyUrl}`;
    navigator.clipboard?.writeText(text);
    this.resumePreview.set('Job link copied for sharing.');
  }

  filteredJobs(): JobPost[] {
    return this.filterBySearch(this.jobs(), job => `${job.title} ${job.company} ${job.location} ${job.workMode} ${job.requiredSkills.join(' ')}`);
  }

  filteredSavedJobs(): JobPost[] {
    return this.filterBySearch(this.savedJobs, job => `${job.title} ${job.company} ${job.location} ${job.workMode} ${job.requiredSkills.join(' ')}`);
  }

  filteredApplications(): JobApplication[] {
    return this.filterBySearch(this.applications, item => `${item.jobTitle} ${item.company} ${item.status} ${item.note}`);
  }

  filteredInterviews(): JobInterviewPreview[] {
    return this.filterBySearch(this.interviews, item => `${item.title} ${item.company} ${item.status} ${item.mode} ${item.scheduledAt}`);
  }

  jobSearchResults(): JobSearchResult[] {
    const query = this.moduleSearch.trim().toLowerCase();
    if (!query) {
      return [];
    }

    const results: JobSearchResult[] = [];
    if (this.jobWorkflow === 'jobs') {
      this.filterMatches(this.jobs(), job => `${job.title} ${job.company} ${job.location} ${job.workMode} ${job.requiredSkills.join(' ')} ${job.description || ''}`, query)
        .forEach(job => results.push({ id: `job-${job.id || job.title}`, category: 'Job', title: job.title, description: `${job.company} - ${job.location}`, status: `${job.matchScore}% match`, date: job.postedAt || 'Open', related: job.source || 'Internal SLE', source: job }));
    }
    if (this.jobWorkflow === 'saved') {
      this.filterMatches(this.savedJobs, job => `${job.title} ${job.company} ${job.location} ${job.workMode} ${job.requiredSkills.join(' ')}`, query)
        .forEach(job => results.push({ id: `saved-${job.id || job.title}`, category: 'Saved job', title: job.title, description: `${job.company} - ${job.location}`, status: this.hasApplied(job) ? 'Applied' : 'Saved', date: job.postedAt || 'Tracked', related: job.source || 'Internal SLE', source: job }));
    }
    if (this.jobWorkflow === 'applications') {
      this.filterMatches(this.applications, item => `${item.jobTitle} ${item.company} ${item.status} ${item.note}`, query)
        .forEach(item => results.push({ id: `application-${item.id}`, category: 'Application', title: item.jobTitle, description: `${item.company} - ${item.note}`, status: item.status, date: item.appliedAt, related: item.source, source: item }));
    }
    if (this.jobWorkflow === 'interviews') {
      this.filterMatches(this.interviews, item => `${item.title} ${item.company} ${item.status} ${item.mode} ${item.scheduledAt}`, query)
        .forEach(item => results.push({ id: `interview-${item.id}`, category: 'Interview', title: item.title, description: `${item.company} - ${item.mode}`, status: item.status, date: item.scheduledAt, related: 'Interview schedule', source: item }));
    }
    if (this.jobWorkflow === 'cv') {
      const cvText = `${this.fullName} ${this.email} ${this.targetRole} ${this.cvHeadline} ${this.summary} ${this.skills} ${this.projects}`;
      if (cvText.toLowerCase().includes(query)) {
        results.push({ id: 'cv-profile', category: 'CV', title: this.fullName, description: `${this.cvHeadline} - ${this.targetRole}`, status: 'Editable', date: this.cvTemplate, related: 'Resume builder', source: 'cv' });
      }
    }
    return Array.from(new Map(results.map(item => [item.id, item])).values()).slice(0, 12);
  }

  openJobSearchResult(result: JobSearchResult): void {
    if (result.category === 'Application') {
      this.previewApplication(result.source as JobApplication);
      return;
    }
    if (result.category === 'Interview') {
      this.previewInterview(result.source as JobInterviewPreview);
      return;
    }
    if (result.category === 'CV') {
      this.previewCv();
      return;
    }
    this.previewJob(result.source as JobPost);
  }

  previewCv(): void {
    this.cvPreviewOpen = true;
  }

  previewApplication(application: JobApplication): void {
    this.selectedApplication = application;
  }

  previewInterview(interview: JobInterviewPreview): void {
    this.selectedInterview = interview;
  }

  withdrawApplication(application: JobApplication): void {
    if (!window.confirm(`Withdraw application for ${application.jobTitle}?`)) {
      return;
    }

    this.api.withdrawJobApplication(application.id).subscribe({
      next: updated => {
        this.applications = this.applications.map(item => item.id === updated.id ? updated : item);
        this.selectedApplication = null;
        this.resumePreview.set('Application withdrawn.');
      },
      error: () => this.resumePreview.set('Could not withdraw application from the server.')
    });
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

interface JobSearchResult {
  id: string;
  category: string;
  title: string;
  description: string;
  status: string;
  date: string;
  related?: string;
  source: unknown;
}

interface JobInterviewPreview {
  id: string;
  title: string;
  company: string;
  scheduledAt: string;
  mode: string;
  status: string;
}
