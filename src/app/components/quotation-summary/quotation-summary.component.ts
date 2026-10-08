import { Component, Input, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { QuotationTotals } from '../../models';
import { PricingService } from '../../services/pricing.service';

@Component({
  selector: 'app-quotation-summary',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (totals) {
      <div class="bg-stone-50 rounded-2xl p-5 space-y-2.5">
        <div class="flex justify-between text-sm">
          <span class="text-stone-600">Subtotal</span>
          <span class="font-semibold text-stone-800">{{ pricing.formatCurrency(totals.subtotal) }}</span>
        </div>

        @if (totals.discountAmount > 0) {
          <div class="flex justify-between text-sm text-green-600">
            <span>Discount</span>
            <span class="font-semibold">−{{ pricing.formatCurrency(totals.discountAmount) }}</span>
          </div>
          <div class="flex justify-between text-sm">
            <span class="text-stone-600">Taxable Amount</span>
            <span class="font-semibold text-stone-800">{{ pricing.formatCurrency(totals.taxableAmount) }}</span>
          </div>
        }

        @if (totals.taxAmount > 0) {
          <div class="flex justify-between text-sm text-stone-500">
            <span>CGST ({{ totals.gstPercent / 2 }}%)</span>
            <span>{{ pricing.formatCurrency(totals.taxAmount / 2) }}</span>
          </div>
          <div class="flex justify-between text-sm text-stone-500">
            <span>SGST ({{ totals.gstPercent / 2 }}%)</span>
            <span>{{ pricing.formatCurrency(totals.taxAmount / 2) }}</span>
          </div>
        }

        @if (totals.installationCharge > 0) {
          <div class="flex justify-between text-sm">
            <span class="text-stone-600">Installation</span>
            <span class="font-semibold text-stone-800">{{ pricing.formatCurrency(totals.installationCharge) }}</span>
          </div>
        }

        @if (totals.transportCharge > 0) {
          <div class="flex justify-between text-sm">
            <span class="text-stone-600">Transport</span>
            <span class="font-semibold text-stone-800">{{ pricing.formatCurrency(totals.transportCharge) }}</span>
          </div>
        }

        <div class="border-t border-stone-200 pt-3 flex justify-between items-center">
          <span class="font-bold text-stone-800">Grand Total</span>
          <span class="text-2xl font-bold text-brand-600">{{ pricing.formatCurrency(totals.grandTotal) }}</span>
        </div>

        @if (totals.gstPercent > 0) {
          <p class="text-xs text-stone-400 text-right">GST included</p>
        }
      </div>
    }
  `,
})
export class QuotationSummaryComponent {
  @Input() totals!: QuotationTotals;
  pricing = inject(PricingService);
}
