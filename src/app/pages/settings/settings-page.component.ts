import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../../shared/icon.component';
import { SettingsService } from '../../services/settings.service';
import { ProjectService } from '../../services/project.service';
import { CartService } from '../../services/cart.service';
import { PaymentMilestone, QualityFinishRate, Settings } from '../../models';
import { QUALITY_TIERS, STANDARD_PAYMENT_SCHEDULE } from '../../data/rateCard';

type SettingsTab = 'company' | 'products' | 'payments' | 'terms';

@Component({
  selector: 'app-settings-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, IconComponent],
  styles: [`
    .label { display: block; font-size: 0.7rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; color: #78716c; margin-bottom: 0.25rem; }
    .input-field { width: 100%; border: 1px solid #e7e5e4; border-radius: 0.5rem; padding: 0.5rem 0.75rem; font-size: 0.875rem; }
    .input-field:focus { outline: none; box-shadow: 0 0 0 2px #5c4a1e40; border-color: #5c4a1e; }
    .btn-olive { background: #5c4a1e; color: white; }
    .btn-olive:hover { background: #6e5924; }
  `],
  template: `
    <div class="min-h-[calc(100vh-3.5rem)]">
      <div class="grid grid-cols-1 lg:grid-cols-[240px_minmax(0,1fr)] items-stretch">
        <aside class="bg-white border-b border-stone-200 p-3 lg:border-b-0 lg:border-r lg:min-h-[calc(100vh-3.5rem)] lg:sticky lg:top-14 lg:h-[calc(100vh-3.5rem)]">
          <p class="px-3 pt-2 pb-3 text-[10px] font-bold uppercase tracking-widest text-stone-400">Workspace</p>
          <nav class="grid grid-cols-2 lg:grid-cols-1 gap-1">
            @for (tab of projectFilters; track tab.key) {
              <a
                [routerLink]="['/projects']"
                [queryParams]="{ status: tab.key }"
                class="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium text-stone-600 hover:bg-stone-50 hover:text-stone-900 transition-colors">
                <span>{{ tab.label }}</span>
                <span class="min-w-6 text-center px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-stone-100 text-stone-500">
                  {{ getProjectCount(tab.key) }}
                </span>
              </a>
            }
            <a
              routerLink="/settings"
              aria-current="page"
              class="w-full flex items-center px-3 py-2.5 rounded-xl text-sm font-semibold bg-amber-50 text-amber-950 lg:mt-2 lg:border-t lg:border-stone-100 lg:rounded-t-none">
              Settings
            </a>
          </nav>
        </aside>

        <section class="min-w-0 px-4 sm:px-6 py-6 lg:px-8 lg:py-8">
        <div class="max-w-3xl mx-auto">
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

      <nav aria-label="Settings sections" class="flex gap-1 overflow-x-auto rounded-xl border border-stone-200 bg-white p-1.5 mb-6 shadow-sm">
        @for (tab of settingsTabs; track tab.id) {
          <button
            type="button"
            [attr.aria-pressed]="activeSettingsTab() === tab.id"
            [class]="'shrink-0 px-4 py-2.5 rounded-lg text-sm font-semibold transition-colors ' +
              (activeSettingsTab() === tab.id
                ? 'bg-amber-900 text-white shadow-sm'
                : 'text-stone-500 hover:bg-stone-50 hover:text-stone-800')"
            (click)="activeSettingsTab.set(tab.id)">
            {{ tab.label }}
          </button>
        }
      </nav>

      @if (activeSettingsTab() === 'company') {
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
      }

      @if (activeSettingsTab() === 'payments') {
      <!-- Bank Details card -->
      <div class="bg-white rounded-xl shadow-card p-6 mb-6">
        <p class="text-sm font-semibold text-stone-500 uppercase tracking-wide mb-4">Bank Transfer &amp; Payment Details</p>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label class="label">Bank Name</label>
            <input class="input-field" type="text" [(ngModel)]="form.bankName" placeholder="HDFC Bank" />
          </div>
          <div>
            <label class="label">Account Number</label>
            <input class="input-field" type="text" [(ngModel)]="form.accountNumber" placeholder="50200012345678" />
          </div>
          <div>
            <label class="label">IFSC Code</label>
            <input class="input-field" type="text" [(ngModel)]="form.ifscCode" placeholder="HDFC0001234" />
          </div>
          <div>
            <label class="label">Branch Name</label>
            <input class="input-field" type="text" [(ngModel)]="form.branch" placeholder="Jubilee Hills, Hyderabad" />
          </div>
        </div>
      </div>
      }

      @if (activeSettingsTab() === 'company') {
      <!-- Quotation Settings card -->
      <div class="bg-white rounded-xl shadow-card p-6 mb-6">
        <p class="text-sm font-semibold text-stone-500 uppercase tracking-wide mb-4">Quotation Settings</p>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label class="label">GST % (Modular)</label>
            <input class="input-field" type="number" [(ngModel)]="form.gstPercent" min="0" max="100" />
          </div>
          <div>
            <label class="label">Default Discount %</label>
            <input class="input-field" type="number" [(ngModel)]="form.defaultDiscountPercent" min="0" max="100" />
            <p class="text-[11px] text-stone-400 mt-1">Applies across all spaces &amp; selected products when saved.</p>
          </div>
          <div>
            <label class="label">Quotation Validity (days)</label>
            <input class="input-field" type="number" [(ngModel)]="form.quotationValidityDays" min="1" />
          </div>
        </div>
      </div>
      }

      @if (activeSettingsTab() === 'products') {
      <div class="bg-white rounded-2xl shadow-card border border-stone-200/80 overflow-hidden mb-6">
        <div class="px-6 py-5 border-b border-stone-100 bg-gradient-to-r from-amber-50/80 via-white to-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p class="text-[10px] font-bold uppercase tracking-[0.16em] text-amber-800 mb-1">Product catalog</p>
            <h2 class="text-lg font-bold text-stone-900">Quality &amp; Finish Pricing</h2>
            <p class="text-xs text-stone-500 mt-1">Choose a quality, then manage the finishes and rates shown for products.</p>
          </div>
          <span class="inline-flex items-center gap-1.5 self-start sm:self-auto px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-semibold">
            <span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
            Auto-saved
          </span>
        </div>

        <div class="space-y-5 p-5 sm:p-6">
          <section class="rounded-xl border border-stone-200 bg-stone-50/70 p-4 sm:p-5">
            <div class="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
              <div class="min-w-0">
                <div class="flex items-center gap-2 mb-1">
                  <span class="w-6 h-6 rounded-full bg-amber-900 text-white flex items-center justify-center text-xs font-bold">1</span>
                  <h3 class="text-sm font-bold text-stone-900">Add a quality</h3>
                </div>
                <p class="text-xs text-stone-500 mb-3">Create a quality first. It will be available in the finish form and product selectors.</p>
                <div class="flex flex-wrap gap-2">
                  @for (quality of standardQualities; track quality) {
                    <span class="px-2.5 py-1 rounded-full bg-white border border-stone-200 text-stone-600 text-xs font-medium">{{ quality }}</span>
                  }
                  @for (quality of form.customQualityTiers ?? []; track quality) {
                    <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-950 text-xs font-semibold">
                      {{ quality }}
                      <button
                        type="button"
                        class="text-amber-700 hover:text-red-600"
                        [attr.aria-label]="'Remove ' + quality"
                        (click)="removeQuality(quality)">
                        ×
                      </button>
                    </span>
                  }
                </div>
              </div>

              <div class="w-full lg:max-w-md shrink-0">
                <label class="label" for="newQualityName">Quality name</label>
                <div class="flex gap-2">
                  <input
                    id="newQualityName"
                    class="input-field bg-white"
                    type="text"
                    [(ngModel)]="newQualityName"
                    maxlength="40"
                    placeholder="e.g. Signature" />
                  <button
                    type="button"
                    class="shrink-0 px-4 py-2 text-sm rounded-lg text-white font-semibold btn-olive"
                    (click)="addQuality()">
                    Add quality
                  </button>
                </div>
                @if (qualityEditorError()) {
                  <p class="text-xs text-red-600 mt-2">{{ qualityEditorError() }}</p>
                }
              </div>
            </div>
          </section>

          <section class="rounded-xl border border-amber-200/80 bg-white p-4 sm:p-5">
            <div class="flex items-center gap-2 mb-1">
              <span class="w-6 h-6 rounded-full bg-amber-100 text-amber-950 flex items-center justify-center text-xs font-bold">2</span>
              <h3 class="text-sm font-bold text-stone-900">Add a finish and price</h3>
            </div>
            <p class="text-xs text-stone-500 mb-4">Select a quality first, then enter the finish name and its rate.</p>

            <div class="grid grid-cols-1 md:grid-cols-[minmax(180px,0.8fr)_minmax(180px,1fr)_160px_minmax(124px,auto)] gap-3 items-end rounded-xl bg-stone-50 p-3">
              <label class="block">
                <span class="label">Quality</span>
                <select class="input-field bg-white" [(ngModel)]="selectedFinishQuality" name="selectedFinishQuality">
                  @for (quality of qualityNames; track quality) {
                    <option [value]="quality">{{ quality }}</option>
                  }
                </select>
              </label>
              <label class="block">
                <span class="label">Finish name</span>
                <input class="input-field bg-white" type="text" [(ngModel)]="newFinishName" maxlength="60" placeholder="e.g. Textured veneer" />
              </label>
              <label class="block">
                <span class="label">Price / sft (₹)</span>
                <input class="input-field bg-white" type="number" [(ngModel)]="newFinishRate" min="0" step="1" placeholder="0" />
              </label>
              <button
                type="button"
                class="min-w-[124px] whitespace-nowrap inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm rounded-lg text-white font-semibold btn-olive shadow-sm"
                (click)="addFinishRate()">
                <app-icon name="Plus" [size]="14" />
                Add finish
              </button>
            </div>

            @if (finishEditorError()) {
              <p class="text-xs text-red-600 mt-2">{{ finishEditorError() }}</p>
            }

            <div class="mt-4">
              <div class="flex items-center justify-between mb-2">
                <p class="text-[10px] font-bold uppercase tracking-wider text-stone-500">Saved finishes for {{ selectedFinishQuality }}</p>
                <span class="text-[10px] text-stone-400">{{ finishRatesForSelectedQuality.length }} rates</span>
              </div>
              @for (entry of finishRatesForSelectedQuality; track entry.finish) {
                <div class="flex items-center justify-between gap-3 border-t border-stone-100 py-3">
                  <div class="flex items-center gap-2 min-w-0">
                    <span class="w-7 h-7 shrink-0 rounded-lg bg-amber-50 text-amber-800 flex items-center justify-center text-xs font-bold">F</span>
                    <span class="text-sm font-medium text-stone-700 truncate">{{ entry.finish }}</span>
                  </div>
                  <div class="flex items-center gap-3 shrink-0">
                    <span class="text-sm font-bold text-stone-900">₹{{ entry.rate | number:'1.0-2' }} <span class="text-[10px] font-medium text-stone-400">/ sft</span></span>
                    <button type="button" class="text-xs font-medium text-stone-400 hover:text-red-600" (click)="removeFinishRate(entry)">Remove</button>
                  </div>
                </div>
              }
              @if (!finishRatesForSelectedQuality.length) {
                <div class="border border-dashed border-stone-200 rounded-xl bg-stone-50/60 px-4 py-5 text-center">
                  <p class="text-sm font-medium text-stone-600">No custom finishes yet</p>
                  <p class="text-xs text-stone-400 mt-1">Add a finish above for {{ selectedFinishQuality }}.</p>
                </div>
              }
            </div>
          </section>
        </div>

        <div class="px-5 sm:px-6 py-3 bg-stone-50 border-t border-stone-100">
          <p class="text-[11px] text-stone-500">Custom quality tiers and finish rates are available in the builder's product dropdowns as soon as they are added.</p>
        </div>
      </div>
      }

      @if (activeSettingsTab() === 'payments') {
      <div class="bg-white rounded-xl shadow-card p-6 mb-6">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <p class="text-sm font-semibold text-stone-500 uppercase tracking-wide">Default Payment Terms</p>
            <p class="text-xs text-stone-400 mt-1">These milestones are applied to new projects. Existing projects keep their current terms.</p>
          </div>
          <button
            type="button"
            (click)="addPaymentMilestone()"
            class="px-3 py-1.5 text-xs font-semibold rounded-lg border border-stone-300 text-stone-700 hover:bg-stone-50 flex items-center gap-1">
            <app-icon name="Plus" [size]="12" />
            <span>Add Milestone</span>
          </button>
        </div>

        <div class="space-y-3">
          @for (milestone of form.defaultPaymentSchedule ?? []; track milestone.id; let i = $index) {
            <div class="rounded-xl border border-stone-200 p-3">
              <div class="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_120px_auto] gap-3 items-end">
                <label class="block">
                  <span class="label">Milestone {{ i + 1 }}</span>
                  <input
                    class="input-field"
                    type="text"
                    [name]="'paymentLabel' + milestone.id"
                    [(ngModel)]="milestone.label"
                    maxlength="120"
                    placeholder="e.g. Design approval" />
                </label>
                <label class="block">
                  <span class="label">Payment %</span>
                  <input
                    class="input-field"
                    type="number"
                    [name]="'paymentPercent' + milestone.id"
                    [(ngModel)]="milestone.percentage"
                    min="0"
                    max="100"
                    step="0.5"
                    placeholder="Optional" />
                </label>
                <button
                  type="button"
                  (click)="removePaymentMilestone(milestone.id)"
                  class="px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 rounded-lg">
                  Remove
                </button>
              </div>
              <label class="block mt-3">
                <span class="label">Payment details</span>
                <input
                  class="input-field"
                  type="text"
                  [name]="'paymentNotes' + milestone.id"
                  [(ngModel)]="milestone.notes"
                  maxlength="240"
                  placeholder="When is this payment due?" />
              </label>
            </div>
          }
          @if (!(form.defaultPaymentSchedule?.length)) {
            <p class="text-xs text-stone-500 py-2">No default payment milestones. Add one to include payment terms in new projects.</p>
          }
        </div>
      </div>
      }

      @if (activeSettingsTab() === 'company') {
      <!-- Company Logo card -->
      <div class="bg-white rounded-xl shadow-card p-6 mb-6">
        <div class="flex items-center justify-between mb-4">
          <p class="text-sm font-semibold text-stone-500 uppercase tracking-wide">Company Logo</p>
          @if (logoPreview()) {
            <button
              type="button"
              (click)="removeLogo($event)"
              class="text-xs text-red-600 hover:text-red-800 font-medium">
              Remove Logo
            </button>
          }
        </div>

        <div class="border-2 border-dashed border-stone-200 rounded-xl p-8 flex flex-col items-center justify-center gap-3 cursor-pointer hover:border-stone-400 transition-colors"
             (click)="logoInput.click()">
          @if (logoPreview()) {
            <img [src]="logoPreview()" alt="Company logo" class="max-h-24 object-contain" />
            <p class="text-xs text-stone-400">Click to change logo</p>
          } @else {
            <app-icon name="Building2" [size]="32" />
            <p class="text-stone-500 text-sm">Click to upload logo</p>
            <p class="text-stone-400 text-xs">PNG, JPG or SVG recommended</p>
          }
        </div>

        <input #logoInput type="file" accept="image/*" class="hidden"
               (change)="onLogoChange($event)" />
      </div>
      }

      @if (activeSettingsTab() === 'terms') {
      <!-- Terms & Conditions card -->
      <div class="bg-white rounded-xl shadow-card p-6 mb-6">
        <div class="flex items-center justify-between mb-4">
          <div>
            <p class="text-sm font-semibold text-stone-500 uppercase tracking-wide">Terms &amp; Conditions</p>
            <p class="text-xs text-stone-400 mt-0.5">Printed on every client proposal and Excel export.</p>
          </div>
          <button
            type="button"
            (click)="addTerm()"
            class="px-3 py-1.5 text-xs font-semibold rounded-lg border border-stone-300 text-stone-700 hover:bg-stone-50 flex items-center gap-1">
            <app-icon name="Plus" [size]="12" />
            <span>Add Clause</span>
          </button>
        </div>

        <div class="space-y-2.5">
          @for (t of termItems; track t.id; let i = $index) {
            <div class="flex items-start gap-2">
              <span class="text-xs font-mono text-stone-400 pt-2 w-6 shrink-0">{{ i + 1 }}.</span>
              <textarea
                rows="2"
                class="input-field text-xs flex-1"
                [(ngModel)]="t.text"></textarea>
              <button
                type="button"
                (click)="removeTerm(t.id)"
                class="p-2 text-stone-400 hover:text-red-600 transition-colors shrink-0"
                title="Remove clause">
                <app-icon name="X" [size]="14" />
              </button>
            </div>
          }
        </div>
      </div>
      }

        </div>
        </section>
      </div>
    </div>
  `,
})
export class SettingsPageComponent implements OnInit {
  private settingsService = inject(SettingsService);
  private projectService = inject(ProjectService);
  private cartService = inject(CartService);

  saved = signal(false);
  logoPreview = signal<string | null>(null);
  qualityEditorError = signal('');
  finishEditorError = signal('');
  standardQualities = QUALITY_TIERS;
  activeSettingsTab = signal<SettingsTab>('company');
  settingsTabs: Array<{ id: SettingsTab; label: string }> = [
    { id: 'company', label: 'Company' },
    { id: 'products', label: 'Products & Pricing' },
    { id: 'payments', label: 'Payments' },
    { id: 'terms', label: 'Terms & Conditions' },
  ];
  newQualityName = '';
  selectedFinishQuality = 'Standard';
  newFinishName = '';
  newFinishRate: number | null = null;
  projectFilters = [
    { key: 'all', label: 'All Projects' },
    { key: 'Draft', label: 'Drafts' },
    { key: 'Sent', label: 'Sent' },
    { key: 'Approved', label: 'Approved' },
  ];

  form: Settings = { ...this.settingsService.settings() };
  termItems: Array<{ id: number; text: string }> = [];
  private nextTermId = 1;
  private nextPaymentMilestoneId = 1;

  get qualityNames(): string[] {
    return [...this.standardQualities, ...(this.form.customQualityTiers ?? [])];
  }

  get finishRatesForSelectedQuality(): QualityFinishRate[] {
    return (this.form.customFinishRates ?? [])
      .filter(entry => entry.quality === this.selectedFinishQuality);
  }

  getProjectCount(status: string): number {
    if (status === 'all') return this.projectService.projects().length;
    return this.projectService.projects().filter(project => project.status === status).length;
  }

  ngOnInit(): void {
    this.syncFromSettings();
  }

  private syncFromSettings(): void {
    const s = this.settingsService.settings();
    this.form = {
      ...s,
      termsAndConditions: [...(s.termsAndConditions || [])],
      customQualityTiers: [...(s.customQualityTiers ?? [])],
      customFinishRates: (s.customFinishRates ?? []).map(entry => ({ ...entry })),
    };
    const defaultSchedule = s.defaultPaymentSchedule?.length
      ? s.defaultPaymentSchedule
      : STANDARD_PAYMENT_SCHEDULE;
    this.form.defaultPaymentSchedule = defaultSchedule.map(milestone => ({ ...milestone }));
    this.termItems = this.form.termsAndConditions.map(text => ({ id: this.nextTermId++, text }));
    this.logoPreview.set(this.form.companyLogo ?? null);
    if (!this.qualityNames.includes(this.selectedFinishQuality)) {
      this.selectedFinishQuality = this.standardQualities[1] ?? this.standardQualities[0];
    }
  }

  addQuality(): void {
    const name = this.newQualityName.trim();
    if (!name) {
      this.qualityEditorError.set('Enter a quality name.');
      return;
    }
    if (this.qualityNames.some(quality => quality.toLowerCase() === name.toLowerCase())) {
      this.qualityEditorError.set('That quality is already in the list.');
      return;
    }
    this.form.customQualityTiers = [...(this.form.customQualityTiers ?? []), name];
    this.selectedFinishQuality = name;
    this.newQualityName = '';
    this.qualityEditorError.set('');
    this.persistQualityPricing();
  }

  removeQuality(name: string): void {
    this.form.customQualityTiers = (this.form.customQualityTiers ?? []).filter(quality => quality !== name);
    this.form.customFinishRates = (this.form.customFinishRates ?? []).filter(entry => entry.quality !== name);
    if (this.selectedFinishQuality === name) {
      this.selectedFinishQuality = this.standardQualities[1] ?? this.standardQualities[0];
    }
    this.persistQualityPricing();
  }

  addFinishRate(): void {
    const finish = this.newFinishName.trim();
    const rate = Number(this.newFinishRate);
    if (!finish || this.newFinishRate == null || !Number.isFinite(rate) || rate < 0) {
      this.finishEditorError.set('Enter a finish name and a valid non-negative rate.');
      return;
    }
    if (this.finishRatesForSelectedQuality.some(entry => entry.finish.toLowerCase() === finish.toLowerCase())) {
      this.finishEditorError.set('That finish already exists for this quality.');
      return;
    }
    this.form.customFinishRates = [
      ...(this.form.customFinishRates ?? []),
      { quality: this.selectedFinishQuality, finish, rate },
    ];
    this.newFinishName = '';
    this.newFinishRate = null;
    this.finishEditorError.set('');
    this.persistQualityPricing();
  }

  removeFinishRate(entry: QualityFinishRate): void {
    this.form.customFinishRates = (this.form.customFinishRates ?? [])
      .filter(current => current.quality !== entry.quality || current.finish !== entry.finish);
    this.persistQualityPricing();
  }

  private persistQualityPricing(): void {
    this.settingsService.updateSettings({
      customQualityTiers: [...(this.form.customQualityTiers ?? [])],
      customFinishRates: (this.form.customFinishRates ?? []).map(entry => ({ ...entry })),
    });
  }

  addTerm(): void {
    this.termItems = [...this.termItems, { id: this.nextTermId++, text: '' }];
  }

  removeTerm(id: number): void {
    this.termItems = this.termItems.filter(t => t.id !== id);
  }

  addPaymentMilestone(): void {
    const schedule = this.form.defaultPaymentSchedule ?? [];
    this.form.defaultPaymentSchedule = [
      ...schedule,
      {
        id: `settings-ms-${this.nextPaymentMilestoneId++}`,
        label: '',
        amount: 0,
      },
    ];
  }

  removePaymentMilestone(id: string): void {
    this.form.defaultPaymentSchedule = (this.form.defaultPaymentSchedule ?? [])
      .filter(milestone => milestone.id !== id);
  }

  saveSettings(): void {
    if (this.logoPreview()) {
      this.form.companyLogo = this.logoPreview()!;
    }
    const rawDiscount = Number(this.form.defaultDiscountPercent);
    const cleanedDiscount = Math.max(0, Math.min(100, Number.isFinite(rawDiscount) ? rawDiscount : 25));
    this.form.defaultDiscountPercent = cleanedDiscount;
    const cleanedTerms = this.termItems.map(t => t.text.trim()).filter(Boolean);
    this.form.termsAndConditions = cleanedTerms;
    this.form.customQualityTiers = [...new Set((this.form.customQualityTiers ?? []).map(name => name.trim()).filter(Boolean))];
    this.form.customFinishRates = (this.form.customFinishRates ?? [])
      .filter(entry => this.qualityNames.includes(entry.quality) && entry.finish.trim() && Number.isFinite(Number(entry.rate)) && Number(entry.rate) >= 0)
      .map(entry => ({ ...entry, finish: entry.finish.trim(), rate: Number(entry.rate) }));
    this.termItems = cleanedTerms.map(text => ({ id: this.nextTermId++, text }));
    this.form.defaultPaymentSchedule = (this.form.defaultPaymentSchedule ?? [])
      .filter(milestone => milestone.label.trim())
      .map(milestone => {
        const percentage = milestone.percentage == null ? undefined : Number(milestone.percentage);
        return {
          ...milestone,
          label: milestone.label.trim(),
          percentage: percentage !== undefined && Number.isFinite(percentage)
            ? Math.max(0, Math.min(100, percentage))
            : undefined,
          amount: 0,
          notes: milestone.notes?.trim() || undefined,
        };
      });
    this.settingsService.updateSettings({ ...this.form, defaultDiscountPercent: cleanedDiscount, termsAndConditions: cleanedTerms });
    this.projectService.applyGlobalDiscountToAllProjects(cleanedDiscount);
    this.cartService.setManualDiscountPercent(cleanedDiscount);
    this.saved.set(true);
    setTimeout(() => this.saved.set(false), 2500);
  }

  resetSettings(): void {
    this.settingsService.resetToDefaults();
    this.syncFromSettings();
    const defaultPct = this.form.defaultDiscountPercent ?? 25;
    this.projectService.applyGlobalDiscountToAllProjects(defaultPct);
    this.cartService.setManualDiscountPercent(defaultPct);
  }

  removeLogo(event: Event): void {
    event.stopPropagation();
    this.logoPreview.set(null);
    this.form.companyLogo = undefined;
    this.settingsService.updateSettings({ companyLogo: undefined });
  }

  onLogoChange(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      this.logoPreview.set(dataUrl);
      this.form.companyLogo = dataUrl;
    };
    reader.readAsDataURL(file);
  }
}
