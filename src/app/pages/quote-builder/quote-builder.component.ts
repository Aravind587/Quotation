import { Component, inject, computed, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CartService } from '../../services/cart.service';
import { PricingService } from '../../services/pricing.service';
import { CustomerDetailsFormComponent } from '../../components/customer-details-form/customer-details-form.component';
import { QuotationSummaryComponent } from '../../components/quotation-summary/quotation-summary.component';
import { IconComponent } from '../../shared/icon.component';
import { Product, QualityTier, Category, Dimensions, Settings } from '../../models';
import categoriesData from '../../data/categories.json';
import productsData from '../../data/products.json';
import qualityTiersData from '../../data/qualityTiers.json';
import settingsData from '../../data/settings.json';

interface ProductConfig {
  enabled: boolean;
  tierId: string;
  dimensions: Dimensions;
  quantity: number;
  roomLabel: string;
}

type ConfigsMap = Record<string, ProductConfig>;

@Component({
  selector: 'app-quote-builder',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, CustomerDetailsFormComponent, QuotationSummaryComponent, IconComponent],
  template: `
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div class="mb-8">
        <a routerLink="/" class="btn-ghost mb-4 inline-flex">
          <app-icon name="ArrowLeft" [size]="16" />
          Home
        </a>
        <h1 class="section-title">Quick Quote Builder</h1>
        <p class="text-stone-500 mt-2">Toggle products, pick tiers, and generate a complete quotation instantly.</p>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <!-- Left: product toggles -->
        <div class="lg:col-span-2 space-y-6">
          @for (cat of categories; track cat.id) {
            <div class="card p-5">
              <!-- Category header -->
              <div class="flex items-center gap-3 mb-4 pb-3 border-b border-stone-100">
                <div [class]="'w-10 h-10 rounded-xl bg-gradient-to-br ' + cat.gradient + ' flex items-center justify-center text-white'">
                  <app-icon [name]="cat.icon" [size]="20" />
                </div>
                <h2 class="font-display font-semibold text-stone-800">{{ cat.name }}</h2>
              </div>

              <!-- Products -->
              <div class="space-y-3">
                @for (product of productsByCategory(cat.id); track product.id) {
                  @if (configs()[product.id]) {
                    <div [class]="'rounded-xl border-2 p-4 transition-all ' + (configs()[product.id].enabled ? 'border-brand-300 bg-brand-50/50' : 'border-stone-100 bg-white')">
                      <div class="flex items-center justify-between gap-3">
                        <div class="flex items-center gap-3 flex-1 min-w-0">
                          <!-- Toggle -->
                          <button (click)="toggleProduct(product.id)"
                                  [class]="'relative inline-flex h-6 w-11 items-center rounded-full transition-colors shrink-0 ' + (configs()[product.id].enabled ? 'bg-brand-500' : 'bg-stone-200')"
                                  role="switch"
                                  [attr.aria-checked]="configs()[product.id].enabled">
                            <span [class]="'inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ' + (configs()[product.id].enabled ? 'translate-x-6' : 'translate-x-1')"></span>
                          </button>
                          <div class="min-w-0">
                            <p class="font-semibold text-stone-800 text-sm truncate">{{ product.name }}</p>
                            <p class="text-xs text-stone-500 truncate">{{ product.description }}</p>
                          </div>
                        </div>
                        @if (configs()[product.id].enabled) {
                          <p class="font-bold text-brand-600 text-sm shrink-0">
                            {{ pricing.formatCurrency(getProductLineTotal(product)) }}
                          </p>
                        }
                      </div>

                      <!-- Config when enabled -->
                      @if (configs()[product.id].enabled) {
                        <div class="mt-4 pt-3 border-t border-stone-100 grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <!-- Room label -->
                          <div>
                            <label class="label">Room Label</label>
                            <input type="text" class="input-field" placeholder="e.g. Living Room"
                                   [value]="configs()[product.id].roomLabel"
                                   (input)="updateConfig(product.id, 'roomLabel', $any($event).target.value)" />
                          </div>

                          <!-- Tier selector -->
                          <div>
                            <label class="label">Quality Tier</label>
                            <select class="input-field"
                                    [value]="configs()[product.id].tierId"
                                    (change)="updateConfig(product.id, 'tierId', $any($event).target.value)">
                              @for (tier of tiersFor(product.id); track tier.id) {
                                <option [value]="tier.id">{{ tier.tierName }} — ₹{{ tier.ratePerUnit.toLocaleString('en-IN') }}</option>
                              }
                            </select>
                          </div>

                          <!-- Dimensions / quantity -->
                          @if (product.unitType === 'per_unit' && !product.presetSizes?.length) {
                            <div>
                              <label class="label">Quantity</label>
                              <input type="number" class="input-field" min="1"
                                     [value]="configs()[product.id].quantity"
                                     (input)="updateConfig(product.id, 'quantity', +$any($event).target.value || 1)" />
                            </div>
                          } @else if (product.dimensionType === 'running_feet') {
                            <div>
                              <label class="label">{{ product.dimensionLabels?.length || 'Running Feet' }}</label>
                              <input type="number" class="input-field" min="1" step="0.5"
                                     [value]="configs()[product.id].dimensions.length"
                                     (input)="updateDimension(product.id, 'length', +$any($event).target.value || 1)" />
                            </div>
                          } @else if (product.dimensionType !== 'none') {
                            <div>
                              <label class="label">{{ product.dimensionLabels?.length || 'Length (ft)' }}</label>
                              <input type="number" class="input-field" min="1" step="0.5"
                                     [value]="configs()[product.id].dimensions.length"
                                     (input)="updateDimension(product.id, 'length', +$any($event).target.value || 1)" />
                            </div>
                            <div>
                              <label class="label">{{ product.dimensionLabels?.width || 'Width (ft)' }}</label>
                              <input type="number" class="input-field" min="1" step="0.5"
                                     [value]="configs()[product.id].dimensions.width"
                                     (input)="updateDimension(product.id, 'width', +$any($event).target.value || 1)" />
                            </div>
                          } @else if (product.presetSizes?.length) {
                            <div>
                              <label class="label">Size</label>
                              <select class="input-field"
                                      [value]="configs()[product.id].dimensions.presetIndex ?? 0"
                                      (change)="updatePreset(product.id, +$any($event).target.value)">
                                @for (ps of product.presetSizes; track ps.label; let i = $index) {
                                  <option [value]="i">{{ ps.label }}</option>
                                }
                              </select>
                            </div>
                          }
                        </div>
                      }
                    </div>
                  }
                }
              </div>
            </div>
          }
        </div>

        <!-- Right: customer + summary -->
        <div class="space-y-4">
          <div class="card p-5 sticky top-24">
            <h3 class="font-display font-semibold text-stone-800 mb-4">Customer Details</h3>
            <app-customer-details-form />

            <div class="mt-4 pt-4 border-t border-stone-100">
              <h3 class="font-semibold text-stone-800 mb-3">Live Quote</h3>
              <app-quotation-summary [totals]="totals()" />
            </div>

            <button (click)="handleSubmit()"
                    [disabled]="enabledProducts().length === 0"
                    class="btn-primary w-full justify-center mt-4"
                    [class.opacity-50]="enabledProducts().length === 0">
              <app-icon name="FileText" [size]="16" />
              Generate Quotation ({{ enabledProducts().length }} items)
            </button>

            @if (validationError()) {
              <p class="text-red-500 text-sm mt-2">{{ validationError() }}</p>
            }
          </div>
        </div>
      </div>
    </div>
  `,
})
export class QuoteBuilderComponent {
  cart = inject(CartService);
  pricing = inject(PricingService);
  private router = inject(Router);

  categories = categoriesData as Category[];
  allTiers = qualityTiersData as QualityTier[];
  settings = settingsData as Settings;
  validationError = signal('');

  // Initialize configs for all products
  configs = signal<ConfigsMap>(this.initConfigs());

  private initConfigs(): ConfigsMap {
    const map: ConfigsMap = {};
    (productsData as Product[]).forEach(p => {
      const tiers = (qualityTiersData as QualityTier[]).filter(t => t.productId === p.id);
      const defaultTier = tiers[1] ?? tiers[0];
      let dims: Dimensions = { ...p.defaultDimensions };
      if (p.presetSizes?.length) {
        dims = { length: p.presetSizes[0].multiplier, width: 1, presetIndex: 0, presetLabel: p.presetSizes[0].label, multiplier: p.presetSizes[0].multiplier };
      }
      map[p.id] = {
        enabled: false,
        tierId: defaultTier?.id ?? '',
        dimensions: dims,
        quantity: 1,
        roomLabel: '',
      };
    });
    return map;
  }

  productsByCategory(catId: string): Product[] {
    return (productsData as Product[]).filter(p => p.categoryId === catId);
  }

  tiersFor(productId: string): QualityTier[] {
    return this.allTiers.filter(t => t.productId === productId);
  }

  toggleProduct(productId: string) {
    this.configs.update(c => ({
      ...c,
      [productId]: { ...c[productId], enabled: !c[productId].enabled }
    }));
  }

  updateConfig(productId: string, key: keyof ProductConfig, value: any) {
    this.configs.update(c => ({
      ...c,
      [productId]: { ...c[productId], [key]: value }
    }));
  }

  updateDimension(productId: string, dim: 'length' | 'width', val: number) {
    this.configs.update(c => ({
      ...c,
      [productId]: { ...c[productId], dimensions: { ...c[productId].dimensions, [dim]: val } }
    }));
  }

  updatePreset(productId: string, idx: number) {
    const product = (productsData as Product[]).find(p => p.id === productId);
    const preset = product?.presetSizes?.[idx];
    if (!preset) return;
    this.configs.update(c => ({
      ...c,
      [productId]: {
        ...c[productId],
        dimensions: { length: preset.multiplier, width: 1, presetIndex: idx, presetLabel: preset.label, multiplier: preset.multiplier }
      }
    }));
  }

  enabledProducts = computed(() =>
    (productsData as Product[]).filter(p => this.configs()[p.id]?.enabled)
  );

  getProductLineTotal(product: Product): number {
    const cfg = this.configs()[product.id];
    if (!cfg) return 0;
    const tier = this.allTiers.find(t => t.id === cfg.tierId) ?? null;
    return this.pricing.calcLineItem(product, tier, cfg.dimensions, cfg.quantity, []).lineTotal;
  }

  totals = computed(() => {
    const items = this.enabledProducts().map(p => {
      const cfg = this.configs()[p.id];
      const tier = this.allTiers.find(t => t.id === cfg.tierId) ?? this.allTiers.find(t => t.productId === p.id) ?? null;
      return {
        id: p.id,
        product: p,
        tier: tier!,
        dimensions: cfg.dimensions,
        quantity: cfg.quantity,
        selectedAddons: [],
        roomLabel: cfg.roomLabel,
      };
    });
    return this.pricing.calcQuotation(items, this.settings, 0);
  });

  handleSubmit() {
    const c = this.cart.customer();
    if (!c.name.trim() || !c.phone.trim()) {
      this.validationError.set('Please fill in your name and phone number.');
      return;
    }
    if (this.enabledProducts().length === 0) {
      this.validationError.set('Toggle at least one product to include in the quote.');
      return;
    }
    this.validationError.set('');

    this.cart.clearCart();
    this.enabledProducts().forEach(p => {
      const cfg = this.configs()[p.id];
      const tier = this.allTiers.find(t => t.id === cfg.tierId) ?? this.allTiers.find(t => t.productId === p.id);
      if (!tier) return;
      this.cart.addItem({
        product: p,
        tier,
        dimensions: cfg.dimensions,
        quantity: cfg.quantity,
        selectedAddons: [],
        roomLabel: cfg.roomLabel,
      });
    });

    this.cart.generateQuotationNumber();
    this.router.navigate(['/quotation']);
  }
}
