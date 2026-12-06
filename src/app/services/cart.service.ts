import { Injectable, signal, computed, effect } from '@angular/core';
import { CartItem, CartState, CustomerDetails, PromoResult } from '../models';
import settingsData from '../data/settings.json';

const STORAGE_KEY = 'iq_cart_v1';
const DEFAULT_DISCOUNT_PERCENT = settingsData.defaultDiscountPercent ?? 25;

const DEFAULT_CUSTOMER: CustomerDetails = {
  name: '', phone: '', email: '', address: '', city: '', projectName: ''
};

@Injectable({ providedIn: 'root' })
export class CartService {
  // ── Private writable signals ──────────────────────────────────────
  private _items              = signal<CartItem[]>([]);
  private _customer           = signal<CustomerDetails>({ ...DEFAULT_CUSTOMER });
  private _promoCode          = signal<string>('');
  private _promoResult        = signal<PromoResult | null>(null);
  private _manualDiscountPct  = signal<number>(DEFAULT_DISCOUNT_PERCENT);
  private _installationCharge = signal<number>(0);
  private _transportCharge    = signal<number>(0);
  private _quotationNumber    = signal<string | null>(null);
  private _quotationDate      = signal<string | null>(null);

  // ── Public read-only signals ──────────────────────────────────────
  readonly items              = this._items.asReadonly();
  readonly customer           = this._customer.asReadonly();
  readonly promoCode          = this._promoCode.asReadonly();
  readonly promoResult        = this._promoResult.asReadonly();
  readonly manualDiscountPct  = this._manualDiscountPct.asReadonly();
  readonly installationCharge = this._installationCharge.asReadonly();
  readonly transportCharge    = this._transportCharge.asReadonly();
  readonly quotationNumber    = this._quotationNumber.asReadonly();
  readonly quotationDate      = this._quotationDate.asReadonly();

  // ── Derived (computed) signals ────────────────────────────────────
  readonly itemCount = computed(() => this._items().length);

  constructor() {
    this._loadFromStorage();
    // Persist to localStorage on every change.
    // allowSignalWrites: true is set so this effect remains safe if signal writes
    // are ever introduced in the callback (e.g. error recovery).
    effect(() => {
      const state: Partial<CartState> = {
        items:                 this._items(),
        customer:              this._customer(),
        promoCode:             this._promoCode(),
        promoResult:           this._promoResult(),
        manualDiscountPercent: this._manualDiscountPct(),
        installationCharge:    this._installationCharge(),
        transportCharge:       this._transportCharge(),
        quotationNumber:       this._quotationNumber(),
        quotationDate:         this._quotationDate(),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    }, { allowSignalWrites: true });
  }

  // ── Actions ───────────────────────────────────────────────────────

  addItem(item: Omit<CartItem, 'id'>): void {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    this._items.update(items => [...items, { ...item, id } as CartItem]);
  }

  updateItem(id: string, updates: Partial<CartItem>): void {
    this._items.update(items =>
      items.map(i => i.id === id ? { ...i, ...updates } : i)
    );
  }

  removeItem(id: string): void {
    this._items.update(items => items.filter(i => i.id !== id));
  }

  clearCart(): void {
    this._items.set([]);
    this._promoCode.set('');
    this._promoResult.set(null);
    this._manualDiscountPct.set(DEFAULT_DISCOUNT_PERCENT);
    this._quotationNumber.set(null);
    this._quotationDate.set(null);
  }

  setCustomer(fields: Partial<CustomerDetails>): void {
    this._customer.update(c => ({ ...c, ...fields }));
  }

  setPromo(code: string, result: PromoResult): void {
    this._promoCode.set(code);
    this._promoResult.set(result);
  }

  clearPromo(): void {
    this._promoCode.set('');
    this._promoResult.set(null);
  }

  setManualDiscountPercent(pct: number): void { this._manualDiscountPct.set(pct); }
  setInstallationCharge(val: number): void    { this._installationCharge.set(val); }
  setTransportCharge(val: number): void       { this._transportCharge.set(val); }

  generateQuotationNumber(): string {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const num = `IQ-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${Math.floor(1000 + Math.random() * 9000)}`;
    this._quotationNumber.set(num);
    this._quotationDate.set(now.toISOString());
    return num;
  }

  /** Resolved flat discount amount from promo or manual % */
  resolvedDiscountAmount(subtotal: number): number {
    const promoResult = this._promoResult();
    if (promoResult?.valid) return promoResult.discountAmount;
    const pct = this._manualDiscountPct();
    if (pct > 0) return (subtotal * pct) / 100;
    return 0;
  }

  // ── Private helpers ───────────────────────────────────────────────
  private _loadFromStorage(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const state: Partial<CartState> = JSON.parse(raw);
      if (state.items)                 this._items.set(state.items);
      if (state.customer)              this._customer.set(state.customer);
      if (state.promoCode != null)     this._promoCode.set(state.promoCode);
      if (state.promoResult != null)   this._promoResult.set(state.promoResult);
      if (state.manualDiscountPercent !== undefined) {
        const hasItems = (state.items?.length ?? 0) > 0;
        this._manualDiscountPct.set(
          !hasItems && state.manualDiscountPercent === 0 ? DEFAULT_DISCOUNT_PERCENT : state.manualDiscountPercent
        );
      }
      if (state.installationCharge)    this._installationCharge.set(state.installationCharge);
      if (state.transportCharge)       this._transportCharge.set(state.transportCharge);
      if (state.quotationNumber)       this._quotationNumber.set(state.quotationNumber);
      if (state.quotationDate)         this._quotationDate.set(state.quotationDate);
    } catch { /* corrupt storage — start fresh */ }
  }
}
