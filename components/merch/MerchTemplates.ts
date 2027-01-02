export interface MerchTemplatePreset {
  id: string;
  name: string;
  type: 'Vinyl' | 'CD' | 'Cassingle' | 'Tee' | 'Hoodie' | 'Outerwear' | 'Apparel' | 'Hat' | 'Poster' | 'Accessory' | 'Digital Card';
  category: 'Music' | 'Apparel' | 'Accessories' | 'Limited Drops' | 'Bundles';
  baseCost: number;
  retailPrice: number;
  description: string;
  image: string;
  backImage?: string;
  fabricDetails?: string;
  vinylVariantColor?: string;
  isUkExclusivePreset?: boolean;
  isNumberedDefault?: boolean;
  isFlashSaleDefault?: boolean;
  isBundle?: boolean;
  bundleIncludesAlbum?: boolean;
  isVipLocked?: boolean;
  isTourExclusive?: boolean;
}

export const COLORWAY_PRESETS = [
  { name: 'Classic Black', hex: '#111111', textColor: '#ffffff' },
  { name: 'Clear / Pearl', hex: '#e5e7eb', textColor: '#111111' },
  { name: 'Bubblegum Pink', hex: '#ec4899', textColor: '#ffffff' },
  { name: 'Cherry Red', hex: '#dc2626', textColor: '#ffffff' },
  { name: 'Royal Blue', hex: '#2563eb', textColor: '#ffffff' },
  { name: 'Lilac Purple', hex: '#a855f7', textColor: '#ffffff' },
  { name: 'Emerald Green', hex: '#10b981', textColor: '#ffffff' },
  { name: 'Champagne Gold', hex: '#d4b483', textColor: '#111111' },
  { name: 'Smokey Marble', hex: '#8b8589', textColor: '#ffffff' },
  { name: 'Vintage Bone', hex: '#e3dfd7', textColor: '#111111' },
];

export const VINYL_DESIGN_PRESETS = [
  { id: 'standard', label: 'Standard LP', costDelta: 0 },
  { id: 'marble', label: 'Marble Wax', costDelta: 2 },
  { id: 'splatter', label: 'Splatter', costDelta: 3 },
  { id: 'translucent', label: 'Translucent', costDelta: 2 },
  { id: 'picture_disc', label: 'Picture Disc', costDelta: 5 },
  { id: 'zoetrope', label: 'Zoetrope', costDelta: 7 },
  { id: 'signed', label: 'Signed Insert', costDelta: 4 },
  { id: 'seven_inch', label: '7" Single', costDelta: -9 },
];

export const CD_DESIGN_PRESETS = [
  { id: 'jewel', label: 'Jewel Case', costDelta: 0 },
  { id: 'digipak', label: 'Digipak', costDelta: 1 },
  { id: 'signed_card', label: 'Signed Art Card', costDelta: 2 },
  { id: 'holographic', label: 'Holographic Foil', costDelta: 2 },
  { id: 'maxi', label: 'Maxi-Single', costDelta: 1 },
];

export const MERCH_RETAILERS = [
  { id: 'target', name: 'Target', subtitle: 'US exclusive shelves & vinyl displays' },
  { id: 'urban', name: 'Urban Outfitters', subtitle: 'Limited colorways & indie crowd' },
  { id: 'walmart', name: 'Walmart', subtitle: 'Nationwide mass physical distribution' },
  { id: 'indie', name: 'Indie Record Stores', subtitle: 'Local shops & signed releases' },
  { id: 'amazon', name: 'Amazon Music', subtitle: 'Online physical fulfillment worldwide' },
];

// Simple 1-per-type catalog: pick the format, name it whatever you want, and customize its design & color.
export const MERCH_STORE_TEMPLATES: MerchTemplatePreset[] = [
  {
    id: 'vinyl',
    name: 'Vinyl',
    type: 'Vinyl',
    category: 'Music',
    baseCost: 16,
    retailPrice: 38,
    vinylVariantColor: '#111111',
    description: 'Pressing vinyl record with sleeve artwork. Choose your wax color and design style.',
    image: 'https://images.unsplash.com/photo-1603048588665-791ca8aea617?auto=format&fit=crop&q=80&w=800',
  },
  {
    id: 'cd',
    name: 'CD',
    type: 'CD',
    category: 'Music',
    baseCost: 3,
    retailPrice: 12,
    description: 'Compact disc edition with booklet artwork. Choose your case and design style.',
    image: 'https://images.unsplash.com/photo-1614613535308-eb5fbd3d2c17?auto=format&fit=crop&q=80&w=800',
  },
  {
    id: 'cassette',
    name: 'Cassette',
    type: 'Cassingle',
    category: 'Music',
    baseCost: 4,
    retailPrice: 14,
    description: 'Tinted cassette shell edition with printed J-card inlay.',
    image: 'https://images.unsplash.com/photo-1544816153-0973055361b2?auto=format&fit=crop&q=80&w=800',
  },
  {
    id: 'tee',
    name: 'Tee',
    type: 'Tee',
    category: 'Apparel',
    baseCost: 14,
    retailPrice: 45,
    fabricDetails: '100% heavyweight combed cotton tee.',
    description: 'Official graphic t-shirt with custom artwork.',
    image: 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&q=80&w=800',
  },
  {
    id: 'hoodie',
    name: 'Hoodie',
    type: 'Hoodie',
    category: 'Apparel',
    baseCost: 30,
    retailPrice: 85,
    fabricDetails: 'Heavyweight French Terry cotton hoodie.',
    description: 'Boxy pullover hoodie with custom front/back graphic.',
    image: 'https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&q=80&w=800',
  },
  {
    id: 'outerwear',
    name: 'Jacket',
    type: 'Outerwear',
    category: 'Apparel',
    baseCost: 42,
    retailPrice: 140,
    fabricDetails: 'Heavyweight lined zip-up jacket.',
    description: 'Limited era outerwear piece.',
    image: 'https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&q=80&w=800',
  },
  {
    id: 'hat',
    name: 'Hat',
    type: 'Hat',
    category: 'Accessories',
    baseCost: 9,
    retailPrice: 35,
    fabricDetails: 'Washed cotton twill cap.',
    description: 'Low-profile embroidered dad cap.',
    image: 'https://images.unsplash.com/photo-1588850561407-ed78c282e89b?auto=format&fit=crop&q=80&w=800',
  },
  {
    id: 'poster',
    name: 'Poster',
    type: 'Poster',
    category: 'Accessories',
    baseCost: 7,
    retailPrice: 28,
    description: 'Archival 18" x 24" heavyweight print.',
    image: 'https://images.unsplash.com/photo-1583508915901-b5f84c1dcde1?auto=format&fit=crop&q=80&w=800',
  },
  {
    id: 'accessory',
    name: 'Accessory',
    type: 'Accessory',
    category: 'Accessories',
    baseCost: 8,
    retailPrice: 30,
    description: 'Official tour or era accessory (tote, keychain, pin set).',
    image: 'https://images.unsplash.com/photo-1544816153-0973055361b2?auto=format&fit=crop&q=80&w=800',
  },
  {
    id: 'bundle',
    name: 'Box Set / Bundle',
    type: 'Accessory',
    category: 'Bundles',
    baseCost: 36,
    retailPrice: 110,
    isBundle: true,
    bundleIncludesAlbum: true,
    description: 'Deluxe album bundle eligible for chart credit.',
    image: 'https://images.unsplash.com/photo-1544816153-0973055361b2?auto=format&fit=crop&q=80&w=800',
  },
];
