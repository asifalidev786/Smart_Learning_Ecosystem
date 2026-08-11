import { HttpInterceptorFn } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { tap } from 'rxjs';
import { ApiService } from './api.service';
import { AuthResponse, LoginRequest, UserProfile } from './models';

const tokenKey = 'sle_access_token';
const profileKey = 'sle_profile';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);

  readonly token = signal<string | null>(localStorage.getItem(tokenKey));
  readonly profile = signal<UserProfile | null>(readProfile());
  readonly isAuthenticated = computed(() => Boolean(this.token() && this.profile() && !isExpired(this.token())));

  constructor() {
    if (this.token() && isExpired(this.token())) {
      this.clearSession();
    }
  }

  login(request: LoginRequest) {
    return this.api.login(request).pipe(
      tap((response: AuthResponse) => {
        localStorage.setItem(tokenKey, response.accessToken);
        localStorage.setItem(profileKey, JSON.stringify(response.profile));
        this.token.set(response.accessToken);
        this.profile.set(response.profile);
      })
    );
  }

  refreshProfile(): void {
    if (!this.token()) {
      return;
    }

    this.api.me().subscribe({
      next: profile => {
        localStorage.setItem(profileKey, JSON.stringify(profile));
        this.profile.set(profile);
      },
      error: () => {
        this.clearSession();
        void this.router.navigateByUrl('/login');
      }
    });
  }

  logout(): void {
    this.clearSession();
    void this.router.navigateByUrl('/login');
  }

  private clearSession(): void {
    localStorage.removeItem(tokenKey);
    localStorage.removeItem(profileKey);
    this.token.set(null);
    this.profile.set(null);
  }
}

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);
  const token = auth.token();

  if (!token) {
    return next(request);
  }

  return next(request.clone({
    setHeaders: {
      Authorization: `Bearer ${token}`
    }
  }));
};

function readProfile(): UserProfile | null {
  const raw = localStorage.getItem(profileKey);
  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw) as UserProfile;
  } catch {
    localStorage.removeItem(profileKey);
    return null;
  }
}

function isExpired(token: string | null): boolean {
  if (!token) {
    return true;
  }

  const payload = token.split('.')[1];
  if (!payload) {
    return true;
  }

  try {
    const normalized = normalizeBase64Url(payload);
    const decoded = JSON.parse(atob(normalized)) as { exp?: number };
    return typeof decoded.exp !== 'number' || decoded.exp * 1000 <= Date.now();
  } catch {
    return true;
  }
}

function normalizeBase64Url(value: string): string {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const padding = normalized.length % 4;
  return padding === 0 ? normalized : normalized.padEnd(normalized.length + 4 - padding, '=');
}
