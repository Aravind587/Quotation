import { Component, Input, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { Product, QualityTier } from '../../models';
import { IconComponent } from '../../shared/icon.component';
import { PricingService } from '../../services/pricing.service';
import qualityTiersData from '../../data/qualityTiers.json';

@Component({
  selector: 'app-product-card',
  standalone: true,
  imports: [RouterLink, CommonModule, IconComponent],
  template: `
    <div class="card group">
      <div class="p-5">
        <!-- Tags -->
        @if ((product.tags?.length ?? 0) > 0) {
          <div class="flex flex-wrap gap-1 mb-3">
            @for (tag of (product.tags ?? []); track tag) {
              <span class="badge bg-brand-50 text-brand-600">{{ tag }}</span>
            }
          </div>
        }

        <h3 class="font-display font-semibold text-stone-800 text-base leading-snug group-hover:text-brand-600 transition-colors">
          {{ product.name }}
        </h3>
        <p class="text-stone-500 text-sm mt-1.5 leading-relaxed line-clamp-2">{{ product.description }}</p>

        <!-- Price range -->
        <div class="mt-3 pt-3 border-t border-stone-100">
          @if (lowestRate() > 0) {
            <p class="text-xs text-stone-500 font-medium">Starting from</p>
            <p class="font-bold text-stone-800 text-lg">
              {{ pricing.formatCurrency(lowestRate()) }}
              <span class="text-sm font-normal text-stone-500">{{ unitSuffix }}</span>
            </p>
          }
        </div>

        <a [routerLink]="['/configure', product.id]"
           class="btn-primary w-full justify-center mt-4">
          <app-icon name="Ruler" [size]="15" />
          Configure
        </a>
      </div>
    </div>
  `,
})
export class ProductCardComponent {
  @Input() product!: Product;
  pricing = inject(PricingService);

  private tiers = (qualityTiersData as QualityTier[]);

  get unitSuffix(): string {
    const map: Record<string, string> = { per_sqft: '/ sq ft', per_rft: '/ rft', per_unit: '/ unit' };
    return map[this.product?.unitType] ?? '';
  }

  lowestRate = () => {
    const productTiers = this.tiers.filter(t => t.productId === this.product?.id);
    if (!productTiers.length) return 0;
    return Math.min(...productTiers.map(t => t.ratePerUnit));
  };
}
