import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IconComponent } from '../../shared/icon.component';
import { Product, Dimensions } from '../../models';

@Component({
  selector: 'app-dimension-input',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  template: `
    @if (product) {
      <!-- Preset sizes (per_unit with presets) -->
      @if (product.dimensionType === 'none' && product.presetSizes?.length) {
        <div>
          <label class="label">Select Size</label>
          <select class="input-field"
                  [value]="dimensions.presetIndex ?? 0"
                  (change)="onPresetChange($any($event).target.value)">
            @for (p of product.presetSizes; track p.label; let i = $index) {
              <option [value]="i">{{ p.label }}</option>
            }
          </select>
        </div>
      }

      <!-- Running feet — single input -->
      @if (product.dimensionType === 'running_feet') {
        <div>
          <label class="label">
            <app-icon name="Ruler" [size]="12" class="inline mr-1" />
            {{ product.dimensionLabels?.length || 'Running Feet' }} (ft)
          </label>
          <div class="flex items-center gap-2">
            <input type="number" min="1" step="0.5"
                   class="input-field max-w-[160px]"
                   [value]="dimensions.length"
                   (change)="onLengthChange($any($event).target.value)" />
            <span class="text-stone-400 text-sm">rft</span>
          </div>
          <p class="text-xs text-stone-400 mt-1.5">
            Total: <span class="font-semibold text-stone-600">{{ dimensions.length }} running feet</span>
          </p>
        </div>
      }

      <!-- Length × width/height -->
      @if (product.dimensionType === 'length_width' || product.dimensionType === 'length_height') {
        <div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="label">
                <app-icon name="Ruler" [size]="12" class="inline mr-1" />
                {{ label1 }}
              </label>
              <input type="number" min="1" step="0.5"
                     class="input-field"
                     [value]="dimensions.length"
                     (change)="onLengthChange($any($event).target.value)" />
            </div>
            <div>
              <label class="label">
                <app-icon name="Ruler" [size]="12" class="inline mr-1" />
                {{ label2 }}
              </label>
              <input type="number" min="1" step="0.5"
                     class="input-field"
                     [value]="dimensions.width"
                     (change)="onWidthChange($any($event).target.value)" />
            </div>
          </div>
          <p class="text-xs text-stone-400 mt-2">
            Total area:
            <span class="font-semibold text-stone-600">
              {{ dimensions.length }} × {{ dimensions.width }} = {{ area.toFixed(1) }} sq ft
            </span>
          </p>
        </div>
      }
    }
  `,
})
export class DimensionInputComponent {
  @Input() product!: Product;
  @Input() dimensions: Dimensions = { length: 1, width: 1 };
  @Output() dimensionsChange = new EventEmitter<Dimensions>();

  get label1(): string {
    return this.product?.dimensionLabels?.['length'] || 'Length (ft)';
  }

  get label2(): string {
    if (this.product?.dimensionType === 'length_height') {
      return this.product?.dimensionLabels?.['width'] || 'Height (ft)';
    }
    return this.product?.dimensionLabels?.['width'] || 'Width (ft)';
  }

  get area(): number {
    return (parseFloat(String(this.dimensions.length)) || 0) *
           (parseFloat(String(this.dimensions.width)) || 0);
  }

  onLengthChange(val: string) {
    this.dimensionsChange.emit({ ...this.dimensions, length: parseFloat(val) || 0 });
  }

  onWidthChange(val: string) {
    this.dimensionsChange.emit({ ...this.dimensions, width: parseFloat(val) || 0 });
  }

  onPresetChange(idxStr: string) {
    const idx = parseInt(idxStr, 10);
    const preset = this.product.presetSizes?.[idx];
    if (preset) {
      this.dimensionsChange.emit({
        ...this.dimensions,
        presetIndex: idx,
        presetLabel: preset.label,
        multiplier: preset.multiplier,
      });
    }
  }
}
