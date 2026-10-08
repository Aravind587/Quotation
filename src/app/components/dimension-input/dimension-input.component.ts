import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Product, Dimensions } from '../../models';

@Component({
  selector: 'app-dimension-input',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    @if (product) {
      @if (product.dimensionType === 'none' && product.presetSizes?.length) {
        <!-- Preset sizes -->
        <div>
          <label class="label">Size</label>
          <select class="input-field"
                  [value]="dimensions.presetIndex ?? 0"
                  (change)="onPresetChange($any($event).target.value)">
            @for (preset of product.presetSizes; track preset.label; let i = $index) {
              <option [value]="i">{{ preset.label }}</option>
            }
          </select>
        </div>
      } @else if (product.dimensionType === 'running_feet') {
        <!-- Single dimension: running feet -->
        <div>
          <label class="label">{{ product.dimensionLabels?.length || 'Running Feet' }}</label>
          <div class="flex items-center gap-2">
            <input type="number" class="input-field" min="1" step="0.5"
                   [value]="dimensions.length"
                   (input)="onLengthChange($any($event).target.value)" />
            <span class="text-stone-500 text-sm font-medium">rft</span>
          </div>
        </div>
      } @else {
        <!-- Two dimensions: length × width -->
        <div class="grid grid-cols-2 gap-4">
          <div>
            <label class="label">{{ product.dimensionLabels?.length || 'Length (ft)' }}</label>
            <div class="flex items-center gap-2">
              <input type="number" class="input-field" min="1" step="0.5"
                     [value]="dimensions.length"
                     (input)="onLengthChange($any($event).target.value)" />
              <span class="text-stone-500 text-sm">ft</span>
            </div>
          </div>
          <div>
            <label class="label">{{ product.dimensionLabels?.width || 'Width (ft)' }}</label>
            <div class="flex items-center gap-2">
              <input type="number" class="input-field" min="1" step="0.5"
                     [value]="dimensions.width"
                     (input)="onWidthChange($any($event).target.value)" />
              <span class="text-stone-500 text-sm">ft</span>
            </div>
          </div>
        </div>
        <!-- Area display for per_sqft -->
        @if (product.unitType === 'per_sqft') {
          <p class="text-xs text-stone-500 mt-2">
            Area: <span class="font-semibold text-stone-700">{{ (dimensions.length * dimensions.width).toFixed(1) }} sq ft</span>
          </p>
        }
      }
    }
  `,
})
export class DimensionInputComponent {
  @Input() product!: Product;
  @Input() dimensions!: Dimensions;
  @Output() dimensionsChange = new EventEmitter<Dimensions>();

  onLengthChange(val: string) {
    const length = parseFloat(val) || 1;
    this.dimensionsChange.emit({ ...this.dimensions, length });
  }

  onWidthChange(val: string) {
    const width = parseFloat(val) || 1;
    this.dimensionsChange.emit({ ...this.dimensions, width });
  }

  onPresetChange(indexStr: string) {
    const idx = parseInt(indexStr, 10);
    const preset = this.product.presetSizes?.[idx];
    if (preset) {
      this.dimensionsChange.emit({
        ...this.dimensions,
        presetIndex: idx,
        presetLabel: preset.label,
        multiplier: preset.multiplier,
        length: preset.multiplier,
        width: 1,
      });
    }
  }
}
