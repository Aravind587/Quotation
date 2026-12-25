import { Component, inject, computed, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CustomerDetailsFormComponent } from '../../components/customer-details-form/customer-details-form.component';
import { QuotationSummaryComponent } from '../../components/quotation-summary/quotation-summary.component';
import { IconComponent } from '../../shared/icon.component';
import { CartService } from '../../services/cart.service';
import { PricingService } from '../../services/pricing.service';
import { CartItem } from '../../models';
import settingsData from '../../data/settings.json';
import promoCodesData from '../../data/promoCodes.json';
import { Settings, PromoCode } from '../../models';

@Component({
  selector: 'app-cart',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, CustomerDetailsFormComponent, QuotationSummaryComponent, IconComponent],
  template: `
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div class="flex items-center justify-between mb-8">
        <h1 class="section-title">My Quote</h1>
        @if (cart.items().length > 0) {
          <button (click)="cart.clearCart()" class="btn-ghost text-red-500 hover:text-red-700 hover:bg-red-50">
            <app-icon name="Trash2" [size]="16" />
            Clear All
          </button>
        }
      </div>

      @if (cart.items().length === 0) {
        <div class="text-center py-20">
          <div class="w-24 h-24 bg-stone-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <app-icon name="PackageOpen" [size]="40" class="text-stone-400" />
          </div>
          <h2 class="font-display text-2xl font-semibold text-stone-700 mb-2">Your quote is empty</h2>
          <p class="text-stone-500 mb-6">Add products from the categories to build your quotation</p>
          <a routerLink="/categories" class="btn-primary">
            <app-icon name="Grid3X3" [size]="16" />
            Browse Categories
          </a>
        </div>
      } @else {
        <div class="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <!-- Left: items + customer -->
          <div class="lg:col-span-2 space-y-6">

            <!-- Items table -->
            <div class="card overflow-x-auto">
              <table class="w-full text-sm">
                <thead class="bg-stone-50 border-b border-stone-100">
                  <tr>
                    <th class="text-left py-3 px-4 font-semibold text-stone-600">Product</th>
                    <th class="text-left py-3 px-4 font-semibold text-stone-600 hidden md:table-cell">Tier</th>
                    <th class="text-right py-3 px-4 font-semibold text-stone-600 hidden sm:table-cell">Qty/Area</th>
                    <th class="text-right py-3 px-4 font-semibold text-stone-600">Amount</th>
                    <th class="py-3 px-4"></th>
                  </tr>
                </thead>
                <tbody>
                  @for (item of cart.items(); track item.id) {
                    <tr class="border-b border-stone-50 hover:bg-stone-50 transition-colors">
                      <td class="py-3.5 px-4">
                        <p class="font-semibold text-stone-800">{{ item.product.name }}</p>
                        @if (item.roomLabel) {
                          <p class="text-xs text-stone-500">{{ item.roomLabel }}</p>
                        }
                        @if ((item.selectedAddons?.length ?? 0) > 0) {
                          <p class="text-xs text-brand-500 mt-0.5">+ {{ item.selectedAddons.length }} add-on(s)</p>
                        }
                      </td>
                      <td class="py-3.5 px-4 hidden md:table-cell">
                        <span class="badge bg-stone-100 text-stone-600">{{ item.tier?.tierName }}</span>
                      </td>
                      <td class="py-3.5 px-4 text-right hidden sm:table-cell text-stone-600 text-xs">
                        {{ getQtyLabel(item) }}
                      </td>
                      <td class="py-3.5 px-4 text-right font-bold text-stone-800">
                        {{ pricing.formatCurrency(getLineTotal(item)) }}
                      </td>
                      <td class="py-3.5 px-4">
                        <button (click)="cart.removeItem(item.id)"
                                class="text-red-400 hover:text-red-600 transition-colors p-1 rounded">
                          <app-icon name="Trash2" [size]="16" />
                        </button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>

            <!-- Customer details -->
            <div class="card p-6">
              <h2 class="font-display font-semibold text-lg text-stone-800 mb-5 flex items-center gap-2">
                <app-icon name="User" [size]="18" class="text-brand-500" />
                Customer Details
              </h2>
              <app-customer-details-form />
            </div>

            <!-- Extra charges -->
            <div class="card p-6">
              <h2 class="font-display font-semibold text-lg text-stone-800 mb-5 flex items-center gap-2">
                <app-icon name="Calculator" [size]="18" class="text-brand-500" />
                Additional Charges
              </h2>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label class="label">Installation Charge (₹)</label>
                  <input type="number" class="input-field" min="0" step="500"
                         [value]="cart.installationCharge()"
                         (input)="cart.setInstallationCharge(+$any($event).target.value)" />
                </div>
                <div>
                  <label class="label">Transport Charge (₹)</label>
                  <input type="number" class="input-field" min="0" step="500"
                         [value]="cart.transportCharge()"
                         (input)="cart.setTransportCharge(+$any($event).target.value)" />
                </div>
                <div>
                  <label class="label">Manual Discount (%)</label>
                  <input type="number" class="input-field" min="0" max="100" step="1"
                         [value]="cart.manualDiscountPct()"
                         (input)="cart.setManualDiscountPercent(+$any($event).target.value)"
                         [disabled]="!!cart.promoResult()?.valid" />
                  @if (cart.promoResult()?.valid) {
                    <p class="text-xs text-green-600 mt-1">Promo code active — manual discount disabled</p>
                  }
                </div>
              </div>
            </div>
          </div>

          <!-- Right: promo + summary + CTA -->
          <div class="space-y-4">
            <!-- Promo code -->
            <div class="card p-5">
              <h3 class="font-semibold text-stone-800 mb-3 flex items-center gap-2">
                <app-icon name="Tag" [size]="16" class="text-brand-500" />
                Promo Code
              </h3>
              @if (cart.promoResult()?.valid) {
                <div class="bg-green-50 border border-green-200 rounded-xl p-3 flex items-start gap-2">
                  <app-icon name="CheckCircle2" [size]="16" class="text-green-600 mt-0.5 shrink-0" />
                  <div class="flex-1">
                    <p class="text-sm text-green-700 font-medium">{{ cart.promoResult()!.message }}</p>
                  </div>
                  <button (click)="cart.clearPromo()" class="text-green-600 hover:text-green-800">
                    <app-icon name="X" [size]="16" />
                  </button>
                </div>
              } @else {
                <div class="flex gap-2">
                  <input type="text" class="input-field flex-1" placeholder="Enter code"
                         [value]="promoInput()"
                         (input)="promoInput.set($any($event).target.value)"
                         (keydown.enter)="applyPromo()" />
                  <button (click)="applyPromo()" class="btn-primary">Apply</button>
                </div>
                @if (promoMsg()) {
                  <div [class]="promoMsg().startsWith('&quot;') ? 'text-xs mt-2 text-green-600' : 'text-xs mt-2 text-red-500'">
                    {{ promoMsg() }}
                  </div>
                }
              }
            </div>

            <!-- Summary -->
            <div class="card p-5">
              <h3 class="font-semibold text-stone-800 mb-3">Quote Summary</h3>
              <app-quotation-summary [totals]="totals()" />
            </div>

            <!-- Generate CTA -->
            <button (click)="handleGenerate()"
                    class="btn-primary w-full justify-center py-4 text-base">
              <app-icon name="FileText" [size]="18" />
              Generate Final Quotation
            </button>

            @if (validationError()) {
              <p class="text-red-500 text-sm text-center">{{ validationError() }}</p>
            }
          </div>
        </div>
      }
    </div>
  `,
})
export class CartComponent {
  cart = inject(CartService);
  pricing = inject(PricingService);
  private router = inject(Router);

  settings = settingsData as Settings;
  promoCodes = promoCodesData as PromoCode[];

  promoInput = signal('');
  promoMsg = signal('');
  validationError = signal('');

  subtotal = computed(() =>
    this.cart.items().reduce((sum, item) => sum + this.getLineTotal(item), 0)
  );

  discountAmount = computed(() => this.cart.resolvedDiscountAmount(this.subtotal()));

  settingsWithCharges = computed(() => ({
    ...this.settings,
    installationCharge: this.cart.installationCharge(),
    transportCharge: this.cart.transportCharge(),
  }));

  totals = computed(() =>
    this.pricing.calcQuotation(this.cart.items(), this.settingsWithCharges(), this.discountAmount())
  );

  getLineTotal(item: CartItem): number {
    return this.pricing.calcLineItem(item.product, item.tier, item.dimensions, item.quantity, item.selectedAddons).lineTotal;
  }

  getQtyLabel(item: CartItem): string {
    const calc = this.pricing.calcLineItem(item.product, item.tier, item.dimensions, item.quantity, item.selectedAddons);
    const label = this.pricing.unitLabel(item.product);
    return `${calc.qty} ${label}`;
  }

  applyPromo() {
    const code = this.promoInput().trim();
    if (!code) return;
    const result = this.pricing.resolvePromoCode(code, this.promoCodes, this.subtotal());
    this.cart.setPromo(code, result);
    this.promoMsg.set(result.message);
  }

  handleGenerate() {
    const c = this.cart.customer();
    if (!c.name.trim() || !c.phone.trim()) {
      this.validationError.set('Please fill in your name and phone number.');
      return;
    }
    if (this.cart.items().length === 0) {
      this.validationError.set('Add at least one product to your quote.');
      return;
    }
    this.validationError.set('');
    this.cart.generateQuotationNumber();
    this.router.navigate(['/quotation']);
  }
}
