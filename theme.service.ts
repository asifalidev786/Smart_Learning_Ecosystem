import { Injectable, signal } from '@angular/core';

export type ThemeMode = 'light' | 'dark';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly mode = signal<ThemeMode>((localStorage.getItem('sle_theme') as ThemeMode) || 'light');

  constructor() {
    this.apply(this.mode());
  }

  toggle(): void {
    this.apply(this.mode() === 'light' ? 'dark' : 'light');
  }

  private apply(mode: ThemeMode): void {
    this.mode.set(mode);
    localStorage.setItem('sle_theme', mode);
    document.documentElement.dataset['theme'] = mode;
  }
}
