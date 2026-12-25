/**
 * Standalone pricing utility functions.
 * These mirror the PricingService methods as plain functions for use outside
 * the Angular DI tree (e.g. in tests or non-component contexts).
 * For Angular components and services, prefer injecting PricingService directly.
 */

import {
  Product, QualityTier, Dimensions, Addon, CartItem, Settings,
  PromoCode, LineItemResult, QuotationTotals, PromoResult,
} from '../models';

export function calcQuantity(product: Product, dimensions: Dimensions, quantity = 1): number {
  switch (product.unitType) {
    case 'per_sqft': return (dimensions.length || 0) * (dimensions.width || 0);
    case 'per_rft':  return dimensions.length || 0;
    case 'per_unit': return quantity || 1;
    default: return 1;
  }
}

export function calcLineItem(
  product: Product,
  tier: QualityTier | null,
  dimensions: Dimensions,
  quantity: number,
  selectedAddons: Addon[] = [],
): LineItemResult {
  const qty = calcQuantity(product, dimensions, quantity);
  const unitRate = tier?.ratePerUnit ?? 0;
  const addonTotal = selectedAddons.reduce((sum, a) => sum + (a.price || 0), 0);
  const lineTotal = qty * unitRate + addonTotal;
  return { qty, unitRate, addonTotal, lineTotal };
}

export function calcQuotation(
  cartItems: CartItem[],
  settings: Settings & { installationCharge?: number; transportCharge?: number },
  discountAmount = 0,
): QuotationTotals {
  const lineItems = cartItems.map(item => {
    const result = calcLineItem(item.product, item.tier, item.dimensions, item.quantity, item.selectedAddons);
    return { ...item, ...result };
  });

  const subtotal = lineItems.reduce((sum, li) => sum + li.lineTotal, 0);
  const safeDiscount = Math.min(discountAmount, subtotal);
  const taxableAmount = subtotal - safeDiscount;
  const gstPercent = settings?.gstPercent ?? 18;
  const taxAmount = (taxableAmount * gstPercent) / 100;
  const installationCharge = settings?.installationCharge ?? 0;
  const transportCharge = settings?.transportCharge ?? 0;
  const grandTotal = taxableAmount + taxAmount + installationCharge + transportCharge;

  return {
    subtotal,
    discountAmount: safeDiscount,
    taxableAmount,
    gstPercent,
    taxAmount,
    installationCharge,
    transportCharge,
    grandTotal,
    lineItems,
  };
}

export function resolvePromoCode(code: string, promoCodes: PromoCode[], subtotal: number): PromoResult {
  if (!code) return { valid: false, message: '', discountAmount: 0, promoCode: null };

  const promo = promoCodes.find(p => p.code.toUpperCase() === code.toUpperCase() && p.active);
  if (!promo) {
    return { valid: false, message: 'Invalid promo code.', discountAmount: 0, promoCode: null };
  }
  if (subtotal < promo.minOrderValue) {
    return {
      valid: false,
      message: `Minimum order value ₹${promo.minOrderValue.toLocaleString('en-IN')} required for this code.`,
      discountAmount: 0,
      promoCode: null,
    };
  }
  const discountAmount = promo.discountType === 'percent'
    ? (subtotal * promo.discountValue) / 100
    : promo.discountValue;
  return {
    valid: true,
    message: `"${promo.code}" applied — ${promo.description}`,
    discountAmount,
    promoCode: promo,
  };
}

export function formatCurrency(amount: number, symbol = '₹'): string {
  return `${symbol}${Math.round(amount).toLocaleString('en-IN')}`;
}

export function unitLabel(product: Product | null): string {
  switch (product?.unitType) {
    case 'per_sqft': return 'sq ft';
    case 'per_rft':  return 'rft';
    case 'per_unit': return 'unit';
    default: return '';
  }
}
