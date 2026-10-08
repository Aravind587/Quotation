import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Addon } from '../../models';
import { PricingService } from '../../services/pricing.service';
import { inject } from '@angular/core';

@Component({
  selector: 'app-addon-selector',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (filteredAddons.length > 0) {
      <div class="space-y-2">
        @for (addon of filteredAddons; track addon.id) {
          <label [class]="'flex items-start gap-3 p-3 rounded-xl border-2 cursor-pointer transition-all ' + (isSelected(addon.id) ? 'border-brand-400 bg-brand-50' : 'border-stone-200 bg-white hover:border-stone-300')">
            <input type="checkbox"
                   class="mt-0.5 rounded accent-brand-500"
                   [checked]="isSelected(addon.id)"
                   (change)="toggle(addon.id)" />
            <div class="flex-1 min-w-0">
              <div class="flex items-center justify-between gap-2">
                <span class="font-medium text-stone-800 text-sm">{{ addon.name }}</span>
                <span class="font-bold text-brand-600 text-sm whitespace-nowrap">
                  +{{ pricing.formatCurrency(addon.price) }}
                </span>
              </div>
              <p class="text-xs text-stone-500 mt-0.5 leading-relaxed">{{ addon.description }}</p>
            </div>
          </label>
        }
      </div>
    } @else {
      <p class="text-stone-500 text-sm">No add-ons available for this product.</p>
    }
  `,
})
export class AddonSelectorComponent {
  @Input() addons: Addon[] = [];
  @Input() selectedIds: string[] = [];
  @Input() categoryId: string = '';
  @Output() selectedIdsChange = new EventEmitter<string[]>();

  pricing = inject(PricingService);

  get filteredAddons(): Addon[] {
    if (!this.categoryId) return this.addons;
    return this.addons.filter(a => a.applicableCategories.includes(this.categoryId));
  }

  isSelected(id: string): boolean {
    return this.selectedIds.includes(id);
  }

  toggle(id: string): void {
    const next = this.isSelected(id)
      ? this.selectedIds.filter(x => x !== id)
      : [...this.selectedIds, id];
    this.selectedIdsChange.emit(next);
  }
}
