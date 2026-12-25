export interface Category {
  id: string;
  name: string;
  description: string;
  icon: string;
  image: string;
  gradient: string;
}

export interface DimensionLabels {
  length?: string;
  width?: string;
}

export interface PresetSize {
  label: string;
  multiplier: number;
}

export interface Product {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  images: string[];
  unitType: 'per_sqft' | 'per_rft' | 'per_unit';
  requiresDimensions: boolean;
  dimensionType: 'length_width' | 'length_height' | 'running_feet' | 'none';
  defaultDimensions: { length: number; width: number };
  dimensionLabels: DimensionLabels;
  tags: string[];
  presetSizes?: PresetSize[];
}

export interface QualityTier {
  id: string;
  productId: string;
  tierName: 'Economy' | 'Standard' | 'Premium' | 'Luxury';
  ratePerUnit: number;
  materialSpec: string;
}

export interface Addon {
  id: string;
  name: string;
  description: string;
  priceType: 'flat';
  price: number;
  applicableCategories: string[];
}

export interface PromoCode {
  code: string;
  description: string;
  discountType: 'percent' | 'flat';
  discountValue: number;
  minOrderValue: number;
  active: boolean;
}

export interface Settings {
  companyName: string;
  companyTagline: string;
  companyAddress: string;
  companyPhone: string;
  companyEmail: string;
  companyWebsite: string;
  companyGST: string;
  bankName?: string;
  accountNumber?: string;
  ifscCode?: string;
  branch?: string;
  currencySymbol: string;
  currencyCode: string;
  gstPercent: number;
  wastagePercent?: number;
  roundingStep?: number;
  installationCharge: number;
  transportCharge: number;
  termsAndConditions: string[];
  defaultPaymentSchedule?: PaymentMilestone[];
  customQualityTiers?: string[];
  customFinishRates?: QualityFinishRate[];
  quotationValidityDays: number;
  watermarkText: string;
  companyLogo?: string;
}

export interface QualityFinishRate {
  quality: string;
  finish: string;
  rate: number;
}

export interface Dimensions {
  length: number;
  width: number;
  presetIndex?: number;
  presetLabel?: string;
  multiplier?: number;
}

export interface CartItem {
  id: string;
  product: Product;
  tier: QualityTier;
  dimensions: Dimensions;
  quantity: number;
  selectedAddons: Addon[];
  roomLabel: string;
}

export interface CustomerDetails {
  name: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  projectName: string;
}

export interface PromoResult {
  valid: boolean;
  message: string;
  discountAmount: number;
  promoCode: PromoCode | null;
}

export interface LineItemResult {
  qty: number;
  unitRate: number;
  addonTotal: number;
  lineTotal: number;
}

export interface QuotationTotals {
  subtotal: number;
  discountAmount: number;
  taxableAmount: number;
  gstPercent: number;
  taxAmount: number;
  installationCharge: number;
  transportCharge: number;
  grandTotal: number;
  lineItems: (CartItem & LineItemResult)[];
}

export interface CartState {
  items: CartItem[];
  customer: CustomerDetails;
  promoCode: string;
  promoResult: PromoResult | null;
  manualDiscountPercent: number;
  installationCharge: number;
  transportCharge: number;
  quotationNumber: string | null;
  quotationDate: string | null;
}

// ── Project management models ─────────────────────────────────────────────────

export interface ClientInfo {
  name: string;
  phone: string;
  email: string;
  address: string;
  city?: string;
  designerName?: string;
}

export interface RoomItem {
  productId: string;
  tier: 'Economy' | 'Standard' | 'Premium' | 'Luxury';
  dimensions: { length: number; width: number };
  quantity: number;
  selectedAddonIds: string[];
  customPrice?: number;
  autoAdded?: boolean;
  customName?: string;
  customUnitType?: 'per_sqft' | 'per_rft' | 'per_unit';
  customSpec?: string;
}

export interface Room {
  id: string;
  name: string;
  selectedItems: RoomItem[];
  // Room dimensions for auto false ceiling / LED rope calculation
  dimensions?: { length: number; width: number };
  ledRopeLength?: number;
}

export type ProjectStatus = 'Draft' | 'Sent' | 'Approved';
export type QuotationPdfTheme =
  | 'ECONOMY'
  | 'STANDARD'
  | 'PREMIUM'
  | 'LUXURY'
  | 'LEFT'
  | 'CENTER'
  | 'RIGHT'
  | 'EXECUTIVE'
  | 'SAGE';
export type ProjectTier = string;
export type BuilderScopeTab =
  | 'FALSE_CEILING'
  | 'MANUAL_WORKS'
  | 'MODULAR'
  | 'ACCESSORIES'
  | 'APPLIANCES'
  | 'OTHERS'
  | 'SUMMARY';

export interface Project {
  id: string;
  name: string;
  tier: ProjectTier;
  rooms: Room[];
  client?: ClientInfo;
  status: ProjectStatus;
  createdAt: string;
  quotationNumber?: string;
  propertyType?: string;
  carpetArea?: number;

  // LA ITALIYA Multi-Scope System
  activeScope?: BuilderScopeTab;
  scopes?: {
    falseCeiling: boolean;
    manualWorks?: boolean;
    woodwork: boolean;
    accessories: boolean;
    appliances?: boolean;
    others?: boolean;
  };
  falseCeilingScope?: FalseCeilingScope;
  manualWorksScope?: WoodworkScope;
  woodworkScope?: WoodworkScope;
  accessoryScope?: AccessoryScope;
  appliancesScope?: AccessoryScope;
  othersScope?: AccessoryScope;
  paymentSchedule?: PaymentMilestone[];
  validUntil?: string;
  versionSuffix?: string;
  pdfTheme?: QuotationPdfTheme;
}

// ── LA ITALIYA 3-Scope Quotation Models ───────────────────────────────────────

export type HingeBrand = 'Hettich' | 'Salice';

export interface WoodworkLineItem {
  id: string;
  product: string;
  quality?: ProjectTier;
  finish: string;
  width: number;
  height: number;
  deduction: number;
  area: number;
  baseRate: number;
  netRate: number;
  standardPrice: number;
  discountedPrice: number;
  hinges: boolean;
  hingeBrand?: HingeBrand;
  rateOverride?: number;
  remarks?: string;
  description?: string;
  unitType?: 'sft' | 'rft' | 'nos' | 'set';
}

export interface WoodworkUnitGroup {
  id: string;
  name: string;
  items: WoodworkLineItem[];
  discountPercent?: number;
  subtotalStandard: number;
  subtotalDiscounted: number;
}

export interface WoodworkRoom {
  id: string;
  name: string;
  groups: WoodworkUnitGroup[];
  subtotalStandard: number;
  subtotalDiscounted: number;
}

export type AddonLineKind =
  | 'ww_design'
  | 'ww_hinges'
  | 'ww_packing'
  | 'ww_transport'
  | 'ww_cleaning'
  | 'ww_accessories'
  | 'ww_handles'
  | 'ww_stiffeners'
  | 'ww_profile_lights'
  | 'ww_indirect_profile_lights'
  | 'ww_lower_electrical'
  | 'fc_electrician'
  | 'fc_profile_lights'
  | 'fc_light_points'
  | 'fc_electrical_material'
  | 'fc_painting'
  | 'fc_wooden_ceiling'
  | 'fc_wallpaper'
  | 'fc_walls_painting'
  | 'fc_floor_protection'
  | 'fc_transportation'
  | 'fc_ac_copper_wiring'
  | 'fc_fire_sprinklers'
  | 'fc_smoke_alarms'
  | 'custom';

export interface AddonLineItem {
  id: string;
  label: string;
  qty: number;
  qtyOverridden?: boolean;
  length: number;
  width?: number;
  rft: number;
  /** Default/fixed amount when no Qty/Length/Width/RFT is entered, or per-unit/per-ft/per-rft rate */
  rate: number;
  total: number;
  thickness?: string;
  note?: string;
  requireMeasure?: boolean;
  kind?: AddonLineKind;
}

export interface WoodworkExtras {
  designCharges: number;
  counterTopGranite: string;
  hettichHingesRate: number;
  hettichHingesTotal: number;
  hettichHingesLocked?: boolean;
  hettichHingesArea?: number;
  saliceHingesRate?: number;
  saliceHingesArea?: number;
  saliceHingesTotal?: number;
  packing: number;
  transport: number;
  cleaning: number;
  accessoriesTotal: number;
  ephHandlesQty: number;
  ephHandlesRate: number;
  stiffenersQty: number;
  stiffenersRate: number;
  lowerElectrical: number;
  profileLightsRft: number;
  profileLightsRate: number;
  indirectProfileLightsRft?: number;
  indirectProfileLightsRate?: number;
  indirectProfileLightsSeeded?: boolean;
  addonLines?: AddonLineItem[];
}

export interface WoodworkScope {
  rooms: WoodworkRoom[];
  extras: WoodworkExtras;
  discountPercent: number;
  gstPercent: number;
  subtotalStandard: number;
  subtotalDiscounted: number;
  extrasTotal: number;
  totalStandard: number;
  totalDiscounted: number;
  gstStandard: number;
  gstDiscounted: number;
  grandTotalStandard: number;
  grandTotalDiscounted: number;
  savingsTotal: number;
}

export interface FalseCeilingRoom {
  id: string;
  roomName: string;
  length: number;
  width: number;
  grossArea: number;
  wastagePercent: number;
  billableSft: number;
  rftLength?: number;
  rftWidth?: number;
  rft: number;
  totalRft?: number;
  manualAdjustmentSft: number;
  adjustmentReason?: string;
  description?: string;
  rate: number;
  total: number;
}

export interface FalseCeilingScope {
  quality?: ProjectTier;
  rooms: FalseCeilingRoom[];
  ratePerSft: number;
  discountPercent?: number;
  electricianCharges: number;
  profileLightPoints: number;
  profileLightRate: number;
  electricalMaterialRate: number;
  paintingRate: number;
  woodenCeilingSft: number;
  woodenCeilingRate: number;
  wallpaperSft: number;
  wallpaperRate: number;
  floorProtection: number;
  transportation: number;
  gstPercent: number;
  totalBillableSft: number;
  totalBillableRft?: number;
  roomsTotalStandard?: number;
  roomsTotalDiscounted?: number;
  roomsTotal: number;
  profileLightTotal: number;
  electricalMaterialTotal: number;
  ceilingPaintingTotal: number;
  woodenCeilingTotal: number;
  wallpaperTotal: number;
  subtotalStandard?: number;
  subtotal: number;
  gstAmountStandard?: number;
  gstAmount: number;
  grandTotalStandard?: number;
  grandTotal: number;
  version?: 'v1' | 'v2';
  extendedAddonsSeeded?: boolean;
  addonLines?: AddonLineItem[];
}

export interface AccessoryItem {
  id: string;
  name: string;
  brand?: string;
  model?: string;
  description: string;
  rate: number;
  quantity: number;
  image?: string;
  total: number;
}

export interface AccessoryScope {
  items: AccessoryItem[];
  discountPercent?: number;
  subtotalStandard?: number;
  total: number;
}

export interface PaymentMilestone {
  id: string;
  label: string;
  percentage?: number;
  amount: number;
  notes?: string;
  isToken?: boolean;
}
