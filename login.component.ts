import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { UserRole } from '../../core/models';

@Component({
  selector: 'sle-login',
  standalone: true,
  imports: [FormsModule],
  template: `
    <main class="login-page">
      <section class="login-shell">
        <div class="intro">
          <img class="poster" src="assets/branding/sle-login-poster.svg" alt="SLE Smart Learning Ecosystem login poster">
        </div>

        <form class="login-card" (ngSubmit)="submit()">
          <img class="brand-logo-full" src="assets/branding/sle-logo-full.svg" alt="SLE Smart Learning Ecosystem">
          <span class="eyebrow">Welcome back</span>
          <h2>Sign in</h2>
          <p class="card-subtitle">Learn. Connect. Succeed.</p>
          <label>
            Role
            <select name="role" [(ngModel)]="role">
              <option value="Student">Student</option>
              <option value="Teacher">Teacher</option>
              <option value="Admin">Admin</option>
            </select>
          </label>
          <label>
            Email
            <input name="email" type="email" [(ngModel)]="email" autocomplete="email">
          </label>
          <label>
            Password
            <input name="password" type="password" [(ngModel)]="password" autocomplete="current-password">
          </label>
          @if (error()) {
            <p class="error">{{ error() }}</p>
          }
          <button class="app-button" type="submit">Enter workspace</button>
          <p class="hint">Demo password: P&#64;ssw0rd!</p>
          <div class="reset-box">
            <button class="app-button secondary" type="button" (click)="requestReset()">Forgot password</button>
            <label>
              Reset code
              <input name="resetCode" [(ngModel)]="resetCode">
            </label>
            <label>
              New password
              <input name="newPassword" type="password" [(ngModel)]="newPassword">
            </label>
            <button class="app-button secondary" type="button" (click)="confirmReset()">Reset password</button>
          </div>
        </form>
      </section>
    </main>
  `,
  styles: [`
    .login-page {
      background:
        radial-gradient(circle at top left, color-mix(in srgb, var(--brand-sky) 18%, transparent), transparent 34%),
        radial-gradient(circle at bottom right, color-mix(in srgb, var(--accent) 18%, transparent), transparent 32%),
        var(--bg);
      display: grid;
      min-height: 100vh;
      place-items: center;
      padding: 24px;
    }

    .login-shell {
      display: grid;
      grid-template-columns: minmax(0, 1.1fr) minmax(320px, 420px);
      gap: 28px;
      width: min(1080px, 100%);
    }

    .intro {
      align-self: center;
    }

    .poster {
      border-radius: 20px;
      box-shadow: 0 28px 80px color-mix(in srgb, #0b1f46 28%, transparent);
      display: block;
      max-height: 760px;
      object-fit: contain;
      width: 100%;
    }

    .login-card {
      background: color-mix(in srgb, var(--surface) 96%, transparent);
      border: 1px solid var(--border);
      border-radius: 20px;
      box-shadow: var(--shadow);
      display: grid;
      gap: 14px;
      padding: 28px;
    }

    .login-card h2 {
      margin: 0 0 6px;
    }

    .login-card .brand-logo-full {
      justify-self: center;
      margin-bottom: 6px;
      max-width: 210px;
    }

    .card-subtitle {
      color: var(--muted);
      margin: -8px 0 4px;
      text-align: center;
    }

    label {
      color: var(--muted);
      display: grid;
      gap: 7px;
      font-weight: 800;
    }

    input,
    select {
      background: var(--surface-muted);
      border: 1px solid var(--border);
      border-radius: 8px;
      color: var(--text);
      min-height: 44px;
      padding: 0 12px;
      width: 100%;
    }

    .error {
      color: var(--danger);
      font-weight: 800;
      margin: 0;
    }

    .hint {
      color: var(--muted);
      margin: 0;
      text-align: center;
    }

    .reset-box {
      border-top: 1px solid var(--border);
      display: grid;
      gap: 10px;
      padding-top: 12px;
    }

    @media (max-width: 820px) {
      .login-shell {
        grid-template-columns: 1fr;
      }
    }
  `]
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);

  readonly error = signal('');
  role: UserRole = 'Student';
  email = 'student@sle.edu';
  password = 'P@ssw0rd!';
  resetCode = '';
  newPassword = 'P@ssw0rd!';

  submit(): void {
    this.error.set('');
    this.auth.login({ email: this.email, password: this.password, role: this.role }).subscribe({
      next: () => void this.router.navigateByUrl('/dashboard'),
      error: () => this.error.set('The selected role, email, or password could not be verified.')
    });
  }

  requestReset(): void {
    this.api.requestPasswordReset(this.email).subscribe({
      next: () => this.error.set('Reset requested. Check the recovery instructions configured by administration.'),
      error: () => this.error.set('Could not request password reset.')
    });
  }

  confirmReset(): void {
    this.api.confirmPasswordReset(this.email, this.resetCode, this.newPassword).subscribe({
      next: () => this.error.set('Password reset. Sign in with the new password.'),
      error: () => this.error.set('Reset code is invalid or expired.')
    });
  }
}
