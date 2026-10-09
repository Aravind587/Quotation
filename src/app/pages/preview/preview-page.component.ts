import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { IconComponent } from '../../shared/icon.component';
import { ProjectService } from '../../services/project.service';
import { SettingsService } from '../../services/settings.service';
import { PricingService } from '../../services/pricing.service';
import { ExportService } from '../../services/export.service';
import { Project, ProjectStatus, ProjectTier, Product, QualityTier } from '../../models';
import productsData from '../../data/products.json';
import qualityTiersData from '../../data/qualityTiers.json';

@Component({
  selector: 'app-preview-page',
  standalone: true,
  imports: [CommonModule, IconComponent],
  styles: [`
    .btn-olive { background: #5c4a1e; color: white; }
    .btn-olive:hover { background: #6e5924; }
    .status-active { background: #1c1917; color: white; }
    @media print {
      .no-print { display: none !important; }
      body { background: white; }
    }
  `],
  template: `
    <div class="px-4 py-6 min-h-screen" style="background:#f5f0e8">

      <!-- Action bar (no-print) -->
      <div class="no-print flex items-center gap-2 mb-6 max-w-4xl mx-auto flex-wrap">

        <!-- Back -->
        <button
          class="px-3 py-1.5 text-sm border border-stone-300 rounded-lg text-stone-700 hover:bg-stone-50 transition-colors"
          (click)="goBack()">
          ← Back to Builder
        </button>

        <div class="flex-1"></div>

        <!-- Status pills -->
        @for (s of statuses; track s) {
          <button
            [class]="'px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ' +
              (project()?.status === s
                ? 'status-active border-transparent'
                : 'border-stone-300 text-stone-600 hover:bg-stone-100')"
            (click)="setStatus(s)">
            {{ s }}
          </button>
        }

        <div class="w-px h-5 bg-stone-300"></div>

        <!-- WhatsApp -->
        <button class="px-3 py-1.5 text-xs font-medium rounded-lg text-white bg-green-600 hover:bg-green-700 transition-colors"
                (click)="shareWhatsApp()">
          WhatsApp
        </button>

        <!-- Email -->
        <button class="px-3 py-1.5 text-xs font-medium rounded-lg text-white bg-blue-600 hover:bg-blue-700 transition-colors"
                (click)="shareEmail()">
          Email
        </button>

        <!-- PDF -->
        <button
          class="px-3 py-1.5 text-xs font-medium rounded-lg text-white transition-colors btn-olive"
          style="background:#5c4a1e"
          (click)="downloadPDF()">
          Print / PDF
        </button>

        <!-- XLSX -->
        <button
          class="px-3 py-1.5 text-xs font-medium rounded-lg text-white bg-emerald-700 hover:bg-emerald-800 transition-colors">
          XLSX
        </button>

      </div>

      <!-- Quotation document -->
      <div id="quotation-printable"
           class="bg-white rounded-2xl shadow-card max-w-4xl mx-auto p-8 font-sans text-sm">

        <!-- Document header -->
        <div class="flex justify-between items-start mb-8">
          <!-- Company info -->
          <div>
            <div class="flex items-center gap-2 mb-2">
              <div class="w-10 h-10 rounded-lg flex items-center justify-center text-white font-bold text-sm"
                   style="background:#5c4a1e">IQ</div>
              <div>
                <p class="font-bold text-stone-900 text-base">{{ settings().companyName }}</p>
                <p class="text-xs text-stone-500">{{ settings().companyTagline }}</p>
              </div>
            </div>
            <p class="text-xs text-stone-500">{{ settings().companyAddress }}</p>
            <p class="text-xs text-stone-500">{{ settings().companyPhone }} | {{ settings().companyEmail }}</p>
            <p class="text-xs text-stone-500">{{ settings().companyWebsite }}</p>
            <p class="text-xs text-stone-500">GSTIN: {{ settings().companyGST }}</p>
          </div>

          <!-- Quotation badge -->
          <div class="text-right">
            <div class="border-2 border-stone-800 rounded-lg px-4 py-2 inline-block mb-1">
              <p class="text-xs font-bold uppercase tracking-widest text-stone-800">
                {{ project()?.status === 'Approved' ? 'INVOICE' : 'QUOTATION' }}
              </p>
              <p class="text-xs text-stone-500 uppercase tracking-wide">
                {{ project()?.status ?? 'Draft' }}
              </p>
            </div>
            <p class="text-xs font-semibold text-stone-700 mb-1">{{ quotationNumber() }}</p>
            <p class="text-xs text-stone-500">Date: {{ today() }}</p>
            <p class="text-xs text-stone-500">Valid until: {{ validUntil() }}</p>
            <span [class]="tierBadgeClass(project()?.tier ?? 'Standard')">
              {{ project()?.tier ?? 'Standard' }}
            </span>
          </div>
        </div>

        <!-- Bill To -->
        <div class="bg-stone-50 rounded-lg p-4 mb-6">
          <p class="text-xs font-bold uppercase tracking-wide text-stone-400 mb-2">Bill To</p>
          @if (project()?.client?.name) {
            <p class="font-semibold text-stone-800">{{ project()!.client!.name }}</p>
            <p class="text-xs text-stone-500">{{ project()!.client!.phone }}</p>
            <p class="text-xs text-stone-500">{{ project()!.client!.email }}</p>
            <p class="text-xs text-stone-500">{{ project()!.client!.address }}</p>
          } @else {
            <p class="font-semibold text-stone-800">{{ project()?.name ?? '—' }}</p>
            <p class="text-xs text-stone-400">Client details not yet added.</p>
          }
        </div>

        <!-- Payment schedule -->
        <div class="mb-6">
          <p class="text-xs font-bold uppercase tracking-wide text-stone-400 mb-2">Payment Schedule</p>
          <p class="text-xs text-stone-600">{{ settings().termsAndConditions[0] ?? '' }}</p>
        </div>

        <!-- Items table -->
        <table class="w-full border-collapse text-xs mb-6">
          <thead>
            <tr class="bg-stone-100 text-stone-500">
              <th class="text-left p-2 font-medium w-8">#</th>
              <th class="text-left p-2 font-medium">Unit / Product</th>
              <th class="text-left p-2 font-medium hidden sm:table-cell">Material Specification</th>
              <th class="text-left p-2 font-medium w-20">Tier</th>
              <th class="text-right p-2 font-medium w-20">Qty / Area</th>
              <th class="text-right p-2 font-medium w-20">Rate</th>
              <th class="text-right p-2 font-medium w-24">Amount</th>
            </tr>
          </thead>
          <tbody>
            @for (room of roomsWithItems(); track room.id; let ri = $index) {
              <!-- Room section header -->
              <tr class="bg-stone-800 text-white">
                <td colspan="7" class="px-3 py-2 font-semibold text-xs uppercase tracking-wide">
                  {{ roomLetter(ri) }}&nbsp;&nbsp;{{ room.name | uppercase }}
                </td>
              </tr>

              @for (row of roomLineItems(room); track row.item.productId; let ii = $index) {
                <tr [class]="ii % 2 === 0 ? 'bg-white' : 'bg-stone-50/50'">
                  <td class="p-2 text-stone-400">{{ ii + 1 }}</td>
                  <td class="p-2">
                    <div class="flex items-center gap-2">
                      <div class="w-8 h-8 rounded bg-stone-100 flex items-center justify-center text-stone-300 shrink-0">
                        <app-icon name="Package" [size]="12" />
                      </div>
                      <span class="font-medium text-stone-800">{{ row.productName }}</span>
                    </div>
                  </td>
                  <td class="p-2 text-stone-400 hidden sm:table-cell">{{ row.materialSpec }}</td>
                  <td class="p-2">
                    <span [class]="tierBadgeClass(row.item.tier)">{{ row.item.tier }}</span>
                  </td>
                  <td class="p-2 text-right text-stone-600">{{ row.qty }} {{ row.unit }}</td>
                  <td class="p-2 text-right text-stone-600">{{ formatCurrency(row.unitRate) }}</td>
                  <td class="p-2 text-right font-medium text-stone-800">{{ formatCurrency(row.lineTotal) }}</td>
                </tr>
              }

              <!-- Room subtotal -->
              <tr class="bg-stone-50 border-t border-stone-200">
                <td colspan="6" class="p-2 text-right text-xs text-stone-500 font-semibold pr-3">
                  {{ room.name }} Subtotal
                </td>
                <td class="p-2 text-right font-semibold text-stone-800">
                  {{ formatCurrency(roomTotal(room)) }}
                </td>
              </tr>
            }
          </tbody>
        </table>

        <!-- Totals -->
        <div class="flex justify-end mb-8">
          <div class="w-64 space-y-1.5 border-t-2 border-stone-800 pt-3">
            <div class="flex justify-between text-xs text-stone-600">
              <span>Subtotal</span>
              <span>{{ formatCurrency(subtotal()) }}</span>
            </div>
            <div class="flex justify-between text-xs text-stone-600">
              <span>Taxable Amount</span>
              <span>{{ formatCurrency(subtotal()) }}</span>
            </div>
            <div class="flex justify-between text-xs text-stone-600">
              <span>CGST ({{ settings().gstPercent / 2 }}%)</span>
              <span>{{ formatCurrency(subtotal() * (settings().gstPercent / 2 / 100)) }}</span>
            </div>
            <div class="flex justify-between text-xs text-stone-600">
              <span>SGST ({{ settings().gstPercent / 2 }}%)</span>
              <span>{{ formatCurrency(subtotal() * (settings().gstPercent / 2 / 100)) }}</span>
            </div>
            <div class="flex justify-between font-bold text-stone-900 text-sm border-t border-stone-300 pt-2">
              <span>GRAND TOTAL</span>
              <span>{{ formatCurrency(subtotal() * (1 + settings().gstPercent / 100)) }}</span>
            </div>
          </div>
        </div>

        <!-- Terms & Conditions -->
        <div class="border-t border-stone-100 pt-6 mb-6">
          <p class="text-xs font-bold uppercase tracking-wide text-stone-400 mb-3">Terms &amp; Conditions</p>
          <ol class="list-decimal list-inside space-y-1">
            @for (term of settings().termsAndConditions; track $index) {
              <li class="text-xs text-stone-500">{{ term }}</li>
            }
          </ol>
        </div>

        <!-- Footer -->
        <div class="border-t border-stone-100 pt-4 text-center">
          <p class="text-xs text-stone-400">This is a computer-generated quotation. No signature required.</p>
          <p class="text-xs text-stone-400">Thank you for choosing {{ settings().companyName }}!</p>
        </div>

      </div>
    </div>
  `,
})
export class PreviewPageComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  projectService = inject(ProjectService);
  settingsService = inject(SettingsService);
  private pricingService = inject(PricingService);
  private exportService = inject(ExportService);

  readonly allProducts = productsData as Product[];
  readonly allQualityTiers = qualityTiersData as QualityTier[];

  projectId = signal<string>('');
  statuses: ProjectStatus[] = ['Draft', 'Sent', 'Approved'];
  quotationNumber = signal<string>('');

  project = computed(() => this.projectService.getProject(this.projectId()));
  settings = computed(() => this.settingsService.settings());

  roomsWithItems = computed(() => {
    return (this.project()?.rooms ?? []).filter(r => r.selectedItems.length > 0);
  });

  subtotal = computed((): number => {
    let total = 0;
    for (const room of this.roomsWithItems()) {
      total += this.roomTotal(room);
    }
    return total;
  });

  ngOnInit(): void {
    this.route.params.subscribe(params => {
      const id = params['projectId'];
      if (id) {
        this.projectId.set(id);
        const p = this.project();
        if (p) {
          if (p.quotationNumber) {
            this.quotationNumber.set(p.quotationNumber);
          } else {
            const today = new Date();
            const yyyymmdd = today.getFullYear().toString()
              + String(today.getMonth() + 1).padStart(2, '0')
              + String(today.getDate()).padStart(2, '0');
            const rand = String(Math.floor(Math.random() * 10000)).padStart(4, '0');
            const num = `IQ-${yyyymmdd}-${rand}`;
            this.quotationNumber.set(num);
            this.projectService.updateProject(id, { quotationNumber: num });
          }
        }
      }
    });
  }

  setStatus(status: ProjectStatus): void {
    const id = this.projectId();
    if (id) {
      this.projectService.updateProject(id, { status });
    }
  }

  shareWhatsApp(): void {
    const p = this.project();
    const s = this.settingsService.settings();
    const grandTotal = this.subtotal() * (1 + s.gstPercent / 100);
    const text = `Quotation from ${s.companyName} for "${p?.name ?? ''}" - Total: ₹${Math.round(grandTotal).toLocaleString('en-IN')} - Ref: ${this.quotationNumber()}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  }

  shareEmail(): void {
    const p = this.project();
    const s = this.settingsService.settings();
    const grandTotal = this.subtotal() * (1 + s.gstPercent / 100);
    const subject = `Quotation from ${s.companyName} for ${p?.name ?? ''}`;
    const body = `Dear Client,\n\nPlease find the interior design quotation for "${p?.name ?? ''}".\n\nTier: ${p?.tier ?? ''}\nRef: ${this.quotationNumber()}\nTotal: ₹${Math.round(grandTotal).toLocaleString('en-IN')}\n\nRegards,\n${s.companyName}`;
    window.open(`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`);
  }

  goBack(): void {
    this.router.navigate(['/builder', this.projectId()]);
  }

  today(): string {
    return new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  validUntil(): string {
    const days = this.settings().quotationValidityDays ?? 30;
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  getProduct(productId: string): Product | undefined {
    return this.allProducts.find(p => p.id === productId);
  }

  getQualityTier(productId: string, tier: string): QualityTier | undefined {
    return this.allQualityTiers.find(qt => qt.productId === productId && qt.tierName === tier);
  }

  calcLine(item: { productId: string; tier: string; dimensions: { length: number; width: number }; quantity: number }) {
    const product = this.getProduct(item.productId);
    const qt = this.getQualityTier(item.productId, item.tier);
    if (!product) return { qty: 0, unitRate: 0, addonTotal: 0, lineTotal: 0 };
    return this.pricingService.calcLineItem(product, qt ?? null, item.dimensions, item.quantity, []);
  }

  roomTotal(room: { selectedItems: Array<{ productId: string; tier: string; dimensions: { length: number; width: number }; quantity: number }> }): number {
    return room.selectedItems.reduce((sum, item) => sum + this.calcLine(item).lineTotal, 0);
  }

  roomLetter(index: number): string {
    return String.fromCharCode(65 + index);
  }

  formatCurrency(amount: number): string {
    return this.pricingService.formatCurrency(amount);
  }

  unitLabel(product: Product | undefined): string {
    if (!product) return '';
    return this.pricingService.unitLabel(product);
  }

  tierBadgeClass(tier: string): string {
    const map: Record<string, string> = {
      Economy:  'bg-green-100 text-green-700 text-xs px-1.5 py-0.5 rounded-full',
      Standard: 'bg-blue-100 text-blue-700 text-xs px-1.5 py-0.5 rounded-full',
      Premium:  'bg-purple-100 text-purple-700 text-xs px-1.5 py-0.5 rounded-full',
      Luxury:   'bg-amber-100 text-amber-700 text-xs px-1.5 py-0.5 rounded-full',
    };
    return map[tier] ?? map['Standard'];
  }

  async downloadPDF(): Promise<void> {
    const p = this.project();
    await this.exportService.downloadQuotationPDF('quotation-printable', p?.name ?? 'quotation');
  }

  roomLineItems(room: { selectedItems: Array<{ productId: string; tier: string; dimensions: { length: number; width: number }; quantity: number }> }) {
    return room.selectedItems.map(item => {
      const product = this.getProduct(item.productId);
      const qt = this.getQualityTier(item.productId, item.tier);
      const lineResult = this.calcLine(item);
      return {
        item,
        productName: product?.name ?? item.productId,
        materialSpec: qt?.materialSpec ?? '—',
        qty: lineResult.qty,
        unit: product ? this.pricingService.unitLabel(product) : '',
        unitRate: lineResult.unitRate,
        lineTotal: lineResult.lineTotal,
      };
    });
  }
}
