import { Routes } from '@angular/router';
import { authGuard } from './core/auth.guard';
import { LoginComponent } from './pages/auth/login.component';
import { LayoutComponent } from './pages/shell/layout.component';
import { DashboardComponent } from './pages/dashboard/dashboard.component';
import { StudentPortalComponent } from './pages/student/student-portal.component';
import { TeacherPortalComponent } from './pages/teacher/teacher-portal.component';
import { AdminPortalComponent } from './pages/admin/admin-portal.component';
import { AiTutorComponent } from './pages/ai/ai-tutor.component';
import { JobPortalComponent } from './pages/jobs/job-portal.component';
import { ProfileComponent } from './pages/profile/profile.component';

export const routes: Routes = [
  { path: 'login', component: LoginComponent },
  {
    path: '',
    component: LayoutComponent,
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      { path: 'dashboard', component: DashboardComponent },
      { path: 'student', component: StudentPortalComponent },
      { path: 'teacher', component: TeacherPortalComponent },
      { path: 'admin', component: AdminPortalComponent },
      { path: 'ai-tutor', component: AiTutorComponent },
      { path: 'jobs', component: JobPortalComponent },
      { path: 'profile', component: ProfileComponent }
    ]
  },
  { path: '**', redirectTo: 'dashboard' }
];
