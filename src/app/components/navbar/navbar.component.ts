import { Component, inject, signal, computed } from '@angular/core';
import { RouterLink, Router, NavigationEnd } from '@angular/router';
import { CommonModule } from '@angular/common';
import { IconComponent } from '../../shared/icon.component';
import { ProjectService } from '../../services/project.service';
import { UiStateService } from '../../services/ui-state.service';
import { PricingService } from '../../services/pricing.service';
import { SettingsService } from '../../services/settings.service';
import { Product, Project, QualityTier, Addon } from '../../models';
import productsData from '../../data/products.json';
import qualityTiersData from '../../data/qualityTiers.json';
import addonsData from '../../data/addons.json';
import { filter } from 'rxjs/operators';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterLink, CommonModule, IconComponent],
  styles: [`
    .nav-tab-active {
      background: #5c4a1e;
      color: white;
    }
    .nav-tab-inactive {
      color: #78716c;
    }
    .nav-tab-inactive:hover {
      color: #1c1917;
      background: #f5f5f4;
    }
    .btn-primary {
      background: #5c4a1e;
      color: white;
    }
    .btn-primary:hover {
      background: #6e5924;
    }
  `],
  template: `
    <header class="no-print bg-white border-b border-stone-200 sticky top-0 z-40">
      <div class="max-w-screen-xl mx-auto px-4 h-14 flex items-center gap-4">
        <a routerLink="/projects" class="flex items-center gap-2.5 shrink-0" aria-label="LA ITALIYA home">
          <span
            class="w-9 h-9 rounded-xl flex items-center justify-center font-serif text-white font-bold text-sm shadow-sm"
            style="background: linear-gradient(135deg, #8c6a2e 0%, #5c4a1e 100%)">
            LI
          </span>
          <span class="leading-tight">
            <span class="block text-sm font-bold tracking-wide text-stone-900">LA ITALIYA</span>
            <span class="block text-[10px] uppercase tracking-widest text-amber-900/80">Hyderabad</span>
          </span>
        </a>

        @if (!isWorkspacePage()) {
          <nav class="flex items-center gap-1 flex-1 ml-2">
            <a routerLink="/projects"
               [class]="'px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ' + (isActive('/projects') ? 'nav-tab-active' : 'nav-tab-inactive')">
              Projects
            </a>

            @if (isBuilderOrPreview()) {
              <a [routerLink]="['/builder', currentProjectId()]"
                 [class]="'px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ' + (isActive('/builder') ? 'nav-tab-active' : 'nav-tab-inactive')">
                Builder
              </a>
              <a [routerLink]="['/preview', currentProjectId()]"
                 [class]="'px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ' + (isActive('/preview') ? 'nav-tab-active' : 'nav-tab-inactive')">
                Preview
              </a>
            }

            <a routerLink="/settings"
               [class]="'px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ' + (isActive('/settings') ? 'nav-tab-active' : 'nav-tab-inactive')">
              Settings
            </a>
          </nav>
        }

        <div class="ml-auto flex items-center gap-2">
        <!-- Right side: context-sensitive -->
        @if (isBuilder()) {
          <div class="flex items-center gap-2 shrink-0">
            <button class="px-3 py-1.5 text-sm border border-stone-300 rounded-lg text-stone-700 hover:bg-stone-50 transition-colors font-medium"
                    (click)="saveProject()">
              Save
            </button>

            <!-- Add Client button -->
            <button
              class="relative px-3 py-1.5 text-sm border border-stone-300 rounded-lg text-stone-700 hover:bg-stone-50 transition-colors font-medium flex items-center gap-1.5"
              (click)="uiState.openClientPanel()"
              title="Add Client">
              <app-icon name="User" [size]="14" />
              <span>Client</span>
              @if (currentProject()?.client?.name) {
                <span class="absolute top-0.5 right-0.5 w-2 h-2 rounded-full bg-green-500"></span>
              }
            </button>

            <a [routerLink]="['/preview', currentProjectId()]"
               class="px-3 py-1.5 text-sm rounded-lg text-white font-medium transition-colors btn-primary"
               style="background:#5c4a1e">
              Preview
            </a>
          </div>
        } @else if (isPreview()) {
          <div class="flex items-center gap-2 shrink-0 flex-wrap">
            <a [routerLink]="['/builder', currentProjectId()]"
               class="px-3 py-1.5 text-sm border border-stone-300 rounded-lg text-stone-700 hover:bg-stone-50 transition-colors font-medium">
              ← Builder
            </a>

            <div class="w-px h-5 bg-stone-300 hidden sm:block"></div>

            <!-- Status pills -->
            @for (s of statuses; track s) {
              <button
                [class]="'px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ' +
                  (currentProject()?.status === s
                    ? 'bg-stone-900 text-white border-transparent'
                    : 'border-stone-300 text-stone-600 hover:bg-stone-100')"
                (click)="setProjectStatus(s)">
                {{ s }}
              </button>
            }

            <div class="w-px h-5 bg-stone-300 hidden sm:block"></div>

            <!-- WhatsApp -->
            <button
              class="px-3 py-1.5 text-xs font-medium rounded-lg text-white bg-green-600 hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              [disabled]="!hasClientPhone()"
              [title]="hasClientPhone() ? 'Send quotation to client on WhatsApp' : 'Add a client phone number in Builder > Client'"
              (click)="shareWhatsApp()">
              WhatsApp
            </button>

            <!-- Email -->
            <button
              class="px-3 py-1.5 text-xs font-medium rounded-lg text-white bg-blue-600 hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              [disabled]="!hasClientEmail()"
              [title]="hasClientEmail() ? 'Send quotation to client by email' : 'Add a client email in Builder > Client'"
              (click)="shareEmail()">
              Email
            </button>

            <!-- Print / PDF -->
            <button
              class="px-3 py-1.5 text-xs font-medium rounded-lg text-white transition-colors btn-primary"
              style="background:#5c4a1e"
              (click)="printPDF()">
              Print / PDF
            </button>
          </div>
        }

        </div>

      </div>
    </header>

  `,
})
export class NavbarComponent {
  private router = inject(Router);
  private projectService = inject(ProjectService);
  private pricingService = inject(PricingService);
  private settingsService = inject(SettingsService);
  uiState = inject(UiStateService);

  private readonly products = productsData as Product[];
  private readonly qualityTiers = qualityTiersData as QualityTier[];
  private readonly addons = addonsData as Addon[];

  currentUrl = signal(this.router.url);
  statuses: Array<'Draft' | 'Sent' | 'Approved'> = ['Draft', 'Sent', 'Approved'];

  currentProject = computed(() => {
    const id = this.currentProjectId();
    return id ? this.projectService.getProject(id) : undefined;
  });

  constructor() {
    this.router.events.pipe(
      filter(e => e instanceof NavigationEnd)
    ).subscribe((e: any) => {
      this.currentUrl.set((e as NavigationEnd).urlAfterRedirects ?? (e as NavigationEnd).url);
    });
  }

  isActive(path: string): boolean {
    return this.currentUrl().startsWith(path);
  }

  isWorkspacePage(): boolean {
    const url = this.currentUrl();
    return url === '/' || url.startsWith('/projects') || url.startsWith('/settings');
  }

  isBuilder(): boolean {
    return this.currentUrl().startsWith('/builder');
  }

  isPreview(): boolean {
    return this.currentUrl().startsWith('/preview');
  }

  isBuilderOrPreview(): boolean {
    return this.isBuilder() || this.isPreview();
  }

  currentProjectId(): string {
    const parts = this.currentUrl().split('/');
    return parts[2] ?? '';
  }

  saveProject(): void {
    const id = this.currentProjectId();
    if (id) {
      const project = this.projectService.getProject(id);
      if (project) {
        this.projectService.updateProject(id, { ...project });
      }
    }
  }

  setProjectStatus(status: 'Draft' | 'Sent' | 'Approved'): void {
    const id = this.currentProjectId();
    if (id) this.projectService.updateProject(id, { status });
  }

  hasClientPhone(): boolean {
    const phone = this.currentProject()?.client?.phone?.trim() ?? '';
    return !!this.whatsAppNumber(phone);
  }

  hasClientEmail(): boolean {
    const email = this.currentProject()?.client?.email?.trim() ?? '';
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  shareWhatsApp(): void {
    const p = this.currentProject();
    const phone = p?.client?.phone?.trim();
    if (!p || !phone) return;

    const recipient = this.whatsAppNumber(phone);
    if (!recipient) return;

    const text = this.quotationMessage(p, true);
    window.open(`https://wa.me/${recipient}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  }

  shareEmail(): void {
    const p = this.currentProject();
    const email = p?.client?.email?.trim();
    if (!p || !email || !this.hasClientEmail()) return;

    const subject = `Interior Design Quotation ${p.quotationNumber ?? ''} | ${p.name}`.trim();
    const body = this.quotationMessage(p, false);
    const recipient = encodeURIComponent(email).replace('%40', '@');
    window.location.href = `mailto:${recipient}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }

  private whatsAppNumber(phone: string): string {
    const digits = phone.replace(/\D/g, '');
    if (!digits) return '';
    let recipient = digits;
    if (phone.trim().startsWith('+')) {
      recipient = digits;
    } else if (digits.startsWith('00')) {
      recipient = digits.slice(2);
    } else if (digits.length === 10) {
      recipient = `91${digits}`;
    } else if (digits.length === 11 && digits.startsWith('0')) {
      recipient = `91${digits.slice(1)}`;
    }
    return recipient.length >= 7 && recipient.length <= 15 ? recipient : '';
  }

  private quotationMessage(project: Project, forWhatsApp: boolean): string {
    const settings = this.settingsService.settings();
    let subtotal = 0;
    let tax = 0;
    let grandTotal = 0;

    if (project.woodworkScope || project.falseCeilingScope || project.manualWorksScope) {
      const combined = this.pricingService.calcCombinedProjectTotals(project);
      const wwIncluded = project.scopes?.woodwork ?? true;
      const mwIncluded = project.scopes?.manualWorks ?? true;
      const wwPreTax = wwIncluded ? (project.woodworkScope?.totalDiscounted || 0) : 0;
      const mwPreTax = mwIncluded ? (project.manualWorksScope?.totalDiscounted || 0) : 0;
      const fcTotal = project.scopes?.falseCeiling ? (project.falseCeilingScope?.grandTotal || 0) : 0;
      const appTotal = project.scopes?.appliances ? (project.appliancesScope?.total || 0) : 0;
      const othTotal = project.scopes?.others ? (project.othersScope?.total || 0) : 0;
      subtotal = wwPreTax + mwPreTax + fcTotal + appTotal + othTotal;
      tax =
        (wwIncluded ? (project.woodworkScope?.gstDiscounted || 0) : 0) +
        (mwIncluded ? (project.manualWorksScope?.gstDiscounted || 0) : 0);
      grandTotal = combined.combinedGrandTotal;
    } else {
      subtotal = project.rooms.reduce((projectTotal, room) => {
        const roomTotal = room.selectedItems.reduce((total, item) => {
          const product = this.products.find(candidate => candidate.id === item.productId);
          const tier = this.qualityTiers.find(candidate =>
            candidate.productId === item.productId && candidate.tierName === item.tier
          );
          const itemAddons = (item.selectedAddonIds || [])
            .map(id => this.addons.find(a => a.id === id))
            .filter((a): a is Addon => !!a);

          if (product) {
            return total + this.pricingService.calcLineItem(
              product, tier ?? null, item.dimensions, item.quantity, itemAddons
            ).lineTotal;
          }

          let qty = 1;
          if (item.customUnitType === 'per_sqft') {
            qty = (item.dimensions.length || 0) * (item.dimensions.width || 0);
          } else if (item.customUnitType === 'per_rft') {
            qty = item.dimensions.length || 0;
          } else {
            qty = item.quantity || 1;
          }
          const unitRate = item.customPrice ?? 0;
          const addonSum = itemAddons.reduce((sum, a) => sum + (a.price || 0), 0);
          return total + qty * unitRate + addonSum;
        }, 0);
        return projectTotal + roomTotal;
      }, 0);
      tax = subtotal * settings.gstPercent / 100;
      grandTotal = subtotal + tax;
    }
    const validUntil = new Date();
    validUntil.setDate(validUntil.getDate() + settings.quotationValidityDays);
    const dateFormatter = new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    const formatCurrency = (amount: number) => this.pricingService.formatCurrency(
      amount,
      settings.currencySymbol
    );
    const clientName = project.client?.name?.trim() || 'Client';

    if (forWhatsApp) {
      return [
        `*${settings.companyName}*`,
        'Interior Design Quotation',
        '',
        `Dear ${clientName},`,
        `Please find the quotation details for *${project.name}* below.`,
        '',
        `Quotation No: ${project.quotationNumber ?? 'Pending'}`,
        `Date: ${dateFormatter.format(new Date())}`,
        `Package: ${project.tier}`,
        `Status: ${project.status}`,
        '',
        `Subtotal: ${formatCurrency(subtotal)}`,
        `GST (${settings.gstPercent}%): ${formatCurrency(tax)}`,
        `*Total: ${formatCurrency(grandTotal)}*`,
        `Valid until: ${dateFormatter.format(validUntil)}`,
        '',
        'Please let us know if you have any questions.',
        '',
        `Regards,`,
        settings.companyName,
        settings.companyPhone,
        settings.companyEmail,
      ].join('\n');
    }

    return [
      `Dear ${clientName},`,
      '',
      `Please find the quotation details for ${project.name} below.`,
      '',
      'QUOTATION SUMMARY',
      `Quotation No: ${project.quotationNumber ?? 'Pending'}`,
      `Date: ${dateFormatter.format(new Date())}`,
      `Project: ${project.name}`,
      `Package: ${project.tier}`,
      `Status: ${project.status}`,
      '',
      `Subtotal: ${formatCurrency(subtotal)}`,
      `GST (${settings.gstPercent}%): ${formatCurrency(tax)}`,
      `Total: ${formatCurrency(grandTotal)}`,
      `Valid until: ${dateFormatter.format(validUntil)}`,
      '',
      'Please let us know if you have any questions. We look forward to working with you.',
      '',
      'Regards,',
      settings.companyName,
      settings.companyPhone,
      settings.companyEmail,
      settings.companyWebsite,
    ].join('\n');
  }

  printPDF(): void {
    window.print();
  }
}
