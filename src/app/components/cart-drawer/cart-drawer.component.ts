import { Component, Input, Output, EventEmitter, inject } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { CartService } from '../../services/cart.service';
import { PricingService } from '../../services/pricing.service';
import { IconComponent } from '../../shared/icon.component';
import settingsData from '../../data/settings.json';

@Component({
  selector: 'app-cart-drawer',
  standalone: true,
  imports: [CommonModule, IconComponent],
  template: `
    <!-- Backdrop -->
    @if (open) {
      <div class="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm"
           (click)="close.emit()"
           aria-hidden="true"></div>
    }

    <!-- Drawer -->
    <div role="dialog" aria-modal="true" aria-label="Quotation cart"
         [class]="'fixed top-0 right-0 z-50 h-full w-full max-w-sm bg-white shadow-2xl flex flex-col transition-transform duration-300 ease-in-out ' +
                  (open ? 'translate-x-0' : 'translate-x-full')">

      <!-- Header -->
      <div class="flex items-center justify-between px-5 py-4 border-b border-stone-100">
        <div class="flex items-center gap-2">
          <app-icon name="ShoppingCart" [size]="18" class="text-brand-500" />
          <h2 class="font-display font-semibold text-stone-800">
            My Quote ({{ cart.items().length }})
          </h2>
        </div>
        <button (click)="close.emit()"
                class="p-1.5 rounded-lg hover:bg-stone-100 text-stone-500"
                aria-label="Close cart">
          <app-icon name="X" [size]="18" />
        </button>
      </div>

      <!-- Items -->
      <div class="flex-1 overflow-y-auto px-5 py-3 space-y-3">
        @if (cart.items().length === 0) {
          <div class="flex flex-col items-center justify-center h-full text-center text-stone-400 py-16">
            <app-icon name="PackageOpen" [size]="48" class="mb-4 text-stone-200" />
            <p class="font-medium text-stone-500">Your quote is empty</p>
            <p class="text-sm mt-1">Browse products and add items to get started.</p>
            <button (click)="goToCategories()"
                    class="mt-6 btn-primary text-sm">
              Browse Products
            </button>
          </div>
        } @else {
          @for (item of cart.items(); track item.id) {
            <div class="flex items-start gap-3 p-3 rounded-xl bg-stone-50">
              <div class="flex-1 min-w-0">
                <p class="text-sm font-semibold text-stone-800 truncate">
                  {{ item.product?.name }}
                </p>
                @if (item.roomLabel) {
                  <p class="text-xs text-brand-600 font-medium">{{ item.roomLabel }}</p>
                }
                <p class="text-xs text-stone-500 mt-0.5">
                  {{ item.tier?.tierName }} tier
                  @if (item.product?.unitType !== 'per_unit') {
                    · {{ item.dimensions?.length }} × {{ item.dimensions?.width }} ft
                  }
                </p>
                <p class="text-sm font-bold text-stone-800 mt-1">
                  {{ pricing.formatCurrency(lineTotal(item)) }}
                </p>
              </div>
              <button (click)="cart.removeItem(item.id)"
                      class="p-1.5 text-stone-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors shrink-0"
                      aria-label="Remove item">
                <app-icon name="Trash2" [size]="14" />
              </button>
            </div>
          }
        }
      </div>

      <!-- Footer -->
      @if (cart.items().length > 0) {
        <div class="border-t border-stone-100 px-5 py-4 space-y-3">
          <div class="flex justify-between items-center text-sm">
            <span class="text-stone-500">Subtotal (excl. GST)</span>
            <span class="font-bold text-stone-800 text-base">
              {{ pricing.formatCurrency(subtotal()) }}
            </span>
          </div>
          <button (click)="goToCart()" class="btn-primary w-full justify-center">
            Review &amp; Generate Quote
            <app-icon name="ArrowRight" [size]="16" />
          </button>
        </div>
      }
    </div>
  `,
})
export class CartDrawerComponent {
  @Input() open = false;
  @Output() close = new EventEmitter<void>();

  cart = inject(CartService);
  pricing = inject(PricingService);
  private router = inject(Router);

  lineTotal(item: any): number {
    return this.pricing.calcLineItem(item.product, item.tier, item.dimensions, item.quantity, item.selectedAddons).lineTotal;
  }

  subtotal(): number {
    return this.cart.items().reduce((sum, item) => sum + this.lineTotal(item), 0);
  }

  goToCart() {
    this.close.emit();
    this.router.navigate(['/cart']);
  }

  goToCategories() {
    this.close.emit();
    this.router.navigate(['/categories']);
  }
}
