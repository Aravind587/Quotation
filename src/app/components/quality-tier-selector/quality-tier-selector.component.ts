import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { QualityTier } from '../../models';
import { IconComponent } from '../../shared/icon.component';

const TIER_COLORS: Record<string, { ring: string; badge: string; dot: string }> = {
  Economy:  { ring: 'border-green-400 bg-green-50',   badge: 'bg-green-100 text-green-700',  dot: 'bg-green-400'  },
  Standard: { ring: 'border-blue-400 bg-blue-50',     badge: 'bg-blue-100 text-blue-700',    dot: 'bg-blue-400'   },
  Premium:  { ring: 'border-purple-400 bg-purple-50', badge: 'bg-purple-100 text-purple-700', dot: 'bg-purple-400' },
  Luxury:   { ring: 'border-amber-400 bg-amber-50',   badge: 'bg-amber-100 text-amber-700',  dot: 'bg-amber-400'  },
};

const TIER_STARS: Record<string, number> = { Economy: 1, Standard: 2, Premium: 3, Luxury: 4 };

@Component({
  selector: 'app-quality-tier-selector',
  standalone: true,
  imports: [CommonModule, IconComponent],
  template: `
    <div class="grid grid-cols-2 gap-3">
      @for (tier of tiers; track tier.id) {
        <div [class]="'tier-card ' + (selectedTierId === tier.id ? 'tier-card-selected ' + getColors(tier.tierName).ring : 'tier-card-unselected')"
             (click)="tierChange.emit(tier)">
          <!-- Selected indicator -->
          @if (selectedTierId === tier.id) {
            <div class="absolute top-2 right-2 w-5 h-5 bg-brand-500 rounded-full flex items-center justify-center">
              <app-icon name="Check" [size]="12" class="text-white" />
            </div>
          }

          <!-- Stars -->
          <div class="flex gap-0.5 mb-2">
            @for (s of starsFor(tier.tierName); track s) {
              <span [class]="'w-2 h-2 rounded-full ' + getColors(tier.tierName).dot"></span>
            }
          </div>

          <!-- Tier name badge -->
          <span [class]="'badge ' + getColors(tier.tierName).badge + ' mb-2'">
            {{ tier.tierName }}
          </span>

          <!-- Rate -->
          <p class="font-bold text-stone-800 text-sm mt-auto">
            ₹{{ tier.ratePerUnit.toLocaleString('en-IN') }}
            <span class="text-xs font-normal text-stone-500">/ unit</span>
          </p>

          <!-- Material spec (truncated) -->
          <p class="text-xs text-stone-500 mt-1 leading-tight line-clamp-2">{{ tier.materialSpec }}</p>
        </div>
      }
    </div>
  `,
})
export class QualityTierSelectorComponent {
  @Input() tiers: QualityTier[] = [];
  @Input() selectedTierId: string | null = null;
  @Output() tierChange = new EventEmitter<QualityTier>();

  getColors(tierName: string) {
    return TIER_COLORS[tierName] || TIER_COLORS['Standard'];
  }

  starsFor(tierName: string): number[] {
    const count = TIER_STARS[tierName] || 1;
    return Array(count).fill(0);
  }
}
