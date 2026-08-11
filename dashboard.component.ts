import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { ApiService } from '../../core/api.service';
import { ActivityItem, AnalyticsMetric, CourseSummary } from '../../core/models';

@Component({
  selector: 'sle-dashboard',
  standalone: true,
  template: `
    <div class="page-title">
      <div>
        <span class="eyebrow">Operational dashboard</span>
        <h1>{{ title() }}</h1>
        <p>{{ subtitle() }}</p>
      </div>
      <div class="split-actions">
        <button class="app-button secondary" type="button" (click)="loadDashboard()">Refresh</button>
        <button class="app-button secondary" type="button" (click)="exportReport()">Export report</button>
        <button class="app-button" type="button" (click)="createAction()">Create action</button>
      </div>
    </div>
    <small class="eyebrow">Last updated: {{ lastUpdated }}</small>

    <section class="metric-grid">
      @for (metric of displayMetrics(); track metric.label) {
        <article class="metric-card">
          <span>{{ metric.label }}</span>
          <strong>{{ metric.value }}{{ metric.unit }}</strong>
          <small>{{ metric.changePercent >= 0 ? '+' : '' }}{{ metric.changePercent }}%</small>
        </article>
      }
    </section>

    <section class="content-grid">
      <article class="panel">
        <h2>Priority learning streams</h2>
        <ul class="item-list">
          @for (course of displayCourses(); track course.code) {
            <li class="item-row">
              <strong>{{ course.code }} - {{ course.title }}</strong>
              <small>{{ course.department }} - {{ course.enrolledStudents }} learners</small>
              <span class="status-pill">{{ course.completionRate }}% complete</span>
            </li>
          }
        </ul>
      </article>

      <article class="panel">
        <h2>AI and reporting signals</h2>
        <ul class="item-list">
          @for (signalItem of displayActivity(); track signalItem.title) {
            <li class="item-row">
              <strong>{{ signalItem.title }}</strong>
              <small>{{ signalItem.detail }}</small>
            </li>
          }
        </ul>
      </article>
    </section>
  `
})
export class DashboardComponent {
  private readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly role = computed(() => this.auth.profile()?.role || 'Student');
  readonly liveMetrics = signal<AnalyticsMetric[]>([]);
  readonly liveCourses = signal<CourseSummary[]>([]);
  readonly liveActivity = signal<ActivityItem[]>([]);
  lastUpdated = 'Not refreshed yet';

  constructor() {
    this.loadDashboard();
  }

  readonly title = computed(() => {
    if (this.role() === 'Admin') {
      return 'Institution control center';
    }

    if (this.role() === 'Teacher') {
      return 'Teaching and performance overview';
    }

    return 'Student learning command center';
  });

  readonly subtitle = computed(() => {
    if (this.role() === 'Admin') {
      return 'Monitor users, academic operations, system health, reports, and settings.';
    }

    if (this.role() === 'Teacher') {
      return 'Track courses, grading, attendance, assessments, and learner outcomes.';
    }

    return 'Resume your courses, assignments, video lectures, AI tutoring, exams, and career matches.';
  });

  readonly displayMetrics = computed(() => this.liveMetrics());
  readonly displayCourses = computed(() => this.liveCourses());
  readonly displayActivity = computed(() => this.liveActivity());

  loadDashboard(): void {
    this.api.dashboard(this.role()).subscribe({
      next: dashboard => {
        this.liveMetrics.set(dashboard.metrics);
        this.liveCourses.set(dashboard.courses);
        this.liveActivity.set(dashboard.recentActivity || []);
        this.lastUpdated = new Date().toLocaleTimeString();
      },
      error: () => {
        this.liveMetrics.set([{ label: 'API status', value: 0, unit: '', changePercent: 0 }]);
        this.liveCourses.set([]);
        this.liveActivity.set([{ type: 'error', title: 'API unavailable', detail: 'Start the .NET API to load live dashboard data.', occurredAt: new Date().toISOString() }]);
      }
    });
  }

  exportReport(): void {
    const rows = [
      ['Metric', 'Value', 'Change'],
      ...this.displayMetrics().map(metric => [metric.label, `${metric.value}${metric.unit}`, `${metric.changePercent}%`])
    ];
    const csv = rows.map(row => row.map(value => `"${String(value).replaceAll('"', '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `smart-learning-${this.role().toLowerCase()}-dashboard.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  createAction(): void {
    const route = this.role() === 'Admin' ? '/admin' : this.role() === 'Teacher' ? '/teacher' : '/student';
    void this.router.navigateByUrl(route);
  }
}
