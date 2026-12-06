import { Component, Input, computed, signal, inject, OnInit } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { QualityTierSelectorComponent } from '../../components/quality-tier-selector/quality-tier-selector.component';
import { DimensionInputComponent } from '../../components/dimension-input/dimension-input.component';
import { AddonSelectorComponent } from '../../components/addon-selector/addon-selector.component';
import { PricePreviewBarComponent } from '../../components/price-preview-bar/price-preview-bar.component';
import { IconComponent } from '../../shared/icon.component';
import { CartService } from '../../services/cart.service';
import { PricingService } from '../../services/pricing.service';
import { Product, QualityTier, Addon, Dimensions } from '../../models';
import productsData from '../../data/products.json';
import categoriesData from '../../data/categories.json';
import qualityTiersData from '../../data/qualityTiers.json';
import addonsData from '../../data/addons.json';

@Component({
  selector: 'app-product-config',
  standalone: true,
  imports: [
    CommonModule, FormsModule, RouterLink,
    QualityTierSelectorComponent, DimensionInputComponent,
    AddonSelectorComponent, PricePreviewBarComponent, IconComponent
  ],
  template: `
    @if (product()) {
      <div class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

        <!-- Breadcrumb -->
        <button (click)="goBack()"
                class="btn-ghost mb-6 text-stone-500">
          <app-icon name="ChevronLeft" [size]="16" />
          {{ category()?.name || 'Products' }}
        </button>

        <div class="grid grid-cols-1 lg:grid-cols-5 gap-8">

          <!-- Left: config -->
          <div class="lg:col-span-3 space-y-7">

            <!-- Title -->
            <div>
              <div class="flex flex-wrap gap-2 mb-2">
                @for (tag of (product()?.tags ?? []); track tag) {
                  <span class="badge bg-brand-100 text-brand-700 capitalize">{{ tag }}</span>
                }
              </div>
              <h1 class="font-display text-3xl font-bold text-stone-800">{{ product()!.name }}</h1>
              <p class="text-stone-500 mt-2 leading-relaxed">{{ product()!.description }}</p>
            </div>

            <!-- Room label -->
            <div>
              <label class="label flex items-center gap-1">
                <app-icon name="Tag" [size]="11" /> Room / Label (optional)
              </label>
              <input type="text"
                     class="input-field max-w-xs"
                     placeholder="e.g. Master Bedroom, Kitchen"
                     [value]="roomLabel()"
                     (input)="roomLabel.set($any($event).target.value)" />
            </div>

            <!-- Dimensions -->
            @if (product()!.dimensionType !== 'none') {
              <div>
                <h3 class="font-semibold text-stone-700 mb-3 text-sm uppercase tracking-wide">Dimensions</h3>
                <app-dimension-input
                  [product]="product()!"
                  [dimensions]="dimensions()"
                  (dimensionsChange)="dimensions.set($event)" />
              </div>
            }

            <!-- Preset sizes (per_unit) -->
            @if (product()!.dimensionType === 'none' && (product()!.presetSizes?.length ?? 0) > 0) {
              <div>
                <h3 class="font-semibold text-stone-700 mb-3 text-sm uppercase tracking-wide">Size</h3>
                <app-dimension-input
                  [product]="product()!"
                  [dimensions]="dimensions()"
                  (dimensionsChange)="dimensions.set($event)" />
              </div>
            }

            <!-- Quantity (per_unit) -->
            @if (product()!.unitType === 'per_unit') {
              <div>
                <label class="label">Quantity</label>
                <div class="flex items-center gap-3">
                  <button type="button"
                          (click)="qty.set(Math.max(1, qty() - 1))"
                          class="w-9 h-9 rounded-xl border border-stone-200 flex items-center justify-center text-stone-600 hover:bg-stone-100 text-lg font-bold">
                    −
                  </button>
                  <span class="text-xl font-bold w-8 text-center">{{ qty() }}</span>
                  <button type="button"
                          (click)="qty.set(qty() + 1)"
                          class="w-9 h-9 rounded-xl border border-stone-200 flex items-center justify-center text-stone-600 hover:bg-stone-100 text-lg font-bold">
                    +
                  </button>
                </div>
              </div>
            }

            <!-- Quality tier -->
            <div>
              <h3 class="font-semibold text-stone-700 mb-3 text-sm uppercase tracking-wide">Quality Tier</h3>
              <app-quality-tier-selector
                [tiers]="tiers()"
                [selectedTierId]="selectedTier()?.id ?? null"
                (tierChange)="selectedTier.set($event)" />
            </div>

            <!-- Add-ons -->
            @if (hasAddons()) {
              <div>
                <h3 class="font-semibold text-stone-700 mb-3 text-sm uppercase tracking-wide">Optional Add-ons</h3>
                <app-addon-selector
                  [addons]="allAddons"
                  [selectedIds]="selectedAddonIds()"
                  [categoryId]="category()?.id ?? ''"
                  (selectedIdsChange)="selectedAddonIds.set($event)" />
              </div>
            }
          </div>

          <!-- Right: sticky price panel -->
          <div class="lg:col-span-2">
            <div class="lg:sticky lg:top-24 space-y-4">
              <app-price-preview-bar
                [product]="product()!"
                [tier]="selectedTier()"
                [qty]="lineCalc().qty"
                [addonTotal]="lineCalc().addonTotal"
                [lineTotal]="lineCalc().lineTotal" />

              <!-- Add to cart -->
              @if (added()) {
                <div class="flex items-center justify-center gap-2 w-full py-3.5 rounded-xl bg-green-500 text-white font-semibold text-sm">
                  <app-icon name="CheckCircle2" [size]="18" />
                  Added to Quote!
                </div>
              } @else {
                <button (click)="handleAddToCart()"
                        [disabled]="!selectedTier()"
                        class="w-full btn-primary justify-center py-3.5 text-sm disabled:opacity-50 disabled:cursor-not-allowed">
                  <app-icon name="ShoppingCart" [size]="16" />
                  Add to Quote
                </button>
              }

              <button (click)="router.navigate(['/cart'])"
                      class="w-full btn-secondary justify-center text-sm">
                Review My Quote
              </button>

              <!-- Material spec -->
              @if (selectedTier()) {
                <div class="rounded-xl bg-stone-50 border border-stone-200 p-4">
                  <p class="text-xs font-semibold text-stone-500 uppercase tracking-wide mb-1.5">
                    Material Specification
                  </p>
                  <p class="text-sm text-stone-700 leading-relaxed">
                    {{ selectedTier()!.materialSpec }}
                  </p>
                </div>
              }
            </div>
          </div>
        </div>
      </div>

    } @else {
      <div class="max-w-7xl mx-auto px-4 py-16 text-center">
        <h2 class="font-display text-2xl font-bold text-stone-800 mb-3">Product not found</h2>
        <a routerLink="/categories" class="btn-primary inline-flex">Browse Products</a>
      </div>
    }
  `,
})
export class ProductConfigComponent implements OnInit {
  @Input() productId!: string;

  cart = inject(CartService);
  pricing = inject(PricingService);
  router = inject(Router);

  Math = Math;
  allAddons = addonsData as Addon[];

  product = computed(() =>
    (productsData as Product[]).find(p => p.id === this.productId)
  );

  category = computed(() =>
    (categoriesData as any[]).find(c => c.id === this.product()?.categoryId)
  );

  tiers = computed(() =>
    (qualityTiersData as QualityTier[]).filter(t => t.productId === this.productId)
  );

  hasAddons = computed(() =>
    (addonsData as Addon[]).some(
      a => a.applicableCategories?.includes(this.product()?.categoryId ?? '')
    )
  );

  selectedTier = signal<QualityTier | null>(null);
  dimensions = signal<Dimensions>({ length: 1, width: 1 });
  qty = signal(1);
  selectedAddonIds = signal<string[]>([]);
  roomLabel = signal('');
  added = signal(false);

  selectedAddons = computed(() =>
    this.allAddons.filter(a => this.selectedAddonIds().includes(a.id))
  );

  lineCalc = computed(() => {
    const p = this.product();
    if (!p) return { qty: 0, unitRate: 0, addonTotal: 0, lineTotal: 0 };
    return this.pricing.calcLineItem(p, this.selectedTier(), this.dimensions(), this.qty(), this.selectedAddons());
  });

  ngOnInit() {
    const tierList = (qualityTiersData as QualityTier[]).filter(t => t.productId === this.productId);
    this.selectedTier.set(tierList[1] ?? tierList[0] ?? null);

    const p = (productsData as Product[]).find(prod => prod.id === this.productId);
    if (p) {
      this.dimensions.set({ ...p.defaultDimensions });
      if (p.presetSizes?.length) {
        const first = p.presetSizes[0];
        this.dimensions.set({ length: first.multiplier, width: 1, presetIndex: 0, presetLabel: first.label, multiplier: first.multiplier });
      }
    }
  }

  handleAddToCart() {
    const p = this.product();
    const tier = this.selectedTier();
    if (!p || !tier) return;

    this.cart.addItem({
      product: p,
      tier,
      dimensions: this.dimensions(),
      quantity: this.qty(),
      selectedAddons: this.selectedAddons(),
      roomLabel: this.roomLabel(),
    });

    this.added.set(true);
    setTimeout(() => this.added.set(false), 2500);
  }

  goBack() {
    const cat = this.category();
    this.router.navigate(cat ? ['/categories', cat.id] : ['/categories']);
  }
}
