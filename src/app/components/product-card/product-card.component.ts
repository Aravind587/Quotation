import { Component, Input, inject } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { Product, QualityTier } from '../../models';
import { IconComponent } from '../../shared/icon.component';
import { PricingService } from '../../services/pricing.service';
import qualityTiersData from '../../data/qualityTiers.json';
import settingsData from '../../data/settings.json';

@Component({
  selector: 'app-product-card',
  standalone: true,
  imports: [CommonModule, IconComponent],
  template: `
    <div class="card group hover:shadow-card-hover transition-all duration-300 hover:-translate-y-0.5">
      <!-- Image placeholder -->
      <div class="relative h-44 bg-gradient-to-br from-stone-100 to-stone-200 flex items-center justify-center overflow-hidden">
        <div class="text-stone-300">
          <app-icon name="Ruler" [size]="48" />
        </div>
        @if (product.tags?.includes('popular')) {
          <span class="absolute top-3 left-3 badge bg-brand-500 text-white">Popular</span>
        }
        @if (product.tags?.includes('luxury')) {
          <span class="absolute top-3 left-3 badge bg-stone-800 text-white">Luxury</span>
        }
      </div>
      <!-- Content -->
      <div class="p-4">
        <h3 class="font-display font-semibold text-stone-800 text-base leading-snug">
          {{ product.name }}
        </h3>
        <p class="text-stone-500 text-sm mt-1.5 leading-relaxed line-clamp-2">
          {{ product.description }}
        </p>
        <!-- Tier bars -->
        <div class="flex items-center gap-1.5 mt-3">
          @for (t of tiers; track t.id) {
            <div class="h-1.5 flex-1 rounded-full bg-brand-200"></div>
          }
          <span class="text-xs text-stone-400 ml-1">{{ tiers.length }} tiers</span>
        </div>
        <!-- Price range -->
        <div class="mt-3 flex items-end justify-between">
          <div>
            <p class="text-xs text-stone-400">Starting from</p>
            <p class="text-lg font-bold text-stone-800">
              {{ pricing.formatCurrency(lowestRate) }}
              <span class="text-xs font-normal text-stone-400 ml-1">{{ unitLabel }}</span>
            </p>
          </div>
          <button (click)="navigate()"
                  class="btn-primary text-xs px-3 py-2">
            Configure <app-icon name="ArrowRight" [size]="12" />
          </button>
        </div>
      </div>
    </div>
  `,
})
export class ProductCardComponent {
  @Input() product!: Product;

  pricing = inject(PricingService);
  private router = inject(Router);

  get tiers(): QualityTier[] {
    return (qualityTiersData as QualityTier[]).filter(t => t.productId === this.product?.id);
  }

  get lowestRate(): number {
    if (!this.tiers.length) return 0;
    return Math.min(...this.tiers.map(t => t.ratePerUnit));
  }

  get unitLabel(): string {
    const map: Record<string, string> = { per_sqft: '/ sq ft', per_rft: '/ rft', per_unit: '/ unit' };
    return map[this.product?.unitType] ?? '';
  }

  navigate() {
    this.router.navigate(['/configure', this.product.id]);
  }
}
