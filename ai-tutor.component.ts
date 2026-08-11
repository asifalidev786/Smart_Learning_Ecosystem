import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { AiMessage, CourseSummary } from '../../core/models';

@Component({
  selector: 'sle-ai-tutor',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="page-title">
      <div>
        <span class="eyebrow">AI tutor and chatbot</span>
        <h1>Course-aware learning support</h1>
        <p>Ask for explanations, summaries, practice questions, study plans, or LMS support.</p>
      </div>
      <div class="split-actions">
        <button class="app-button secondary" type="button" (click)="refreshCourses()">Refresh</button>
        <button class="app-button" type="button" [class.secondary]="mode() !== 'Tutor'" (click)="mode.set('Tutor')">Tutor</button>
        <button class="app-button" type="button" [class.secondary]="mode() !== 'Chatbot'" (click)="mode.set('Chatbot')">Chatbot</button>
      </div>
    </div>
    <small class="eyebrow">{{ refreshing() ? 'Refreshing...' : 'Last updated: ' + lastUpdated }}</small>

    @if (status()) {
      <p class="action-message">{{ status() }}</p>
    }

    <section class="ai-workspace">
      <article class="panel chat-panel">
        <div class="panel-header">
          <div>
            <h2>{{ mode() === 'Tutor' ? 'AI Tutor' : 'AI Chatbot' }}</h2>
            <small>Click a topic or continue typing your own prompt.</small>
          </div>
          <button class="app-button secondary" type="button" (click)="newSession()">New session</button>
        </div>
        <form class="course-picker">
          <label>
            Course context
            <select name="courseId" [(ngModel)]="courseId" (change)="onCourseChange()">
              <option value="">General LMS support</option>
              @for (course of courses(); track course.id) {
                <option [value]="course.id">{{ course.code }} - {{ course.title }}</option>
              }
            </select>
          </label>
          <label>
            Search tutor content
            <input name="aiModuleSearch" [(ngModel)]="moduleSearch" placeholder="Search topics, prompts, and saved sessions">
          </label>
        </form>
        <div class="course-context-card" [class.general]="!courseId">
          <span class="result-type">{{ courseId ? 'Course-specific AI mode' : 'General AI mode' }}</span>
          <strong>{{ selectedCourseLabel() }}</strong>
          <small>{{ selectedCourseDetail() }}</small>
        </div>
        @if (moduleSearch.trim()) {
          <div class="search-top-panel">
            <div class="panel-header">
              <div>
                <h3>{{ aiSearchResults().length }} matching result(s)</h3>
                <small>Click a topic or saved history item to preview and continue.</small>
              </div>
              <div class="split-actions">
                <button class="app-button secondary" type="button" (click)="refreshCourses()">Refresh results</button>
                <button class="app-button secondary" type="button" (click)="moduleSearch = ''">Clear search</button>
              </div>
            </div>
            <div class="click-grid">
              @for (result of aiSearchResults(); track result.id) {
                <button class="click-card" type="button" (click)="openAiSearchResult(result)">
                  <span class="result-type">{{ result.category }} - {{ result.status }}</span>
                  <strong [innerHTML]="highlightSearch(result.title)"></strong>
                  <small [innerHTML]="highlightSearch(result.description)"></small>
                  <small>{{ result.date }}{{ result.related ? ' - ' + result.related : '' }}</small>
                </button>
              } @empty {
                <div class="empty-state"><strong>No AI tutor matches</strong><small>Try searching topics, prompts, saved sessions, or AI history.</small></div>
              }
            </div>
          </div>
        }
        <div class="workflow-tabs" style="margin:12px 0;">
          @for (topic of filteredTopics(); track topic.title) {
            <button class="app-button secondary" type="button" (click)="selectTopic(topic)">{{ topic.title }}</button>
          }
        </div>
        <div class="messages">
          @if (!messages().length) {
            <p class="action-message">Ask a question to start a live AI tutor or chatbot session.</p>
          }
          @for (message of messages(); track message.text) {
            <div class="message" [class.user]="message.sender === 'You'">
              <strong>{{ message.sender }}</strong>
              <p>{{ message.text }}</p>
              @if (message.sender === 'Assistant') {
                <div class="message-actions">
                  <button class="preview-action" type="button" (click)="copyMessage(message.text)">Copy</button>
                  <button class="preview-action" type="button" (click)="retryLastPrompt()">Retry</button>
                </div>
              }
            </div>
          }
        </div>
        <form class="composer" (ngSubmit)="send()">
          <textarea name="prompt" [(ngModel)]="prompt" rows="4" placeholder="Ask about a course concept, assignment, exam, or support workflow"></textarea>
          <button class="app-button" type="submit">Send</button>
        </form>
      </article>

      <aside class="panel">
        <h2>Suggested prompts</h2>
        <ul class="item-list">
          @for (topic of filteredTopics(); track topic.title) {
            <li class="item-row"><strong>{{ topic.title }}</strong><small>{{ topic.prompt }}</small><button class="app-button secondary" type="button" (click)="selectTopic(topic)">Preview</button></li>
          }
        </ul>
        <h2 style="margin-top:16px;">Conversation history</h2>
        <ul class="item-list">
          @for (session of filteredSessions(); track session) {
            <li class="item-row">
              <strong>{{ session }}</strong>
              <small>Saved locally in this session.</small>
              <button class="app-button secondary" type="button" (click)="openSession(session)">Open</button>
            </li>
          } @empty {
            <li class="empty-state"><strong>No saved sessions</strong><small>AI sessions appear after you send prompts.</small></li>
          }
        </ul>
        <h2 style="margin-top:16px;">Saved AI history</h2>
        <ul class="item-list">
          @for (item of filteredHistory(); track item.id) {
            <li class="item-row">
              <strong>{{ item.sessionType }} - {{ item.userMessage }}</strong>
              <small>{{ item.assistantMessage }}</small>
              <button class="app-button secondary" type="button" (click)="openSession(item.userMessage)">Continue</button>
            </li>
          } @empty {
            <li class="empty-state"><strong>No database history</strong><small>Sent messages are saved when the API is available.</small></li>
          }
        </ul>
      </aside>
    </section>

    @if (selectedTopic || selectedSession) {
      <div class="modal-backdrop">
        <section class="modal-window" role="dialog" aria-modal="true">
          <header>
            <div>
              <h2>{{ selectedTopic?.title || 'Conversation session' }}</h2>
              <p>{{ selectedTopic ? 'Preview this learning prompt before starting the AI response.' : 'Review or continue this saved AI tutor conversation.' }}</p>
            </div>
            <button class="app-button ghost" type="button" (click)="closeLearningWindow()">Close</button>
          </header>
          <div class="detail-grid">
            <span><strong>Mode</strong>{{ mode() }}</span>
            <span><strong>Course</strong>{{ selectedCourseLabel() }}</span>
            <span><strong>Status</strong>{{ messages().length ? 'In progress' : 'Ready' }}</span>
            <span><strong>Saved prompts</strong>{{ sessions.length }}</span>
          </div>
          <div class="preview" style="margin-top:12px;">
            <strong>Prompt</strong>
            <p>{{ activeLearningPrompt() }}</p>
          </div>
          <div class="modal-actions">
            <button class="app-button secondary" type="button" (click)="usePrompt(activeLearningPrompt())">Continue</button>
            <button class="app-button secondary" type="button" (click)="restartWithPrompt(activeLearningPrompt())">Restart</button>
            <button class="app-button secondary" type="button" (click)="downloadSummary()">Download summary</button>
            <button class="app-button secondary" type="button" (click)="clearSession()">Clear session</button>
            <button class="app-button secondary" type="button" (click)="clearSavedHistory()">Clear saved history</button>
            <button class="app-button" type="button" (click)="sendActivePrompt()">Start AI response</button>
          </div>
        </section>
      </div>
    }
  `,
  styles: [`
    .ai-workspace {
      display: grid;
      gap: 16px;
      grid-template-columns: minmax(0, 1.4fr) minmax(280px, 0.6fr);
    }

    .chat-panel {
      min-height: 620px;
    }

    .messages {
      display: grid;
      gap: 12px;
      margin-bottom: 16px;
      min-height: 360px;
    }

    .message {
      background: var(--surface-muted);
      border: 1px solid var(--border);
      border-radius: 8px;
      max-width: 760px;
      padding: 12px;
    }

    .message.user {
      justify-self: end;
    }

    .message p {
      color: var(--muted);
      line-height: 1.6;
      margin: 6px 0 0;
    }

    .message-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 10px;
    }

    .composer,
    .course-picker {
      display: grid;
      gap: 10px;
    }

    .course-context-card {
      background: rgba(14, 116, 144, 0.1);
      border: 1px solid rgba(14, 116, 144, 0.24);
      border-radius: 8px;
      display: grid;
      gap: 5px;
      margin-top: 12px;
      padding: 12px;
    }

    .course-context-card.general {
      background: var(--surface-muted);
      border-color: var(--border);
    }

    .course-context-card small {
      color: var(--muted);
      line-height: 1.5;
    }

    label {
      color: var(--muted);
      display: grid;
      gap: 7px;
      font-weight: 800;
    }

    textarea,
    input,
    select {
      background: var(--surface-muted);
      border: 1px solid var(--border);
      border-radius: 8px;
      color: var(--text);
      min-height: 120px;
      padding: 12px;
      resize: vertical;
      width: 100%;
    }

    .course-picker input,
    .course-picker select {
      min-height: 44px;
    }

    .preview {
      background: var(--surface-muted);
      border: 1px solid var(--border);
      border-radius: 8px;
      margin-bottom: 12px;
      padding: 12px;
    }

    @media (max-width: 900px) {
      .ai-workspace {
        grid-template-columns: 1fr;
      }
    }
  `]
})
export class AiTutorComponent {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);

  readonly mode = signal<'Tutor' | 'Chatbot'>('Tutor');
  readonly messages = signal<{ sender: string; text: string }[]>([]);
  readonly courses = signal<CourseSummary[]>([]);
  readonly history = signal<AiMessage[]>([]);
  readonly status = signal('');
  readonly refreshing = signal(false);

  courseId = '';
  chatSessionId = '';
  lastPrompt = '';
  prompt = 'Explain responsible AI in education using a simple course example.';
  moduleSearch = '';
  lastUpdated = 'Not refreshed yet';
  selectedTopic: { title: string; prompt: string } | null = null;
  selectedSession = '';
  sessions: string[] = [];
  private pendingNotificationQuery = '';
  private pendingNotificationAction = false;
  readonly baseTopics = [
    { title: 'Explain', prompt: 'Explain a key concept from my selected course with a simple example.' },
    { title: 'Practice', prompt: 'Create five quiz questions for my selected course and include answers.' },
    { title: 'Study plan', prompt: 'Build a 7-day study plan for my next assessment in this course.' },
    { title: 'Summarize', prompt: 'Summarize the latest uploaded notes and lecture topics for this course.' },
    { title: 'Important questions', prompt: 'Suggest important final exam questions from this course context.' },
    { title: 'Assignment help', prompt: 'Guide me through the current assignment without giving a copy-paste answer.' }
  ];

  filteredTopics(): Array<{ title: string; prompt: string }> {
    return this.filterBySearch(this.courseTopics(), topic => `${topic.title} ${topic.prompt}`);
  }

  filteredSessions(): string[] {
    return this.filterBySearch(this.sessions, session => session);
  }

  filteredHistory(): AiMessage[] {
    return this.filterBySearch(this.history(), item => `${item.sessionType} ${item.userMessage} ${item.assistantMessage}`);
  }

  aiSearchResults(): AiSearchResult[] {
    const query = this.moduleSearch.trim().toLowerCase();
    if (!query) {
      return [];
    }

    const results: AiSearchResult[] = [];
    this.filterMatches(this.courseTopics(), topic => `${topic.title} ${topic.prompt}`, query)
      .forEach(topic => results.push({ id: `topic-${topic.title}`, category: 'Topic', title: topic.title, description: topic.prompt, status: 'Ready', date: this.mode(), related: this.selectedCourseLabel(), source: topic }));
    this.filterMatches(this.sessions, session => session, query)
      .forEach(session => results.push({ id: `session-${session}`, category: 'Session', title: session, description: 'Saved local session prompt', status: 'Continue', date: 'Current browser session', related: this.mode(), source: session }));
    this.filterMatches(this.history(), item => `${item.sessionType} ${item.userMessage} ${item.assistantMessage}`, query)
      .forEach(item => results.push({ id: `history-${item.id}`, category: 'AI history', title: item.userMessage, description: item.assistantMessage, status: item.sessionType, date: item.createdAt, related: item.courseId || 'General LMS support', source: item }));
    return Array.from(new Map(results.map(item => [item.id, item])).values()).slice(0, 12);
  }

  openAiSearchResult(result: AiSearchResult): void {
    if (result.category === 'Topic') {
      this.selectTopic(result.source as { title: string; prompt: string });
      return;
    }
    if (result.category === 'AI history') {
      const item = result.source as AiMessage;
      this.openSession(item.userMessage);
      return;
    }
    this.openSession(String(result.source));
  }

  constructor() {
    this.route.queryParamMap.subscribe(params => {
      const action = params.get('notificationAction') || '';
      if (action || params.get('searchAction') || params.get('workflow')) {
        this.pendingNotificationAction = true;
        this.pendingNotificationQuery = params.get('notificationQuery') || params.get('searchQuery') || '';
        this.moduleSearch = this.pendingNotificationQuery;
        setTimeout(() => this.applyNotificationAction(), 250);
      }
    });
    this.refreshCourses();
    this.loadHistory();
  }

  private applyNotificationAction(): void {
    if (!this.pendingNotificationAction) {
      return;
    }

    const query = this.pendingNotificationQuery.toLowerCase();
    const history = this.history().find(item => this.notificationMatch(`${item.userMessage} ${item.assistantMessage} ${item.sessionType}`, query));
    if (history) {
      this.openSession(history.userMessage);
      this.pendingNotificationQuery = '';
      this.pendingNotificationAction = false;
      return;
    }

    const topic = this.courseTopics().find(item => this.notificationMatch(`${item.title} ${item.prompt}`, query)) || this.courseTopics()[0];
    this.selectTopic(topic);
    this.pendingNotificationQuery = '';
    this.pendingNotificationAction = false;
  }

  private notificationMatch(value: string, query: string): boolean {
    if (!query) {
      return true;
    }

    const normalized = value.toLowerCase();
    return query.split(/\s+/).filter(term => term.length > 2).some(term => normalized.includes(term));
  }

  refreshCourses(): void {
    this.refreshing.set(true);
    const role = this.auth.profile()?.role;
    const request = role === 'Teacher' ? this.api.teacherCourses() : this.api.studentCourses();
    request.subscribe({
      next: courses => {
        this.courses.set(courses);
        if (!this.courseId && courses.length && role !== 'Admin') {
          this.courseId = courses[0].id;
          this.prompt = this.defaultCoursePrompt();
        }
        this.lastUpdated = new Date().toLocaleTimeString();
        this.refreshing.set(false);
      },
      error: () => { this.status.set('Could not refresh course context.'); this.refreshing.set(false); }
    });
    this.loadHistory();
  }

  send(): void {
    const text = this.prompt.trim();
    if (!text) {
      return;
    }

    this.messages.update(messages => [...messages, { sender: 'You', text }]);
    this.lastPrompt = text;
    this.sessions = [text, ...this.sessions.filter(item => item !== text)].slice(0, 6);
    this.status.set(this.courseId ? `AI is preparing a course-based response for ${this.selectedCourseLabel()}...` : 'AI is preparing a general response...');
    if (this.mode() === 'Tutor') {
      this.api.aiTutorChat(text, this.courseId || undefined, this.auth.profile()?.id, this.chatSessionId || undefined).subscribe({
        next: response => {
          this.chatSessionId = response.sessionId;
          this.messages.update(messages => [...messages, { sender: 'Assistant', text: response.aiMessage }]);
          this.status.set(this.courseId ? `Course-based response saved for ${this.selectedCourseLabel()}.` : 'Response saved to conversation history.');
          this.loadHistory();
        },
        error: error => this.handleAiError(error)
      });
    } else {
      this.api.chatbot(text).subscribe({
        next: response => {
          this.messages.update(messages => [...messages, { sender: 'Assistant', text: response.assistant }]);
          this.status.set('Response saved to conversation history.');
          this.loadHistory();
        },
        error: error => this.handleAiError(error)
      });
    }

    this.prompt = '';
  }

  usePrompt(value: string): void {
    this.prompt = value;
    this.closeLearningWindow();
  }

  onCourseChange(): void {
    this.prompt = this.defaultCoursePrompt();
    this.status.set(this.courseId ? `Course context switched to ${this.selectedCourseLabel()}.` : 'General AI mode selected.');
  }

  selectTopic(topic: { title: string; prompt: string }): void {
    this.selectedTopic = topic;
    this.selectedSession = '';
  }

  newSession(): void {
    this.messages.set([]);
    this.chatSessionId = '';
    this.selectedTopic = null;
    this.selectedSession = '';
    this.status.set('New AI session ready.');
  }

  openSession(session: string): void {
    this.selectedSession = session;
    this.selectedTopic = null;
  }

  activeLearningPrompt(): string {
    return this.selectedTopic?.prompt || this.selectedSession || this.prompt;
  }

  selectedCourseLabel(): string {
    if (!this.courseId) {
      return 'General LMS support';
    }

    const course = this.courses().find(item => item.id === this.courseId);
    return course ? `${course.code} - ${course.title}` : 'Selected course';
  }

  selectedCourse(): CourseSummary | undefined {
    return this.courses().find(item => item.id === this.courseId);
  }

  selectedCourseDetail(): string {
    const course = this.selectedCourse();
    if (!course) {
      return 'Ask general LMS, study, career, or support questions. Select a course for contextual academic help.';
    }

    return `${course.department} - ${course.enrolledStudents} learners - ${course.completionRate}% progress. AI uses available lectures, notes, assignments, quizzes, exams, and results from this course.`;
  }

  courseTopics(): Array<{ title: string; prompt: string }> {
    const course = this.selectedCourse();
    if (!course) {
      return [
        { title: 'Choose course', prompt: 'Which course should I select for better academic help?' },
        { title: 'Study planning', prompt: 'Create a general weekly study plan for my LMS courses.' },
        { title: 'Career guidance', prompt: 'Suggest career preparation steps based on my learning profile.' },
        ...this.baseTopics.slice(0, 3)
      ];
    }

    const title = `${course.code} - ${course.title}`;
    const lower = course.title.toLowerCase();
    const examples = lower.includes('database') || lower.includes('data')
      ? ['Explain normalization with examples.', 'Prepare SQL joins practice questions.', 'Summarize database indexing for exams.']
      : lower.includes('operating')
        ? ['Explain process scheduling.', 'Prepare me for OS deadlock questions.', 'Summarize memory management.']
        : lower.includes('ai') || lower.includes('machine')
          ? ['Explain model evaluation metrics.', 'Prepare AI/ML quiz questions.', 'Summarize responsible AI concepts.']
          : ['Explain the hardest topic in this course.', 'Prepare me for the next quiz.', 'Summarize recent teacher notes.'];

    return [
      { title: 'Course explainer', prompt: `Explain an important concept from ${title} using teacher materials and examples.` },
      { title: 'Assignment guide', prompt: `Help me understand the latest assignment in ${title} and outline the solution steps.` },
      { title: 'Quiz prep', prompt: `Prepare me for a quiz in ${title} using available lectures, notes, and previous assessment context.` },
      { title: 'Exam roadmap', prompt: `Create an exam preparation roadmap for ${title} with important questions.` },
      { title: 'Notes summary', prompt: `Summarize uploaded notes and resources for ${title}.` },
      ...examples.map((prompt, index) => ({ title: `Suggested ${index + 1}`, prompt }))
    ];
  }

  defaultCoursePrompt(): string {
    return this.courseId
      ? `Help me study ${this.selectedCourseLabel()} using my course notes, assignments, quizzes, and teacher materials.`
      : 'Ask about a course concept, assignment, exam, study plan, career guidance, or LMS support workflow.';
  }

  restartWithPrompt(value: string): void {
    this.messages.set([]);
    this.prompt = value;
    this.status.set('Session restarted. Click Start AI response when ready.');
  }

  sendActivePrompt(): void {
    this.prompt = this.activeLearningPrompt();
    this.closeLearningWindow();
    this.send();
  }

  clearSession(): void {
    this.messages.set([]);
    this.chatSessionId = '';
    this.selectedTopic = null;
    this.selectedSession = '';
    this.status.set('AI session cleared.');
  }

  retryLastPrompt(): void {
    if (!this.lastPrompt) {
      this.status.set('No previous prompt to retry.');
      return;
    }

    this.prompt = this.lastPrompt;
    this.send();
  }

  copyMessage(text: string): void {
    navigator.clipboard?.writeText(text);
    this.status.set('AI response copied.');
  }

  handleAiError(error: any): void {
    const message = error.status === 503
      ? 'AI Tutor is not configured. Please contact administrator.'
      : error.error?.message || 'The AI service is not reachable yet. Please check the API server.';
    this.messages.update(messages => [...messages, { sender: 'Assistant', text: message }]);
    this.status.set(message);
  }

  loadHistory(): void {
    this.api.aiHistory().subscribe({
      next: history => {
        this.history.set(history);
        this.applyNotificationAction();
      },
      error: () => this.status.set('AI history is unavailable until the API is running.')
    });
  }

  clearSavedHistory(): void {
    this.api.clearAiHistory().subscribe({
      next: () => {
        this.history.set([]);
        this.status.set('Saved AI history cleared.');
      },
      error: () => this.status.set('Could not clear saved AI history.')
    });
  }

  downloadSummary(): void {
    const transcript = this.messages().map(message => `${message.sender}: ${message.text}`).join('\n\n') || this.activeLearningPrompt();
    const blob = new Blob([transcript], { type: 'text/plain;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'sle-ai-tutor-summary.txt';
    link.click();
    URL.revokeObjectURL(link.href);
    this.status.set('AI summary downloaded.');
  }

  closeLearningWindow(): void {
    this.selectedTopic = null;
    this.selectedSession = '';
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

interface AiSearchResult {
  id: string;
  category: string;
  title: string;
  description: string;
  status: string;
  date: string;
  related?: string;
  source: unknown;
}
