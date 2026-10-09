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
  currencySymbol: string;
  currencyCode: string;
  gstPercent: number;
  defaultDiscountPercent: number;
  installationCharge: number;
  transportCharge: number;
  termsAndConditions: string[];
  quotationValidityDays: number;
  watermarkText: string;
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
}

export interface RoomItem {
  productId: string;
  tier: 'Economy' | 'Standard' | 'Premium' | 'Luxury';
  dimensions: { length: number; width: number };
  quantity: number;
  selectedAddonIds: string[];
  customPrice?: number;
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
export type ProjectTier   = 'Economy' | 'Standard' | 'Premium' | 'Luxury';

export interface Project {
  id: string;
  name: string;
  tier: ProjectTier;
  rooms: Room[];
  client?: ClientInfo;
  status: ProjectStatus;
  createdAt: string;
  quotationNumber?: string;
}
