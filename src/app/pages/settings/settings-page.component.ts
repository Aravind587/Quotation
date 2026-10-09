import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IconComponent } from '../../shared/icon.component';
import { SettingsService } from '../../services/settings.service';
import { Settings } from '../../models';

@Component({
  selector: 'app-settings-page',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  styles: [`
    .label { display: block; font-size: 0.7rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; color: #78716c; margin-bottom: 0.25rem; }
    .input-field { width: 100%; border: 1px solid #e7e5e4; border-radius: 0.5rem; padding: 0.5rem 0.75rem; font-size: 0.875rem; }
    .input-field:focus { outline: none; box-shadow: 0 0 0 2px #5c4a1e40; border-color: #5c4a1e; }
    .btn-olive { background: #5c4a1e; color: white; }
    .btn-olive:hover { background: #6e5924; }
  `],
  template: `
    <div class="px-6 py-8 max-w-3xl mx-auto">

      <div class="flex items-start justify-between mb-6">
        <div>
          <h1 class="text-2xl font-bold text-stone-800">Company Settings</h1>
          <p class="text-stone-500 text-sm mt-1">Configure your company information for quotation documents.</p>
        </div>
        <div class="flex gap-2 shrink-0">
          <button
            class="px-4 py-2 text-sm border border-stone-300 rounded-lg text-stone-700 hover:bg-stone-50 transition-colors font-medium"
            (click)="resetSettings()">
            Reset
          </button>
          <button
            class="px-4 py-2 text-sm rounded-lg text-white font-semibold transition-colors btn-olive"
            style="background:#5c4a1e"
            (click)="saveSettings()">
            Save Settings
          </button>
        </div>
      </div>

      @if (saved()) {
        <div class="mb-4 px-4 py-3 bg-green-50 border border-green-200 rounded-lg text-green-700 text-sm flex items-center gap-2">
          <app-icon name="CheckCircle2" [size]="16" />
          Settings saved successfully.
        </div>
      }

      <!-- Company Information card -->
      <div class="bg-white rounded-xl shadow-card p-6 mb-6">
        <p class="text-sm font-semibold text-stone-500 uppercase tracking-wide mb-4">Company Information</p>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">

          <div>
            <label class="label">Company Name</label>
            <input class="input-field" type="text" [(ngModel)]="form.companyName" />
          </div>

          <div>
            <label class="label">Tagline / Slogan</label>
            <input class="input-field" type="text" [(ngModel)]="form.companyTagline" />
          </div>

          <div>
            <label class="label">Phone</label>
            <input class="input-field" type="tel" [(ngModel)]="form.companyPhone" />
          </div>

          <div>
            <label class="label">Email</label>
            <input class="input-field" type="email" [(ngModel)]="form.companyEmail" />
          </div>

          <div>
            <label class="label">Website</label>
            <input class="input-field" type="url" [(ngModel)]="form.companyWebsite" />
          </div>

          <div>
            <label class="label">GST Registration Number</label>
            <input class="input-field" type="text" [(ngModel)]="form.companyGST" />
          </div>

        </div>

        <div>
          <label class="label">Full Address</label>
          <textarea class="input-field" rows="3" [(ngModel)]="form.companyAddress"></textarea>
        </div>
      </div>

      <!-- Quotation Settings card -->
      <div class="bg-white rounded-xl shadow-card p-6 mb-6">
        <p class="text-sm font-semibold text-stone-500 uppercase tracking-wide mb-4">Quotation Settings</p>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label class="label">GST %</label>
            <input class="input-field" type="number" [(ngModel)]="form.gstPercent" min="0" max="100" />
          </div>
          <div>
            <label class="label">Quotation Validity (days)</label>
            <input class="input-field" type="number" [(ngModel)]="form.quotationValidityDays" min="1" />
          </div>
        </div>
      </div>

      <!-- Company Logo card -->
      <div class="bg-white rounded-xl shadow-card p-6 mb-6">
        <p class="text-sm font-semibold text-stone-500 uppercase tracking-wide mb-4">Company Logo</p>

        <div class="border-2 border-dashed border-stone-200 rounded-xl p-8 flex flex-col items-center justify-center gap-3 cursor-pointer hover:border-stone-400 transition-colors"
             (click)="logoInput.click()">
          @if (logoPreview()) {
            <img [src]="logoPreview()" alt="Company logo" class="max-h-24 object-contain" />
          } @else {
            <app-icon name="Building2" [size]="32" />
            <p class="text-stone-500 text-sm">Click to upload logo</p>
            <p class="text-stone-400 text-xs">PNG, JPG or SVG recommended</p>
          }
        </div>

        <input #logoInput type="file" accept="image/*" class="hidden"
               (change)="onLogoChange($event)" />
      </div>

    </div>
  `,
})
export class SettingsPageComponent implements OnInit {
  private settingsService = inject(SettingsService);

  saved = signal(false);
  logoPreview = signal<string | null>(null);

  form: Settings = { ...this.settingsService.settings() };

  ngOnInit(): void {
    this.form = { ...this.settingsService.settings() };
  }

  saveSettings(): void {
    this.settingsService.updateSettings({ ...this.form });
    this.saved.set(true);
    setTimeout(() => this.saved.set(false), 2500);
  }

  resetSettings(): void {
    this.settingsService.resetToDefaults();
    this.form = { ...this.settingsService.settings() };
  }

  onLogoChange(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      this.logoPreview.set(e.target?.result as string);
    };
    reader.readAsDataURL(file);
  }
}
