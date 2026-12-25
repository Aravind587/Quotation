import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { CartService } from '../../services/cart.service';
import { PricingService } from '../../services/pricing.service';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'app-floating-cart-bar',
  standalone: true,
  imports: [CommonModule, IconComponent],
  template: `
    @if (!hide() && cart.items().length > 0) {
      <div class="no-print fixed bottom-4 inset-x-4 z-30 md:left-auto md:right-6 md:w-auto">
        <button (click)="goToCart()"
                class="w-full md:w-auto flex items-center justify-between gap-4 px-5 py-3.5
                       bg-stone-900 text-white rounded-2xl shadow-2xl hover:bg-stone-800
                       transition-all duration-200 active:scale-98"
                aria-label="Go to cart">
          <div class="flex items-center gap-3">
            <div class="relative">
              <app-icon name="ShoppingCart" [size]="18" />
              <span class="absolute -top-2 -right-2 w-4 h-4 rounded-full bg-brand-500 text-[10px] font-bold flex items-center justify-center">
                {{ cart.items().length }}
              </span>
            </div>
            <div class="text-left">
              <p class="text-xs text-stone-400 leading-none">
                {{ cart.items().length }} item{{ cart.items().length !== 1 ? 's' : '' }}
              </p>
              <p class="font-bold text-sm leading-tight">
                {{ pricing.formatCurrency(subtotal()) }}
              </p>
            </div>
          </div>
          <div class="flex items-center gap-1.5 text-brand-400 text-sm font-semibold">
            View Quote <app-icon name="ArrowRight" [size]="14" />
          </div>
        </button>
      </div>
    }
  `,
})
export class FloatingCartBarComponent {
  cart = inject(CartService);
  pricing = inject(PricingService);
  private router = inject(Router);

  hide() {
    const url = this.router.url;
    return ['/cart', '/quotation'].some(p => url.startsWith(p));
  }

  subtotal(): number {
    return this.cart.items().reduce((sum, item) => {
      return sum + this.pricing.calcLineItem(item.product, item.tier, item.dimensions, item.quantity, item.selectedAddons).lineTotal;
    }, 0);
  }

  goToCart() {
    this.router.navigate(['/cart']);
  }
}
