import { Component, Input, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Product, QualityTier } from '../../models';
import { PricingService } from '../../services/pricing.service';

@Component({
  selector: 'app-price-preview-bar',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="bg-stone-900 text-white rounded-2xl p-5">
      <p class="text-stone-400 text-xs font-semibold uppercase tracking-wide mb-3">Price Preview</p>

      <div class="space-y-2 mb-4">
        @if (tier) {
          <div class="flex justify-between text-sm">
            <span class="text-stone-400">Rate</span>
            <span>{{ pricing.formatCurrency(tier.ratePerUnit) }} / {{ pricing.unitLabel(product) }}</span>
          </div>
        }
        @if (qty > 0) {
          <div class="flex justify-between text-sm">
            <span class="text-stone-400">Quantity</span>
            <span>{{ qty }} {{ pricing.unitLabel(product) }}</span>
          </div>
        }
        @if (addonTotal > 0) {
          <div class="flex justify-between text-sm">
            <span class="text-stone-400">Add-ons</span>
            <span>{{ pricing.formatCurrency(addonTotal) }}</span>
          </div>
        }
      </div>

      <div class="border-t border-stone-700 pt-3">
        <div class="flex justify-between items-center">
          <span class="text-stone-300 font-medium">Line Total</span>
          <span class="text-2xl font-bold text-brand-400">{{ pricing.formatCurrency(lineTotal) }}</span>
        </div>
        <p class="text-xs text-stone-500 mt-1">Excl. GST & charges</p>
      </div>
    </div>
  `,
})
export class PricePreviewBarComponent {
  @Input() product!: Product;
  @Input() tier: QualityTier | null = null;
  @Input() qty: number = 0;
  @Input() addonTotal: number = 0;
  @Input() lineTotal: number = 0;

  pricing = inject(PricingService);
}
