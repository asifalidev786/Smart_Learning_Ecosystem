import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/auth.service';
import { ApiService } from '../../core/api.service';
import { SecurityNotice } from '../../core/models';
import { ProfileAvatarService } from '../../core/profile-avatar.service';

@Component({
  selector: 'sle-profile',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="page-title">
      <div>
        <span class="eyebrow">Profile management</span>
        <h1>{{ auth.profile()?.fullName || 'User profile' }}</h1>
        <p>Manage role identity, department, tenant, communication preferences, and security settings.</p>
      </div>
      <div class="split-actions">
        <button class="app-button secondary" type="button" (click)="refresh()">Refresh</button>
        <button class="app-button" type="button" (click)="save()">Save changes</button>
      </div>
    </div>
    <small class="eyebrow">{{ refreshing() ? 'Refreshing...' : 'Last updated: ' + lastUpdated }}</small>
    @if (message()) {
      <p class="action-message">{{ message() }}</p>
    }

    <section class="content-grid">
      <article class="panel">
        <div class="profile-card" style="margin-bottom:16px;">
          @if (avatar.avatarFor(auth.profile())) {
            <img class="avatar" [src]="avatar.avatarFor(auth.profile())" alt="Profile picture preview">
          } @else {
            <span class="avatar">{{ initials() }}</span>
          }
          <div>
            <h2>{{ auth.profile()?.fullName }}</h2>
            <p>{{ auth.profile()?.role }} - {{ auth.profile()?.institutionalId }}</p>
            <span class="status-pill">{{ auth.profile()?.isActive ? 'Active' : 'Blocked' }}</span>
          </div>
        </div>
        <h2>Account</h2>
        <form class="profile-form">
          <label>
            Profile picture
            <input type="file" name="avatar" accept="image/*" (change)="selectAvatar($event)">
          </label>
          <div class="split-actions">
            <button class="app-button secondary" type="button" (click)="removeAvatar()" [disabled]="!avatar.avatarFor(auth.profile())">Remove picture</button>
            <small class="avatar-note">Synced to your SLE account and cached for this signed-in user.</small>
          </div>
          <label>
            Full name
            <input name="fullName" [(ngModel)]="fullName">
          </label>
          <label>
            Department
            <input name="department" [(ngModel)]="department">
          </label>
          <div class="item-row"><strong>Email</strong><small>{{ auth.profile()?.email }}</small></div>
          <div class="item-row"><strong>ID</strong><small>{{ auth.profile()?.institutionalId }}</small></div>
          <div class="item-row"><strong>Role</strong><small>{{ auth.profile()?.role }}</small></div>
          <div class="item-row"><strong>Tenant</strong><small>{{ auth.profile()?.tenantId }}</small></div>
        </form>
      </article>

      <article class="panel">
        <h2>Security posture</h2>
        <ul class="item-list">
          <li class="item-row"><strong>JWT session</strong><small>Active bearer token stored for API calls.</small></li>
          @for (notice of securityNotices(); track notice.id) {
            <li class="item-row"><strong>{{ notice.severity }} - {{ notice.title }}</strong><small>{{ notice.body }}</small></li>
          }
        </ul>
      </article>
    </section>
  `,
  styles: [`
    .profile-form {
      display: grid;
      gap: 12px;
    }

    label {
      color: var(--muted);
      display: grid;
      gap: 7px;
      font-weight: 800;
    }

    input {
      background: var(--surface-muted);
      border: 1px solid var(--border);
      border-radius: 8px;
      color: var(--text);
      min-height: 44px;
      padding: 0 12px;
      width: 100%;
    }

    .avatar-note {
      align-self: center;
      color: var(--muted);
    }
  `]
})
export class ProfileComponent {
  private readonly api = inject(ApiService);
  readonly auth = inject(AuthService);
  readonly avatar = inject(ProfileAvatarService);
  readonly message = signal('');
  readonly securityNotices = signal<SecurityNotice[]>([]);
  readonly refreshing = signal(false);
  fullName = this.auth.profile()?.fullName || '';
  department = this.auth.profile()?.department || '';
  lastUpdated = 'Not refreshed yet';

  constructor() {
    this.refresh();
  }

  refresh(): void {
    this.refreshing.set(true);
    this.auth.refreshProfile();
    this.api.securityNotices().subscribe({
      next: notices => { this.securityNotices.set(notices); this.lastUpdated = new Date().toLocaleTimeString(); this.refreshing.set(false); },
      error: () => this.refreshing.set(false)
    });
  }

  initials(): string {
    return (this.auth.profile()?.fullName || 'SL')
      .split(' ')
      .map(part => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
  }

  selectAvatar(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) { return; }
    if (!file.type.startsWith('image/')) {
      this.message.set('Choose a valid image file for the profile picture.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      this.message.set('Profile picture must be 2 MB or smaller.');
      return;
    }
    const profile = this.auth.profile();
    if (!profile) {
      this.message.set('Sign in before uploading a profile picture.');
      return;
    }

    const previewUrl = URL.createObjectURL(file);
    this.avatar.save(profile, previewUrl);
    this.message.set('Uploading profile picture...');
    this.api.uploadProfilePicture(file).subscribe({
      next: () => {
        this.avatar.save(profile, `${this.api.profilePictureUrl(profile.id)}?v=${Date.now()}`);
        this.message.set('Profile picture synced for this account.');
      },
      error: () => {
        this.avatar.remove(profile);
        URL.revokeObjectURL(previewUrl);
        this.message.set('Profile picture upload failed. Please confirm the API is running.');
      }
    });
  }

  removeAvatar(): void {
    const profile = this.auth.profile();
    this.avatar.remove(profile);
    this.api.removeProfilePicture().subscribe({
      next: () => this.message.set('Profile picture removed for this account.'),
      error: () => this.message.set('Local preview removed. API picture removal could not be confirmed.')
    });
  }

  save(): void {
    this.message.set('Saving profile...');
    this.api.updateProfile(this.fullName, this.department).subscribe({
      next: profile => {
        localStorage.setItem('sle_profile', JSON.stringify(profile));
        this.auth.profile.set(profile);
        this.message.set('Profile saved successfully.');
      },
      error: () => this.message.set('Profile save failed. Please confirm the API is running.')
    });
  }
}
