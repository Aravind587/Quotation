import { Component, Input, Output, EventEmitter, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IconComponent } from '../../shared/icon.component';
import { PricingService } from '../../services/pricing.service';
import { QualityTier } from '../../models';

const TIER_COLORS: Record<string, { ring: string; badge: string; dot: string }> = {
  Economy:  { ring: 'border-green-400 bg-green-50',    badge: 'bg-green-100 text-green-700',   dot: 'bg-green-400'  },
  Standard: { ring: 'border-blue-400 bg-blue-50',      badge: 'bg-blue-100 text-blue-700',     dot: 'bg-blue-400'   },
  Premium:  { ring: 'border-purple-400 bg-purple-50',  badge: 'bg-purple-100 text-purple-700', dot: 'bg-purple-400' },
  Luxury:   { ring: 'border-amber-400 bg-amber-50',    badge: 'bg-amber-100 text-amber-700',   dot: 'bg-amber-400'  },
};

const TIER_STARS: Record<string, number> = { Economy: 1, Standard: 2, Premium: 3, Luxury: 4 };

@Component({
  selector: 'app-quality-tier-selector',
  standalone: true,
  imports: [CommonModule, IconComponent],
  template: `
    @if (!tiers || tiers.length === 0) {
      <p class="text-sm text-stone-400">No quality tiers available for this product.</p>
    } @else {
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        @for (tier of tiers; track tier.id) {
          <button type="button"
                  (click)="tierChange.emit(tier)"
                  [class]="'tier-card text-left ' + (tier.id === selectedTierId ? 'tier-card-selected ' + colors(tier).ring : 'tier-card-unselected')"
                  [attr.aria-pressed]="tier.id === selectedTierId">

            <!-- Header row -->
            <div class="flex items-start justify-between mb-2">
              <div>
                <span [class]="'badge text-xs mb-1.5 ' + colors(tier).badge">{{ tier.tierName }}</span>
                <div class="flex gap-0.5 mt-1">
                  @for (s of starArray(4); track s) {
                    <app-icon name="Star" [size]="10"
                              [class]="s < stars(tier) ? 'text-amber-400 fill-amber-400' : 'text-stone-200 fill-stone-200'" />
                  }
                </div>
              </div>
              @if (tier.id === selectedTierId) {
                <div class="w-5 h-5 rounded-full bg-brand-500 flex items-center justify-center shrink-0">
                  <app-icon name="Check" [size]="11" class="text-white" />
                </div>
              }
            </div>

            <!-- Rate -->
            <p class="text-xl font-bold text-stone-800">
              {{ pricing.formatCurrency(tier.ratePerUnit) }}
              <span class="text-xs font-normal text-stone-400 ml-1">/ unit</span>
            </p>

            <!-- Spec -->
            <p class="text-xs text-stone-500 mt-2 leading-relaxed">{{ tier.materialSpec }}</p>
          </button>
        }
      </div>
    }
  `,
})
export class QualityTierSelectorComponent {
  @Input() tiers: QualityTier[] = [];
  @Input() selectedTierId: string | null = null;
  @Output() tierChange = new EventEmitter<QualityTier>();

  pricing = inject(PricingService);

  colors(tier: QualityTier) {
    return TIER_COLORS[tier.tierName] ?? TIER_COLORS['Standard'];
  }

  stars(tier: QualityTier): number {
    return TIER_STARS[tier.tierName] ?? 2;
  }

  starArray(n: number): number[] {
    return Array.from({ length: n }, (_, i) => i);
  }
}
