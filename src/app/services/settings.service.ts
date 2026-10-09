import { Injectable, signal, effect } from '@angular/core';
import { Settings } from '../models';
import settingsData from '../data/settings.json';

const STORAGE_KEY = 'iq_settings_v1';

@Injectable({ providedIn: 'root' })
export class SettingsService {
  private _settings = signal<Settings>({ ...(settingsData as Settings) });

  readonly settings = this._settings.asReadonly();

  constructor() {
    this._loadFromStorage();
    // effect is registered after _loadFromStorage() so it captures the already-loaded state,
    // not the initial default value
    effect(() => {
      const data = this._settings();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    }, { allowSignalWrites: true });
  }

  updateSettings(partial: Partial<Settings>): void {
    this._settings.update(s => ({ ...s, ...partial }));
  }

  resetToDefaults(): void {
    this._settings.set({ ...(settingsData as Settings) });
  }

  private _loadFromStorage(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const data: Partial<Settings> = JSON.parse(raw);
      if (data && typeof data === 'object') {
        this._settings.update(s => ({ ...s, ...data }));
      }
    } catch { /* corrupt storage — start fresh */ }
  }
}
