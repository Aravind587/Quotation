import { Component, Input, Output, EventEmitter, inject, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { CartService } from '../../services/cart.service';
import { PricingService } from '../../services/pricing.service';
import { IconComponent } from '../../shared/icon.component';
import { Router } from '@angular/router';

@Component({
  selector: 'app-cart-drawer',
  standalone: true,
  imports: [CommonModule, RouterLink, IconComponent],
  template: `
    <!-- Backdrop -->
    @if (open) {
      <div class="no-print fixed inset-0 bg-black/50 z-50 transition-opacity"
           (click)="closed.emit()"></div>
    }

    <!-- Drawer -->
    <div [class]="'no-print fixed top-0 right-0 h-full w-full max-w-md bg-white z-50 shadow-2xl flex flex-col transition-transform duration-300 ' + (open ? 'translate-x-0' : 'translate-x-full')">
      <!-- Header -->
      <div class="flex items-center justify-between px-5 py-4 border-b border-stone-100">
        <div class="flex items-center gap-2">
          <app-icon name="ShoppingCart" [size]="20" class="text-brand-500" />
          <h2 class="font-display font-semibold text-lg text-stone-800">My Quote</h2>
          @if (cart.itemCount() > 0) {
            <span class="badge bg-brand-100 text-brand-700">{{ cart.itemCount() }}</span>
          }
        </div>
        <button (click)="closed.emit()" class="btn-ghost p-2">
          <app-icon name="X" [size]="20" />
        </button>
      </div>

      <!-- Items -->
      <div class="flex-1 overflow-y-auto px-5 py-4">
        @if (cart.items().length === 0) {
          <div class="flex flex-col items-center justify-center h-full text-center gap-4">
            <div class="w-16 h-16 bg-stone-100 rounded-full flex items-center justify-center">
              <app-icon name="PackageOpen" [size]="32" class="text-stone-400" />
            </div>
            <div>
              <p class="font-medium text-stone-700">Your quote is empty</p>
              <p class="text-sm text-stone-500 mt-1">Browse categories to add products</p>
            </div>
            <button (click)="browseCats()" class="btn-primary">
              <app-icon name="Grid3X3" [size]="16" />
              Browse Products
            </button>
          </div>
        } @else {
          <div class="space-y-3">
            @for (item of cart.items(); track item.id) {
              <div class="bg-stone-50 rounded-xl p-3.5">
                <div class="flex items-start justify-between gap-2">
                  <div class="flex-1 min-w-0">
                    <p class="font-semibold text-stone-800 text-sm leading-tight truncate">{{ item.product.name }}</p>
                    @if (item.roomLabel) {
                      <p class="text-xs text-stone-500 mt-0.5">{{ item.roomLabel }}</p>
                    }
                    <p class="text-xs text-brand-600 font-medium mt-0.5">{{ item.tier?.tierName }}</p>
                    @if (item.product.unitType !== 'per_unit') {
                      <p class="text-xs text-stone-500">
                        {{ item.dimensions.length }} × {{ item.dimensions.width }}
                        {{ item.product.unitType === 'per_sqft' ? 'ft' : 'rft' }}
                      </p>
                    }
                  </div>
                  <div class="flex flex-col items-end gap-1.5">
                    <p class="font-bold text-stone-800 text-sm">
                      {{ pricing.formatCurrency(lineTotal(item)) }}
                    </p>
                    <button (click)="cart.removeItem(item.id)"
                            class="text-red-400 hover:text-red-600 transition-colors p-1">
                      <app-icon name="Trash2" [size]="14" />
                    </button>
                  </div>
                </div>
              </div>
            }
          </div>
        }
      </div>

      <!-- Footer -->
      @if (cart.items().length > 0) {
        <div class="border-t border-stone-100 px-5 py-4 space-y-3">
          <div class="flex justify-between items-center">
            <span class="text-stone-600 font-medium">Subtotal</span>
            <span class="font-bold text-lg text-stone-800">{{ pricing.formatCurrency(subtotal()) }}</span>
          </div>
          <a routerLink="/cart" (click)="closed.emit()"
             class="btn-primary w-full justify-center">
            <app-icon name="ArrowRight" [size]="16" />
            Review & Generate Quote
          </a>
        </div>
      }
    </div>
  `,
})
export class CartDrawerComponent {
  @Input() open: boolean = false;
  @Output() closed = new EventEmitter<void>();

  cart = inject(CartService);
  pricing = inject(PricingService);
  private router = inject(Router);

  subtotal = computed(() => {
    return this.cart.items().reduce((sum, item) => {
      const calc = this.pricing.calcLineItem(item.product, item.tier, item.dimensions, item.quantity, item.selectedAddons);
      return sum + calc.lineTotal;
    }, 0);
  });

  lineTotal(item: any): number {
    return this.pricing.calcLineItem(item.product, item.tier, item.dimensions, item.quantity, item.selectedAddons).lineTotal;
  }

  browseCats() {
    this.router.navigate(['/categories']);
    this.closed.emit();
  }
}
