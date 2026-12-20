import {
  WoodworkRoom, WoodworkUnitGroup, WoodworkLineItem, WoodworkExtras, WoodworkScope,
  FalseCeilingRoom, FalseCeilingScope, AccessoryItem, AccessoryScope, PaymentMilestone, Project,
  ProjectTier, HingeBrand
} from '../models';

export const QUALITY_TIERS: ProjectTier[] = ['Economy', 'Standard', 'Premium', 'Luxury'];
type StandardProjectTier = 'Economy' | 'Standard' | 'Premium' | 'Luxury';

export type FinishCategory = 'UNIT' | 'PANELING' | 'WALLPAPER' | 'TEXTURE_PAINT' | 'MIRROR_PANELING' | 'HARDWARE';

export interface FinishTierDefinition {
  finish: string;
  rates: Record<StandardProjectTier, number | null>;
}

export interface ResolvedFinishOption {
  finish: string;
  rate: number;
  unit: 'sft' | 'rft' | 'nos' | 'set';
  hinges: boolean;
}

export const UNIT_FINISH_TIERS: FinishTierDefinition[] = [
  { finish: 'Pre-Lam', rates: { Economy: 1680, Standard: 1780, Premium: null, Luxury: null } },
  { finish: 'Laminate', rates: { Economy: 1780, Standard: 1880, Premium: 2180, Luxury: 2380 } },
  { finish: 'Acrylic', rates: { Economy: null, Standard: 2180, Premium: 2380, Luxury: 2580 } },
  { finish: 'Polymer', rates: { Economy: null, Standard: 2380, Premium: 2580, Luxury: 2840 } },
  { finish: 'Veneer', rates: { Economy: null, Standard: 2580, Premium: 2840, Luxury: 3240 } },
  { finish: 'Glass', rates: { Economy: 2230, Standard: 2530, Premium: 3080, Luxury: 3380 } },
  { finish: 'PU', rates: { Economy: null, Standard: null, Premium: 2880, Luxury: null } },
  { finish: 'Lacquer', rates: { Economy: null, Standard: null, Premium: 3940, Luxury: 4340 } },
  { finish: 'SS', rates: { Economy: null, Standard: null, Premium: null, Luxury: 6850 } },
];

export const PANELING_FINISH_TIERS: FinishTierDefinition[] = [
  { finish: 'Pre-Lam', rates: { Economy: 650, Standard: 850, Premium: null, Luxury: null } },
  { finish: 'Laminate', rates: { Economy: 780, Standard: 980, Premium: 1180, Luxury: 1380 } },
  { finish: 'Acrylic', rates: { Economy: null, Standard: 1180, Premium: 1380, Luxury: null } },
  { finish: 'Polymer', rates: { Economy: null, Standard: 1380, Premium: 1580, Luxury: 1780 } },
  { finish: 'Veneer', rates: { Economy: null, Standard: 1480, Premium: 1780, Luxury: 2180 } },
  { finish: 'Glass', rates: { Economy: null, Standard: 980, Premium: 1380, Luxury: 1880 } },
  { finish: 'PU', rates: { Economy: null, Standard: null, Premium: 1480, Luxury: 1780 } },
  { finish: 'Lacquer', rates: { Economy: null, Standard: null, Premium: 1780, Luxury: 2180 } },
  { finish: 'SS', rates: { Economy: null, Standard: null, Premium: null, Luxury: 3880 } },
];

export const DECOR_FINISH_TIERS = {
  wallpaper: { Economy: 120, Standard: 150, Premium: 220, Luxury: 280 } as Record<string, number>,
  texturePaint: { Economy: 180, Standard: 220, Premium: 280, Luxury: 350 } as Record<string, number>,
  mirrorPaneling: { Economy: 600, Standard: 850, Premium: 1180, Luxury: 1550 } as Record<string, number>,
  profileLights: { Economy: 350, Standard: 550, Premium: 650, Luxury: 750 } as Record<string, number>,
};

export const CEILING_TIER_RATES: Record<string, {
  gypsumRate: number;
  floorProtectionPerSft: number;
  electricChargesPerSft: number;
  electricalMaterialRate: number;
  paintingRate: number;
  wallsSingleCoatRate: number;
  wallpaperRate: number;
}> = {
  Economy: {
    gypsumRate: 60,
    floorProtectionPerSft: 8,
    electricChargesPerSft: 25,
    electricalMaterialRate: 25,
    paintingRate: 28,
    wallsSingleCoatRate: 24,
    wallpaperRate: 120,
  },
  Standard: {
    gypsumRate: 65,
    floorProtectionPerSft: 8,
    electricChargesPerSft: 30,
    electricalMaterialRate: 30,
    paintingRate: 32,
    wallsSingleCoatRate: 24,
    wallpaperRate: 150,
  },
  Premium: {
    gypsumRate: 75,
    floorProtectionPerSft: 8,
    electricChargesPerSft: 40,
    electricalMaterialRate: 40,
    paintingRate: 35,
    wallsSingleCoatRate: 26,
    wallpaperRate: 220,
  },
  Luxury: {
    gypsumRate: 95,
    floorProtectionPerSft: 22,
    electricChargesPerSft: 70,
    electricalMaterialRate: 70,
    paintingRate: 38,
    wallsSingleCoatRate: 32,
    wallpaperRate: 280,
  },
};

export const HINGE_HARDWARE_RATES: Record<HingeBrand, { sftHingeRate: number; shutterRateDelta: number }> = {
  Hettich: { sftHingeRate: 120, shutterRateDelta: 0 },
  Salice: { sftHingeRate: 160, shutterRateDelta: -40 },
};

export function isFrameAndShutterProduct(product: string): boolean {
  return /frame|shutter|pooja door/i.test((product || '').trim());
}

export function isSaliceRateEnding(rate: number): boolean {
  const rounded = Math.round(rate || 0);
  return rounded > 0 && rounded % 100 === 40;
}

export function getEffectiveHingeBrand(
  item: Pick<WoodworkLineItem, 'product' | 'quality' | 'baseRate' | 'hinges' | 'hingeBrand'>
): HingeBrand {
  if ((item.quality || '').trim().toLowerCase() === 'luxury') return 'Salice';
  if (item.hingeBrand === 'Salice') return 'Salice';
  if (item.hingeBrand === 'Hettich') return 'Hettich';
  if (isFrameAndShutterProduct(item.product) && isSaliceRateEnding(item.baseRate)) return 'Salice';
  return 'Hettich';
}

export function getProductFinishCategory(product: string): FinishCategory {
  const p = (product || '').trim().toLowerCase();
  if (/drawer|sliding mechanism/.test(p)) return 'HARDWARE';
  if (/wallpaper/.test(p)) return 'WALLPAPER';
  if (/texture/.test(p)) return 'TEXTURE_PAINT';
  if (/mirror.*panel/.test(p)) return 'MIRROR_PANELING';
  if (/mirror with storage/.test(p)) return 'UNIT';
  if (/frame|shutter|panel|back wall|arch|pooja door|beading|gypsum/.test(p)) return 'PANELING';
  return 'UNIT';
}

export const MODULAR_PRODUCT_OPTIONS: string[] = [
  'Base Unit',
  'Wall Unit',
  'Loft Frame & Shutter',
  'Loft - Box',
  'Drawers',
  'Sliding Mechanism',
  'Glass Shutters',
  'Mirror Panel',
  'Mirror with Paneling',
  'Mirror with Storage',
];

export const MANUAL_WORKS_PRODUCT_OPTIONS: string[] = [
  'Paneling',
  'Wallpaper',
  'Texture Paint',
  'Base Unit - Box',
  'Wall Unit - Box',
];

export const WOODWORK_PRODUCT_SUGGESTIONS: string[] = [
  ...MODULAR_PRODUCT_OPTIONS,
  ...MANUAL_WORKS_PRODUCT_OPTIONS,
  'Tall Unit',
  'Loft Unit',
  'Openable Wardrobe',
  'Sliding Wardrobe',
  'Frame & Shutters',
  'Slim Profile Shutters',
  'Back Wall / Panel / Arch',
  'Back Panel / Back Wall',
  'Bed Back Wall',
  'Sofa Back Wall',
  'Wardrobe/Quadro Drawers',
  'Dresser Base Unit',
  'Side Box',
  'Study Ledge',
  'Bedside Table',
  'Pooja Door',
  'Mirror Paneling',
  'Mirror With Panel',
  'Mirror With Storage',
  'Panel Beading',
  'Gypsum Packing Above Arch',
  'Toilet-door-above unit',
];

export const WOODWORK_PRODUCT_DESCRIPTIONS: Readonly<Record<string, string>> = {
  'back panel / back wall': 'Decorative backing panel or wall cladding fitted behind cabinetry.',
  'back wall': 'Decorative feature-wall cladding finished to the selected specification.',
  'back wall / panel / arch': 'Decorative wall panel or arch feature made to suit the room layout.',
  'base unit': 'Floor-standing cabinet with internal storage and front shutters or drawers.',
  'base unit - box': 'Base cabinet carcass with internal partitions, prepared for its selected fronts.',
  'bed back wall': 'Decorative headboard wall panel fitted behind the bed.',
  'bedside table': 'Compact bedside storage unit with a top surface and configured storage.',
  'drawers': 'Cabinet drawer assembly sized to the unit, with the selected drawer hardware.',
  'dresser base unit': 'Dresser or vanity base cabinet with configured internal storage.',
  'frame & shutters': 'Cabinet frame with matching hinged shutter fronts.',
  'glass shutters': 'Cabinet shutter fronts with glass panels in the selected frame and finish.',
  'gypsum packing above arch': 'Gypsum framework and packing above the arch for a finished transition.',
  'loft - box': 'Overhead loft cabinet carcass configured to the available space.',
  'loft frame & shutter': 'Overhead loft frame with matching access shutters.',
  'loft unit': 'Overhead storage cabinet fitted above the main cabinetry.',
  'mirror panel': 'Decorative mirror panel fitted to the specified wall area.',
  'mirror paneling': 'Wall paneling incorporating mirror sections.',
  'mirror with panel': 'Mirror fitted over a decorative backing panel.',
  'mirror with paneling': 'Mirror integrated with decorative wall paneling.',
  'mirror with storage': 'Mirror cabinet with concealed storage behind the mirror.',
  'openable wardrobe': 'Hinged-door wardrobe with configured internal storage.',
  'panel beading': 'Decorative beading detail fitted to the wall or panel layout.',
  'paneling': 'Decorative wall paneling finished to the selected specification.',
  'pooja door': 'Decorative pooja-area door with the selected wood and glass finish.',
  'side box': 'Compact side cabinet with configured storage and front finish.',
  'sliding mechanism': 'Sliding-door track and hardware set for wardrobe shutters.',
  'sliding wardrobe': 'Wardrobe with sliding shutters and configured internal storage.',
  'slim profile shutters': 'Slim-frame glass shutters for cabinetry or display storage.',
  'sofa back wall': 'Decorative feature wall paneling behind the sofa.',
  'study ledge': 'Wall-mounted study desk or ledge made to the specified dimensions.',
  'tall unit': 'Full-height cabinet for pantry or general storage.',
  'texture paint': 'Decorative textured paint finish applied to the specified wall area.',
  'toilet-door-above unit': 'Overhead storage cabinet fitted above the toilet doorway.',
  'wall unit': 'Wall-mounted cabinet with configured shelves and shutter fronts.',
  'wall unit - box': 'Wall cabinet carcass with internal partitions, prepared for its selected fronts.',
  'wallpaper': 'Decorative wallpaper covering applied to the specified wall area.',
  'wardrobe/quadro drawers': 'Wardrobe drawer pack fitted with the selected Quadro runner system.',
};

export function getWoodworkItemDescription(
  item: Pick<WoodworkLineItem, 'product' | 'finish' | 'description' | 'remarks'>
): string {
  const description = item.description?.trim();
  if (description) return description;

  const remarks = item.remarks?.trim();
  if (remarks) return remarks;

  const product = item.product.trim();
  const knownDescription = WOODWORK_PRODUCT_DESCRIPTIONS[product.toLowerCase()];
  if (knownDescription) return knownDescription;

  const finish = item.finish.trim();
  return finish
    ? `${product} made to the specified dimensions with a ${finish} finish.`
    : `${product} made to the specified dimensions.`;
}

export interface RateCardItem {
  id: string;
  product: string;
  finish: string;
  baseRate: number;
  netRate: number;
  unit: 'sft' | 'rft' | 'nos' | 'set';
  hinges: boolean;
  category: string;
}

export const RATE_CARD: RateCardItem[] = [
  { id: 'rc-1', product: 'Base Unit', finish: 'Laminate', baseRate: 2380, netRate: 1790, unit: 'sft', hinges: true, category: 'Kitchen & Storage' },
  { id: 'rc-2', product: 'Base Unit', finish: 'Laminate + Polymer', baseRate: 2666.67, netRate: 2000, unit: 'sft', hinges: true, category: 'Kitchen & Storage' },
  { id: 'rc-3', product: 'Dresser Base Unit', finish: 'Laminate', baseRate: 3440, netRate: 2580, unit: 'sft', hinges: true, category: 'Bedroom' },
  { id: 'rc-4', product: 'Drawers', finish: 'Hardware & Box', baseRate: 4000, netRate: 3000, unit: 'nos', hinges: false, category: 'Kitchen & Storage' },
  { id: 'rc-5', product: 'Wardrobe/Quadro Drawers', finish: 'Quadro Soft-Close', baseRate: 5000, netRate: 3750, unit: 'nos', hinges: false, category: 'Bedroom' },
  { id: 'rc-6', product: 'Slim Profile Shutters', finish: 'Tinted Glass', baseRate: 1300, netRate: 980, unit: 'sft', hinges: true, category: 'Living & Display' },
  { id: 'rc-7', product: 'Tall Unit', finish: 'Laminate', baseRate: 2380, netRate: 1790, unit: 'sft', hinges: true, category: 'Kitchen & Storage' },
  { id: 'rc-8', product: 'Tall Unit', finish: 'Tinted Glass', baseRate: 1300, netRate: 980, unit: 'sft', hinges: true, category: 'Living & Display' },
  { id: 'rc-9', product: 'Wall Unit', finish: 'Laminate', baseRate: 2380, netRate: 1790, unit: 'sft', hinges: true, category: 'Kitchen & Storage' },
  { id: 'rc-10', product: 'Wall Unit', finish: 'Laminate + Fluted Glass', baseRate: 3693, netRate: 2770, unit: 'sft', hinges: true, category: 'Kitchen & Storage' },
  { id: 'rc-11', product: 'Loft Unit', finish: 'Laminate', baseRate: 1600, netRate: 1200, unit: 'sft', hinges: false, category: 'Kitchen & Storage' },
  { id: 'rc-12', product: 'Back Panel / Back Wall', finish: 'Readymade Louvers', baseRate: 1400, netRate: 1050, unit: 'sft', hinges: false, category: 'Living & Wall' },
  { id: 'rc-13', product: 'Back Wall / Panel / Arch', finish: 'Laminate', baseRate: 1300, netRate: 980, unit: 'sft', hinges: false, category: 'Living & Wall' },
  { id: 'rc-14', product: 'Back Wall', finish: 'HDHMR Louvers with Luster paint', baseRate: 1400, netRate: 1050, unit: 'sft', hinges: false, category: 'Living & Wall' },
  { id: 'rc-15', product: 'Bed Back Wall', finish: 'Laminate', baseRate: 1300, netRate: 980, unit: 'sft', hinges: false, category: 'Bedroom' },
  { id: 'rc-16', product: 'Bed Back Wall', finish: 'PU Paint Finish', baseRate: 1733.33, netRate: 1300, unit: 'sft', hinges: false, category: 'Bedroom' },
  { id: 'rc-17', product: 'Sofa Back Wall', finish: 'Punning', baseRate: 266.67, netRate: 200, unit: 'sft', hinges: false, category: 'Living & Wall' },
  { id: 'rc-18', product: 'Sofa Back Wall', finish: 'Texture Paint', baseRate: 350, netRate: 260, unit: 'sft', hinges: false, category: 'Living & Wall' },
  { id: 'rc-19', product: 'Panel Beading', finish: 'Readymade Beadings', baseRate: 350, netRate: 260, unit: 'rft', hinges: false, category: 'Living & Wall' },
  { id: 'rc-20', product: 'Gypsum Packing Above Arch', finish: 'Gypsum Framework', baseRate: 86.67, netRate: 65, unit: 'sft', hinges: false, category: 'False Ceiling & Civil' },
  { id: 'rc-21', product: 'Side Box', finish: 'Laminate', baseRate: 2000, netRate: 1500, unit: 'sft', hinges: false, category: 'Living & Storage' },
  { id: 'rc-22', product: 'Pooja Door', finish: 'Wooden with Fluted Glass', baseRate: 1700, netRate: 1280, unit: 'sft', hinges: true, category: 'Pooja' },
  { id: 'rc-23', product: 'Mirror With Panel', finish: 'Mirror on Marine Plywood', baseRate: 1300, netRate: 980, unit: 'sft', hinges: false, category: 'Vanity & Dresser' },
  { id: 'rc-24', product: 'Mirror With Storage', finish: 'Mirror with Concealed Box', baseRate: 2000, netRate: 1500, unit: 'sft', hinges: true, category: 'Vanity & Dresser' },
  { id: 'rc-25', product: 'Openable Wardrobe', finish: 'Laminate', baseRate: 2380, netRate: 1790, unit: 'sft', hinges: true, category: 'Bedroom' },
  { id: 'rc-26', product: 'Openable Wardrobe', finish: 'Laminate with Polymer (+100)', baseRate: 2380, netRate: 1890, unit: 'sft', hinges: true, category: 'Bedroom' },
  { id: 'rc-27', product: 'Bedside Table', finish: 'Laminate with Polymer', baseRate: 2667, netRate: 2000, unit: 'nos', hinges: false, category: 'Bedroom' },
  { id: 'rc-28', product: 'Sliding Wardrobe', finish: 'Laminate', baseRate: 2380, netRate: 1790, unit: 'sft', hinges: false, category: 'Bedroom' },
  { id: 'rc-29', product: 'Sliding Mechanism', finish: 'Hettich TopLine / SlideLine', baseRate: 13133.33, netRate: 9850, unit: 'set', hinges: false, category: 'Hardware' },
  { id: 'rc-30', product: 'Study Ledge', finish: 'Laminate', baseRate: 1300, netRate: 980, unit: 'sft', hinges: false, category: 'Study' },
  { id: 'rc-31', product: 'Toilet-door-above unit', finish: 'Laminate', baseRate: 1600, netRate: 1200, unit: 'sft', hinges: false, category: 'Storage' },
  { id: 'rc-32', product: 'Frame & Shutters', finish: 'Laminate', baseRate: 980, netRate: 740, unit: 'sft', hinges: true, category: 'Living & Display' },
  { id: 'rc-33', product: 'Wallpaper', finish: 'Wallpaper', baseRate: 150, netRate: 110, unit: 'sft', hinges: false, category: 'Living & Wall' },
  { id: 'rc-34', product: 'Texture Paint', finish: 'Texture Paint', baseRate: 220, netRate: 170, unit: 'sft', hinges: false, category: 'Living & Wall' },
  { id: 'rc-35', product: 'Mirror Paneling', finish: 'Mirror Paneling', baseRate: 850, netRate: 640, unit: 'sft', hinges: false, category: 'Living & Wall' },
  { id: 'rc-36', product: 'Glass Shutters', finish: 'Tinted Glass', baseRate: 1300, netRate: 980, unit: 'sft', hinges: true, category: 'Living & Display' },
];

export function getFinishesForProductAndQuality(
  product: string,
  quality: ProjectTier,
  hingeBrand: HingeBrand = 'Hettich',
  customFinishRates: Array<{ quality: string; finish: string; rate: number }> = []
): ResolvedFinishOption[] {
  const category = getProductFinishCategory(product);
  const shutterDelta =
    isFrameAndShutterProduct(product) && hingeBrand === 'Salice'
      ? HINGE_HARDWARE_RATES.Salice.shutterRateDelta
      : 0;
  const result: ResolvedFinishOption[] = [];
  const seen = new Set<string>();

  const pushOption = (opt: ResolvedFinishOption) => {
    const key = opt.finish.trim().toLowerCase();
    const existingIndex = result.findIndex(option => option.finish.trim().toLowerCase() === key);
    if (existingIndex >= 0) {
      result[existingIndex] = opt;
    } else {
      seen.add(key);
      result.push(opt);
    }
  };
  const addCustomFinishes = () => {
    const defaultHinges = category === 'UNIT'
      ? !/loft|\bbox\b/i.test(product || '')
      : isFrameAndShutterProduct(product);
    for (const custom of customFinishRates) {
      if (custom.quality === quality && custom.finish.trim()) {
        pushOption({
          finish: custom.finish.trim(),
          rate: custom.rate,
          unit: 'sft',
          hinges: defaultHinges,
        });
      }
    }
  };

  if (category === 'HARDWARE') {
    const matchingRc = RATE_CARD.filter(rc => rc.product.toLowerCase() === (product || '').trim().toLowerCase());
    if (matchingRc.length > 0) {
      for (const rc of matchingRc) {
        pushOption({ finish: rc.finish, rate: rc.baseRate, unit: rc.unit, hinges: rc.hinges });
      }
    }
    if (!seen.has('hardware')) {
      pushOption({
        finish: 'Hardware',
        rate: matchingRc[0]?.baseRate ?? 4000,
        unit: matchingRc[0]?.unit ?? 'nos',
        hinges: false,
      });
    }
    addCustomFinishes();
    return result;
  }

  if (category === 'WALLPAPER') {
    const rate = DECOR_FINISH_TIERS.wallpaper[quality];
    if (rate !== undefined) pushOption({ finish: 'Wallpaper', rate, unit: 'sft', hinges: false });
    addCustomFinishes();
    return result;
  }

  if (category === 'TEXTURE_PAINT') {
    const rate = DECOR_FINISH_TIERS.texturePaint[quality];
    if (rate !== undefined) pushOption({ finish: 'Texture Paint', rate, unit: 'sft', hinges: false });
    addCustomFinishes();
    return result;
  }

  if (category === 'MIRROR_PANELING') {
    const rate = DECOR_FINISH_TIERS.mirrorPaneling[quality];
    if (rate !== undefined) pushOption({ finish: 'Mirror Paneling', rate, unit: 'sft', hinges: false });
  }

  const tierList = category === 'PANELING' || category === 'MIRROR_PANELING'
    ? PANELING_FINISH_TIERS
    : UNIT_FINISH_TIERS;
  const defaultHinges = category === 'UNIT'
    ? !/loft|\bbox\b/i.test(product || '')
    : isFrameAndShutterProduct(product);

  for (const def of tierList) {
    const rawRate = def.rates[quality as StandardProjectTier];
    if (rawRate === null || rawRate === undefined) continue;
    pushOption({
      finish: def.finish,
      rate: Math.max(0, rawRate + shutterDelta),
      unit: 'sft',
      hinges: defaultHinges,
    });
  }

  // Append product-specific decor options for specialty paneling products
  const lowerProd = (product || '').trim().toLowerCase();
  if (lowerProd === 'sofa back wall' || lowerProd === 'back wall' || lowerProd === 'back wall / panel / arch') {
    const textureRate = DECOR_FINISH_TIERS.texturePaint[quality];
    const wallpaperRate = DECOR_FINISH_TIERS.wallpaper[quality];
    if (textureRate !== undefined) pushOption({ finish: 'Texture Paint', rate: textureRate, unit: 'sft', hinges: false });
    if (wallpaperRate !== undefined) pushOption({ finish: 'Wallpaper', rate: wallpaperRate, unit: 'sft', hinges: false });
  }

  // Append any specialty non-tier finish defined on RATE_CARD for exact legacy products (e.g. Beadings, Louvers, Gypsum)
  for (const rc of RATE_CARD) {
    if (rc.product.toLowerCase() === lowerProd && !seen.has(rc.finish.toLowerCase())) {
      const isStandardFinishName = tierList.some(t => t.finish.toLowerCase() === rc.finish.toLowerCase());
      if (!isStandardFinishName) {
        pushOption({ finish: rc.finish, rate: rc.baseRate, unit: rc.unit, hinges: rc.hinges });
      }
    }
  }

  addCustomFinishes();
  return result;
}

export function resolveTierRateForItem(
  product: string,
  finish: string,
  quality: ProjectTier,
  hingeBrand: HingeBrand = 'Hettich',
  customFinishRates: Array<{ quality: string; finish: string; rate: number }> = []
): ResolvedFinishOption | null {
  const options = getFinishesForProductAndQuality(product, quality, hingeBrand, customFinishRates);
  if (options.length === 0) return null;

  const trimmed = (finish || '').trim().toLowerCase();
  const exact = options.find(o => o.finish.toLowerCase() === trimmed);
  if (exact) return exact;

  // Fallback gracefully if a finish is NA in the new quality tier
  const lam = options.find(o => o.finish.toLowerCase() === 'laminate');
  return lam ?? options[0];
}

export type QuickUnitCategory = 'Living Area' | 'Kitchen Area' | 'Bedroom' | 'Other';

export const QUICK_UNIT_CATEGORIES: QuickUnitCategory[] = [
  'Living Area',
  'Kitchen Area',
  'Bedroom',
  'Other',
];

export interface UnitGroupPreset {
  id: string;
  name: string;
  category: QuickUnitCategory;
  defaultItems: Array<{
    product: string;
    finish: string;
    width: number;
    height: number;
    deduction: number;
    baseRate: number;
    netRate: number;
    hinges: boolean;
    rateOverride?: number;
    remarks?: string;
  }>;
}

export const UNIT_GROUP_PRESETS: UnitGroupPreset[] = [
  {
    id: 'preset-tv-unit',
    name: 'TV Unit',
    category: 'Living Area',
    defaultItems: [
      { product: 'Base Unit', finish: 'Laminate', width: 8, height: 1.5, deduction: 0, baseRate: 2380, netRate: 1790, hinges: true },
      { product: 'Drawers', finish: 'Hardware & Box', width: 1, height: 2, deduction: 0, baseRate: 4000, netRate: 3000, hinges: false },
      { product: 'Slim Profile Shutters', finish: 'Tinted Glass', width: 4, height: 1.5, deduction: 0, baseRate: 1300, netRate: 980, hinges: true },
      { product: 'Back Panel / Back Wall', finish: 'Readymade Louvers', width: 8, height: 7, deduction: 0, baseRate: 1400, netRate: 1050, hinges: false },
    ]
  },
  {
    id: 'preset-sofa-wall',
    name: 'Sofa Back Wall',
    category: 'Living Area',
    defaultItems: [
      { product: 'Sofa Back Wall', finish: 'Texture Paint', width: 12, height: 9.5, deduction: 0, baseRate: 350, netRate: 260, hinges: false },
      { product: 'Panel Beading', finish: 'Readymade Beadings', width: 28, height: 1, deduction: 0, baseRate: 350, netRate: 260, hinges: false },
    ]
  },
  {
    id: 'preset-arch-paneling',
    name: 'Arch Paneling',
    category: 'Living Area',
    defaultItems: [
      { product: 'Back Wall / Panel / Arch', finish: 'Laminate', width: 9, height: 8, deduction: 18, baseRate: 1300, netRate: 980, hinges: false, remarks: 'Cutout for passageway' },
      { product: 'Gypsum Packing Above Arch', finish: 'Gypsum Framework', width: 9, height: 2, deduction: 0, baseRate: 86.67, netRate: 65, hinges: false },
    ]
  },
  {
    id: 'preset-kitchen-b',
    name: 'Kitchen Elevation B',
    category: 'Kitchen Area',
    defaultItems: [
      { product: 'Base Unit', finish: 'Laminate + Polymer', width: 10, height: 2.75, deduction: 0, baseRate: 2666.67, netRate: 2000, hinges: true },
      { product: 'Wall Unit', finish: 'Laminate + Fluted Glass', width: 10, height: 2, deduction: 0, baseRate: 3693, netRate: 2770, hinges: true },
      { product: 'Loft Unit', finish: 'Laminate', width: 10, height: 2, deduction: 0, baseRate: 1600, netRate: 1200, hinges: false },
    ]
  },
  {
    id: 'preset-kitchen-c',
    name: 'Kitchen Elevation C',
    category: 'Kitchen Area',
    defaultItems: [
      { product: 'Base Unit', finish: 'Laminate', width: 8, height: 2.75, deduction: 0, baseRate: 2380, netRate: 1790, hinges: true },
      { product: 'Tall Unit', finish: 'Laminate', width: 2, height: 7, deduction: 0, baseRate: 2380, netRate: 1790, hinges: true },
      { product: 'Wall Unit', finish: 'Laminate', width: 6, height: 2, deduction: 0, baseRate: 2380, netRate: 1790, hinges: true },
      { product: 'Loft Unit', finish: 'Laminate', width: 8, height: 2, deduction: 0, baseRate: 1600, netRate: 1200, hinges: false },
    ]
  },
  {
    id: 'preset-dining-crockery',
    name: 'Dining & Crockery',
    category: 'Living Area',
    defaultItems: [
      { product: 'Base Unit', finish: 'Laminate', width: 5, height: 2.5, deduction: 0, baseRate: 2380, netRate: 1790, hinges: true },
      { product: 'Wall Unit', finish: 'Laminate + Fluted Glass', width: 5, height: 4, deduction: 0, baseRate: 3693, netRate: 2770, hinges: true },
      { product: 'Drawers', finish: 'Hardware & Box', width: 1, height: 2, deduction: 0, baseRate: 4000, netRate: 3000, hinges: false },
    ]
  },
  {
    id: 'preset-openable-wardrobe',
    name: 'Openable Wardrobe',
    category: 'Bedroom',
    defaultItems: [
      { product: 'Openable Wardrobe', finish: 'Laminate with Polymer (+100)', width: 7, height: 7, deduction: 0, baseRate: 2380, netRate: 1890, hinges: true, rateOverride: 1890, remarks: 'Polymer net override +100' },
      { product: 'Loft Unit', finish: 'Laminate', width: 7, height: 2.5, deduction: 0, baseRate: 1600, netRate: 1200, hinges: false },
      { product: 'Wardrobe/Quadro Drawers', finish: 'Quadro Soft-Close', width: 1, height: 2, deduction: 0, baseRate: 5000, netRate: 3750, hinges: false },
    ]
  },
  {
    id: 'preset-sliding-wardrobe',
    name: 'Sliding Wardrobe',
    category: 'Bedroom',
    defaultItems: [
      { product: 'Sliding Wardrobe', finish: 'Laminate', width: 8, height: 7, deduction: 0, baseRate: 2380, netRate: 1790, hinges: false },
      { product: 'Sliding Mechanism', finish: 'Hettich TopLine / SlideLine', width: 1, height: 1, deduction: 0, baseRate: 13133.33, netRate: 9850, hinges: false },
      { product: 'Loft Unit', finish: 'Laminate', width: 8, height: 2.5, deduction: 0, baseRate: 1600, netRate: 1200, hinges: false },
    ]
  },
  {
    id: 'preset-headboard',
    name: 'Head Board Design',
    category: 'Bedroom',
    defaultItems: [
      { product: 'Bed Back Wall', finish: 'PU Paint Finish', width: 9, height: 4.5, deduction: 0, baseRate: 1733.33, netRate: 1300, hinges: false },
      { product: 'Bedside Table', finish: 'Laminate with Polymer', width: 1, height: 2, deduction: 0, baseRate: 2667, netRate: 2000, hinges: false },
    ]
  },
  {
    id: 'preset-dresser',
    name: 'Dresser',
    category: 'Bedroom',
    defaultItems: [
      { product: 'Dresser Base Unit', finish: 'Laminate', width: 2.5, height: 2.5, deduction: 0, baseRate: 3440, netRate: 2580, hinges: true },
      { product: 'Mirror With Storage', finish: 'Mirror with Concealed Box', width: 2.5, height: 5, deduction: 0, baseRate: 2000, netRate: 1500, hinges: true },
    ]
  },
  {
    id: 'preset-pooja',
    name: 'Pooja',
    category: 'Other',
    defaultItems: [
      { product: 'Base Unit', finish: 'Laminate', width: 4, height: 2.5, deduction: 0, baseRate: 2380, netRate: 1790, hinges: true },
      { product: 'Pooja Door', finish: 'Wooden with Fluted Glass', width: 4, height: 5, deduction: 0, baseRate: 1700, netRate: 1280, hinges: true },
      { product: 'Back Wall / Panel / Arch', finish: 'Laminate', width: 4, height: 6, deduction: 0, baseRate: 1300, netRate: 980, hinges: false },
    ]
  },
  {
    id: 'preset-vanity',
    name: 'Vanity',
    category: 'Other',
    defaultItems: [
      { product: 'Base Unit', finish: 'Laminate', width: 3, height: 2.5, deduction: 0, baseRate: 2380, netRate: 1790, hinges: true },
      { product: 'Mirror With Storage', finish: 'Mirror with Concealed Box', width: 3, height: 3, deduction: 0, baseRate: 2000, netRate: 1500, hinges: true },
    ]
  },
  {
    id: 'preset-study',
    name: 'Study',
    category: 'Other',
    defaultItems: [
      { product: 'Study Ledge', finish: 'Laminate', width: 4.5, height: 1.5, deduction: 0, baseRate: 1300, netRate: 980, hinges: false },
      { product: 'Wall Unit', finish: 'Laminate', width: 4.5, height: 2.5, deduction: 0, baseRate: 2380, netRate: 1790, hinges: true },
    ]
  },
  {
    id: 'preset-shoe-rack',
    name: 'Shoe Rack',
    category: 'Other',
    defaultItems: [
      { product: 'Base Unit', finish: 'Laminate', width: 4, height: 3, deduction: 0, baseRate: 2380, netRate: 1790, hinges: true },
      { product: 'Back Panel / Back Wall', finish: 'Readymade Louvers', width: 4, height: 5, deduction: 0, baseRate: 1400, netRate: 1050, hinges: false },
    ]
  }
];

export const ACCESSORY_CATALOG: AccessoryItem[] = [
  { id: 'acc-1', name: 'Bottle Pullout', brand: 'Hettich', model: 'Cargo IQ Plus 300', description: '2-tier / 3-tier chrome wire pullout with soft-close slides', rate: 9900, quantity: 1, total: 9900, image: 'assets/accessories/bottle-pullout.png' },
  { id: 'acc-2', name: 'Tandems (Soft-Close Drawers)', brand: 'Hettich', model: 'InnoTech Atira / Quadro', description: 'Hettich InnoTech / Atira drawer box system with Quadro runner', rate: 4200, quantity: 4, total: 16800, image: 'assets/accessories/tandem.png' },
  { id: 'acc-3', name: 'PVC Cutlery Tray', brand: 'Hettich', model: 'OrgaTray 590', description: 'Modular food-grade adjustable cutlery organiser tray', rate: 1100, quantity: 3, total: 3300, image: 'assets/accessories/cutlery-tray.png' },
  { id: 'acc-4', name: 'Plate Rack & Thali Basket', brand: 'Ebco', model: 'SS304 Pull-out Rack', description: 'Stainless steel 304 grade plate and saucer organiser', rate: 1000, quantity: 3, total: 3000, image: 'assets/accessories/plate-rack.png' },
  { id: 'acc-5', name: 'Rolling Shutters (Glass / PVC)', brand: 'Hafele', model: 'Tambour Box 600mm', description: 'Vertical tambour door appliance garage with counter balancing', rate: 14900, quantity: 1, total: 14900, image: 'assets/accessories/rolling-shutter.png' },
];

export const APPLIANCE_CATALOG: AccessoryItem[] = [
  { id: 'app-1', name: 'Built-in Hob (4 Burner)', brand: 'Faber', model: 'Galaxy Plus 4BB', description: 'Toughened black glass brass burner built-in cooktop', rate: 24500, quantity: 0, total: 0 },
  { id: 'app-2', name: 'Kitchen Chimney (90cm)', brand: 'Faber', model: 'Hood Crest FL 90', description: 'Filterless auto-clean baffle / motion-sensor wall hood', rate: 28000, quantity: 0, total: 0 },
  { id: 'app-3', name: 'Built-in Oven (60cm)', brand: 'Bosch', model: 'Serie 6 HBF534', description: 'Multi-function convection built-in oven with rotisserie', rate: 45000, quantity: 0, total: 0 },
  { id: 'app-4', name: 'Built-in Microwave', brand: 'Bosch', model: 'Serie 4 BFL554', description: '28L integrated grill & convection microwave unit', rate: 32000, quantity: 0, total: 0 },
  { id: 'app-5', name: 'Built-in Dishwasher', brand: 'Bosch', model: 'Serie 6 SMV46', description: '14-place setting integrated stainless-steel dishwasher', rate: 48000, quantity: 0, total: 0 },
  { id: 'app-6', name: 'Integrated Refrigerator', brand: 'Bosch', model: 'KIS87AF30', description: 'Column built-in / cabinet-ready frost-free refrigerator', rate: 85000, quantity: 0, total: 0 },
];

export const OTHERS_CATALOG: AccessoryItem[] = [
  { id: 'oth-1', name: 'Quartz / Granite Countertop', brand: 'KalingaStone', model: 'Engineered Quartz 20mm', description: 'Kalinga / Caesarstone countertop supply, cutting & nosing', rate: 38000, quantity: 0, total: 0 },
  { id: 'oth-2', name: 'SS Sink & Faucet Set', brand: 'Carysil', model: 'Waltz N100 + Pull-Out', description: 'Sound-dampened 304 grade quartz/SS sink with pull-out tap', rate: 14500, quantity: 0, total: 0 },
  { id: 'oth-3', name: 'Toughened Glass Shower Partition', brand: 'Saint-Gobain', model: '10mm Clear Tempered', description: '10mm saint-gobain clear glass with SS304 patch fittings', rate: 22000, quantity: 0, total: 0 },
  { id: 'oth-4', name: 'LED Mirrors & Vanity Lights', brand: 'Jaquar / Custom', model: 'Touch Defogger 36"', description: 'Defogger touch-sensor backlit bathroom / dressing mirror', rate: 12000, quantity: 0, total: 0 },
];

export const DEFAULT_CATALOG_BRAND_MODELS: Record<string, { brand: string; model: string }> = Object.fromEntries(
  [...ACCESSORY_CATALOG, ...APPLIANCE_CATALOG, ...OTHERS_CATALOG]
    .filter(item => item.brand || item.model)
    .map(item => [item.id, { brand: item.brand || '', model: item.model || '' }])
);

export const FALSE_CEILING_ROOM_OPTIONS: string[] = [
  'Entrance / Foyer',
  'Drawing',
  'Living',
  'Dining',
  'Pooja',
  'Corridor',
  'Kitchen',
  'Store Room',
  'Utility',
  'Bedroom',
  'Walk-in Closet',
  'Master Bedroom',
  'Children Bedroom',
  'Guest Bedroom',
  'Balcony',
  'Untitled',
];

export const DEFAULT_FALSE_CEILING_ROOMS: string[] = [
  'Drawing',
  'Living',
  'Dining',
  'Pooja',
  'Kitchen',
  'Master Bedroom',
  'Children Bedroom',
  'Guest Bedroom',
  'Balcony',
  'Untitled',
];

export const FALSE_CEILING_RATES = {
  gypsumRate: 65,
  electricianCharges: 30000,
  profileLightRate: 110,
  electricalMaterialRate: 23,
  paintingRate: 28,
  woodenCeilingRate: 1150,
  wallpaperRate: 150,
  floorProtection: 10000,
  transportation: 3000,
  wastagePercent: 10,
  roundingStep: 10,
};

export const MODULAR_EXTRAS_DEFAULTS: WoodworkExtras = {
  designCharges: 30000,
  counterTopGranite: 'Client scope',
  hettichHingesRate: 120,
  hettichHingesTotal: 39090,
  packing: 9000,
  transport: 22000,
  cleaning: 6000,
  accessoriesTotal: 0,
  ephHandlesQty: 6,
  ephHandlesRate: 4000,
  stiffenersQty: 18,
  stiffenersRate: 1800,
  lowerElectrical: 0,
  profileLightsRft: 68,
  profileLightsRate: 550,
  indirectProfileLightsRft: 0,
  indirectProfileLightsRate: 550,
};

export const STANDARD_PAYMENT_SCHEDULE: PaymentMilestone[] = [
  { id: 'ms-1', label: 'Token Booking Advance', amount: 50000, isToken: true, notes: 'Payable upon confirmation & site survey' },
  { id: 'ms-2', label: 'Design Approval & 2D Drawings Sign-off (10%)', percentage: 10, amount: 224738, notes: 'Payable upon 2D layout & floor plan approval' },
  { id: 'ms-3', label: 'Production Sign-off & Factory Order (50% less token)', percentage: 40, amount: 1073692, notes: 'Payable before dispatch to manufacturing' },
  { id: 'ms-4', label: 'Material Dispatch & Site Delivery (25%)', percentage: 25, amount: 561846, notes: 'Payable on arrival of modular carcasses at site' },
  { id: 'ms-5', label: 'Pre-Shutters & Hardware Installation (10%)', percentage: 10, amount: 287108, notes: 'Payable on completion of internal boxes assembly' },
  { id: 'ms-6', label: 'Handover & Final Snagging Completion', amount: 50000, notes: 'Payable upon final inspection & keys handover' },
];

/**
 * Creates the exact demo quotation project from demo_quotation.xlsx (LA ITALIYA)
 * Test Case Numbers Reproduce:
 * - Modular standard total (before GST) ₹24,44,139 → with GST ₹28,84,084
 * - Modular discounted total ₹19,04,562.5 → with GST ₹22,47,384
 * - False Ceiling v1 grand total ₹1,90,320; v2 ₹3,16,655
 * - Accessories total ₹47,900; Hettich hinges ₹39,090
 */
export function createDemoQuotation(): Project {
  // 1. False Ceiling Scope
  const fcRooms: FalseCeilingRoom[] = [
    { id: 'fc-1', roomName: 'Hall', length: 24, width: 13, grossArea: 312, wastagePercent: 10, billableSft: 340, rft: 0, totalRft: 0, manualAdjustmentSft: 0, rate: 65, total: 22100 },
    { id: 'fc-2', roomName: 'Pooja', length: 6, width: 5, grossArea: 30, wastagePercent: 10, billableSft: 30, rft: 0, totalRft: 0, manualAdjustmentSft: 0, rate: 65, total: 1950 },
    { id: 'fc-3', roomName: 'Kitchen', length: 14, width: 10, grossArea: 140, wastagePercent: 10, billableSft: 150, rft: 0, totalRft: 0, manualAdjustmentSft: 0, rate: 65, total: 9750 },
    { id: 'fc-4', roomName: 'Master Bedroom', length: 16, width: 14, grossArea: 224, wastagePercent: 10, billableSft: 250, rft: 0, totalRft: 0, manualAdjustmentSft: 0, rate: 65, total: 16250 },
    { id: 'fc-5', roomName: 'Children Bedroom', length: 14, width: 12, grossArea: 168, wastagePercent: 10, billableSft: 180, rft: 0, totalRft: 0, manualAdjustmentSft: 0, rate: 65, total: 11700 },
    { id: 'fc-6', roomName: 'Guest Bedroom', length: 14, width: 12, grossArea: 168, wastagePercent: 10, billableSft: 180, rft: 0, totalRft: 0, manualAdjustmentSft: 0, rate: 65, total: 11700 },
    { id: 'fc-7', roomName: 'Dining', length: 10, width: 3, grossArea: 30, wastagePercent: 10, billableSft: 30, rft: 0, totalRft: 0, manualAdjustmentSft: 0, rate: 65, total: 1950 },
  ];

  const totalBillableSft = 1160;
  const roomsTotal = 75400; // 1160 * 65
  const profileLightPoints = 116;
  const profileLightTotal = 12760; // 116 * 110
  const electricalMaterialTotal = 26680; // 1160 * 23
  const ceilingPaintingTotal = 32480; // 1160 * 28
  const fcSubtotal = roomsTotal + 30000 + profileLightTotal + electricalMaterialTotal + ceilingPaintingTotal + 10000 + 3000; // 190320

  const falseCeilingScope: FalseCeilingScope = {
    rooms: fcRooms,
    ratePerSft: 65,
    discountPercent: 0,
    electricianCharges: 30000,
    profileLightPoints: 116,
    profileLightRate: 110,
    electricalMaterialRate: 23,
    paintingRate: 28,
    woodenCeilingSft: 0,
    woodenCeilingRate: 1150,
    wallpaperSft: 0,
    wallpaperRate: 150,
    floorProtection: 10000,
    transportation: 3000,
    gstPercent: 0,
    totalBillableSft,
    totalBillableRft: 0,
    roomsTotalStandard: roomsTotal,
    roomsTotalDiscounted: roomsTotal,
    roomsTotal,
    profileLightTotal,
    electricalMaterialTotal,
    ceilingPaintingTotal,
    woodenCeilingTotal: 0,
    wallpaperTotal: 0,
    subtotalStandard: fcSubtotal,
    subtotal: fcSubtotal,
    gstAmountStandard: 0,
    gstAmount: 0,
    grandTotalStandard: fcSubtotal,
    grandTotal: fcSubtotal,
    version: 'v1'
  };

  // 2. Accessories Scope (Total = ₹47,900)
  const accessoryItems: AccessoryItem[] = [
    { id: 'acc-1', name: 'Bottle Pullout', brand: 'Hettich', model: 'Cargo IQ Plus 300', description: '2-tier / 3-tier chrome wire pullout with soft-close slides', rate: 9900, quantity: 1, total: 9900 },
    { id: 'acc-2', name: 'Tandems (Soft-Close Drawers)', brand: 'Hettich', model: 'InnoTech Atira / Quadro', description: 'Hettich InnoTech / Atira drawer box system with Quadro runner', rate: 4200, quantity: 4, total: 16800 },
    { id: 'acc-3', name: 'PVC Cutlery Tray', brand: 'Hettich', model: 'OrgaTray 590', description: 'Modular food-grade adjustable cutlery organiser tray', rate: 1100, quantity: 3, total: 3300 },
    { id: 'acc-4', name: 'Plate Rack & Thali Basket', brand: 'Ebco', model: 'SS304 Pull-out Rack', description: 'Stainless steel 304 grade plate and saucer organiser', rate: 1000, quantity: 3, total: 3000 },
    { id: 'acc-5', name: 'Rolling Shutters (Glass / PVC)', brand: 'Hafele', model: 'Tambour Box 600mm', description: 'Vertical tambour door appliance garage with counter balancing', rate: 14900, quantity: 1, total: 14900 },
  ];
  const accessoryScope: AccessoryScope = {
    items: accessoryItems,
    discountPercent: 0,
    subtotalStandard: 47900,
    total: 47900
  };

  // 3. Modular Woodwork Scope
  // Hinge bearing items total area = 325.75 sft -> 325.75 * 120 = ₹39,090
  // Standard woodwork items = ₹21,96,349 | Discounted items = ₹16,56,772.5
  // Extras = ₹2,47,790
  // Standard total = ₹24,44,139 | with GST 18% = ₹28,84,084
  // Discounted total = ₹19,04,562.5 | with GST 18% = ₹22,47,384

  const woodworkRooms: WoodworkRoom[] = [
    {
      id: 'ww-hall',
      name: 'Hall / Living Room',
      subtotalStandard: 395800,
      subtotalDiscounted: 298450,
      groups: [
        {
          id: 'grp-tv',
          name: 'TV Unit',
          subtotalStandard: 247000,
          subtotalDiscounted: 186250,
          items: [
            { id: 'item-1', product: 'Base Unit', finish: 'Laminate', width: 8.5, height: 1.75, deduction: 0, area: 14.875, baseRate: 2380, netRate: 1790, standardPrice: 35402.5, discountedPrice: 26626.25, hinges: true },
            { id: 'item-2', product: 'Drawers', finish: 'Hardware & Box', width: 1, height: 3, deduction: 0, area: 3, baseRate: 4000, netRate: 3000, standardPrice: 12000, discountedPrice: 9000, hinges: false, unitType: 'nos' },
            { id: 'item-3', product: 'Slim Profile Shutters', finish: 'Tinted Glass', width: 6.5, height: 1.75, deduction: 0, area: 11.375, baseRate: 1300, netRate: 980, standardPrice: 14787.5, discountedPrice: 11147.5, hinges: true },
            { id: 'item-4', product: 'Back Panel / Back Wall', finish: 'Readymade Louvers', width: 12, height: 9.5, deduction: 0, area: 114, baseRate: 1400, netRate: 1050, standardPrice: 159600, discountedPrice: 119700, hinges: false },
            { id: 'item-5', product: 'Wall Unit', finish: 'Laminate', width: 6, height: 1.77, deduction: 0, area: 10.62, baseRate: 2380, netRate: 1790, standardPrice: 25210, discountedPrice: 19776.25, hinges: true }
          ]
        },
        {
          id: 'grp-sofa',
          name: 'Sofa Back Wall',
          subtotalStandard: 84800,
          subtotalDiscounted: 63600,
          items: [
            { id: 'item-6', product: 'Sofa Back Wall', finish: 'Texture Paint', width: 16, height: 9.5, deduction: 0, area: 152, baseRate: 350, netRate: 260, standardPrice: 53200, discountedPrice: 39520, hinges: false },
            { id: 'item-7', product: 'Panel Beading', finish: 'Readymade Beadings', width: 88, height: 1, deduction: 0, area: 88, baseRate: 350, netRate: 260, standardPrice: 30800, discountedPrice: 22880, hinges: false, unitType: 'rft' },
            { id: 'item-8', product: 'Side Box', finish: 'Laminate', width: 2, height: 0.2, deduction: 0, area: 0.4, baseRate: 2000, netRate: 1500, standardPrice: 800, discountedPrice: 1200, hinges: false }
          ]
        },
        {
          id: 'grp-arch',
          name: 'Arch Paneling',
          subtotalStandard: 64000,
          subtotalDiscounted: 48600,
          items: [
            { id: 'item-9', product: 'Back Wall / Panel / Arch', finish: 'Laminate', width: 10, height: 9.5, deduction: 48, area: 47, baseRate: 1300, netRate: 980, standardPrice: 61100, discountedPrice: 46060, hinges: false, remarks: 'Cutout for passage (-48 sft)' },
            { id: 'item-10', product: 'Gypsum Packing Above Arch', finish: 'Gypsum Framework', width: 10, height: 3.35, deduction: 0, area: 33.5, baseRate: 86.67, netRate: 65, standardPrice: 2900, discountedPrice: 2540, hinges: false }
          ]
        }
      ]
    },
    {
      id: 'ww-kitchen',
      name: 'Kitchen',
      subtotalStandard: 442600,
      subtotalDiscounted: 334100,
      groups: [
        {
          id: 'grp-kit-b',
          name: 'Kitchen Elevation B',
          subtotalStandard: 236400,
          subtotalDiscounted: 178500,
          items: [
            { id: 'item-11', product: 'Base Unit', finish: 'Laminate + Polymer', width: 14, height: 2.75, deduction: 0, area: 38.5, baseRate: 2666.67, netRate: 2000, standardPrice: 102666.8, discountedPrice: 77000, hinges: true },
            { id: 'item-12', product: 'Wall Unit', finish: 'Laminate + Fluted Glass', width: 14, height: 2.25, deduction: 0, area: 31.5, baseRate: 3693, netRate: 2770, standardPrice: 116329.5, discountedPrice: 87255, hinges: true },
            { id: 'item-13', product: 'Loft Unit', finish: 'Laminate', width: 14, height: 0.78, deduction: 0, area: 10.9, baseRate: 1600, netRate: 1200, standardPrice: 17403.7, discountedPrice: 14245, hinges: false }
          ]
        },
        {
          id: 'grp-kit-c',
          name: 'Kitchen Elevation C',
          subtotalStandard: 206200,
          subtotalDiscounted: 155600,
          items: [
            { id: 'item-14', product: 'Base Unit', finish: 'Laminate', width: 12, height: 2.75, deduction: 0, area: 33, baseRate: 2380, netRate: 1790, standardPrice: 78540, discountedPrice: 59070, hinges: true },
            { id: 'item-15', product: 'Tall Unit', finish: 'Laminate', width: 2.5, height: 7, deduction: 0, area: 17.5, baseRate: 2380, netRate: 1790, standardPrice: 41650, discountedPrice: 31325, hinges: true },
            { id: 'item-16', product: 'Wall Unit', finish: 'Laminate', width: 9.5, height: 2.25, deduction: 0, area: 21.375, baseRate: 2380, netRate: 1790, standardPrice: 50872.5, discountedPrice: 38261.25, hinges: true },
            { id: 'item-17', product: 'Loft Unit', finish: 'Laminate', width: 12, height: 1.83, deduction: 0, area: 21.96, baseRate: 1600, netRate: 1200, standardPrice: 35137.5, discountedPrice: 26943.75, hinges: false }
          ]
        }
      ]
    },
    {
      id: 'ww-dining',
      name: 'Dining',
      subtotalStandard: 138400,
      subtotalDiscounted: 104500,
      groups: [
        {
          id: 'grp-dining-crockery',
          name: 'Dining & Crockery',
          subtotalStandard: 138400,
          subtotalDiscounted: 104500,
          items: [
            { id: 'item-18', product: 'Base Unit', finish: 'Laminate', width: 6.5, height: 2.5, deduction: 0, area: 16.25, baseRate: 2380, netRate: 1790, standardPrice: 38675, discountedPrice: 29087.5, hinges: true },
            { id: 'item-19', product: 'Wall Unit', finish: 'Laminate + Fluted Glass', width: 6.5, height: 4.5, deduction: 0, area: 29.25, baseRate: 3693, netRate: 2770, standardPrice: 108020.5, discountedPrice: 81022.5, hinges: true },
            { id: 'item-20', product: 'Drawers', finish: 'Hardware & Box', width: 1, height: 2, deduction: 0, area: 2, baseRate: 4000, netRate: 3000, standardPrice: 8000, discountedPrice: 6000, hinges: false, unitType: 'nos' }
          ]
        }
      ]
    },
    {
      id: 'ww-pooja',
      name: 'Pooja',
      subtotalStandard: 84200,
      subtotalDiscounted: 63400,
      groups: [
        {
          id: 'grp-pooja',
          name: 'Pooja Unit',
          subtotalStandard: 84200,
          subtotalDiscounted: 63400,
          items: [
            { id: 'item-21', product: 'Base Unit', finish: 'Laminate', width: 4.5, height: 2.5, deduction: 0, area: 11.25, baseRate: 2380, netRate: 1790, standardPrice: 26775, discountedPrice: 20137.5, hinges: true },
            { id: 'item-22', product: 'Pooja Door', finish: 'Wooden with Fluted Glass', width: 4.5, height: 5.5, deduction: 0, area: 24.75, baseRate: 1700, netRate: 1280, standardPrice: 42075, discountedPrice: 31680, hinges: true },
            { id: 'item-23', product: 'Back Wall / Panel / Arch', finish: 'Laminate', width: 4.5, height: 2.62, deduction: 0, area: 11.8, baseRate: 1300, netRate: 980, standardPrice: 15350, discountedPrice: 11582.5, hinges: false }
          ]
        }
      ]
    },
    {
      id: 'ww-mbr',
      name: 'Master Bedroom',
      subtotalStandard: 512649,
      subtotalDiscounted: 386822.5,
      groups: [
        {
          id: 'grp-mbr-wardrobe',
          name: 'Openable Wardrobe',
          subtotalStandard: 284200,
          subtotalDiscounted: 221150,
          items: [
            { id: 'item-24', product: 'Openable Wardrobe', finish: 'Laminate with Polymer (+100)', width: 8.5, height: 7, deduction: 0, area: 59.5, baseRate: 2380, netRate: 1890, standardPrice: 141610, discountedPrice: 112455, hinges: true, rateOverride: 1890, remarks: 'Polymer net override +100' },
            { id: 'item-25', product: 'Loft Unit', finish: 'Laminate', width: 8.5, height: 2.5, deduction: 0, area: 21.25, baseRate: 1600, netRate: 1200, standardPrice: 34000, discountedPrice: 25500, hinges: false },
            { id: 'item-26', product: 'Wardrobe/Quadro Drawers', finish: 'Quadro Soft-Close', width: 1, height: 4, deduction: 0, area: 4, baseRate: 5000, netRate: 3750, standardPrice: 20000, discountedPrice: 15000, hinges: false, unitType: 'nos' },
            { id: 'item-27', product: 'Tall Unit', finish: 'Tinted Glass', width: 3.5, height: 7, deduction: 0, area: 24.5, baseRate: 1300, netRate: 980, standardPrice: 31850, discountedPrice: 24010, hinges: true },
            { id: 'item-28', product: 'Slim Profile Shutters', finish: 'Tinted Glass', width: 8.5, height: 5.12, deduction: 0, area: 43.5, baseRate: 1300, netRate: 980, standardPrice: 56740, discountedPrice: 44185, hinges: true }
          ]
        },
        {
          id: 'grp-mbr-headboard',
          name: 'Head Board Design',
          subtotalStandard: 134849,
          subtotalDiscounted: 101272.5,
          items: [
            { id: 'item-29', product: 'Bed Back Wall', finish: 'PU Paint Finish', width: 11, height: 5.5, deduction: 0, area: 60.5, baseRate: 1733.33, netRate: 1300, standardPrice: 104866.46, discountedPrice: 78650, hinges: false },
            { id: 'item-30', product: 'Bedside Table', finish: 'Laminate with Polymer', width: 1, height: 2, deduction: 0, area: 2, baseRate: 2667, netRate: 2000, standardPrice: 5334, discountedPrice: 4000, hinges: false, unitType: 'nos' },
            { id: 'item-31', product: 'Back Wall', finish: 'HDHMR Louvers with Luster paint', width: 3, height: 5.5, deduction: 0, area: 16.5, baseRate: 1400, netRate: 1050, standardPrice: 23100, discountedPrice: 17325, hinges: false },
            { id: 'item-32', product: 'Panel Beading', finish: 'Readymade Beadings', width: 4.42, height: 1, deduction: 0, area: 4.42, baseRate: 350, netRate: 260, standardPrice: 1548.54, discountedPrice: 1297.5, hinges: false, unitType: 'rft' }
          ]
        },
        {
          id: 'grp-mbr-dresser',
          name: 'Dresser',
          subtotalStandard: 93600,
          subtotalDiscounted: 64400,
          items: [
            { id: 'item-33', product: 'Dresser Base Unit', finish: 'Laminate', width: 3.5, height: 2.5, deduction: 0, area: 8.75, baseRate: 3440, netRate: 2580, standardPrice: 30100, discountedPrice: 22575, hinges: true },
            { id: 'item-34', product: 'Mirror With Storage', finish: 'Mirror with Concealed Box', width: 3.5, height: 5, deduction: 0, area: 17.5, baseRate: 2000, netRate: 1500, standardPrice: 35000, discountedPrice: 26250, hinges: true },
            { id: 'item-35', product: 'Back Wall / Panel / Arch', finish: 'Laminate', width: 3.5, height: 6.27, deduction: 0, area: 21.95, baseRate: 1300, netRate: 980, standardPrice: 28500, discountedPrice: 15575, hinges: false }
          ]
        }
      ]
    },
    {
      id: 'ww-cbr',
      name: 'Children Bedroom',
      subtotalStandard: 326200,
      subtotalDiscounted: 247100,
      groups: [
        {
          id: 'grp-cbr-wardrobe',
          name: 'Sliding Wardrobe',
          subtotalStandard: 238200,
          subtotalDiscounted: 180700,
          items: [
            { id: 'item-36', product: 'Sliding Wardrobe', finish: 'Laminate', width: 8, height: 7, deduction: 0, area: 56, baseRate: 2380, netRate: 1790, standardPrice: 133280, discountedPrice: 100240, hinges: false },
            { id: 'item-37', product: 'Sliding Mechanism', finish: 'Hettich TopLine / SlideLine', width: 1, height: 1, deduction: 0, area: 1, baseRate: 13133.33, netRate: 9850, standardPrice: 13133.33, discountedPrice: 9850, hinges: false, unitType: 'set' },
            { id: 'item-38', product: 'Loft Unit', finish: 'Laminate', width: 8, height: 2.5, deduction: 0, area: 20, baseRate: 1600, netRate: 1200, standardPrice: 32000, discountedPrice: 24000, hinges: false },
            { id: 'item-39', product: 'Wardrobe/Quadro Drawers', finish: 'Quadro Soft-Close', width: 1, height: 4, deduction: 0, area: 4, baseRate: 5000, netRate: 3750, standardPrice: 20000, discountedPrice: 15000, hinges: false, unitType: 'nos' },
            { id: 'item-40', product: 'Openable Wardrobe', finish: 'Laminate', width: 2, height: 8.35, deduction: 0, area: 16.7, baseRate: 2380, netRate: 1790, standardPrice: 39786.67, discountedPrice: 31610, hinges: true }
          ]
        },
        {
          id: 'grp-cbr-study',
          name: 'Study',
          subtotalStandard: 88000,
          subtotalDiscounted: 66400,
          items: [
            { id: 'item-41', product: 'Study Ledge', finish: 'Laminate', width: 6, height: 2, deduction: 0, area: 12, baseRate: 1300, netRate: 980, standardPrice: 15600, discountedPrice: 11760, hinges: false },
            { id: 'item-42', product: 'Wall Unit', finish: 'Laminate', width: 6, height: 3.5, deduction: 0, area: 21, baseRate: 2380, netRate: 1790, standardPrice: 49980, discountedPrice: 37590, hinges: true },
            { id: 'item-43', product: 'Side Box', finish: 'Laminate', width: 4.5, height: 2.5, deduction: 0, area: 11.21, baseRate: 2000, netRate: 1500, standardPrice: 22420, discountedPrice: 17050, hinges: false }
          ]
        }
      ]
    },
    {
      id: 'ww-gbr',
      name: 'Guest Bedroom',
      subtotalStandard: 218500,
      subtotalDiscounted: 165500,
      groups: [
        {
          id: 'grp-gbr-wardrobe',
          name: 'Openable Wardrobe',
          subtotalStandard: 218500,
          subtotalDiscounted: 165500,
          items: [
            { id: 'item-44', product: 'Openable Wardrobe', finish: 'Laminate', width: 6.5, height: 7, deduction: 0, area: 45.5, baseRate: 2380, netRate: 1790, standardPrice: 108290, discountedPrice: 81445, hinges: true },
            { id: 'item-45', product: 'Loft Unit', finish: 'Laminate', width: 6.5, height: 2.5, deduction: 0, area: 16.25, baseRate: 1600, netRate: 1200, standardPrice: 26000, discountedPrice: 19500, hinges: false },
            { id: 'item-46', product: 'Wardrobe/Quadro Drawers', finish: 'Quadro Soft-Close', width: 1, height: 2, deduction: 0, area: 2, baseRate: 5000, netRate: 3750, standardPrice: 10000, discountedPrice: 7500, hinges: false, unitType: 'nos' },
            { id: 'item-47', product: 'Bed Back Wall', finish: 'Laminate', width: 8.5, height: 4.5, deduction: 0, area: 38.25, baseRate: 1300, netRate: 980, standardPrice: 49725, discountedPrice: 37485, hinges: false },
            { id: 'item-48', product: 'Bedside Table', finish: 'Laminate with Polymer', width: 1, height: 2, deduction: 0, area: 2, baseRate: 2667, netRate: 2000, standardPrice: 5334, discountedPrice: 4000, hinges: false, unitType: 'nos' },
            { id: 'item-49', product: 'Toilet-door-above unit', finish: 'Laminate', width: 3.5, height: 3.42, deduction: 0, area: 11.97, baseRate: 1600, netRate: 1200, standardPrice: 19151, discountedPrice: 15570, hinges: false }
          ]
        }
      ]
    },
    {
      id: 'ww-vanity',
      name: 'Vanity & Shoe Rack',
      subtotalStandard: 77000,
      subtotalDiscounted: 56400,
      groups: [
        {
          id: 'grp-vanity',
          name: 'Vanity',
          subtotalStandard: 44000,
          subtotalDiscounted: 32200,
          items: [
            { id: 'item-50', product: 'Base Unit', finish: 'Laminate', width: 3.5, height: 2.5, deduction: 0, area: 8.75, baseRate: 2380, netRate: 1790, standardPrice: 20825, discountedPrice: 15662.5, hinges: true },
            { id: 'item-51', product: 'Mirror With Storage', finish: 'Mirror with Concealed Box', width: 3.5, height: 3.31, deduction: 0, area: 11.59, baseRate: 2000, netRate: 1500, standardPrice: 23175, discountedPrice: 16537.5, hinges: true }
          ]
        },
        {
          id: 'grp-shoerack',
          name: 'Shoe Rack',
          subtotalStandard: 33000,
          subtotalDiscounted: 24200,
          items: [
            { id: 'item-52', product: 'Base Unit', finish: 'Laminate', width: 3.5, height: 3, deduction: 0, area: 10.5, baseRate: 2380, netRate: 1790, standardPrice: 24990, discountedPrice: 18795, hinges: true },
            { id: 'item-53', product: 'Mirror With Panel', finish: 'Mirror on Marine Plywood', width: 3.5, height: 1.76, deduction: 0, area: 6.16, baseRate: 1300, netRate: 980, standardPrice: 8010, discountedPrice: 5405, hinges: false }
          ]
        }
      ]
    }
  ];

  const defaultModularDiscount = 25;
  const normalizedWoodworkRooms: WoodworkRoom[] = woodworkRooms.map(room => {
    const groups = room.groups.map(group => {
      const items = group.items.map(item => {
        const standardPrice = item.area * item.baseRate;
        const netRate = Math.round(item.baseRate * (1 - defaultModularDiscount / 100) * 100) / 100;
        const discountedPrice = Math.round(standardPrice * (1 - defaultModularDiscount / 100) * 100) / 100;
        return {
          ...item,
          netRate,
          rateOverride: undefined,
          standardPrice,
          discountedPrice,
        };
      });
      const subStd = items.reduce((sum, i) => sum + i.standardPrice, 0);
      const subDisc = items.reduce((sum, i) => sum + i.discountedPrice, 0);
      return {
        ...group,
        discountPercent: defaultModularDiscount,
        items,
        subtotalStandard: subStd,
        subtotalDiscounted: subDisc,
      };
    });
    const rmStd = groups.reduce((sum, g) => sum + g.subtotalStandard, 0);
    const rmDisc = groups.reduce((sum, g) => sum + g.subtotalDiscounted, 0);
    return {
      ...room,
      groups,
      subtotalStandard: rmStd,
      subtotalDiscounted: rmDisc,
    };
  });

  const subtotalStandard = normalizedWoodworkRooms.reduce((sum, r) => sum + r.subtotalStandard, 0);
  const subtotalDiscounted = normalizedWoodworkRooms.reduce((sum, r) => sum + r.subtotalDiscounted, 0);

  const extras: WoodworkExtras = {
    designCharges: 30000,
    counterTopGranite: 'Client scope',
    hettichHingesRate: 120,
    hettichHingesTotal: 39090, // 325.75 sft * 120
    hettichHingesLocked: true,
    packing: 9000,
    transport: 22000,
    cleaning: 6000,
    accessoriesTotal: 0,
    ephHandlesQty: 6,
    ephHandlesRate: 4000, // 24000
    stiffenersQty: 18,
    stiffenersRate: 1800, // 32400
    lowerElectrical: 0,
    profileLightsRft: 68,
    profileLightsRate: 550, // 37400
    indirectProfileLightsRft: 0,
    indirectProfileLightsRate: 550,
  };

  const extrasTotal = 30000 + 39090 + 9000 + 22000 + 6000 + 24000 + 32400 + 37400; // 199890

  const totalStandard = subtotalStandard + extrasTotal;
  const totalDiscounted = subtotalDiscounted + extrasTotal;

  const gstStandard = totalStandard * 0.18;
  const gstDiscounted = totalDiscounted * 0.18;

  const grandTotalStandard = Math.round(totalStandard + gstStandard);
  const grandTotalDiscounted = Math.round(totalDiscounted + gstDiscounted);
  const savingsTotal = grandTotalStandard - grandTotalDiscounted;

  const woodworkScope: WoodworkScope = {
    rooms: normalizedWoodworkRooms,
    extras,
    discountPercent: 0,
    gstPercent: 18,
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

  // 4. Payment Schedule balanced cleanly to combined project grand total
  const demoCombinedGrand = grandTotalDiscounted + fcSubtotal + accessoryScope.total;
  const msToken = 50000;
  const ms2d = Math.round(demoCombinedGrand * 0.10);
  const msDispatch = Math.round(demoCombinedGrand * 0.25);
  const msPreShutters = Math.round(demoCombinedGrand * 0.10);
  const msHandover = 50000;
  const msProduction = Math.max(0, demoCombinedGrand - (msToken + ms2d + msDispatch + msPreShutters + msHandover));
  const paymentSchedule: PaymentMilestone[] = [
    { id: 'ms-1', label: 'Token Booking Advance', amount: msToken, isToken: true, notes: 'Payable upon confirmation & site survey' },
    { id: 'ms-2', label: 'Design Approval & 2D Drawings Sign-off (10%)', percentage: 10, amount: ms2d, notes: 'Payable upon 2D layout & floor plan approval' },
    { id: 'ms-3', label: 'Production Sign-off & Factory Order (50% less token)', percentage: 40, amount: msProduction, notes: 'Payable before dispatch to manufacturing' },
    { id: 'ms-4', label: 'Material Dispatch & Site Delivery (25%)', percentage: 25, amount: msDispatch, notes: 'Payable on arrival of modular carcasses at site' },
    { id: 'ms-5', label: 'Pre-Shutters & Hardware Installation (10%)', percentage: 10, amount: msPreShutters, notes: 'Payable on completion of internal boxes assembly' },
    { id: 'ms-6', label: 'Handover & Final Snagging Completion', amount: msHandover, notes: 'Payable upon final inspection & keys handover' },
  ];

  const demoRoomNames = [
    'Hall / Living Room',
    'Kitchen',
    'Dining',
    'Pooja',
    'Master Bedroom',
    'Children Bedroom',
    'Guest Bedroom',
    'Vanity & Shoe Rack',
  ];

  return {
    id: 'demo-la-italiya-01',
    name: 'RK Traders — Luxury 3BHK Residence',
    tier: 'Premium',
    status: 'Approved',
    createdAt: new Date().toISOString(),
    quotationNumber: 'LA/QTA/2026/01-R1',
    propertyType: '3 BHK Luxury Apartment',
    carpetArea: 1850,
    client: {
      name: 'RK Traders (Mr. Rajesh Kumar)',
      phone: '+91 98490 12345',
      email: 'rajesh.rk@example.com',
      address: 'Flat 402, Rajapushpa Atria, Kokapet, Financial District',
      city: 'Hyderabad',
      designerName: 'LA ITALIYA Design Studio',
    },
    activeScope: 'SUMMARY',
    scopes: {
      falseCeiling: true,
      manualWorks: true,
      woodwork: true,
      accessories: true,
      appliances: false,
      others: false,
    },
    falseCeilingScope,
    manualWorksScope: createEmptyWoodworkScope(demoRoomNames, 'Premium', 'mw-rm'),
    woodworkScope,
    accessoryScope,
    appliancesScope: createEmptyAppliancesScope(),
    othersScope: createEmptyOthersScope(),
    paymentSchedule,
    validUntil: '2026-12-31',
    versionSuffix: '-R1',
    rooms: [
      { id: 'room-hall', name: 'Hall / Living Room', selectedItems: [] },
      { id: 'room-kit', name: 'Kitchen', selectedItems: [] },
      { id: 'room-din', name: 'Dining', selectedItems: [] },
      { id: 'room-pooja', name: 'Pooja', selectedItems: [] },
      { id: 'room-mbr', name: 'Master Bedroom', selectedItems: [] },
      { id: 'room-cbr', name: 'Children Bedroom', selectedItems: [] },
      { id: 'room-gbr', name: 'Guest Bedroom', selectedItems: [] },
      { id: 'room-vanity', name: 'Vanity & Shoe Rack', selectedItems: [] }
    ]
  };
}

export function createEmptyFalseCeilingScope(roomNames: string[] = [], tier: ProjectTier = 'Standard'): FalseCeilingScope {
  const tierRates = CEILING_TIER_RATES[tier] || CEILING_TIER_RATES['Standard'];
  const rooms: FalseCeilingRoom[] = roomNames.map((rn, idx) => ({
    id: `fc-init-${idx}`,
    roomName: rn,
    length: 0,
    width: 0,
    grossArea: 0,
    wastagePercent: FALSE_CEILING_RATES.wastagePercent,
    billableSft: 0,
    rftLength: 0,
    rftWidth: 0,
    rft: 0,
    totalRft: 0,
    manualAdjustmentSft: 0,
    rate: tierRates.gypsumRate,
    total: 0,
  }));

  return {
    quality: tier,
    rooms,
    ratePerSft: tierRates.gypsumRate,
    discountPercent: 0,
    electricianCharges: 0,
    profileLightPoints: 0,
    profileLightRate: FALSE_CEILING_RATES.profileLightRate,
    electricalMaterialRate: tierRates.electricalMaterialRate,
    paintingRate: tierRates.paintingRate,
    woodenCeilingSft: 0,
    woodenCeilingRate: FALSE_CEILING_RATES.woodenCeilingRate,
    wallpaperSft: 0,
    wallpaperRate: tierRates.wallpaperRate,
    floorProtection: 0,
    transportation: 0,
    gstPercent: 0,
    totalBillableSft: 0,
    totalBillableRft: 0,
    roomsTotalStandard: 0,
    roomsTotalDiscounted: 0,
    roomsTotal: 0,
    profileLightTotal: 0,
    electricalMaterialTotal: 0,
    ceilingPaintingTotal: 0,
    woodenCeilingTotal: 0,
    wallpaperTotal: 0,
    subtotalStandard: 0,
    subtotal: 0,
    gstAmountStandard: 0,
    gstAmount: 0,
    grandTotalStandard: 0,
    grandTotal: 0,
    version: 'v1',
  };
}

export function createEmptyCatalogScope(catalog: AccessoryItem[]): AccessoryScope {
  return {
    items: catalog.map(item => ({ ...item, quantity: 0, total: 0 })),
    discountPercent: 0,
    subtotalStandard: 0,
    total: 0,
  };
}

export function createEmptyAccessoryScope(): AccessoryScope {
  return createEmptyCatalogScope(ACCESSORY_CATALOG);
}

export function createEmptyAppliancesScope(): AccessoryScope {
  return createEmptyCatalogScope(APPLIANCE_CATALOG);
}

export function createEmptyOthersScope(): AccessoryScope {
  return createEmptyCatalogScope(OTHERS_CATALOG);
}

export function createEmptyWoodworkScope(
  roomNames: string[],
  tier: ProjectTier = 'Standard',
  idPrefix = 'ww-rm'
): WoodworkScope {
  return {
    rooms: roomNames.map((name, idx) => ({
      id: `${idPrefix}-${idx}`,
      name,
      subtotalStandard: 0,
      subtotalDiscounted: 0,
      groups: [],
    })),
    extras: createEmptyWoodworkExtras(tier),
    discountPercent: 0,
    gstPercent: 18,
    subtotalStandard: 0,
    subtotalDiscounted: 0,
    extrasTotal: 0,
    totalStandard: 0,
    totalDiscounted: 0,
    gstStandard: 0,
    gstDiscounted: 0,
    grandTotalStandard: 0,
    grandTotalDiscounted: 0,
    savingsTotal: 0,
  };
}

export function createEmptyWoodworkExtras(tier: ProjectTier = 'Standard'): WoodworkExtras {
  const profileLightRate = DECOR_FINISH_TIERS.profileLights[tier] || DECOR_FINISH_TIERS.profileLights['Standard'];
  return {
    designCharges: 0,
    counterTopGranite: 'Client scope',
    hettichHingesRate: 120,
    hettichHingesTotal: 0,
    saliceHingesRate: 160,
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
    profileLightsRate: profileLightRate,
    indirectProfileLightsRft: 0,
    indirectProfileLightsRate: profileLightRate,
  };
}
