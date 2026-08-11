import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { NotificationItem, SearchResponse, SearchResultItem } from '../../core/models';
import { ProfileAvatarService } from '../../core/profile-avatar.service';
import { ThemeService } from '../../core/theme.service';

interface NavItem {
  label: string;
  route: string;
  roles: string[];
}

interface NotificationRouteTarget {
  route: string;
  queryParams: Record<string, string>;
}

@Component({
  selector: 'sle-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, FormsModule],
  template: `
    <div class="layout">
      <aside class="sidebar">
        <a class="brand" routerLink="/dashboard">
          <img class="brand-logo-icon" src="assets/branding/sle-logo-icon.svg" alt="SLE Smart Learning Ecosystem">
          <span>
            <strong>Smart Learning</strong>
            <small>Ecosystem</small>
          </span>
        </a>

        <nav aria-label="Main navigation">
          @for (item of visibleNav(); track item.route) {
            <a [routerLink]="item.route" routerLinkActive="active">{{ item.label }}</a>
          }
        </nav>
      </aside>

      <main class="workspace">
        <header class="topbar">
          <div>
            <span class="eyebrow">{{ auth.profile()?.role || 'User' }} workspace</span>
            <strong class="topbar-identity">
              @if (avatar.avatarFor(auth.profile())) {
                <img class="topbar-avatar" [src]="avatar.avatarFor(auth.profile())" alt="Profile picture">
              } @else {
                <img src="assets/branding/sle-logo-icon.svg" alt="SLE Smart Learning Ecosystem">
              }
              {{ auth.profile()?.fullName || 'Smart Learning User' }}
            </strong>
          </div>
          <form class="global-search" (ngSubmit)="runSearch()">
            <input name="searchQuery" [(ngModel)]="searchQuery" (input)="suggestSearch()" placeholder="Search courses, results, attendance, jobs...">
            <select name="searchCategory" [(ngModel)]="searchCategory">
              <option>All</option><option>Profiles</option><option>Courses</option><option>Assignments</option><option>Quizzes</option><option>Exams</option><option>Results</option><option>Attendance</option><option>Announcements</option><option>Notifications</option><option>Learning materials</option><option>Services</option><option>AI Tutor</option><option>Jobs</option><option>Applications</option>
            </select>
            <button class="icon-button" type="submit">Search</button>
          </form>
          <div class="toolbar">
            <button class="icon-button notification-button" type="button" (click)="toggleNotifications()" aria-label="Open notifications">
              Bell
              @if (unreadCount()) {
                <span class="notification-count">{{ unreadCount() }}</span>
              }
            </button>
            <button class="icon-button" type="button" (click)="theme.toggle()" aria-label="Toggle theme">
              {{ theme.mode() === 'light' ? 'Dark' : 'Light' }}
            </button>
            <a class="icon-button" routerLink="/profile" aria-label="Open profile">Profile</a>
            <button class="icon-button danger" type="button" (click)="auth.logout()">Sign out</button>
          </div>
        </header>

        @if (notificationsOpen()) {
          <section class="floating-panel notification-panel" (mouseenter)="cancelAutoHide('notifications')" (mouseleave)="scheduleAutoHide('notifications')">
            <header>
              <strong class="panel-brand"><img src="assets/branding/sle-logo-icon.svg" alt="SLE Smart Learning Ecosystem">Notification center</strong>
              <div class="toolbar">
                <button class="icon-button" type="button" (click)="refreshNotifications()">Refresh</button>
                <button class="icon-button" type="button" (click)="markAllRead()">Mark all read</button>
                <button class="icon-button danger" type="button" (click)="clearReadNotifications()">Clear old</button>
              </div>
            </header>
            <small class="search-empty">{{ notificationLoading() ? 'Refreshing notifications...' : 'Last refreshed: ' + notificationLastUpdated }}</small>
            <div class="mini-filters">
              <input [(ngModel)]="notificationQuery" name="notificationQuery" (input)="loadNotifications()" placeholder="Search notifications">
              <select [(ngModel)]="notificationType" name="notificationType" (change)="loadNotifications()">
                <option value="">All types</option>
                <option>SystemAnnouncement</option><option>CourseUpdate</option><option>QuizAssigned</option><option>ResultPublished</option><option>AttendanceWarning</option><option>GradeUpdated</option><option>JobPortal</option>
              </select>
              <select [(ngModel)]="notificationFilter" name="notificationFilter" (change)="loadNotifications()">
                <option value="All">All</option>
                <option value="Unread">Unread</option>
                <option value="Important">Important</option>
                <option value="Assignments">Assignments</option>
                <option value="Exams">Exams</option>
                <option value="Attendance">Attendance</option>
                <option value="Jobs">Jobs</option>
                <option value="System">System</option>
              </select>
            </div>
            <ul class="mini-list">
              @for (item of notifications(); track item.id) {
                <li class="notification-card" [class.unread]="!item.isRead">
                  <button type="button" (click)="openNotificationDetail(item)">
                    <span class="notification-icon">{{ notificationIcon(item.type) }}</span>
                    <span class="notification-copy">
                      <strong>{{ item.title }}</strong>
                      <small>{{ notificationCategory(item.type) }} - {{ item.body }}</small>
                      <small>{{ item.priority || notificationPriority(item.type) }} - {{ item.createdAt }}</small>
                    </span>
                  </button>
                  <button class="tiny-danger" type="button" (click)="deleteNotification(item.id)">Delete</button>
                </li>
              } @empty {
                <li><small>No notifications found.</small></li>
              }
            </ul>
          </section>
        }

        @if (selectedNotification()) {
          <div class="modal-backdrop notification-detail-backdrop">
            <section class="modal-window notification-detail-window" role="dialog" aria-modal="true" aria-label="Notification detail">
              <header>
                <div>
                  <span class="result-type">{{ notificationIcon(selectedNotification()!.type) }} {{ notificationCategory(selectedNotification()!.type) }}</span>
                  <h2>{{ selectedNotification()!.title }}</h2>
                  <p>{{ selectedNotification()!.body }}</p>
                </div>
                <button class="icon-button" type="button" (click)="closeNotificationDetail()">Close</button>
              </header>
              <div class="search-preview-details">
                <span><strong>Status</strong>{{ selectedNotification()!.isRead ? 'Read' : 'Unread' }}</span>
                <span><strong>Priority</strong>{{ selectedNotification()!.priority || notificationPriority(selectedNotification()!.type) }}</span>
                <span><strong>Sender</strong>{{ selectedNotification()!.senderName || 'Smart Learning Ecosystem' }}</span>
                <span><strong>Date/time</strong>{{ selectedNotification()!.createdAt }}</span>
                <span><strong>Related course/class</strong>{{ selectedNotification()!.relatedCourse || selectedNotification()!.courseId || 'Not linked' }}</span>
                <span><strong>Link</strong>{{ selectedNotification()!.actionUrl || 'No link attached' }}</span>
              </div>
              <div class="preview-box">
                <strong>Available actions</strong>
                <p>{{ notificationActionHint(selectedNotification()!.type) }}</p>
                <div class="preview-actions">
                  @for (action of notificationActions(selectedNotification()!); track action) {
                    <button class="preview-action" type="button" [class.primary-action]="action === 'Open Related Item'" (click)="runNotificationAction(selectedNotification()!, action)">{{ action }}</button>
                  }
                </div>
              </div>
            </section>
          </div>
        }

        @if (searchOpen()) {
          <section class="floating-panel search-panel" (mouseenter)="cancelAutoHide('search')" (mouseleave)="scheduleAutoHide('search')">
            <header>
              <strong class="panel-brand"><img src="assets/branding/sle-logo-icon.svg" alt="SLE Smart Learning Ecosystem">Global search</strong>
              <div class="toolbar">
                <button class="icon-button" type="button" (click)="runSearch()">Refresh</button>
                <button class="icon-button" type="button" (click)="searchOpen.set(false)">Close</button>
              </div>
            </header>
            <div class="mini-filters">
              <input name="searchPanelQuery" [(ngModel)]="searchQuery" (input)="suggestSearch()" placeholder="Search live LMS data">
              <select name="searchPanelCategory" [(ngModel)]="searchCategory" (change)="runSearch()">
                <option>All</option><option>Profiles</option><option>Courses</option><option>Assignments</option><option>Quizzes</option><option>Exams</option><option>Results</option><option>Attendance</option><option>Announcements</option><option>Notifications</option><option>Learning materials</option><option>Services</option><option>AI Tutor</option><option>Jobs</option><option>Applications</option>
              </select>
              <select name="searchStatus" [(ngModel)]="searchStatus" (change)="runSearch()">
                <option value="All">All statuses</option>
                <option>Active</option><option>Published</option><option>Open</option><option>Draft</option><option>Read</option><option>Unread</option><option>Closed</option><option>Blocked</option>
              </select>
              <select name="searchSort" [(ngModel)]="searchSort">
                <option value="Latest">Latest</option>
                <option value="Oldest">Oldest</option>
                <option value="Name">Name</option>
                <option value="Status">Status</option>
                <option value="Relevance">Relevance</option>
              </select>
            </div>
            @if (searchLoading()) {
              <p class="search-empty">Searching secure LMS data...</p>
            }
            @if (searchAccessDenied()) {
              <p class="access-denied-message">{{ searchAccessDenied() }}</p>
            }
            @if (searchResults()) {
              <div class="search-meta">
                <span>{{ searchResults()?.total }} result(s)</span>
                <span>Recent: {{ searchResults()?.recentSearches?.join(', ') || 'None' }}</span>
                <button class="tiny-danger" type="button" (click)="clearRecentSearches()">Clear recent</button>
              </div>
              @if (searchResults()?.suggestions?.length) {
                <div class="suggestion-row">
                  @for (suggestion of searchResults()?.suggestions || []; track suggestion) {
                    <button class="preview-action" type="button" (click)="useSearchSuggestion(suggestion)">{{ suggestion }}</button>
                  }
                </div>
              }
              <ul class="mini-list">
                @for (result of sortedSearchResults(); track result.category + result.id) {
                  <li class="search-card" [class.locked]="result.isLocked || !result.canOpen">
                    <div class="search-card-main">
                      <button class="search-card-copy" type="button" (click)="previewSearchResult(result)">
                        <span class="result-type">{{ result.resultType || result.category }}</span>
                        <strong>{{ result.title }}</strong>
                        <small>{{ result.summary || result.detail }}</small>
                        <small>{{ result.relatedCourse }} - {{ result.status }}{{ result.date ? ' - ' + result.date : '' }}</small>
                        @if (result.highlights.length) {
                          <small>Matches: {{ result.highlights.join(', ') }}</small>
                        }
                        @if (result.isLocked || !result.canOpen) {
                          <small class="restricted">{{ result.lockedReason || 'Access restricted' }}</small>
                        }
                      </button>
                      <div class="search-action-bar">
                        <button class="preview-action" type="button" (click)="previewSearchResult(result)">Preview</button>
                        <button class="preview-action primary-action" type="button" (click)="openSearchAction(result, primarySearchAction(result))">{{ primarySearchAction(result) }}</button>
                        @if (secondarySearchActions(result).length) {
                          <button class="preview-action" type="button" (click)="toggleSearchActions(result.id)">More actions</button>
                        }
                      </div>
                      @if (expandedSearchActionId === result.id) {
                        <div class="search-action-drawer">
                          @for (action of secondarySearchActions(result); track action) {
                            <button class="preview-action" type="button" (click)="openSearchAction(result, action)">{{ action }}</button>
                          }
                        </div>
                      }
                    </div>
                  </li>
                } @empty {
                  <li class="search-empty">
                    <strong>No matching records.</strong>
                    <small>Try {{ searchResults()?.suggestions?.join(', ') || 'courses, assignments, attendance, results' }}.</small>
                  </li>
                }
              </ul>
            }
            @if (selectedSearchResult()) {
              <div class="preview-box">
                <strong>{{ selectedSearchResult()?.title }}</strong>
                <small>{{ selectedSearchResult()?.resultType }} - {{ selectedSearchResult()?.status }}</small>
                <p>{{ selectedSearchResult()?.summary || selectedSearchResult()?.detail }}</p>
                <div class="search-preview-details">
                  <span><strong>Course</strong>{{ selectedSearchResult()?.relatedCourse || 'Not linked' }}</span>
                  <span><strong>Status</strong>{{ selectedSearchResult()?.status }}</span>
                  <span><strong>Access</strong>{{ selectedSearchResult()?.canOpen ? 'Allowed' : 'Restricted' }}</span>
                  <span><strong>Date</strong>{{ selectedSearchResult()?.date || 'Not set' }}</span>
                </div>
                @if (selectedSearchResult()?.isLocked || !selectedSearchResult()?.canOpen) {
                  <p class="access-denied-message">
                    Access denied. {{ selectedSearchResult()?.lockedReason || 'You do not have permission to open or manage this record with your current role.' }}
                  </p>
                }
                <div class="preview-actions">
                  @for (action of selectedSearchResult() ? searchActions(selectedSearchResult()!) : []; track action) {
                    <button class="preview-action" type="button" [class.primary-action]="action === primarySearchAction(selectedSearchResult()!)" (click)="openSearchAction(selectedSearchResult()!, action)">{{ action }}</button>
                  }
                </div>
              </div>
            }
          </section>
        }

        <section class="content">
          <router-outlet />
        </section>
      </main>
    </div>
  `,
  styles: [`
    .layout {
      display: grid;
      grid-template-columns: 280px minmax(0, 1fr);
      min-height: 100vh;
    }

    .sidebar {
      background: var(--surface);
      border-right: 1px solid var(--border);
      padding: 18px;
      position: sticky;
      top: 0;
      height: 100vh;
    }

    .brand {
      align-items: center;
      display: flex;
      gap: 12px;
      margin-bottom: 22px;
      text-decoration: none;
    }

    .brand strong,
    .topbar strong {
      display: block;
    }

    .brand small {
      color: var(--muted);
      display: block;
      margin-top: 2px;
    }

    nav {
      display: grid;
      gap: 6px;
    }

    nav a {
      border-radius: 8px;
      color: var(--muted);
      font-weight: 800;
      padding: 12px;
      text-decoration: none;
    }

    nav a.active,
    nav a:hover {
      background: var(--surface-muted);
      color: var(--text);
    }

    .workspace {
      min-width: 0;
    }

    .topbar {
      align-items: center;
      background: color-mix(in srgb, var(--surface) 92%, transparent);
      border-bottom: 1px solid var(--border);
      display: flex;
      gap: 16px;
      justify-content: space-between;
      min-height: 76px;
      padding: 14px 24px;
      position: sticky;
      top: 0;
      z-index: 2;
      backdrop-filter: blur(14px);
    }

    .toolbar {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      justify-content: flex-end;
    }

    .topbar-identity,
    .panel-brand {
      align-items: center;
      display: inline-flex !important;
      gap: 8px;
    }

    .topbar-identity img,
    .panel-brand img {
      height: 26px;
      width: 26px;
    }

    .topbar-identity .topbar-avatar {
      border: 1px solid var(--border);
      border-radius: 999px;
      object-fit: cover;
    }

    .global-search {
      align-items: center;
      display: grid;
      gap: 8px;
      grid-template-columns: minmax(220px, 420px) 150px auto;
      max-width: 720px;
      width: 100%;
    }

    .global-search input,
    .global-search select,
    .mini-filters input,
    .mini-filters select {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 8px;
      color: var(--text);
      min-height: 38px;
      padding: 0 10px;
      width: 100%;
    }

    .icon-button {
      align-items: center;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 8px;
      color: var(--text);
      display: inline-flex;
      min-height: 38px;
      padding: 0 12px;
      text-decoration: none;
    }

    .icon-button.danger {
      color: var(--danger);
    }

    .notification-button {
      position: relative;
    }

    .notification-count {
      align-items: center;
      background: var(--danger);
      border-radius: 999px;
      color: white;
      display: inline-flex;
      font-size: 12px;
      font-weight: 900;
      height: 20px;
      justify-content: center;
      min-width: 20px;
      padding: 0 6px;
      position: absolute;
      right: -6px;
      top: -8px;
    }

    .floating-panel {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 8px;
      box-shadow: 0 18px 60px color-mix(in srgb, black 18%, transparent);
      max-height: 72vh;
      overflow: auto;
      padding: 14px;
      position: fixed;
      right: 24px;
      top: 86px;
      width: min(560px, calc(100vw - 32px));
      z-index: 10;
    }

    .floating-panel header,
    .mini-filters {
      align-items: center;
      display: flex;
      gap: 8px;
      justify-content: space-between;
      margin-bottom: 10px;
    }

    .mini-list {
      display: grid;
      gap: 8px;
      list-style: none;
      margin: 0;
      padding: 0;
    }

    .mini-list li {
      background: var(--surface-muted);
      border: 1px solid var(--border);
      border-radius: 8px;
      display: grid;
      gap: 6px;
      padding: 10px;
    }

    .mini-list li.unread {
      border-color: var(--primary);
    }

    .notification-card {
      transition: border-color .2s ease, transform .2s ease;
    }

    .notification-card:hover {
      border-color: var(--primary);
      transform: translateY(-1px);
    }

    .notification-card > button:first-child {
      align-items: flex-start;
      display: flex;
      gap: 10px;
      width: 100%;
    }

    .notification-icon {
      align-items: center;
      background: color-mix(in srgb, var(--primary) 14%, transparent);
      border: 1px solid var(--border);
      border-radius: 8px;
      display: inline-flex;
      flex: 0 0 38px;
      height: 38px;
      justify-content: center;
    }

    .notification-copy {
      display: grid;
      gap: 3px;
      min-width: 0;
    }

    .notification-detail-backdrop {
      z-index: 30;
    }

    .notification-detail-window {
      max-width: 720px;
    }

    .mini-list li.search-card.locked {
      opacity: .72;
    }

    .search-card-main {
      display: grid;
      gap: 10px;
    }

    .search-card-copy {
      background: transparent;
      border: 0;
      color: var(--text);
      cursor: pointer;
      display: grid;
      gap: 4px;
      padding: 0;
      text-align: left;
    }

    .result-type {
      color: var(--primary);
      font-size: 12px;
      font-weight: 900;
      text-transform: uppercase;
    }

    .restricted {
      color: var(--danger) !important;
      font-weight: 800;
    }

    .access-denied-message {
      background: rgba(180, 35, 24, 0.1);
      border: 1px solid rgba(180, 35, 24, 0.28);
      border-radius: 8px;
      color: var(--danger);
      font-weight: 800;
      margin: 10px 0;
      padding: 10px 12px;
    }

    .preview-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      justify-content: flex-end;
    }

    .search-action-bar {
      border-top: 1px solid var(--border);
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      justify-content: flex-end;
      padding-top: 10px;
    }

    .search-action-drawer {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 8px;
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      justify-content: flex-end;
      padding: 8px;
    }

    .preview-action {
      border: 1px solid var(--border) !important;
      border-radius: 8px !important;
      padding: 7px 9px !important;
      white-space: nowrap;
    }

    .primary-action {
      background: var(--primary) !important;
      border-color: var(--primary) !important;
      color: white !important;
      font-weight: 900;
    }

    .preview-action:disabled {
      cursor: not-allowed;
      opacity: .55;
    }

    .mini-list button {
      background: transparent;
      border: 0;
      color: var(--text);
      cursor: pointer;
      padding: 0;
      text-align: left;
    }

    .mini-list small,
    .search-meta,
    .search-empty {
      color: var(--muted);
    }

    .search-meta,
    .suggestion-row {
      align-items: center;
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 10px;
    }

    .tiny-danger {
      color: var(--danger) !important;
      font-weight: 800;
    }

    .preview-box {
      background: var(--surface-muted);
      border: 1px solid var(--border);
      border-radius: 8px;
      display: grid;
      gap: 6px;
      margin-top: 12px;
      padding: 12px;
    }

    .preview-box p {
      color: var(--muted);
      margin: 0;
    }

    .search-preview-details {
      display: grid;
      gap: 8px;
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .search-preview-details span {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 8px;
      color: var(--muted);
      display: grid;
      gap: 3px;
      padding: 8px;
    }

    .search-preview-details strong {
      color: var(--text);
    }

    .content {
      padding: 24px;
    }

    @media (max-width: 860px) {
      .layout {
        grid-template-columns: 1fr;
      }

      .sidebar {
        height: auto;
        position: static;
      }

      nav {
        display: flex;
        overflow-x: auto;
        padding-bottom: 4px;
      }

      nav a {
        white-space: nowrap;
      }

      .topbar {
        align-items: stretch;
        flex-direction: column;
      }

      .global-search {
        grid-template-columns: 1fr;
      }
    }
  `]
})
export class LayoutComponent {
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  readonly avatar = inject(ProfileAvatarService);
  readonly theme = inject(ThemeService);
  readonly notifications = signal<NotificationItem[]>([]);
  readonly unreadCount = signal(0);
  readonly notificationsOpen = signal(false);
  readonly searchOpen = signal(false);
  readonly notificationLoading = signal(false);
  readonly searchLoading = signal(false);
  readonly searchResults = signal<SearchResponse | null>(null);
  readonly selectedNotification = signal<NotificationItem | null>(null);
  readonly selectedSearchResult = signal<SearchResultItem | null>(null);
  readonly searchAccessDenied = signal('');
  notificationQuery = '';
  notificationType = '';
  notificationFilter = 'All';
  notificationLastUpdated = 'Not refreshed yet';
  searchQuery = '';
  searchCategory = 'All';
  searchStatus = 'All';
  searchSort = 'Latest';
  expandedSearchActionId = '';
  private pollId: ReturnType<typeof setInterval> | null = null;
  private searchTimer: ReturnType<typeof setTimeout> | null = null;
  private notificationAutoHideTimer: ReturnType<typeof setTimeout> | null = null;
  private searchAutoHideTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.auth.refreshProfile();
    this.loadNotifications();
    this.loadUnread();
    this.pollId = setInterval(() => {
      this.loadUnread();
      if (this.notificationsOpen()) {
        this.loadNotifications();
      }
    }, 15000);
  }

  private readonly nav: NavItem[] = [
    { label: 'Dashboard', route: '/dashboard', roles: ['Admin', 'Teacher', 'Student'] },
    { label: 'Student Portal', route: '/student', roles: ['Student', 'Admin'] },
    { label: 'Teacher Portal', route: '/teacher', roles: ['Teacher', 'Admin'] },
    { label: 'Admin Portal', route: '/admin', roles: ['Admin'] },
    { label: 'AI Tutor', route: '/ai-tutor', roles: ['Student', 'Teacher', 'Admin'] },
    { label: 'Job Portal', route: '/jobs', roles: ['Student', 'Admin'] }
  ];

  readonly visibleNav = computed(() => {
    const role = this.auth.profile()?.role;
    return this.nav.filter(item => !role || item.roles.includes(role));
  });

  toggleNotifications(): void {
    this.notificationsOpen.update(value => !value);
    if (this.notificationsOpen()) {
      this.cancelAutoHide('notifications');
      this.loadNotifications();
    }
  }

  scheduleAutoHide(panel: 'notifications' | 'search'): void {
    this.cancelAutoHide(panel);
    const timer = setTimeout(() => {
      if (panel === 'notifications' && !this.selectedNotification()) {
        this.notificationsOpen.set(false);
      }
      if (panel === 'search' && !this.selectedSearchResult()) {
        this.searchOpen.set(false);
      }
    }, 450);

    if (panel === 'notifications') {
      this.notificationAutoHideTimer = timer;
    } else {
      this.searchAutoHideTimer = timer;
    }
  }

  cancelAutoHide(panel: 'notifications' | 'search'): void {
    const timer = panel === 'notifications' ? this.notificationAutoHideTimer : this.searchAutoHideTimer;
    if (timer) {
      clearTimeout(timer);
    }
    if (panel === 'notifications') {
      this.notificationAutoHideTimer = null;
    } else {
      this.searchAutoHideTimer = null;
    }
  }

  loadNotifications(): void {
    this.notificationLoading.set(true);
    const type = this.notificationType || this.typeFromNotificationFilter();
    this.api.notifications(type, this.notificationQuery, this.notificationFilter === 'Unread').subscribe({
      next: value => {
        const unique = Array.from(new Map(value.map(item => [item.id, item])).values())
          .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
        this.notifications.set(unique);
        this.notificationLastUpdated = new Date().toLocaleTimeString();
        this.notificationLoading.set(false);
      },
      error: () => this.notificationLoading.set(false)
    });
  }

  refreshNotifications(): void {
    this.loadNotifications();
    this.loadUnread();
  }

  typeFromNotificationFilter(): string {
    const map: Record<string, string> = {
      Important: 'SystemAnnouncement',
      Assignments: 'AssignmentDeadline',
      Exams: 'QuizAssigned',
      Attendance: 'AttendanceWarning',
      Jobs: 'JobPortal',
      System: 'SystemAnnouncement'
    };
    return map[this.notificationFilter] || '';
  }

  previewNotification(item: NotificationItem): void {
    this.openNotificationDetail(item);
  }

  openNotificationDetail(item: NotificationItem): void {
    this.selectedNotification.set(item);
    this.api.notification(item.id).subscribe({
      next: value => this.selectedNotification.set(value),
      error: () => this.selectedNotification.set(item)
    });
  }

  closeNotificationDetail(): void {
    this.selectedNotification.set(null);
  }

  loadUnread(): void {
    this.api.unreadNotifications().subscribe({
      next: value => this.unreadCount.set(value.unread)
    });
  }

  openNotification(item: NotificationItem, action = 'Open Related Item'): void {
    this.api.markNotificationRead(item.id).subscribe({
      next: () => {
        this.loadNotifications();
        this.loadUnread();
        this.navigateToNotificationTarget(item, action);
      }
    });
  }

  navigateToNotificationTarget(item: NotificationItem, action: string): void {
    const target = this.notificationRouteTarget(item, action);
    sessionStorage.setItem('sle-notification-action', JSON.stringify({
      notificationId: item.id,
      type: item.type,
      title: item.title,
      action,
      workflow: target.queryParams['workflow'] || '',
      query: target.queryParams['notificationQuery'] || item.title
    }));
    this.router.navigate([target.route], { queryParams: target.queryParams });
    this.notificationsOpen.set(false);
    this.searchOpen.set(false);
    this.closeNotificationDetail();
  }

  notificationRouteTarget(item: NotificationItem, action: string): NotificationRouteTarget {
    const normalized = `${item.type} ${action}`.toLowerCase();
    const role = this.auth.profile()?.role || '';
    const baseQuery: Record<string, string> = {
      notificationId: item.id,
      notificationAction: action,
      notificationQuery: item.title
    };

    if (normalized.includes('assignment')) {
      return {
        route: role === 'Teacher' ? '/teacher' : '/student',
        queryParams: { ...baseQuery, workflow: role === 'Teacher' ? 'assignments' : (action.toLowerCase().includes('marks') ? 'assessments' : 'assignments') }
      };
    }

    if (normalized.includes('quiz') || normalized.includes('exam') || normalized.includes('midterm') || normalized.includes('final') || normalized.includes('result') || normalized.includes('grade')) {
      return {
        route: role === 'Teacher' ? '/teacher' : '/student',
        queryParams: { ...baseQuery, workflow: 'assessments' }
      };
    }

    if (normalized.includes('attendance')) {
      return {
        route: role === 'Teacher' ? '/teacher' : '/student',
        queryParams: { ...baseQuery, workflow: role === 'Teacher' ? 'attendance' : 'assessments' }
      };
    }

    if (normalized.includes('job')) {
      return {
        route: '/jobs',
        queryParams: { ...baseQuery, workflow: action.toLowerCase().includes('track') ? 'applications' : 'jobs' }
      };
    }

    if (normalized.includes('ai') || normalized.includes('tutor')) {
      return {
        route: '/ai-tutor',
        queryParams: { ...baseQuery, workflow: 'sessions' }
      };
    }

    if (normalized.includes('notice') || normalized.includes('announcement') || normalized.includes('system')) {
      if (role === 'Admin') {
        return { route: '/admin', queryParams: { ...baseQuery, workflow: 'communications' } };
      }
      return { route: '/student', queryParams: { ...baseQuery, workflow: 'services' } };
    }

    const fallback = item.actionUrl?.startsWith('/') ? item.actionUrl.split('?')[0] : '/dashboard';
    return { route: fallback, queryParams: baseQuery };
  }

  markNotificationRead(item: NotificationItem): void {
    this.api.markNotificationRead(item.id).subscribe({
      next: () => {
        this.selectedNotification.update(value => value?.id === item.id ? { ...value, isRead: true } : value);
        this.loadNotifications();
        this.loadUnread();
      }
    });
  }

  markNotificationUnread(item: NotificationItem): void {
    this.api.markNotificationUnread(item.id).subscribe({
      next: () => {
        this.selectedNotification.update(value => value?.id === item.id ? { ...value, isRead: false } : value);
        this.loadNotifications();
        this.loadUnread();
      }
    });
  }

  markAllRead(): void {
    this.api.markAllNotificationsRead().subscribe({
      next: () => {
        this.loadNotifications();
        this.loadUnread();
        this.selectedNotification.set(null);
      }
    });
  }

  clearReadNotifications(): void {
    const read = this.notifications().filter(item => item.isRead);
    read.forEach(item => this.deleteNotification(item.id));
  }

  deleteNotification(id: string): void {
    this.api.deleteNotification(id).subscribe({
      next: () => {
        if (this.selectedNotification()?.id === id) {
          this.selectedNotification.set(null);
        }
        this.loadNotifications();
        this.loadUnread();
      }
    });
  }

  notificationIcon(type: string): string {
    const normalized = type.toLowerCase();
    if (normalized.includes('assignment')) { return 'A'; }
    if (normalized.includes('quiz')) { return 'Q'; }
    if (normalized.includes('midterm')) { return 'M'; }
    if (normalized.includes('final') || normalized.includes('exam')) { return 'E'; }
    if (normalized.includes('attendance')) { return 'P'; }
    if (normalized.includes('job')) { return 'J'; }
    if (normalized.includes('ai') || normalized.includes('tutor')) { return 'AI'; }
    if (normalized.includes('result') || normalized.includes('grade')) { return 'R'; }
    return 'S';
  }

  notificationCategory(type: string): string {
    const normalized = type.toLowerCase();
    if (normalized.includes('assignment')) { return 'Assignment'; }
    if (normalized.includes('quiz')) { return 'Quiz'; }
    if (normalized.includes('midterm')) { return 'Midterm'; }
    if (normalized.includes('final') || normalized.includes('exam')) { return 'Final Exam'; }
    if (normalized.includes('attendance')) { return 'Attendance'; }
    if (normalized.includes('job')) { return 'Job'; }
    if (normalized.includes('ai') || normalized.includes('tutor')) { return 'AI Tutor'; }
    if (normalized.includes('notice') || normalized.includes('announcement')) { return 'Academic notice'; }
    return 'System';
  }

  notificationPriority(type: string): string {
    const normalized = type.toLowerCase();
    return normalized.includes('warning') || normalized.includes('deadline') || normalized.includes('exam') || normalized.includes('result')
      ? 'Important'
      : 'Normal';
  }

  notificationActions(item: NotificationItem): string[] {
    const normalized = item.type.toLowerCase();
    const actions = ['Open Related Item'];
    if (normalized.includes('assignment')) {
      actions.push('Open Assignment', 'Upload/Resubmit', 'View Marks/Feedback');
    } else if (normalized.includes('quiz') || normalized.includes('exam') || normalized.includes('midterm') || normalized.includes('final')) {
      actions.push('Open Exam Details', 'Start/View Exam', 'Download Result/Report');
    } else if (normalized.includes('attendance')) {
      actions.push('Open Attendance Details', 'View Attendance Report');
    } else if (normalized.includes('job')) {
      actions.push('Open Job Details', 'Apply Now', 'Track Application');
    } else if (normalized.includes('ai') || normalized.includes('tutor')) {
      actions.push('Continue AI Session', 'Open Tutor Recommendation');
    } else {
      actions.push('Mark as Acknowledged');
    }

    actions.push(item.isRead ? 'Mark as Unread' : 'Mark as Read', 'Refresh', 'Delete Notification', 'Back');
    return Array.from(new Set(actions));
  }

  notificationActionHint(type: string): string {
    const category = this.notificationCategory(type);
    const hints: Record<string, string> = {
      Assignment: 'Open assignment details, upload or resubmit work, and review marks or feedback.',
      Quiz: 'Open quiz details, start/view the assessment, or download the result report when available.',
      Midterm: 'Open midterm schedule and result/report actions.',
      'Final Exam': 'Open final exam window, schedule, and result/report actions.',
      Attendance: 'Open attendance details and download attendance reports.',
      Job: 'Open job details, apply, save, or track an application.',
      'AI Tutor': 'Continue the AI tutor session or open the recommendation.',
      System: 'Open the related system panel or acknowledge the message.'
    };
    return hints[category] || hints['System'];
  }

  runNotificationAction(item: NotificationItem, action: string): void {
    if (action === 'Back') {
      this.closeNotificationDetail();
      return;
    }
    if (action === 'Refresh') {
      this.refreshNotifications();
      this.openNotificationDetail(item);
      return;
    }
    if (action === 'Delete Notification') {
      this.deleteNotification(item.id);
      return;
    }
    if (action === 'Mark as Read' || action === 'Mark as Acknowledged') {
      this.markNotificationRead(item);
      return;
    }
    if (action === 'Mark as Unread') {
      this.markNotificationUnread(item);
      return;
    }

    this.openNotification(item, action);
  }

  runSearch(): void {
    const query = this.searchQuery.trim();
    if (!query) {
      this.searchOpen.set(true);
      this.cancelAutoHide('search');
      this.searchAccessDenied.set('');
      this.searchResults.set({ query: '', results: [], suggestions: [], recentSearches: [], popularSearches: [], total: 0 });
      return;
    }

    this.searchOpen.set(true);
    this.cancelAutoHide('search');
    this.searchLoading.set(true);
    this.searchAccessDenied.set('');
    this.api.globalSearch(query, this.searchCategory, '', this.searchStatus).subscribe({
      next: value => {
        const unique = Array.from(new Map(value.results.map(item => [`${item.category}-${item.id}`, item])).values());
        this.searchResults.set({ ...value, results: unique, total: unique.length });
        this.searchLoading.set(false);
      },
      error: () => this.searchLoading.set(false)
    });
  }

  suggestSearch(): void {
    if (this.searchTimer) {
      clearTimeout(this.searchTimer);
    }
    if (this.searchQuery.trim().length >= 3) {
      this.searchTimer = setTimeout(() => this.runSearch(), 350);
    }
  }

  previewSearchResult(result: SearchResultItem): void {
    this.searchAccessDenied.set(this.searchAccessDeniedMessage(result));
    if (result.category === 'Notifications' || result.resultType === 'notification') {
      this.api.notification(result.id).subscribe({
        next: item => {
          this.selectedNotification.set(item);
          this.searchOpen.set(false);
        },
        error: () => this.selectedSearchResult.set(result)
      });
      return;
    }

    this.selectedSearchResult.set(result);
  }

  sortedSearchResults(): SearchResultItem[] {
    const results = [...(this.searchResults()?.results || [])];
    if (this.searchSort === 'Oldest') {
      return results.sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
    }
    if (this.searchSort === 'Name') {
      return results.sort((a, b) => a.title.localeCompare(b.title));
    }
    if (this.searchSort === 'Status') {
      return results.sort((a, b) => a.status.localeCompare(b.status));
    }
    if (this.searchSort === 'Relevance') {
      const query = this.searchQuery.toLowerCase();
      return results.sort((a, b) => this.relevanceScore(b, query) - this.relevanceScore(a, query));
    }
    return results.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  }

  useSearchSuggestion(suggestion: string): void {
    this.searchQuery = suggestion;
    this.runSearch();
  }

  clearRecentSearches(): void {
    this.searchResults.update(value => value ? { ...value, recentSearches: [] } : value);
  }

  private relevanceScore(result: SearchResultItem, query: string): number {
    const text = `${result.title} ${result.summary} ${result.detail} ${result.highlights.join(' ')}`.toLowerCase();
    return query && text.includes(query) ? 2 : result.highlights.length ? 1 : 0;
  }

  searchActions(result: SearchResultItem): string[] {
    const actions = (result.actions || []).filter(action => action && action.toLowerCase() !== 'preview');
    return Array.from(new Set(actions.length ? actions : [result.action || 'Open']));
  }

  primarySearchAction(result: SearchResultItem): string {
    const actions = this.searchActions(result);
    const preferred = actions.find(action => !/view details|open|preview/i.test(action));
    return preferred || actions[0] || 'Open';
  }

  secondarySearchActions(result: SearchResultItem): string[] {
    const primary = this.primarySearchAction(result);
    return this.searchActions(result).filter(action => action !== primary);
  }

  toggleSearchActions(resultId: string): void {
    this.expandedSearchActionId = this.expandedSearchActionId === resultId ? '' : resultId;
  }

  openSearchAction(result: SearchResultItem, action: string): void {
    if (result.isLocked || !result.canOpen) {
      this.selectedSearchResult.set(result);
      this.searchAccessDenied.set(this.searchAccessDeniedMessage(result));
      return;
    }

    this.searchAccessDenied.set('');

    if ((result.category === 'Notifications' || result.resultType === 'notification') && action.toLowerCase().includes('notification')) {
      this.api.notification(result.id).subscribe({
        next: item => {
          this.selectedNotification.set(item);
          this.notificationsOpen.set(false);
          this.searchOpen.set(false);
        },
        error: () => this.openSearchResult(result, action)
      });
      return;
    }

    if (action.toLowerCase().includes('preview') || action.toLowerCase().includes('detail')) {
      this.previewSearchResult(result);
      return;
    }

    this.openSearchResult(result, action);
  }

  searchAccessDeniedMessage(result: SearchResultItem): string {
    if (!result.isLocked && result.canOpen) {
      return '';
    }

    return `Access denied for "${result.title}". ${result.lockedReason || 'Your current role is not allowed to open or manage this record.'}`;
  }

  openSearchResult(result: SearchResultItem, action: string): void {
    const target = this.searchRouteTarget(result, action);
    sessionStorage.setItem('sle-search-action', JSON.stringify({
      id: result.id,
      category: result.category,
      type: result.resultType,
      title: result.title,
      action,
      workflow: target.queryParams['workflow'] || ''
    }));
    this.router.navigate([target.route], { queryParams: target.queryParams });
    this.searchOpen.set(false);
    this.selectedSearchResult.set(null);
  }

  searchRouteTarget(result: SearchResultItem, action: string): NotificationRouteTarget {
    const role = this.auth.profile()?.role || '';
    const normalized = `${result.category} ${result.resultType} ${action}`.toLowerCase();
    const baseQuery: Record<string, string> = {
      searchAction: action,
      searchId: result.id,
      searchType: result.resultType || result.category,
      searchQuery: result.title
    };

    if (normalized.includes('profile')) {
      return { route: role === 'Admin' ? '/admin' : role === 'Teacher' ? '/teacher' : '/student', queryParams: { ...baseQuery, workflow: role === 'Admin' ? 'users' : role === 'Teacher' ? 'students' : 'services' } };
    }
    if (normalized.includes('course')) {
      return { route: role === 'Admin' ? '/admin' : role === 'Teacher' ? '/teacher' : '/student', queryParams: { ...baseQuery, workflow: role === 'Admin' ? 'courses' : role === 'Teacher' ? 'reports' : 'learning' } };
    }
    if (normalized.includes('assignment') || normalized.includes('submission')) {
      return { route: role === 'Teacher' ? '/teacher' : '/student', queryParams: { ...baseQuery, workflow: 'assignments' } };
    }
    if (normalized.includes('quiz') || normalized.includes('exam') || normalized.includes('midterm') || normalized.includes('final') || normalized.includes('result')) {
      return { route: role === 'Teacher' ? '/teacher' : '/student', queryParams: { ...baseQuery, workflow: 'assessments' } };
    }
    if (normalized.includes('attendance')) {
      return { route: role === 'Admin' ? '/admin' : role === 'Teacher' ? '/teacher' : '/student', queryParams: { ...baseQuery, workflow: role === 'Teacher' ? 'attendance' : role === 'Admin' ? 'university' : 'assessments' } };
    }
    if (normalized.includes('material') || normalized.includes('learning')) {
      return { route: role === 'Teacher' ? '/teacher' : '/student', queryParams: { ...baseQuery, workflow: 'learning' } };
    }
    if (normalized.includes('service') || normalized.includes('notice') || normalized.includes('date-sheet') || normalized.includes('fee') || normalized.includes('support')) {
      return { route: role === 'Admin' ? '/admin' : '/student', queryParams: { ...baseQuery, workflow: role === 'Admin' ? 'university' : 'services' } };
    }
    if (normalized.includes('ai')) {
      return { route: '/ai-tutor', queryParams: { ...baseQuery, workflow: 'sessions' } };
    }
    if (normalized.includes('application')) {
      return { route: '/jobs', queryParams: { ...baseQuery, workflow: 'applications' } };
    }
    if (normalized.includes('job')) {
      return { route: '/jobs', queryParams: { ...baseQuery, workflow: 'jobs' } };
    }

    const fallback = result.actionUrl?.startsWith('/') ? result.actionUrl.split('?')[0] : '/dashboard';
    return { route: fallback, queryParams: baseQuery };
  }
}
