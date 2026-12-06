import { Injectable } from '@angular/core';
import {
  Product, QualityTier, Dimensions, Addon, CartItem, Settings,
  PromoCode, LineItemResult, QuotationTotals, PromoResult,
  FalseCeilingScope, FalseCeilingRoom, WoodworkScope, WoodworkRoom,
  WoodworkUnitGroup, WoodworkLineItem, WoodworkExtras, AccessoryScope,
  AccessoryItem, PaymentMilestone, Project, AddonLineItem, AddonLineKind
} from '../models';
import {
  CEILING_TIER_RATES,
  HINGE_HARDWARE_RATES,
  getEffectiveHingeBrand,
  isFrameAndShutterProduct,
  isSaliceRateEnding,
} from '../data/rateCard';

@Injectable({ providedIn: 'root' })
export class PricingService {

  // ── Legacy methods for backward compatibility ────────────────────────────────

  calcQuantity(product: Product, dimensions: Dimensions, quantity = 1): number {
    switch (product.unitType) {
      case 'per_sqft':
        return (dimensions.length || 0) * (dimensions.width || 0);
      case 'per_rft':
        return dimensions.length || 0;
      case 'per_unit':
        return quantity || 1;
      default:
        return 1;
    }
  }

  calcLineItem(
    product: Product,
    tier: QualityTier | null,
    dimensions: Dimensions,
    quantity: number,
    selectedAddons: Addon[] = []
  ): LineItemResult {
    const qty = this.calcQuantity(product, dimensions, quantity);
    const unitRate = tier?.ratePerUnit ?? 0;
    const addonTotal = selectedAddons.reduce((sum, a) => sum + (a.price || 0), 0);
    const lineTotal = qty * unitRate + addonTotal;
    return { qty, unitRate, addonTotal, lineTotal };
  }

  calcQuotation(
    cartItems: CartItem[],
    settings: Settings & { installationCharge?: number; transportCharge?: number },
    discountAmount = 0
  ): QuotationTotals {
    const lineItems = cartItems.map(item => {
      const result = this.calcLineItem(
        item.product, item.tier, item.dimensions, item.quantity, item.selectedAddons
      );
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
      subtotal, discountAmount: safeDiscount, taxableAmount,
      gstPercent, taxAmount, installationCharge, transportCharge,
      grandTotal, lineItems,
    };
  }

  resolvePromoCode(code: string, promoCodes: PromoCode[], subtotal: number): PromoResult {
    if (!code) return { valid: false, message: '', discountAmount: 0, promoCode: null };

    const promo = promoCodes.find(
      p => p.code.toUpperCase() === code.toUpperCase() && p.active
    );
    if (!promo) {
      return { valid: false, message: 'Invalid promo code.', discountAmount: 0, promoCode: null };
    }
    if (subtotal < promo.minOrderValue) {
      return {
        valid: false,
        message: `Minimum order value ₹${promo.minOrderValue.toLocaleString('en-IN')} required for this code.`,
        discountAmount: 0, promoCode: null,
      };
    }
    const discountAmount = promo.discountType === 'percent'
      ? (subtotal * promo.discountValue) / 100
      : promo.discountValue;
    return {
      valid: true,
      message: `"${promo.code}" applied — ${promo.description}`,
      discountAmount, promoCode: promo,
    };
  }

  formatCurrency(amount: number, symbol = '₹'): string {
    const rounded = Math.round(amount || 0);
    return `${symbol}${rounded.toLocaleString('en-IN')}`;
  }

  unitLabel(product: Product | null): string {
    switch (product?.unitType) {
      case 'per_sqft': return 'sq ft';
      case 'per_rft':  return 'rft';
      case 'per_unit': return 'unit';
      default: return '';
    }
  }

  formatAddonLineSpec(line: AddonLineItem, contextBillableSft = 0): string {
    const qty = line.qty || 0;
    const length = line.length || 0;
    const width = line.width || 0;
    const rft = line.rft || 0;
    const rateStr = `₹${(line.rate || 0).toLocaleString('en-IN')}`;
    const linearParts: string[] = [];
    if (length > 0 && width > 0) {
      linearParts.push(`${length} × ${width} ft`);
    } else {
      if (length > 0) linearParts.push(`${length} ft`);
      if (width > 0) linearParts.push(`${width} ft W`);
    }
    if (rft > 0) linearParts.push(`${rft} rft`);

    const prefix = line.thickness ? `${line.thickness} · ` : '';

    if (linearParts.length > 0 && qty > 0) {
      return `${prefix}${qty} qty × (${linearParts.join(' + ')}) @ ${rateStr}`;
    }
    if (linearParts.length > 0) {
      return `${prefix}${linearParts.join(' + ')} @ ${rateStr}`;
    }
    if (qty > 0) {
      return `${prefix}${qty} qty @ ${rateStr}`;
    }
    if ((line.kind === 'fc_electrical_material' || line.kind === 'fc_painting') && contextBillableSft > 0) {
      return `${prefix}${contextBillableSft} sft ceiling @ ${rateStr} / sft`;
    }
    if (line.kind === 'ww_hinges') {
      if (line.note && line.note.startsWith('Hettich:')) {
        return `${prefix}${line.note}`;
      }
      return `${prefix}Hettich soft-close hinges on marked units @ ${rateStr} / sft`;
    }
    if (line.kind === 'ww_accessories') {
      return line.total > 0 ? 'Total transferred from Accessories Scope' : 'Not selected';
    }
    if (line.kind === 'ww_lower_electrical' && line.total === 0) {
      return 'To be billed as per actuals upon execution';
    }
    return `${prefix}${line.note || (line.total > 0 ? 'Default / Lump sum' : '₹0')}`;
  }

  getVisibleCeilingAddonLines(fc: Partial<FalseCeilingScope>): AddonLineItem[] {
    const optionalKinds = new Set<AddonLineKind | undefined>([
      'fc_wooden_ceiling',
      'fc_wallpaper',
      'fc_walls_painting',
      'fc_light_points',
      'fc_ac_copper_wiring',
      'fc_fire_sprinklers',
      'fc_smoke_alarms',
    ]);
    const lines = fc.addonLines ?? this.buildDefaultCeilingAddonLines(fc);
    return lines.filter(l => !(l.total === 0 && optionalKinds.has(l.kind)));
  }

  // ── LA ITALIYA FALSE CEILING ENGINE ─────────────────────────────────────────

  /**
   * Billable sft = ROUND(L × W × (1 + wastage%), -1)
   * Wastage default 10%, rounding to nearest 10 sft
   */
  calcCeilingBillableSft(length: number, width: number, wastagePercent = 10, roundingStep = 10): number {
    const gross = (length || 0) * (width || 0);
    if (gross <= 0) return 0;
    const withWastage = gross * (1 + wastagePercent / 100);
    return Math.round(withWastage / roundingStep) * roundingStep;
  }

  calcCeilingRoom(room: Partial<FalseCeilingRoom>, defaultRate = 65, wastage = 10, rounding = 10): FalseCeilingRoom {
    const l = room.length || 0;
    const w = room.width || 0;
    const grossArea = l * w;
    const billableSft = room.billableSft !== undefined && room.billableSft > 0
      ? room.billableSft
      : this.calcCeilingBillableSft(l, w, wastage, rounding);
    const rftLength = room.rftLength || 0;
    const rftWidth = room.rftWidth || 0;
    const rft = room.rft !== undefined
      ? room.rft
      : (rftLength > 0 || rftWidth > 0 ? 2 * (rftLength + rftWidth) : 0);
    const manualAdjustmentSft = room.manualAdjustmentSft || 0;
    const rate = room.rate || defaultRate;
    const effectiveSft = billableSft + rft + manualAdjustmentSft;
    const total = effectiveSft * rate;

    return {
      id: room.id || `fc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      roomName: room.roomName || 'Room',
      length: l,
      width: w,
      grossArea,
      wastagePercent: wastage,
      billableSft,
      rftLength,
      rftWidth,
      rft,
      manualAdjustmentSft,
      adjustmentReason: room.adjustmentReason,
      rate,
      total,
    };
  }

  calcAddonLineItem(
    item: Partial<AddonLineItem>,
    context?: {
      autoArea?: number;
      hingeArea?: number;
      hettichHingeArea?: number;
      saliceHingeArea?: number;
      saliceHingeRate?: number;
      accessoriesTotal?: number;
      hettichHingesLocked?: boolean;
      lockedHingesTotal?: number;
    }
  ): AddonLineItem {
    const qty = Math.max(0, Number(item.qty) || 0);
    const length = Math.max(0, Number(item.length) || 0);
    const width = Math.max(0, Number(item.width) || 0);
    const rft = Math.max(0, Number(item.rft) || 0);
    let rate = Math.max(0, Number(item.rate) || 0);
    const hasDimensions = length > 0 || width > 0 || rft > 0;

    let total = 0;
    if (length > 0 && width > 0) {
      const count = qty > 0 ? qty : 1;
      const areaAndRft = (length * width) + rft;
      total = Math.round(count * areaAndRft * rate * 100) / 100;
    } else if (hasDimensions) {
      const count = qty > 0 ? qty : 1;
      total = Math.round(count * (length + width + rft) * rate * 100) / 100;
    } else if (qty > 0) {
      total = Math.round(qty * rate * 100) / 100;
    } else if (item.kind === 'ww_hinges') {
      if (context?.hettichHingesLocked) {
        total = context.lockedHingesTotal ?? 0;
      } else {
        const hArea = context?.hettichHingeArea ?? context?.hingeArea ?? 0;
        const sArea = context?.saliceHingeArea ?? 0;
        const sRate = context?.saliceHingeRate ?? HINGE_HARDWARE_RATES.Salice.sftHingeRate;
        total = Math.round(((hArea * rate) + (sArea * sRate)) * 100) / 100;
      }
    } else if (item.kind === 'ww_accessories') {
      const accTotal = context?.accessoriesTotal ?? rate;
      rate = accTotal;
      total = accTotal;
    } else if (item.kind === 'fc_electrical_material' || item.kind === 'fc_painting') {
      total = Math.round((context?.autoArea ?? 0) * rate * 100) / 100;
    } else if (item.requireMeasure) {
      total = 0;
    } else {
      total = rate;
    }

    return {
      id: item.id || `addon-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label: item.label || 'Custom Add-on',
      qty,
      length,
      width,
      rft,
      rate,
      total,
      thickness: item.thickness,
      note: item.note,
      requireMeasure: item.requireMeasure ?? false,
      kind: item.kind || 'custom',
    };
  }

  buildDefaultCeilingAddonLines(scope: Partial<FalseCeilingScope>): AddonLineItem[] {
    const tierRates = scope.quality ? (CEILING_TIER_RATES[scope.quality] ?? CEILING_TIER_RATES['Standard']) : undefined;
    const electrician = scope.electricianCharges !== undefined ? scope.electricianCharges : 30000;
    const floorProt = scope.floorProtection !== undefined ? scope.floorProtection : 10000;
    const transport = scope.transportation !== undefined ? scope.transportation : 3000;
    const billableSft = scope.totalBillableSft ?? (scope.rooms || []).reduce((sum, r) => sum + (r.billableSft || 0), 0);
    const elecMatRate = scope.electricalMaterialRate || tierRates?.electricalMaterialRate || 23;
    const paintRate = scope.paintingRate || tierRates?.paintingRate || 28;
    const wallsSingleCoatRate = tierRates?.wallsSingleCoatRate || 24;
    const wallpaperRate = scope.wallpaperRate || tierRates?.wallpaperRate || 150;

    return [
      { id: 'fc-addon-electrician', label: 'Electrician Charges', qty: 0, length: 0, width: 0, rft: 0, rate: electrician, total: electrician, requireMeasure: false, kind: 'fc_electrician', note: 'Default lump sum or Qty / Length × Width / RFT × Rate' },
      { id: 'fc-addon-profile-lights', label: 'Profile Light Points', qty: scope.profileLightPoints || 0, length: 0, width: 0, rft: 0, rate: scope.profileLightRate || 110, total: (scope.profileLightPoints || 0) * (scope.profileLightRate || 110), requireMeasure: true, kind: 'fc_profile_lights', note: 'Pts / Length × Width / RFT × ₹/unit' },
      { id: 'fc-addon-light-points', label: 'Light Points', qty: 0, length: 0, width: 0, rft: 0, rate: 0, total: 0, requireMeasure: false, kind: 'fc_light_points', note: 'Default amount or Qty / Length × Width / RFT × Rate' },
      { id: 'fc-addon-elec-mat', label: 'Electrical Material', qty: 0, length: 0, width: 0, rft: 0, rate: elecMatRate, total: Math.round(billableSft * elecMatRate * 100) / 100, requireMeasure: false, kind: 'fc_electrical_material', note: 'Auto ceiling sft × rate unless entered' },
      { id: 'fc-addon-painting', label: 'Ceiling Painting', qty: 0, length: 0, width: 0, rft: 0, rate: paintRate, total: Math.round(billableSft * paintRate * 100) / 100, requireMeasure: false, kind: 'fc_painting', note: 'Auto ceiling sft × rate unless entered' },
      { id: 'fc-addon-walls-painting', label: 'Walls Single Coat Painting (Optional)', qty: 0, length: 0, width: 0, rft: 0, rate: wallsSingleCoatRate, total: 0, requireMeasure: true, kind: 'fc_walls_painting', note: 'Optional wall sft / Length × Width / RFT × Rate' },
      { id: 'fc-addon-wooden', label: 'Wooden Ceiling (Optional)', qty: scope.woodenCeilingSft || 0, length: 0, width: 0, rft: 0, rate: scope.woodenCeilingRate || 1150, total: (scope.woodenCeilingSft || 0) * (scope.woodenCeilingRate || 1150), requireMeasure: true, kind: 'fc_wooden_ceiling', note: 'Optional sft / Length × Width / RFT × Rate' },
      { id: 'fc-addon-wallpaper', label: 'Ceiling Wallpaper (Optional)', qty: scope.wallpaperSft || 0, length: 0, width: 0, rft: 0, rate: wallpaperRate, total: (scope.wallpaperSft || 0) * wallpaperRate, requireMeasure: true, kind: 'fc_wallpaper', note: 'Optional sft / Length × Width / RFT × Rate' },
      { id: 'fc-addon-floor-prot', label: 'Floor Protection', qty: 0, length: 0, width: 0, rft: 0, rate: floorProt, total: floorProt, requireMeasure: false, kind: 'fc_floor_protection', note: 'Default lump sum or Qty / Length × Width / RFT × Rate' },
      { id: 'fc-addon-transport', label: 'Transportation', qty: 0, length: 0, width: 0, rft: 0, rate: transport, total: transport, requireMeasure: false, kind: 'fc_transportation', note: 'Default lump sum or Qty / Length × Width / RFT × Rate' },
      { id: 'fc-addon-ac-copper', label: 'AC Copper Wiring', qty: 0, length: 0, width: 0, rft: 0, rate: 0, total: 0, requireMeasure: false, kind: 'fc_ac_copper_wiring', note: 'Default amount or Qty / Length × Width / RFT × Rate' },
      { id: 'fc-addon-fire-sprinklers', label: 'Fire Sprinklers', qty: 0, length: 0, width: 0, rft: 0, rate: 0, total: 0, requireMeasure: false, kind: 'fc_fire_sprinklers', note: 'Default amount or Qty / Length × Width / RFT × Rate' },
      { id: 'fc-addon-smoke-alarms', label: 'Smoke Alarms', qty: 0, length: 0, width: 0, rft: 0, rate: 0, total: 0, requireMeasure: false, kind: 'fc_smoke_alarms', note: 'Default amount or Qty / Length × Width / RFT × Rate' },
    ];
  }

  buildDefaultWoodworkAddonLines(ex: Partial<WoodworkExtras>, effectiveAccessories: number): AddonLineItem[] {
    const lines: AddonLineItem[] = [];
    if ((ex.designCharges || 0) > 0) {
      lines.push({ id: 'ww-addon-design', label: 'Design Charges', qty: 0, length: 0, rft: 0, rate: ex.designCharges || 0, total: ex.designCharges || 0, requireMeasure: false, kind: 'ww_design', note: '2D/3D design fee or entered measure × Rate' });
    }
    lines.push({ id: 'ww-addon-hinges', label: 'Hettich Hinges (Auto)', qty: 0, length: 0, rft: 0, rate: ex.hettichHingesRate ?? 120, total: ex.hettichHingesTotal || 0, requireMeasure: false, kind: 'ww_hinges', note: 'Based on sum of hinge items area' });
    if ((ex.packing || 0) > 0) {
      lines.push({ id: 'ww-addon-packing', label: 'Packing Charges', qty: 0, length: 0, rft: 0, rate: ex.packing || 0, total: ex.packing || 0, requireMeasure: false, kind: 'ww_packing', note: 'Protective packaging or entered measure × Rate' });
    }
    if ((ex.transport || 0) > 0) {
      lines.push({ id: 'ww-addon-transport', label: 'Transport & Handling', qty: 0, length: 0, rft: 0, rate: ex.transport || 0, total: ex.transport || 0, requireMeasure: false, kind: 'ww_transport', note: 'Transit & floor loading or entered measure × Rate' });
    }
    if ((ex.cleaning || 0) > 0) {
      lines.push({ id: 'ww-addon-cleaning', label: 'Woodwork Site Cleaning', qty: 0, length: 0, rft: 0, rate: ex.cleaning || 0, total: ex.cleaning || 0, requireMeasure: false, kind: 'ww_cleaning', note: 'Post-installation cleaning or entered measure × Rate' });
    }
    lines.push({ id: 'ww-addon-accessories', label: 'Accessories', qty: 0, length: 0, rft: 0, rate: effectiveAccessories, total: effectiveAccessories, requireMeasure: false, kind: 'ww_accessories', note: 'Flows from Accessories scope' });
    lines.push({ id: 'ww-addon-handles', label: 'Handles', qty: ex.ephHandlesQty || 0, length: 0, rft: 0, rate: ex.ephHandlesRate || 4000, total: (ex.ephHandlesQty || 0) * (ex.ephHandlesRate || 4000), requireMeasure: true, kind: 'ww_handles', note: 'Qty / Length / RFT × Rate' });
    lines.push({ id: 'ww-addon-stiffeners', label: 'Stiffeners', qty: ex.stiffenersQty || 0, length: 0, rft: 0, rate: ex.stiffenersRate || 1800, total: (ex.stiffenersQty || 0) * (ex.stiffenersRate || 1800), requireMeasure: true, kind: 'ww_stiffeners', note: 'Qty / Length / RFT × Rate' });
    lines.push({ id: 'ww-addon-profile-lights', label: 'Direct Profile Lighting', qty: 0, length: 0, rft: ex.profileLightsRft || 0, rate: ex.profileLightsRate || 550, total: (ex.profileLightsRft || 0) * (ex.profileLightsRate || 550), requireMeasure: true, kind: 'ww_profile_lights', note: 'RFT / Length × Rate' });
    lines.push({ id: 'ww-addon-indirect-profile-lights', label: 'Indirect Profile Lighting', qty: 0, length: 0, rft: ex.indirectProfileLightsRft || 0, rate: ex.indirectProfileLightsRate ?? 550, total: (ex.indirectProfileLightsRft || 0) * (ex.indirectProfileLightsRate ?? 550), requireMeasure: true, kind: 'ww_indirect_profile_lights', note: 'RFT / Length × Rate' });
    lines.push({ id: 'ww-addon-lower-elec', label: 'Lower Electrical', qty: 0, length: 0, rft: 0, rate: ex.lowerElectrical || 0, total: ex.lowerElectrical || 0, requireMeasure: false, kind: 'ww_lower_electrical', note: 'As per actuals / Default or entered measure × Rate' });
    return lines;
  }

  calcCeilingScope(scope: Partial<FalseCeilingScope>): FalseCeilingScope {
    const defaultRate = scope.ratePerSft || 65;
    const rooms = (scope.rooms || []).map(r => this.calcCeilingRoom(r, defaultRate));
    const totalBillableSft = rooms.reduce((sum, r) => sum + r.billableSft, 0);
    const roomsTotal = rooms.reduce((sum, r) => sum + r.total, 0);

    const rawAddonLines = Array.isArray(scope.addonLines)
      ? scope.addonLines
      : this.buildDefaultCeilingAddonLines(scope);
    const addonLines = rawAddonLines.map(line =>
      this.calcAddonLineItem(line, { autoArea: totalBillableSft })
    );

    const findLine = (k: AddonLineKind) => addonLines.find(l => l.kind === k);
    const elecLine = findLine('fc_electrician');
    const ptsLine = findLine('fc_profile_lights');
    const elecMatLine = findLine('fc_electrical_material');
    const paintLine = findLine('fc_painting');
    const woodLine = findLine('fc_wooden_ceiling');
    const wallLine = findLine('fc_wallpaper');
    const floorLine = findLine('fc_floor_protection');
    const transLine = findLine('fc_transportation');

    const electricianCharges = elecLine ? elecLine.total : 0;
    const profileLightPoints = ptsLine ? ptsLine.qty : 0;
    const profileLightRate = ptsLine ? ptsLine.rate : (scope.profileLightRate || 110);
    const profileLightTotal = ptsLine ? ptsLine.total : 0;

    const electricalMaterialRate = elecMatLine ? elecMatLine.rate : (scope.electricalMaterialRate || 23);
    const electricalMaterialTotal = elecMatLine ? elecMatLine.total : 0;

    const paintingRate = paintLine ? paintLine.rate : (scope.paintingRate || 28);
    const ceilingPaintingTotal = paintLine ? paintLine.total : 0;

    const woodenCeilingSft = woodLine ? woodLine.qty : 0;
    const woodenCeilingRate = woodLine ? woodLine.rate : (scope.woodenCeilingRate || 1150);
    const woodenCeilingTotal = woodLine ? woodLine.total : 0;

    const wallpaperSft = wallLine ? wallLine.qty : 0;
    const wallpaperRate = wallLine ? wallLine.rate : (scope.wallpaperRate || 150);
    const wallpaperTotal = wallLine ? wallLine.total : 0;

    const floorProtection = floorLine ? floorLine.total : 0;
    const transportation = transLine ? transLine.total : 0;

    const chargesSubtotal = addonLines.reduce((sum, l) => sum + l.total, 0);
    const subtotal = roomsTotal + chargesSubtotal;

    const gstPercent = scope.gstPercent || 0;
    const gstAmount = (subtotal * gstPercent) / 100;
    const grandTotal = Math.round(subtotal + gstAmount);

    return {
      quality: scope.quality,
      rooms,
      ratePerSft: defaultRate,
      electricianCharges,
      profileLightPoints,
      profileLightRate,
      electricalMaterialRate,
      paintingRate,
      woodenCeilingSft,
      woodenCeilingRate,
      wallpaperSft,
      wallpaperRate,
      floorProtection,
      transportation,
      gstPercent,
      totalBillableSft,
      roomsTotal,
      profileLightTotal,
      electricalMaterialTotal,
      ceilingPaintingTotal,
      woodenCeilingTotal,
      wallpaperTotal,
      subtotal,
      gstAmount,
      grandTotal,
      version: scope.version || 'v1',
      extendedAddonsSeeded: true,
      addonLines,
    };
  }

  // ── LA ITALIYA MODULAR WOODWORK ENGINE ───────────────────────────────────────

  calcWoodworkLineItem(item: Partial<WoodworkLineItem>, defaultDiscount = 25): WoodworkLineItem {
    const w = item.width || 0;
    const h = item.height || 0;
    const deduction = item.deduction || 0;
    const area = item.unitType === 'nos' || item.unitType === 'set' ? (h || 1) : Math.max(0, (w * h) - deduction);
    const baseRate = item.baseRate || 0;
    
    // Net rate: default = baseRate * (1 - discount%), rounded to ₹10, or override
    const netRate = item.rateOverride !== undefined
      ? item.rateOverride
      : (item.netRate !== undefined && item.netRate > 0
          ? item.netRate
          : Math.round((baseRate * (1 - defaultDiscount / 100)) / 10) * 10);

    const standardPrice = item.standardPrice !== undefined && item.standardPrice > 0
      ? item.standardPrice
      : area * baseRate;

    const discountedPrice = item.discountedPrice !== undefined && item.discountedPrice > 0
      ? item.discountedPrice
      : area * netRate;

    return {
      id: item.id || `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      product: item.product || 'Base Unit',
      quality: item.quality,
      finish: item.finish || 'Laminate',
      width: w,
      height: h,
      deduction,
      area,
      baseRate,
      netRate,
      standardPrice,
      discountedPrice,
      hinges: item.hinges ?? true,
      hingeBrand: item.hingeBrand,
      rateOverride: item.rateOverride,
      remarks: item.remarks,
      unitType: item.unitType || 'sft',
    };
  }

  calcWoodworkUnitGroup(group: Partial<WoodworkUnitGroup>, defaultDiscount = 25): WoodworkUnitGroup {
    const groupDiscount = group.discountPercent ?? defaultDiscount;
    const items = (group.items || []).map(i => this.calcWoodworkLineItem(i, groupDiscount));
    const subtotalStandard = items.reduce((sum, i) => sum + i.standardPrice, 0);
    const subtotalDiscounted = items.reduce((sum, i) => sum + i.discountedPrice, 0);

    return {
      id: group.id || `grp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: group.name || 'Unit Group',
      items,
      discountPercent: group.discountPercent,
      subtotalStandard,
      subtotalDiscounted,
    };
  }

  calcWoodworkRoom(room: Partial<WoodworkRoom>, defaultDiscount = 25): WoodworkRoom {
    const groups = (room.groups || []).map(g => this.calcWoodworkUnitGroup(g, defaultDiscount));
    const subtotalStandard = groups.reduce((sum, g) => sum + g.subtotalStandard, 0);
    const subtotalDiscounted = groups.reduce((sum, g) => sum + g.subtotalDiscounted, 0);

    return {
      id: room.id || `rm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: room.name || 'Room',
      groups,
      subtotalStandard,
      subtotalDiscounted,
    };
  }

  calcWoodworkScope(
    scope: Partial<WoodworkScope>,
    accessoriesTotal?: number
  ): WoodworkScope {
    const discountPercent = scope.discountPercent !== undefined ? scope.discountPercent : 25;
    const gstPercent = scope.gstPercent !== undefined ? scope.gstPercent : 18;

    const rooms = (scope.rooms || []).map(r => this.calcWoodworkRoom(r, discountPercent));
    const subtotalStandard = rooms.reduce((sum, r) => sum + r.subtotalStandard, 0);
    const subtotalDiscounted = rooms.reduce((sum, r) => sum + r.subtotalDiscounted, 0);

    // Sum area of all hinge-bearing items, splitting Hettich (₹120/sft) and Frame & Shutter Salice (₹160/sft)
    let hingeBearingArea = 0;
    let hettichHingeArea = 0;
    let saliceHingeArea = 0;
    for (const room of rooms) {
      for (const group of room.groups) {
        for (const item of group.items) {
          if (item.hinges) {
            hingeBearingArea += item.area;
            const isSalice =
              isFrameAndShutterProduct(item.product) &&
              (item.hingeBrand === 'Salice' || getEffectiveHingeBrand(item) === 'Salice' || isSaliceRateEnding(item.baseRate));
            if (isSalice) {
              saliceHingeArea += item.area;
            } else {
              hettichHingeArea += item.area;
            }
          }
        }
      }
    }

    const ex = scope.extras || {
      designCharges: 0,
      counterTopGranite: 'Client scope',
      hettichHingesRate: 120,
      hettichHingesTotal: 0,
      saliceHingesRate: HINGE_HARDWARE_RATES.Salice.sftHingeRate,
      saliceHingesArea: 0,
      saliceHingesTotal: 0,
      packing: 0,
      transport: 0,
      cleaning: 0,
      accessoriesTotal: 0,
      ephHandlesQty: 0,
      ephHandlesRate: 4000,
      stiffenersQty: 0,
      stiffenersRate: 1800,
      lowerElectrical: 0,
      profileLightsRft: 0,
      profileLightsRate: 550,
    };

    const effectiveAccessories = accessoriesTotal !== undefined ? accessoriesTotal : (ex.accessoriesTotal || 0);
    const hettichRate = ex.hettichHingesRate || HINGE_HARDWARE_RATES.Hettich.sftHingeRate;
    const saliceRate = ex.saliceHingesRate || HINGE_HARDWARE_RATES.Salice.sftHingeRate;
    const saliceTotal = Math.round(saliceHingeArea * saliceRate * 100) / 100;
    const initialHingesTotal = ex.hettichHingesLocked
      ? (ex.hettichHingesTotal || 0)
      : Math.round((hettichHingeArea * hettichRate + saliceTotal) * 100) / 100;

    const baseAddonLines = Array.isArray(ex.addonLines)
      ? ex.addonLines
      : this.buildDefaultWoodworkAddonLines(
          { ...ex, hettichHingesTotal: initialHingesTotal },
          effectiveAccessories
        );

    const rawAddonLines = baseAddonLines.map(line => {
      if (line.kind !== 'ww_hinges') return line;
      if (saliceHingeArea > 0 && !ex.hettichHingesLocked) {
        const hAmt = Math.round(hettichHingeArea * hettichRate);
        const sAmt = Math.round(saliceHingeArea * saliceRate);
        return {
          ...line,
          label: 'Hinges (Hettich & Salice Auto)',
          note: `Hettich: ${hettichHingeArea.toFixed(2)} sft × ₹${hettichRate} (₹${hAmt.toLocaleString('en-IN')}) + Salice: ${saliceHingeArea.toFixed(2)} sft × ₹${saliceRate} (₹${sAmt.toLocaleString('en-IN')})`,
        };
      }
      if (line.label === 'Hinges (Hettich & Salice Auto)' || (line.note && line.note.startsWith('Hettich:'))) {
        return {
          ...line,
          label: 'Hettich Hinges (Auto)',
          note: 'Based on sum of hinge items area',
        };
      }
      return line;
    });

    const addonLines = rawAddonLines.map(line =>
      this.calcAddonLineItem(line, {
        hingeArea: hingeBearingArea,
        hettichHingeArea,
        saliceHingeArea,
        saliceHingeRate: saliceRate,
        accessoriesTotal: effectiveAccessories,
        hettichHingesLocked: ex.hettichHingesLocked,
        lockedHingesTotal: ex.hettichHingesTotal || 0,
      })
    );

    const findLine = (k: AddonLineKind) => addonLines.find(l => l.kind === k);
    const hingesLine = findLine('ww_hinges');
    const accLine = findLine('ww_accessories');
    const handlesLine = findLine('ww_handles');
    const stiffenersLine = findLine('ww_stiffeners');
    const lightsLine = findLine('ww_profile_lights');
    const indirectLightsLine = findLine('ww_indirect_profile_lights');

    const hettichHingesTotal = hingesLine ? hingesLine.total : 0;
    const syncedAccessoriesTotal = accLine ? accLine.total : 0;
    const extrasTotal = addonLines.reduce((sum, l) => sum + l.total, 0);

    const extras: WoodworkExtras = {
      ...ex,
      designCharges: findLine('ww_design')?.total ?? 0,
      hettichHingesRate: hingesLine?.rate ?? hettichRate,
      hettichHingesTotal,
      hettichHingesArea: hettichHingeArea,
      saliceHingesRate: saliceRate,
      saliceHingesArea: saliceHingeArea,
      saliceHingesTotal: saliceTotal,
      packing: findLine('ww_packing')?.total ?? 0,
      transport: findLine('ww_transport')?.total ?? 0,
      cleaning: findLine('ww_cleaning')?.total ?? 0,
      accessoriesTotal: syncedAccessoriesTotal,
      ephHandlesQty: handlesLine?.qty ?? 0,
      ephHandlesRate: handlesLine?.rate ?? (ex.ephHandlesRate || 4000),
      stiffenersQty: stiffenersLine?.qty ?? 0,
      stiffenersRate: stiffenersLine?.rate ?? (ex.stiffenersRate || 1800),
      lowerElectrical: findLine('ww_lower_electrical')?.total ?? 0,
      profileLightsRft: lightsLine?.rft ?? 0,
      profileLightsRate: lightsLine?.rate ?? (ex.profileLightsRate || 550),
      indirectProfileLightsRft: indirectLightsLine?.rft ?? 0,
      indirectProfileLightsRate: indirectLightsLine?.rate ?? (ex.indirectProfileLightsRate ?? 550),
      indirectProfileLightsSeeded: true,
      addonLines,
    };

    const totalStandard = subtotalStandard + extrasTotal;
    const totalDiscounted = subtotalDiscounted + extrasTotal;

    const gstStandard = (totalStandard * gstPercent) / 100;
    const gstDiscounted = (totalDiscounted * gstPercent) / 100;

    const grandTotalStandard = Math.round(totalStandard + gstStandard);
    const grandTotalDiscounted = Math.round(totalDiscounted + gstDiscounted);
    const savingsTotal = grandTotalStandard - grandTotalDiscounted;

    return {
      rooms,
      extras,
      discountPercent,
      gstPercent,
      subtotalStandard,
      subtotalDiscounted,
      extrasTotal,
      totalStandard,
      totalDiscounted,
      gstStandard,
      gstDiscounted,
      grandTotalStandard,
      grandTotalDiscounted,
      savingsTotal,
    };
  }

  // ── LA ITALIYA ACCESSORIES ENGINE ───────────────────────────────────────────

  calcAccessoriesScope(scope: Partial<AccessoryScope>): AccessoryScope {
    const items = (scope.items || []).map(i => ({
      ...i,
      total: (i.quantity || 0) * (i.rate || 0)
    }));
    const total = items.reduce((sum, i) => sum + i.total, 0);
    return { items, total };
  }

  // ── COMBINED PROJECT TOTALS ─────────────────────────────────────────────────

  calcCombinedProjectTotals(project: Project): {
    falseCeilingTotal: number;
    woodworkStandardTotal: number;
    woodworkDiscountedTotal: number;
    accessoriesTotal: number;
    combinedGrandTotal: number;
    combinedStandardTotal: number;
    savingsAmount: number;
  } {
    const fc = project.scopes?.falseCeiling ? (project.falseCeilingScope?.grandTotal || 0) : 0;
    const wwStd = (project.scopes?.woodwork ?? true) ? (project.woodworkScope?.grandTotalStandard || 0) : 0;
    const wwDisc = (project.scopes?.woodwork ?? true) ? (project.woodworkScope?.grandTotalDiscounted || 0) : 0;
    const acc = project.scopes?.accessories ? (project.accessoryScope?.total || 0) : 0;

    // Notice: in the demo spreadsheet, False Ceiling is either quoted alongside or in the combined total
    const combinedGrandTotal = fc + wwDisc;

    const combinedStandardTotal = fc + wwStd;

    const savingsAmount = combinedStandardTotal - combinedGrandTotal;

    return {
      falseCeilingTotal: fc,
      woodworkStandardTotal: wwStd,
      woodworkDiscountedTotal: wwDisc,
      accessoriesTotal: acc,
      combinedGrandTotal,
      combinedStandardTotal,
      savingsAmount,
    };
  }

  validatePaymentSchedule(schedule: PaymentMilestone[], grandTotal: number): {
    valid: boolean;
    difference: number;
    currentSum: number;
    targetSum: number;
  } {
    const currentSum = schedule.reduce((sum, m) => sum + (m.amount || 0), 0);
    const targetSum = Math.round(grandTotal);
    const difference = targetSum - currentSum;
    return {
      valid: Math.abs(difference) <= 1,
      difference,
      currentSum,
      targetSum,
    };
  }
}
