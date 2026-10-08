import { Component, inject, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { CartService } from '../../services/cart.service';
import { PricingService } from '../../services/pricing.service';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'app-floating-cart-bar',
  standalone: true,
  imports: [CommonModule, IconComponent],
  template: `
    @if (!hide() && cart.itemCount() > 0) {
      <div class="no-print fixed bottom-0 left-0 right-0 z-30 p-4">
        <div class="max-w-2xl mx-auto">
          <button (click)="goToCart()"
                  class="w-full bg-stone-900 text-white rounded-2xl px-6 py-4 flex items-center justify-between shadow-2xl hover:bg-stone-800 transition-colors">
            <div class="flex items-center gap-3">
              <div class="w-8 h-8 bg-brand-500 rounded-full flex items-center justify-center text-sm font-bold">
                {{ cart.itemCount() }}
              </div>
              <span class="font-semibold">View My Quote</span>
            </div>
            <div class="flex items-center gap-2">
              <span class="font-bold text-lg">{{ pricing.formatCurrency(subtotal()) }}</span>
              <app-icon name="ArrowRight" [size]="18" />
            </div>
          </button>
        </div>
      </div>
    }
  `,
})
export class FloatingCartBarComponent {
  cart = inject(CartService);
  pricing = inject(PricingService);
  private router = inject(Router);

  hide = computed(() => ['/cart', '/quotation'].some(p => this.router.url.startsWith(p)));

  subtotal = computed(() => {
    return this.cart.items().reduce((sum, item) => {
      const calc = this.pricing.calcLineItem(item.product, item.tier, item.dimensions, item.quantity, item.selectedAddons);
      return sum + calc.lineTotal;
    }, 0);
  });

  goToCart() {
    this.router.navigate(['/cart']);
  }
}
