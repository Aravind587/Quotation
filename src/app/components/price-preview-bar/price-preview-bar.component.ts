import { Component, Input, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IconComponent } from '../../shared/icon.component';
import { PricingService } from '../../services/pricing.service';
import { Product, QualityTier } from '../../models';
import settingsData from '../../data/settings.json';

@Component({
  selector: 'app-price-preview-bar',
  standalone: true,
  imports: [CommonModule, IconComponent],
  template: `
    @if (tier) {
      <div class="rounded-2xl bg-stone-900 text-white p-5">
        <div class="flex items-center gap-2 mb-4">
          <app-icon name="Calculator" [size]="16" class="text-brand-400" />
          <span class="text-sm font-semibold text-stone-300">Live Price Estimate</span>
        </div>
        <div class="space-y-2 text-sm">
          <div class="flex justify-between">
            <span class="text-stone-400">
              {{ qty.toFixed(1) }} {{ unitLabel }} × {{ pricing.formatCurrency(tier.ratePerUnit) }}
            </span>
            <span class="font-semibold">
              {{ pricing.formatCurrency(qty * tier.ratePerUnit) }}
            </span>
          </div>
          @if (addonTotal > 0) {
            <div class="flex justify-between">
              <span class="text-stone-400">Add-ons</span>
              <span class="font-semibold">+ {{ pricing.formatCurrency(addonTotal) }}</span>
            </div>
          }
          <div class="border-t border-stone-700 pt-2 mt-2 flex justify-between items-end">
            <div>
              <p class="text-xs text-stone-500">Line Total (excl. GST)</p>
              <p class="text-2xl font-bold text-white">
                {{ pricing.formatCurrency(lineTotal) }}
              </p>
            </div>
            <div class="text-right">
              <p class="text-xs text-stone-500">GST &#64;{{ settings.gstPercent }}%</p>
              <p class="text-sm font-semibold text-stone-300">
                + {{ pricing.formatCurrency(lineTotal * settings.gstPercent / 100) }}
              </p>
            </div>
          </div>
          <p class="text-xs text-stone-500 pt-1">
            * Final total calculated at checkout. Prices excl. GST.
          </p>
        </div>
      </div>
    }
  `,
})
export class PricePreviewBarComponent {
  @Input() product!: Product;
  @Input() tier: QualityTier | null = null;
  @Input() qty: number = 0;
  @Input() addonTotal: number = 0;
  @Input() lineTotal: number = 0;

  pricing = inject(PricingService);
  settings = settingsData;

  get unitLabel(): string {
    const map: Record<string, string> = { per_sqft: 'sq ft', per_rft: 'rft', per_unit: 'unit' };
    return map[this.product?.unitType] ?? '';
  }
}
