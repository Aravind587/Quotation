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
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <!-- Breadcrumb -->
        <div class="flex items-center gap-2 text-sm text-stone-500 mb-6">
          <a routerLink="/" class="hover:text-stone-800">Home</a>
          <app-icon name="ChevronRight" [size]="14" />
          <a routerLink="/categories" class="hover:text-stone-800">Categories</a>
          @if (category()) {
            <app-icon name="ChevronRight" [size]="14" />
            <a [routerLink]="['/categories', category()!.id]" class="hover:text-stone-800">{{ category()!.name }}</a>
          }
          <app-icon name="ChevronRight" [size]="14" />
          <span class="text-stone-800 font-medium">Configure</span>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <!-- Left: configuration -->
          <div class="lg:col-span-2 space-y-6">
            <!-- Product header -->
            <div>
              <h1 class="font-display text-3xl font-bold text-stone-800">{{ product()!.name }}</h1>
              <p class="text-stone-500 mt-2 leading-relaxed">{{ product()!.description }}</p>
              @if ((product()?.tags?.length ?? 0) > 0) {
                <div class="flex flex-wrap gap-2 mt-3">
                  @for (tag of product()!.tags!; track tag) {
                    <span class="badge bg-brand-50 text-brand-600">{{ tag }}</span>
                  }
                </div>
              }
            </div>

            <!-- Room label -->
            <div class="card p-5">
              <label class="label">Room / Area Label (optional)</label>
              <input type="text" class="input-field" placeholder="e.g. Master Bedroom, Kitchen"
                     [value]="roomLabel()"
                     (input)="roomLabel.set($any($event).target.value)" />
            </div>

            <!-- Dimensions -->
            @if (product()!.requiresDimensions || (product()!.dimensionType === 'none' && product()!.presetSizes?.length)) {
              <div class="card p-5">
                <h3 class="font-semibold text-stone-800 mb-4 flex items-center gap-2">
                  <app-icon name="Ruler" [size]="18" class="text-brand-500" />
                  Dimensions
                </h3>
                <app-dimension-input
                  [product]="product()!"
                  [dimensions]="dimensions()"
                  (dimensionsChange)="dimensions.set($event)" />
              </div>
            }

            <!-- Quantity (per_unit products) -->
            @if (product()!.unitType === 'per_unit' && !product()!.presetSizes?.length) {
              <div class="card p-5">
                <label class="label">Quantity</label>
                <div class="flex items-center gap-3">
                  <button (click)="qty.set(Math.max(1, qty() - 1))"
                          class="w-9 h-9 rounded-full border-2 border-stone-200 flex items-center justify-center hover:border-brand-500 transition-colors">
                    <app-icon name="Minus" [size]="16" />
                  </button>
                  <span class="w-10 text-center font-bold text-lg">{{ qty() }}</span>
                  <button (click)="qty.set(qty() + 1)"
                          class="w-9 h-9 rounded-full border-2 border-stone-200 flex items-center justify-center hover:border-brand-500 transition-colors">
                    <app-icon name="Plus" [size]="16" />
                  </button>
                </div>
              </div>
            }

            <!-- Quality tier -->
            <div class="card p-5">
              <h3 class="font-semibold text-stone-800 mb-4 flex items-center gap-2">
                <app-icon name="Star" [size]="18" class="text-brand-500" />
                Quality Tier
              </h3>
              <app-quality-tier-selector
                [tiers]="tiers()"
                [selectedTierId]="selectedTier()?.id ?? null"
                (tierChange)="selectedTier.set($event)" />
            </div>

            <!-- Add-ons -->
            <div class="card p-5">
              <h3 class="font-semibold text-stone-800 mb-4 flex items-center gap-2">
                <app-icon name="Plus" [size]="18" class="text-brand-500" />
                Optional Add-ons
              </h3>
              <app-addon-selector
                [addons]="allAddons"
                [selectedIds]="selectedAddonIds()"
                [categoryId]="category()?.id ?? ''"
                (selectedIdsChange)="selectedAddonIds.set($event)" />
            </div>

            <!-- Notes -->
            <div class="card p-5">
              <label class="label">Notes (optional)</label>
              <textarea class="input-field resize-none" rows="3"
                        placeholder="Any special requirements or customisations..."
                        [value]="notes()"
                        (input)="notes.set($any($event).target.value)"></textarea>
            </div>
          </div>

          <!-- Right: price & action -->
          <div class="lg:col-span-1">
            <div class="sticky top-24 space-y-4">
              <app-price-preview-bar
                [product]="product()!"
                [tier]="selectedTier()"
                [qty]="lineCalc().qty"
                [addonTotal]="lineCalc().addonTotal"
                [lineTotal]="lineCalc().lineTotal" />

              <!-- Add to cart -->
              <button (click)="handleAddToCart()"
                      [disabled]="!selectedTier()"
                      [class]="'w-full py-3.5 rounded-2xl font-bold text-base transition-all ' + (added() ? 'bg-green-500 text-white' : 'btn-primary justify-center')">
                @if (added()) {
                  <app-icon name="CheckCircle2" [size]="20" />
                  Added to Quote!
                } @else {
                  <app-icon name="Plus" [size]="20" />
                  Add to Quote
                }
              </button>

              @if (cart.itemCount() > 0) {
                <a routerLink="/cart" class="btn-secondary w-full justify-center">
                  <app-icon name="FileText" [size]="16" />
                  Review Quote ({{ cart.itemCount() }})
                </a>
              }

              <!-- Material spec -->
              @if (selectedTier()) {
                <div class="bg-stone-50 rounded-xl p-4">
                  <p class="text-xs font-semibold text-stone-500 uppercase tracking-wide mb-1.5">Material Specification</p>
                  <p class="text-sm text-stone-700 leading-relaxed">{{ selectedTier()!.materialSpec }}</p>
                </div>
              }
            </div>
          </div>
        </div>
      </div>
    } @else {
      <div class="text-center py-20 text-stone-500">
        <p>Product not found.</p>
        <a routerLink="/categories" class="btn-primary mt-4 inline-flex">Browse Categories</a>
      </div>
    }
  `,
})
export class ProductConfigComponent implements OnInit {
  @Input() productId!: string;

  cart = inject(CartService);
  pricing = inject(PricingService);
  private router = inject(Router);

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

  selectedTier = signal<QualityTier | null>(null);
  dimensions = signal<Dimensions>({ length: 1, width: 1 });
  qty = signal(1);
  selectedAddonIds = signal<string[]>([]);
  roomLabel = signal('');
  notes = signal('');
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
    // Set default tier (index 1 = Standard, fallback to first)
    const tierList = (qualityTiersData as QualityTier[]).filter(t => t.productId === this.productId);
    this.selectedTier.set(tierList[1] ?? tierList[0] ?? null);

    // Set default dimensions
    const p = (productsData as Product[]).find(prod => prod.id === this.productId);
    if (p) {
      this.dimensions.set({ ...p.defaultDimensions });
      // If preset sizes, set first preset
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
}
