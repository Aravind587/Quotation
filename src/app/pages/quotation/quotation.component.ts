import { Component, inject, computed, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { CartService } from '../../services/cart.service';
import { PricingService } from '../../services/pricing.service';
import { ExportService } from '../../services/export.service';
import { IconComponent } from '../../shared/icon.component';
import { CartItem, LineItemResult, Settings } from '../../models';
import settingsData from '../../data/settings.json';

@Component({
  selector: 'app-quotation',
  standalone: true,
  imports: [CommonModule, RouterLink, IconComponent],
  template: `
    <div class="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

      <!-- Action bar (no-print) -->
      <div class="no-print flex flex-wrap items-center gap-3 mb-8">
        <a routerLink="/cart" class="btn-ghost">
          <app-icon name="ArrowLeft" [size]="16" />
          Back to Cart
        </a>

        @if (cart.quotationNumber()) {
          <div class="flex-1"></div>
          <button (click)="handlePDF()" [disabled]="pdfLoading()"
                  class="btn-primary">
            @if (pdfLoading()) {
              <app-icon name="Loader2" [size]="16" />
              Generating...
            } @else {
              <app-icon name="Download" [size]="16" />
              Download PDF
            }
          </button>

          <button (click)="exportService.printQuotation()" class="btn-secondary">
            <app-icon name="Printer" [size]="16" />
            Print
          </button>

          <button (click)="handleXLSX()" class="btn-ghost">
            <app-icon name="FileSpreadsheet" [size]="16" />
            Excel
          </button>

          <a [href]="whatsappLink()" target="_blank" rel="noopener"
             class="btn-ghost text-green-600 hover:text-green-700 hover:bg-green-50">
            <app-icon name="MessageCircle" [size]="16" />
            WhatsApp
          </a>

          <a [href]="mailtoLink()" class="btn-ghost">
            <app-icon name="Mail" [size]="16" />
            Email
          </a>
        }
      </div>

      @if (!cart.quotationNumber()) {
        <div class="text-center py-20">
          <div class="w-24 h-24 bg-stone-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <app-icon name="FileText" [size]="40" class="text-stone-400" />
          </div>
          <h2 class="font-display text-2xl font-semibold text-stone-700 mb-2">No Quotation Generated</h2>
          <p class="text-stone-500 mb-6">Go to your cart and click "Generate Final Quotation" to continue.</p>
          <a routerLink="/cart" class="btn-primary">Go to Cart</a>
        </div>
      } @else {
        <!-- Printable document -->
        <div id="quotation-printable" class="bg-white rounded-2xl shadow-card p-8">
          <!-- Company header -->
          <div class="flex justify-between items-start pb-6 border-b-2 border-stone-100 mb-6">
            <div>
              <div class="flex items-center gap-3 mb-2">
                <div class="w-12 h-12 bg-brand-500 rounded-xl flex items-center justify-center">
                  <span class="text-white font-bold text-xl font-display">IQ</span>
                </div>
                <div>
                  <h1 class="font-display text-2xl font-bold text-stone-800">{{ settings.companyName }}</h1>
                  <p class="text-stone-500 text-sm">{{ settings.companyTagline }}</p>
                </div>
              </div>
              <div class="text-xs text-stone-500 space-y-0.5 mt-3">
                <p>{{ settings.companyAddress }}</p>
                <p>{{ settings.companyPhone }} | {{ settings.companyEmail }}</p>
                <p>GST: {{ settings.companyGST }}</p>
              </div>
            </div>
            <div class="text-right">
              <div class="bg-brand-50 rounded-xl px-5 py-3">
                <p class="text-xs font-semibold text-stone-500 uppercase tracking-wide">Quotation No.</p>
                <p class="font-bold text-brand-600 text-xl">{{ cart.quotationNumber() }}</p>
                <p class="text-xs text-stone-500 mt-1">Date: {{ formattedDate() }}</p>
                <p class="text-xs text-stone-500">Valid for {{ settings.quotationValidityDays }} days</p>
              </div>
            </div>
          </div>

          <!-- Customer block -->
          <div class="grid grid-cols-2 gap-6 mb-8">
            <div class="bg-stone-50 rounded-xl p-4">
              <p class="text-xs font-semibold text-stone-500 uppercase tracking-wide mb-3">Bill To</p>
              <p class="font-semibold text-stone-800">{{ cart.customer().name }}</p>
              <p class="text-stone-600 text-sm">{{ cart.customer().phone }}</p>
              @if (cart.customer().email) {
                <p class="text-stone-600 text-sm">{{ cart.customer().email }}</p>
              }
              @if (cart.customer().address) {
                <p class="text-stone-600 text-sm mt-1">{{ cart.customer().address }}</p>
              }
              @if (cart.customer().city) {
                <p class="text-stone-600 text-sm">{{ cart.customer().city }}</p>
              }
            </div>
            @if (cart.customer().projectName) {
              <div class="bg-brand-50 rounded-xl p-4">
                <p class="text-xs font-semibold text-stone-500 uppercase tracking-wide mb-3">Project</p>
                <p class="font-semibold text-brand-700 text-lg">{{ cart.customer().projectName }}</p>
              </div>
            }
          </div>

          <!-- Items table -->
          <div class="mb-8 overflow-x-auto">
            <table class="w-full text-sm">
              <thead>
                <tr class="bg-stone-800 text-white">
                  <th class="text-left py-3 px-4 rounded-tl-xl">#</th>
                  <th class="text-left py-3 px-4">Description</th>
                  <th class="text-left py-3 px-4 hidden md:table-cell">Room</th>
                  <th class="text-center py-3 px-4">Tier</th>
                  <th class="text-right py-3 px-4 hidden sm:table-cell">Qty/Area</th>
                  <th class="text-right py-3 px-4">Rate</th>
                  <th class="text-right py-3 px-4 rounded-tr-xl">Amount</th>
                </tr>
              </thead>
              <tbody>
                @for (item of totals().lineItems; track item.id; let i = $index) {
                  <tr [class]="i % 2 === 0 ? 'bg-white' : 'bg-stone-50'">
                    <td class="py-3 px-4 text-stone-500">{{ i + 1 }}</td>
                    <td class="py-3 px-4">
                      <p class="font-semibold text-stone-800">{{ item.product.name }}</p>
                      @if (item.tier?.materialSpec) {
                        <p class="text-xs text-stone-400 mt-0.5">{{ item.tier.materialSpec }}</p>
                      }
                      @if ((item.selectedAddons?.length ?? 0) > 0) {
                        @for (addon of item.selectedAddons!; track addon.id) {
                          <p class="text-xs text-brand-500">+ {{ addon.name }} ({{ pricing.formatCurrency(addon.price) }})</p>
                        }
                      }
                    </td>
                    <td class="py-3 px-4 text-stone-600 text-xs hidden md:table-cell">{{ item.roomLabel || '—' }}</td>
                    <td class="py-3 px-4 text-center">
                      <span class="badge bg-stone-100 text-stone-600">{{ item.tier?.tierName }}</span>
                    </td>
                    <td class="py-3 px-4 text-right text-stone-600 hidden sm:table-cell">
                      {{ item.qty }} {{ pricing.unitLabel(item.product) }}
                    </td>
                    <td class="py-3 px-4 text-right text-stone-600">{{ pricing.formatCurrency(item.unitRate) }}</td>
                    <td class="py-3 px-4 text-right font-bold text-stone-800">{{ pricing.formatCurrency(item.lineTotal) }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <!-- Totals block -->
          <div class="flex justify-end mb-8">
            <div class="w-full max-w-sm space-y-2">
              <div class="flex justify-between text-sm">
                <span class="text-stone-600">Subtotal</span>
                <span class="font-semibold">{{ pricing.formatCurrency(totals().subtotal) }}</span>
              </div>
              @if (totals().discountAmount > 0) {
                <div class="flex justify-between text-sm text-green-600">
                  <span>Discount</span>
                  <span>−{{ pricing.formatCurrency(totals().discountAmount) }}</span>
                </div>
                <div class="flex justify-between text-sm">
                  <span class="text-stone-600">Taxable Amount</span>
                  <span class="font-semibold">{{ pricing.formatCurrency(totals().taxableAmount) }}</span>
                </div>
              }
              @if (totals().taxAmount > 0) {
                <div class="flex justify-between text-sm text-stone-500">
                  <span>CGST ({{ totals().gstPercent / 2 }}%)</span>
                  <span>{{ pricing.formatCurrency(totals().taxAmount / 2) }}</span>
                </div>
                <div class="flex justify-between text-sm text-stone-500">
                  <span>SGST ({{ totals().gstPercent / 2 }}%)</span>
                  <span>{{ pricing.formatCurrency(totals().taxAmount / 2) }}</span>
                </div>
              }
              @if (totals().installationCharge > 0) {
                <div class="flex justify-between text-sm">
                  <span class="text-stone-600">Installation</span>
                  <span class="font-semibold">{{ pricing.formatCurrency(totals().installationCharge) }}</span>
                </div>
              }
              @if (totals().transportCharge > 0) {
                <div class="flex justify-between text-sm">
                  <span class="text-stone-600">Transport</span>
                  <span class="font-semibold">{{ pricing.formatCurrency(totals().transportCharge) }}</span>
                </div>
              }
              <div class="border-t-2 border-stone-200 pt-3 flex justify-between items-center">
                <span class="font-bold text-stone-800 text-lg">Grand Total</span>
                <span class="font-bold text-2xl text-brand-600">{{ pricing.formatCurrency(totals().grandTotal) }}</span>
              </div>
            </div>
          </div>

          <!-- Terms -->
          @if ((settings.termsAndConditions?.length ?? 0) > 0) {
            <div class="border-t border-stone-100 pt-6">
              <h3 class="font-semibold text-stone-700 mb-3 text-sm">Terms & Conditions</h3>
              <ol class="space-y-1.5">
                @for (term of settings.termsAndConditions; track term; let i = $index) {
                  <li class="text-xs text-stone-500 flex gap-2">
                    <span class="font-medium text-stone-600 shrink-0">{{ i + 1 }}.</span>
                    <span>{{ term }}</span>
                  </li>
                }
              </ol>
            </div>
          }

          <!-- Footer -->
          <div class="border-t border-stone-100 pt-4 mt-6 text-center text-xs text-stone-400">
            <p>This is a computer-generated quotation. No signature is required.</p>
            <p class="mt-1">Thank you for choosing {{ settings.companyName }}!</p>
          </div>
        </div>
      }
    </div>
  `,
})
export class QuotationComponent {
  cart = inject(CartService);
  pricing = inject(PricingService);
  exportService = inject(ExportService);
  private router = inject(Router);

  settings = settingsData as Settings;
  pdfLoading = signal(false);

  discountAmount = computed(() => this.cart.resolvedDiscountAmount(this.subtotal()));

  subtotal = computed(() =>
    this.cart.items().reduce((sum, item) => {
      return sum + this.pricing.calcLineItem(item.product, item.tier, item.dimensions, item.quantity, item.selectedAddons).lineTotal;
    }, 0)
  );

  settingsWithCharges = computed(() => ({
    ...this.settings,
    installationCharge: this.cart.installationCharge(),
    transportCharge: this.cart.transportCharge(),
  }));

  totals = computed(() =>
    this.pricing.calcQuotation(this.cart.items(), this.settingsWithCharges(), this.discountAmount())
  );

  formattedDate = computed(() => {
    const d = this.cart.quotationDate();
    if (!d) return '';
    try {
      return new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' });
    } catch { return d; }
  });

  async handlePDF() {
    this.pdfLoading.set(true);
    try {
      const qn = this.cart.quotationNumber() ?? 'quotation';
      await this.exportService.downloadQuotationPDF('quotation-printable', qn);
    } finally {
      this.pdfLoading.set(false);
    }
  }

  async handleXLSX() {
    await this.exportService.downloadXLSX({
      lineItems: this.totals().lineItems,
      totals: this.totals(),
      customer: this.cart.customer(),
      quotationNumber: this.cart.quotationNumber() ?? '',
      quotationDate: this.cart.quotationDate() ?? new Date().toISOString(),
      settings: this.settings,
    });
  }

  whatsappLink(): string {
    const qn = this.cart.quotationNumber();
    const c = this.cart.customer();
    const t = this.totals();
    const text = `Hi! I'd like to discuss the interior quotation.\n\nQuotation No: ${qn}\nCustomer: ${c.name}\nTotal: ${this.pricing.formatCurrency(t.grandTotal)}\n\nThank you, ${this.settings.companyName}`;
    return `https://wa.me/?text=${encodeURIComponent(text)}`;
  }

  mailtoLink(): string {
    const qn = this.cart.quotationNumber();
    const c = this.cart.customer();
    const t = this.totals();
    const subject = `Interior Quotation ${qn} — ${c.name}`;
    const body = `Dear ${c.name},\n\nPlease find your interior design quotation below.\n\nQuotation No: ${qn}\nGrand Total: ${this.pricing.formatCurrency(t.grandTotal)}\n\nRegards,\n${this.settings.companyName}\n${this.settings.companyPhone}`;
    return `mailto:${c.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }
}
