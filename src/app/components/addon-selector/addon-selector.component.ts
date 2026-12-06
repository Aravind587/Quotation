import { Component, Input, Output, EventEmitter, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IconComponent } from '../../shared/icon.component';
import { PricingService } from '../../services/pricing.service';
import { Addon } from '../../models';

@Component({
  selector: 'app-addon-selector',
  standalone: true,
  imports: [CommonModule, IconComponent],
  template: `
    @if (relevant.length > 0) {
      <div class="space-y-2">
        @for (addon of relevant; track addon.id) {
          <button type="button"
                  (click)="toggle(addon)"
                  [class]="'w-full flex items-center gap-3 p-3 rounded-xl border-2 text-left transition-all duration-150 ' +
                    (isSelected(addon) ? 'border-brand-400 bg-brand-50' : 'border-stone-200 bg-white hover:border-stone-300')"
                  [attr.aria-pressed]="isSelected(addon)">

            <div [class]="'w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 transition-colors ' +
                          (isSelected(addon) ? 'bg-brand-500 border-brand-500' : 'border-stone-300')">
              @if (isSelected(addon)) {
                <app-icon name="Check" [size]="11" class="text-white" />
              }
            </div>

            <div class="flex-1 min-w-0">
              <p class="text-sm font-semibold text-stone-800">{{ addon.name }}</p>
              <p class="text-xs text-stone-500 mt-0.5 leading-relaxed">{{ addon.description }}</p>
            </div>

            <div class="shrink-0 text-right">
              <p class="text-sm font-bold text-stone-800">
                + {{ pricing.formatCurrency(addon.price) }}
              </p>
              <p class="text-xs text-stone-400">flat</p>
            </div>
          </button>
        }
      </div>
    }
  `,
})
export class AddonSelectorComponent {
  @Input() addons: Addon[] = [];
  @Input() selectedIds: string[] = [];
  @Input() categoryId: string = '';
  @Output() selectedIdsChange = new EventEmitter<string[]>();

  pricing = inject(PricingService);

  get relevant(): Addon[] {
    return this.addons.filter(
      a => !a.applicableCategories || a.applicableCategories.includes(this.categoryId)
    );
  }

  isSelected(addon: Addon): boolean {
    return this.selectedIds.includes(addon.id);
  }

  toggle(addon: Addon) {
    if (this.isSelected(addon)) {
      this.selectedIdsChange.emit(this.selectedIds.filter(id => id !== addon.id));
    } else {
      this.selectedIdsChange.emit([...this.selectedIds, addon.id]);
    }
  }
}
