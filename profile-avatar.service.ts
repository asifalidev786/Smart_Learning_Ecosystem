import { Injectable, signal } from '@angular/core';
import { UserProfile } from './models';

const legacyAvatarKey = 'sle_profile_avatar';
const avatarPrefix = 'sle_profile_avatar_';

@Injectable({ providedIn: 'root' })
export class ProfileAvatarService {
  readonly version = signal(0);

  constructor() {
    localStorage.removeItem(legacyAvatarKey);
    window.addEventListener('storage', event => {
      if (event.key?.startsWith(avatarPrefix)) {
        this.bump();
      }
    });
  }

  avatarFor(profile: Pick<UserProfile, 'id' | 'institutionalId' | 'email'> | null | undefined): string {
    this.version();
    if (!profile) {
      return '';
    }

    return localStorage.getItem(this.keyFor(profile)) || '';
  }

  save(profile: Pick<UserProfile, 'id' | 'institutionalId' | 'email'>, dataUrl: string): void {
    localStorage.setItem(this.keyFor(profile), dataUrl);
    this.bump();
  }

  remove(profile: Pick<UserProfile, 'id' | 'institutionalId' | 'email'> | null | undefined): void {
    if (!profile) {
      return;
    }

    localStorage.removeItem(this.keyFor(profile));
    this.bump();
  }

  keyFor(profile: Pick<UserProfile, 'id' | 'institutionalId' | 'email'>): string {
    const identity = profile.id || profile.institutionalId || profile.email || 'anonymous';
    return `${avatarPrefix}${identity}`;
  }

  private bump(): void {
    this.version.update(value => value + 1);
  }
}
