import React, { useState, useMemo, useRef } from 'react';
import { motion } from 'motion/react';
import { ArtistProfile, MerchItem, ReleaseType, Song } from '../types';
import {
  ShoppingBag,
  ArrowLeft,
  Store,
  Search,
  Lock,
  Upload,
  Plus,
  Truck,
  Copy,
  X,
  Check,
} from 'lucide-react';
import { MerchMockup } from './merch/MerchMockup';
import { CartDrawer, CartLineItem } from './merch/CartDrawer';
import { ProductDetailModal } from './merch/ProductDetailModal';
import { VipVaultModal } from './merch/VipVaultModal';
import {
  MERCH_STORE_TEMPLATES,
  COLORWAY_PRESETS,
  VINYL_DESIGN_PRESETS,
  CD_DESIGN_PRESETS,
  MERCH_RETAILERS,
  MerchTemplatePreset,
} from './merch/MerchTemplates';
import { POP_BASE_AVATAR } from '../constants';

interface MerchStoreAppProps {
  artist: ArtistProfile;
  onUpdateArtist: (updated: ArtistProfile) => void;
  onBack: () => void;
  addNotification?: (title: string, message: string, type: string) => void;
}

const getLeadTimeDays = (type: string, isBundle?: boolean): number => {
  if (type === 'Vinyl') return 42;
  if (isBundle) return 35;
  if (type === 'CD') return 21;
  if (type === 'Cassingle') return 14;
  if (type === 'Hoodie' || type === 'Outerwear') return 10;
  if (type === 'Tee' || type === 'Apparel') return 7;
  return 5;
};

const formatLeadTime = (days: number): string => {
  if (days >= 14) {
    const weeks = Math.round(days / 7);
    return `${weeks} wk${weeks === 1 ? '' : 's'}`;
  }
  return `${days}d`;
};

const fmtCompact = (num: number): string => {
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return num.toLocaleString();
};

export const MerchStoreApp: React.FC<MerchStoreAppProps> = ({
  artist,
  onUpdateArtist,
  onBack,
  addNotification
}) => {
  const [activeTab, setActiveTab] = useState<'Storefront' | 'Retailers' | 'Create'>('Storefront');
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Modals and Drawer State
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [cart, setCart] = useState<CartLineItem[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<MerchItem | null>(null);
  const [isVipModalOpen, setIsVipModalOpen] = useState(false);
  const [isVipUnlocked, setIsVipUnlocked] = useState(false);

  // Per-card quick action modals (no window.prompt / window.confirm)
  const [retailerModalItem, setRetailerModalItem] = useState<MerchItem | null>(null);
  const [selectedRetailerId, setSelectedRetailerId] = useState<string>(MERCH_RETAILERS[0].id);
  const [retailerQty, setRetailerQty] = useState<number>(250);

  const [restockModalItem, setRestockModalItem] = useState<MerchItem | null>(null);
  const [priceModalItem, setPriceModalItem] = useState<MerchItem | null>(null);
  const [priceDraft, setPriceDraft] = useState<string>('0');
  const [removeModalItem, setRemoveModalItem] = useState<MerchItem | null>(null);

  // Simplified Create State (1 template per type + custom design & color)
  const [selectedTemplate, setSelectedTemplate] = useState<MerchTemplatePreset>(MERCH_STORE_TEMPLATES[0]);
  const [selectedDesignId, setSelectedDesignId] = useState<string>('standard');
  const [selectedColor, setSelectedColor] = useState(COLORWAY_PRESETS[0]);
  const [customName, setCustomName] = useState<string>('');
  const [customRetailPrice, setCustomRetailPrice] = useState<number>(MERCH_STORE_TEMPLATES[0].retailPrice);
  const [initialStockOrder, setInitialStockOrder] = useState<number>(500);
  const [linkedProjectId, setLinkedProjectId] = useState<string>('');
  const [targetRegion, setTargetRegion] = useState<'Global' | 'USA' | 'UK'>('Global');
  const [isFlashSale, setIsFlashSale] = useState<boolean>(false);
  const [isNumbered, setIsNumbered] = useState<boolean>(false);
  const [isVipLockedItem, setIsVipLockedItem] = useState<boolean>(false);
  const [designGraphic, setDesignGraphic] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const designInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);

  const uniqueAlbumProjects = useMemo(() => {
    const map = new Map<string, Song[]>();
    (artist.songs || []).forEach(s => {
      if (s.projectTitle) {
        if (!map.has(s.projectTitle)) map.set(s.projectTitle, []);
        map.get(s.projectTitle)?.push(s);
      }
    });
    return Array.from(map.entries()).map(([title, songs]) => ({
      title,
      songs,
      isAlbum: songs.some(s =>
        s.releaseType === ReleaseType.ALBUM ||
        s.releaseType === ReleaseType.EP ||
        s.releaseType === ReleaseType.DELUXE ||
        s.releaseType === ReleaseType.RE_UP ||
        s.releaseType === ReleaseType.MIXTAPE ||
        s.releaseType === ReleaseType.LIVE_ALBUM ||
        s.releaseType === ReleaseType.COMPILATION ||
        s.releaseType === ReleaseType.COLLAB_ALBUM
      )
    }));
  }, [artist.songs]);

  const currentProject = useMemo(() => {
    const albums = (artist.songs || []).filter(s =>
      s.releaseType === ReleaseType.ALBUM ||
      s.releaseType === ReleaseType.EP ||
      s.releaseType === ReleaseType.DELUXE
    );
    if (albums.length > 0) return albums[albums.length - 1];
    return artist.songs && artist.songs.length > 0 ? artist.songs[artist.songs.length - 1] : null;
  }, [artist.songs]);

  const displayItems = useMemo(() => {
    const all = [...(artist.merch || [])];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return all;
    return all.filter(i =>
      (i.name || '').toLowerCase().includes(q) ||
      (i.type || '').toLowerCase().includes(q) ||
      (i.formatVariant || '').toLowerCase().includes(q)
    );
  }, [artist.merch, searchQuery]);

  // Cart operations
  const handleAddToCart = (item: MerchItem, quantity: number, size?: string, variant?: string) => {
    setCart(prev => {
      const existingIdx = prev.findIndex(l => l.item.id === item.id && l.selectedSize === size);
      if (existingIdx > -1) {
        const next = [...prev];
        next[existingIdx].quantity += quantity;
        return next;
      }
      return [...prev, {
        cartId: `${item.id}-${size || 'std'}-${Date.now()}`,
        item,
        quantity,
        selectedSize: size,
        selectedVariant: variant
      }];
    });
    setIsCartOpen(true);
  };

  const handleUpdateQuantity = (cartId: string, delta: number) => {
    setCart(prev => prev.map(l => {
      if (l.cartId === cartId) {
        const newQ = l.quantity + delta;
        return newQ > 0 ? { ...l, quantity: newQ } : null;
      }
      return l;
    }).filter(Boolean) as CartLineItem[]);
  };

  const handleRemoveCartItem = (cartId: string) => {
    setCart(prev => prev.filter(l => l.cartId !== cartId));
  };

  const handleClearCart = () => setCart([]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>, type: 'design' | 'banner') => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result !== 'string') return;
      if (type === 'design') setDesignGraphic(reader.result);
      else onUpdateArtist({ ...artist, storeBanner: reader.result });
    };
    reader.readAsDataURL(file);
  };

  // Compute design cost delta & label for Vinyl/CD
  const activeDesignPresets = selectedTemplate.type === 'Vinyl'
    ? VINYL_DESIGN_PRESETS
    : selectedTemplate.type === 'CD'
    ? CD_DESIGN_PRESETS
    : [];

  const activeDesign = activeDesignPresets.find(d => d.id === selectedDesignId) || activeDesignPresets[0] || null;
  const effectiveUnitCost = Math.max(2, selectedTemplate.baseCost + (activeDesign?.costDelta || 0));
  const selectedLeadDays = getLeadTimeDays(selectedTemplate.type, selectedTemplate.isBundle);
  const selectedProdCost = initialStockOrder * effectiveUnitCost;
  const selectedGrossRev = initialStockOrder * customRetailPrice;
  const selectedMarginPct = customRetailPrice > 0
    ? Math.round(((customRetailPrice - effectiveUnitCost) / customRetailPrice) * 100)
    : 0;

  // Create Product
  const handleCreateProduct = () => {
    if ((artist.stats.money || 0) < selectedProdCost) {
      addNotification?.('Insufficient Capital', `You need $${selectedProdCost.toLocaleString()} to produce this drop.`, 'Error');
      return;
    }

    setIsCreating(true);
    setTimeout(() => {
      const selectedSong = (artist.songs || []).find(s => s.id === linkedProjectId);
      const selectedProjectTitle = (artist.songs || []).find(s => s.projectTitle === linkedProjectId)?.projectTitle;
      const baseLabel = activeDesign ? `${activeDesign.label} ${selectedTemplate.name}` : selectedTemplate.name;

      let defaultName = baseLabel;
      if (selectedSong) defaultName = `${selectedSong.title} - ${selectedTemplate.name}`;
      else if (selectedProjectTitle) defaultName = `${selectedProjectTitle} - ${selectedTemplate.name}`;

      const newItemName = customName.trim() || defaultName;
      const targetCoverArt =
        designGraphic ||
        selectedSong?.originalCoverArt ||
        selectedSong?.coverArt ||
        (selectedProjectTitle ? (artist.songs || []).find(s => s.projectTitle === selectedProjectTitle)?.coverArt : null) ||
        currentProject?.coverArt ||
        selectedTemplate.image;

      const leadDays = getLeadTimeDays(selectedTemplate.type, selectedTemplate.isBundle);

      const newItem: MerchItem = {
        id: `merch-${Date.now()}`,
        name: newItemName,
        type: selectedTemplate.type,
        category: selectedTemplate.category,
        projectId: linkedProjectId || null,
        price: customRetailPrice,
        costPerUnit: effectiveUnitCost,
        color: selectedColor.hex,
        status: 'Active',
        stock: initialStockOrder,
        totalStockPurchased: initialStockOrder,
        unitsSold: 0,
        totalRevenue: 0,
        productImage: targetCoverArt,
        backProductImage: selectedTemplate.backImage || null,
        releaseDate: { day: artist.currentDay, month: artist.currentMonth, year: artist.currentYear },
        targetRegion,
        formatVariant: activeDesign ? activeDesign.label : selectedTemplate.name,
        editionNumbering: isNumbered,
        totalNumberedCap: isNumbered ? initialStockOrder : undefined,
        flashSaleHoursLeft: isFlashSale ? 48 : undefined,
        description: selectedTemplate.description,
        fabricDetails: selectedTemplate.fabricDetails,
        vinylVariantColor: selectedTemplate.type === 'Vinyl' || selectedTemplate.type === 'CD' ? selectedColor.hex : undefined,
        isBundle: selectedTemplate.isBundle,
        bundleIncludesAlbum: selectedTemplate.bundleIncludesAlbum,
        isVipLocked: isVipLockedItem,
        leadTimeDays: leadDays,
        manufacturingDaysLeft: leadDays,
        pendingUnits: 0,
        pendingUsaUnits: 0,
        pendingUkUnits: 0,
        shippedUnits: 0,
        retailerAllocations: {},
      };

      const updatedMerch = [newItem, ...(artist.merch || [])];

      const pbLikes = Math.floor((artist.stats?.followers || 50000) / 40 + 10000);
      const merchProjectName = selectedSong ? selectedSong.title : (selectedProjectTitle || currentProject?.title || newItem.name);

      const merchDataUrl = `merch-data:${encodeURIComponent(JSON.stringify({
        name: newItem.name,
        type: newItem.type,
        productImage: newItem.productImage || artist.profilePic,
        color: newItem.color || newItem.vinylVariantColor,
        vinylVariantColor: newItem.vinylVariantColor || (newItem.type === 'Vinyl' ? '#111111' : undefined),
        formatVariant: newItem.formatVariant || newItem.type,
        artistName: artist.name,
        projectName: merchProjectName
      }))}`;

      const merchDropTweet = {
        id: `popbase-newdrop-${newItem.id}-${Date.now()}`,
        authorHandle: 'PopBase',
        authorName: 'Pop Base',
        authorAvatar: POP_BASE_AVATAR,
        content: `JUST IN: ${artist.name} has launched pre-orders for the new ${newItem.type} edition “${newItem.name}” — ships in ${formatLeadTime(leadDays)}.\n\nmerch.${artist.name.toLowerCase().replace(/\s+/g, '')}.com`,
        timestamp: 'Just now',
        likes: pbLikes,
        retweets: Math.floor(pbLikes / 6),
        replies: Math.floor(pbLikes / 20),
        views: pbLikes * 22,
        isVerified: true,
        media: [artist.profilePic || '', merchDataUrl].filter(Boolean)
      };

      onUpdateArtist({
        ...artist,
        merch: updatedMerch,
        tweets: [merchDropTweet, ...(artist.tweets || [])],
        stats: {
          ...artist.stats,
          money: (artist.stats.money || 0) - selectedProdCost
        }
      });

      setCustomName('');
      setDesignGraphic(null);
      setIsCreating(false);
      setActiveTab('Storefront');

      addNotification?.(
        'Product Added',
        `"${newItem.name}" is live with ${initialStockOrder.toLocaleString()} units. Lead time: ${formatLeadTime(leadDays)}.`,
        'Success'
      );
    }, 450);
  };

  // Duplicate existing product right into the storefront
  const handleDuplicate = (item: MerchItem) => {
    const copy: MerchItem = {
      ...item,
      id: `merch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: `${item.name} (Copy)`,
      unitsSold: 0,
      shippedUnits: 0,
      pendingUnits: 0,
      totalRevenue: 0,
      releaseDate: { day: artist.currentDay, month: artist.currentMonth, year: artist.currentYear },
      retailerAllocations: {},
    };
    onUpdateArtist({
      ...artist,
      merch: [copy, ...(artist.merch || [])],
    });
    addNotification?.('Duplicated', `Created a copy of "${item.name}".`, 'Success');
  };

  // Restock handler
  const handleRestock = (itemId: string, qty: number) => {
    const item = (artist.merch || []).find(m => m.id === itemId);
    if (!item) return;

    const cost = qty * item.costPerUnit;
    if ((artist.stats.money || 0) < cost) {
      addNotification?.('Insufficient Funds', `Restocking ${qty.toLocaleString()} units costs $${cost.toLocaleString()}.`, 'Error');
      return;
    }

    const leadDays = item.leadTimeDays || getLeadTimeDays(item.type, item.isBundle);
    const updatedMerch = (artist.merch || []).map(m =>
      m.id === itemId
        ? {
            ...m,
            stock: m.stock + qty,
            totalStockPurchased: m.totalStockPurchased + qty,
            leadTimeDays: leadDays,
            manufacturingDaysLeft: Math.max(m.manufacturingDaysLeft || 0, leadDays),
          }
        : m
    );

    onUpdateArtist({
      ...artist,
      merch: updatedMerch,
      stats: { ...artist.stats, money: (artist.stats.money || 0) - cost }
    });
    setRestockModalItem(null);
    addNotification?.('Restocked', `+${qty.toLocaleString()} units queued for "${item.name}".`, 'Success');
  };

  // Update Price
  const handleSavePrice = () => {
    if (!priceModalItem) return;
    const nextPrice = Math.max(1, Number(priceDraft) || priceModalItem.price);
    const updatedMerch = (artist.merch || []).map(m =>
      m.id === priceModalItem.id ? { ...m, price: nextPrice } : m
    );
    onUpdateArtist({ ...artist, merch: updatedMerch });
    setPriceModalItem(null);
    addNotification?.('Price Updated', `"${priceModalItem.name}" is now $${nextPrice.toFixed(2)} USD.`, 'Success');
  };

  // Remove Product
  const handleConfirmRemove = () => {
    if (!removeModalItem) return;
    const updatedMerch = (artist.merch || []).filter(m => m.id !== removeModalItem.id);
    setCart(prev => prev.filter(c => c.item.id !== removeModalItem.id));
    onUpdateArtist({ ...artist, merch: updatedMerch });
    addNotification?.('Removed', `Removed "${removeModalItem.name}" from store.`, 'Success');
    setRemoveModalItem(null);
  };

  // Send units to a retailer partner
  const handleConfirmSendToRetailer = () => {
    if (!retailerModalItem) return;
    const partner = MERCH_RETAILERS.find(r => r.id === selectedRetailerId);
    if (!partner) return;
    const qty = Math.max(1, Math.min(retailerQty, retailerModalItem.stock || 0));
    if (qty <= 0 || retailerModalItem.stock <= 0) {
      addNotification?.('Out of Stock', 'Restock this item before sending units to retailers.', 'Error');
      return;
    }

    const updatedMerch = (artist.merch || []).map(m => {
      if (m.id !== retailerModalItem.id) return m;
      const prevAlloc = m.retailerAllocations || {};
      return {
        ...m,
        stock: Math.max(0, m.stock - qty),
        retailerAllocations: {
          ...prevAlloc,
          [partner.id]: (prevAlloc[partner.id] || 0) + qty,
        },
      };
    });

    onUpdateArtist({ ...artist, merch: updatedMerch });
    setRetailerModalItem(null);
    addNotification?.('Sent to Retailers', `Shipped ${qty.toLocaleString()} units of "${retailerModalItem.name}" to ${partner.name}.`, 'Success');
  };

  const productCount = (artist.merch || []).length;
  const artistNameLen = (artist.name || '').length;

  return (
    <div className="h-full w-full bg-white text-black flex flex-col overflow-hidden font-sans select-none">
      <div className="flex-1 w-full max-w-[430px] mx-auto bg-white flex flex-col overflow-hidden border-x border-neutral-200 relative">

        {/* TOP HEADER (matching Olivia Rodrigo screenshot) */}
        <header className="px-3.5 py-3 bg-white z-40 flex items-center justify-between gap-2 shrink-0 border-b border-neutral-200">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <button
              onClick={activeTab === 'Create' ? () => setActiveTab('Storefront') : onBack}
              aria-label="Back"
              className="w-8 h-8 rounded-full flex items-center justify-center text-neutral-800 hover:bg-neutral-100 transition-colors shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0 flex-1">
              <h1
                className={`font-black uppercase tracking-tight text-black leading-none whitespace-nowrap truncate ${
                  artistNameLen > 20 ? 'text-[14px]' : artistNameLen > 14 ? 'text-[17px]' : 'text-[20px]'
                }`}
              >
                {artist.name}
              </h1>
              <p className="text-[11px] font-medium text-neutral-500 mt-1 leading-none truncate">
                {productCount} {productCount === 1 ? 'Product' : 'Products'} in Store
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => setActiveTab(activeTab === 'Create' ? 'Storefront' : 'Create')}
              className="px-3 py-2 rounded-xl bg-black text-white text-[11px] font-extrabold flex items-center gap-1 hover:bg-neutral-800 transition-colors leading-tight"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Product</span>
            </button>
            <button
              onClick={() => setShowSearch(s => !s)}
              aria-label="Search store"
              className="w-9 h-9 rounded-full flex items-center justify-center text-neutral-800 hover:bg-neutral-100 transition-colors"
            >
              <Search className="w-4.5 h-4.5" />
            </button>
            <button
              onClick={() => setIsCartOpen(true)}
              aria-label="Open bag"
              className="relative w-9 h-9 rounded-full flex items-center justify-center text-neutral-800 hover:bg-neutral-100 transition-colors"
            >
              <ShoppingBag className="w-4.5 h-4.5" />
              {cart.length > 0 && (
                <span className="absolute top-1 right-1 min-w-[15px] h-[15px] px-1 rounded-full bg-black text-white text-[9px] font-black flex items-center justify-center tabular-nums">
                  {cart.reduce((a, b) => a + b.quantity, 0)}
                </span>
              )}
            </button>
          </div>
        </header>

        {/* Expandable Search Input */}
        {showSearch && activeTab === 'Storefront' && (
          <div className="px-3.5 py-2 bg-neutral-50 border-b border-neutral-200 flex items-center gap-2 shrink-0">
            <Search className="w-4 h-4 text-neutral-400 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search vinyls, CDs, merch..."
              className="flex-1 bg-transparent text-[13px] text-black placeholder:text-neutral-400 focus:outline-none"
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery('')} className="text-neutral-400 hover:text-black">
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        {/* TABS: STOREFRONT | RETAILERS (5) */}
        {activeTab !== 'Create' && (
          <nav className="flex border-b border-neutral-200 bg-white px-3.5 gap-6 shrink-0">
            <button
              onClick={() => setActiveTab('Storefront')}
              className={`relative py-3 text-[12px] uppercase tracking-[0.06em] font-black flex items-center gap-1.5 transition-colors ${
                activeTab === 'Storefront' ? 'text-black' : 'text-neutral-500'
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Storefront</span>
              {activeTab === 'Storefront' && (
                <motion.div
                  layoutId="merch-store-tab"
                  className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-black"
                />
              )}
            </button>

            <button
              onClick={() => setActiveTab('Retailers')}
              className={`relative py-3 text-[12px] uppercase tracking-[0.06em] font-black flex items-center gap-1.5 transition-colors ${
                activeTab === 'Retailers' ? 'text-black' : 'text-neutral-500'
              }`}
            >
              <Store className="w-3.5 h-3.5" />
              <span>Retailers ({MERCH_RETAILERS.length})</span>
              {activeTab === 'Retailers' && (
                <motion.div
                  layoutId="merch-store-tab"
                  className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-black"
                />
              )}
            </button>
          </nav>
        )}

        {/* SCROLLABLE CONTENT */}
        <div className="flex-1 overflow-y-auto bg-white">

          {/* ======================= STOREFRONT ======================= */}
          {activeTab === 'Storefront' && (
            <div className="pb-16">
              {/* Full-width Hero Banner */}
              <div className="relative w-full h-[200px] bg-neutral-900 overflow-hidden">
                <img
                  loading="lazy"
                  decoding="async"
                  src={artist.storeBanner || currentProject?.coverArt || 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&q=80&w=1600'}
                  alt="Store Banner"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-black/30 via-transparent to-black/45 pointer-events-none" />
                <button
                  type="button"
                  onClick={() => bannerInputRef.current?.click()}
                  className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-white/90 text-black text-[10px] font-bold uppercase tracking-wider shadow"
                >
                  Edit cover
                </button>
                <input
                  type="file"
                  ref={bannerInputRef}
                  className="hidden"
                  accept="image/*"
                  onChange={e => handleImageUpload(e, 'banner')}
                />
              </div>

              {displayItems.length === 0 ? (
                <div className="px-4 py-14 text-center space-y-3">
                  <ShoppingBag className="w-8 h-8 text-neutral-300 mx-auto" />
                  <p className="text-[15px] font-black text-black">
                    {searchQuery ? 'No matching products' : 'No products yet'}
                  </p>
                  <p className="text-[12.5px] text-neutral-500">
                    {searchQuery ? 'Try another search term.' : 'Tap "+ Add Product" to launch a vinyl, CD, or merch drop.'}
                  </p>
                  {!searchQuery && (
                    <button
                      onClick={() => setActiveTab('Create')}
                      className="px-5 py-2.5 rounded-xl bg-black text-white text-[12px] font-extrabold"
                    >
                      + Add Product
                    </button>
                  )}
                </div>
              ) : (
                <div className="px-3 py-4 grid grid-cols-2 gap-3">
                  {displayItems.map(item => {
                    const isLocked = item.isVipLocked && !isVipUnlocked;
                    const soldCount = item.shippedUnits ?? item.unitsSold ?? 0;
                    const isSoldOut = (item.stock || 0) <= 0;
                    const isVinylOrCd = item.type === 'Vinyl' || item.type === 'CD';

                    return (
                      <div
                        key={item.id}
                        className="bg-white rounded-xl border border-neutral-200 shadow-[0_1px_3px_rgba(0,0,0,0.04)] p-2 flex flex-col gap-2"
                      >
                        {/* Product Image + SOLD OUT Bar */}
                        <div
                          onClick={() => {
                            if (isLocked) setIsVipModalOpen(true);
                            else setSelectedProduct(item);
                          }}
                          className="relative w-full aspect-square rounded-lg overflow-hidden bg-neutral-100 cursor-pointer"
                        >
                          <MerchMockup
                            item={item}
                            size="md"
                            lightTheme={isVinylOrCd}
                            hideSoldOutOverlay
                            className="w-full h-full"
                          />

                          {isSoldOut && !isLocked && (
                            <div className="absolute inset-x-0 bottom-0 h-[36%] bg-[#1a1a1a]/90 flex items-center justify-center">
                              <span className="text-[#e07a5f] text-[15px] font-black tracking-[0.1em] uppercase">
                                SOLD OUT
                              </span>
                            </div>
                          )}

                          {isLocked && (
                            <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center gap-1">
                              <Lock className="w-4 h-4 text-white" />
                              <span className="text-[10px] font-extrabold text-white uppercase tracking-wider">VIP Vault</span>
                            </div>
                          )}
                        </div>

                        {/* Centered Title & Price */}
                        <div
                          onClick={() => {
                            if (isLocked) setIsVipModalOpen(true);
                            else setSelectedProduct(item);
                          }}
                          className="text-center px-0.5 cursor-pointer"
                        >
                          <p
                            className={`font-extrabold text-black whitespace-nowrap truncate leading-snug ${
                              item.name.length > 22 ? 'text-[11px]' : item.name.length > 16 ? 'text-[12px]' : 'text-[13px]'
                            }`}
                          >
                            {item.name}
                          </p>
                          <p className="text-[12.5px] font-black text-black tabular-nums leading-tight mt-0.5">
                            ${item.price.toFixed(2)} USD
                          </p>
                        </div>

                        {/* Stock / Sold Row */}
                        <div className="flex items-center justify-between text-[11px] px-0.5 tabular-nums">
                          <span className="text-neutral-500">
                            Stock:{' '}
                            <span className={`font-extrabold ${isSoldOut ? 'text-red-600' : 'text-black'}`}>
                              {fmtCompact(Math.max(0, item.stock || 0))}
                            </span>
                          </span>
                          <span className="text-neutral-500">
                            Sold:{' '}
                            <span className="font-extrabold text-black">{fmtCompact(soldCount)}</span>
                          </span>
                        </div>

                        {/* Send to Retailers */}
                        <button
                          type="button"
                          onClick={() => {
                            setRetailerModalItem(item);
                            setRetailerQty(Math.min(250, Math.max(1, item.stock || 0)));
                          }}
                          className="w-full py-2 rounded-lg bg-[#111111] hover:bg-neutral-800 text-white text-[11px] font-extrabold flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <Truck className="w-3.5 h-3.5" />
                          <span>Send to Retailers</span>
                        </button>

                        {/* Duplicate button */}
                        <button
                          type="button"
                          onClick={() => handleDuplicate(item)}
                          className="w-full py-1.5 rounded-lg bg-[#f3f6ff] hover:bg-[#e8eeff] border border-[#c7d2fe] text-[#3730a3] text-[11px] font-extrabold flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <Copy className="w-3 h-3" />
                          <span>Duplicate {item.type}</span>
                        </button>

                        {/* Restock | Price | Remove */}
                        <div className="grid grid-cols-3 gap-1">
                          <button
                            type="button"
                            onClick={() => setRestockModalItem(item)}
                            className="py-1.5 rounded-md border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100 text-emerald-700 text-[10.5px] font-extrabold transition-colors"
                          >
                            Restock
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPriceModalItem(item);
                              setPriceDraft(String(item.price));
                            }}
                            className="py-1.5 rounded-md border border-neutral-300 bg-white hover:bg-neutral-100 text-neutral-900 text-[10.5px] font-extrabold transition-colors"
                          >
                            Price
                          </button>
                          <button
                            type="button"
                            onClick={() => setRemoveModalItem(item)}
                            className="py-1.5 rounded-md border border-red-200 bg-red-50/70 hover:bg-red-100 text-red-700 text-[10.5px] font-extrabold transition-colors"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ======================= RETAILERS ======================= */}
          {activeTab === 'Retailers' && (
            <div className="p-4 space-y-3 pb-16">
              <p className="text-[12.5px] text-neutral-600 leading-snug">
                Allocate vinyls, CDs, and merch from your Storefront to major retail partners to expand physical reach.
              </p>
              {MERCH_RETAILERS.map(partner => {
                const items = (artist.merch || []).filter(m => (m.retailerAllocations?.[partner.id] || 0) > 0);
                const totalUnits = items.reduce((sum, m) => sum + (m.retailerAllocations?.[partner.id] || 0), 0);

                return (
                  <div
                    key={partner.id}
                    className="rounded-xl border border-neutral-200 bg-white p-3.5 space-y-2 shadow-[0_1px_3px_rgba(0,0,0,0.03)]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-[14px] font-black text-black">{partner.name}</h3>
                        <p className="text-[11.5px] text-neutral-500">{partner.subtitle}</p>
                      </div>
                      <span className="text-[11.5px] font-extrabold text-black tabular-nums bg-neutral-100 px-2.5 py-1 rounded-full shrink-0">
                        {fmtCompact(totalUnits)} units
                      </span>
                    </div>

                    {items.length > 0 ? (
                      <div className="pt-1 border-t border-neutral-100 space-y-1">
                        {items.map(it => (
                          <div key={it.id} className="flex items-center justify-between text-[11.5px]">
                            <span className="text-neutral-700 font-semibold truncate pr-2">{it.name}</span>
                            <span className="font-bold text-black tabular-nums shrink-0">
                              {(it.retailerAllocations?.[partner.id] || 0).toLocaleString()}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[11px] text-neutral-400 italic">No units stocked yet. Use “Send to Retailers” on any product.</p>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* ======================= SIMPLIFIED CREATE PRODUCT ======================= */}
          {activeTab === 'Create' && (
            <div className="p-4 space-y-5 pb-16">
              <div>
                <h2 className="text-[19px] font-black text-black tracking-tight">Add Product</h2>
                <p className="text-[12px] text-neutral-500 mt-0.5">
                  Pick a format, name it whatever you want, and customize its design &amp; color.
                </p>
              </div>

              {/* Live Preview Card */}
              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11.5px] font-extrabold uppercase tracking-wider text-neutral-500">Preview</span>
                  <button
                    type="button"
                    onClick={() => designInputRef.current?.click()}
                    className="px-3 py-1 rounded-full bg-white border border-neutral-300 text-black text-[11px] font-bold flex items-center gap-1.5"
                  >
                    <Upload className="w-3 h-3" />
                    <span>Upload art</span>
                  </button>
                  <input
                    type="file"
                    ref={designInputRef}
                    className="hidden"
                    accept="image/*"
                    onChange={e => handleImageUpload(e, 'design')}
                  />
                </div>

                <div className="flex justify-center">
                  <div className="w-[180px] aspect-square rounded-xl overflow-hidden bg-white border border-neutral-200">
                    <MerchMockup
                      item={{
                        id: 'preview',
                        name: customName || selectedTemplate.name,
                        type: selectedTemplate.type,
                        projectId: linkedProjectId || null,
                        price: customRetailPrice,
                        costPerUnit: effectiveUnitCost,
                        color: selectedColor.hex,
                        status: 'Active',
                        stock: initialStockOrder,
                        totalStockPurchased: initialStockOrder,
                        unitsSold: 0,
                        totalRevenue: 0,
                        productImage: designGraphic || currentProject?.coverArt || selectedTemplate.image,
                        releaseDate: { day: 1, month: 1, year: 2026 },
                        vinylVariantColor: selectedTemplate.type === 'Vinyl' || selectedTemplate.type === 'CD' ? selectedColor.hex : undefined,
                        formatVariant: activeDesign?.label || selectedTemplate.name,
                      }}
                      size="md"
                      lightTheme={selectedTemplate.type === 'Vinyl' || selectedTemplate.type === 'CD'}
                      hideSoldOutOverlay
                      className="w-full h-full"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-2 text-center pt-1">
                  <div>
                    <span className="block text-[10px] text-neutral-500">Cost</span>
                    <span className="block text-[12px] font-black text-black tabular-nums">${fmtCompact(selectedProdCost)}</span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-neutral-500">Gross</span>
                    <span className="block text-[12px] font-black text-black tabular-nums">${fmtCompact(selectedGrossRev)}</span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-neutral-500">Margin</span>
                    <span className="block text-[12px] font-black text-emerald-700 tabular-nums">{selectedMarginPct}%</span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-neutral-500">Ships</span>
                    <span className="block text-[12px] font-black text-black tabular-nums">{formatLeadTime(selectedLeadDays)}</span>
                  </div>
                </div>
              </div>

              {/* Format Grid (1 clean choice per type — 1 Vinyl, 1 CD, etc.) */}
              <div className="space-y-2">
                <label className="text-[12px] font-black uppercase tracking-wider text-neutral-700">Format</label>
                <div className="grid grid-cols-2 gap-2">
                  {MERCH_STORE_TEMPLATES.map(tpl => {
                    const active = selectedTemplate.id === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => {
                          setSelectedTemplate(tpl);
                          setCustomRetailPrice(tpl.retailPrice);
                          if (tpl.type === 'Vinyl') setSelectedDesignId(VINYL_DESIGN_PRESETS[0].id);
                          else if (tpl.type === 'CD') setSelectedDesignId(CD_DESIGN_PRESETS[0].id);
                          else setSelectedDesignId('');
                        }}
                        className={`px-3 py-2.5 rounded-xl border text-left transition-colors ${
                          active
                            ? 'bg-black text-white border-black'
                            : 'bg-white text-black border-neutral-200 hover:border-neutral-400'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[13px] font-extrabold truncate">{tpl.name}</span>
                          <span className={`text-[11px] font-bold tabular-nums ${active ? 'text-white/80' : 'text-neutral-500'}`}>
                            ${tpl.retailPrice}
                          </span>
                        </div>
                        <p className={`text-[10.5px] tabular-nums mt-0.5 ${active ? 'text-white/65' : 'text-neutral-500'}`}>
                          Cost ${tpl.baseCost} · {formatLeadTime(getLeadTimeDays(tpl.type, tpl.isBundle))}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Vinyl / CD Design Style Picker */}
              {activeDesignPresets.length > 0 && (
                <div className="space-y-2">
                  <label className="text-[12px] font-black uppercase tracking-wider text-neutral-700">
                    {selectedTemplate.type} Design
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {activeDesignPresets.map(d => {
                      const active = selectedDesignId === d.id;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => setSelectedDesignId(d.id)}
                          className={`px-3 py-1.5 rounded-full text-[11.5px] font-bold border transition-colors ${
                            active
                              ? 'bg-black text-white border-black'
                              : 'bg-white text-neutral-800 border-neutral-300'
                          }`}
                        >
                          {d.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Color Swatches */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-[12px] font-black uppercase tracking-wider text-neutral-700">
                    {selectedTemplate.type === 'Vinyl' ? 'Wax Color' : selectedTemplate.type === 'CD' ? 'Disc Tint' : 'Color'}
                  </label>
                  <span className="text-[11.5px] font-semibold text-neutral-500">{selectedColor.name}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {COLORWAY_PRESETS.map(c => {
                    const active = selectedColor.hex === c.hex;
                    return (
                      <button
                        key={c.hex}
                        type="button"
                        onClick={() => setSelectedColor(c)}
                        title={c.name}
                        style={{ backgroundColor: c.hex }}
                        className={`w-8 h-8 rounded-full border-2 flex items-center justify-center transition-transform ${
                          active ? 'border-black scale-110' : 'border-neutral-300'
                        }`}
                      >
                        {active && <Check className="w-3.5 h-3.5" style={{ color: c.textColor }} />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Product Name */}
              <div className="space-y-1.5">
                <label className="text-[12px] font-black uppercase tracking-wider text-neutral-700">Product Name</label>
                <input
                  type="text"
                  value={customName}
                  onChange={e => setCustomName(e.target.value)}
                  placeholder={`e.g. ${currentProject?.title || 'Album'} ${selectedTemplate.name}`}
                  className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-[13px] text-black placeholder:text-neutral-400 focus:border-black focus:outline-none"
                />
              </div>

              {/* Linked Release */}
              <div className="space-y-1.5">
                <label className="text-[12px] font-black uppercase tracking-wider text-neutral-700">Link Release (Chart Credit)</label>
                <select
                  value={linkedProjectId}
                  onChange={e => setLinkedProjectId(e.target.value)}
                  className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-[13px] text-black focus:border-black focus:outline-none"
                >
                  <option value="">General merch (unlinked)</option>
                  {uniqueAlbumProjects.filter(p => p.isAlbum).length > 0 && (
                    <optgroup label="Albums & Projects">
                      {uniqueAlbumProjects.filter(p => p.isAlbum).map(p => (
                        <option key={`proj-${p.title}`} value={p.title}>Album: {p.title}</option>
                      ))}
                    </optgroup>
                  )}
                  <optgroup label="Singles & Tracks">
                    {(artist.songs || []).map(s => (
                      <option key={s.id} value={s.id}>{s.title}</option>
                    ))}
                  </optgroup>
                </select>
              </div>

              {/* Price & Batch Size */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[12px] font-black uppercase tracking-wider text-neutral-700">Price ($)</label>
                  <input
                    type="number"
                    min="1"
                    value={customRetailPrice}
                    onChange={e => setCustomRetailPrice(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-[13px] text-black tabular-nums focus:border-black focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[12px] font-black uppercase tracking-wider text-neutral-700">Stock Batch</label>
                  <select
                    value={initialStockOrder}
                    onChange={e => setInitialStockOrder(parseInt(e.target.value))}
                    className="w-full rounded-xl border border-neutral-300 bg-white px-2.5 py-2.5 text-[13px] text-black tabular-nums focus:border-black focus:outline-none"
                  >
                    {[100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000].map(q => (
                      <option key={q} value={q}>{q.toLocaleString()} units</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Target Region */}
              <div className="space-y-1.5">
                <label className="text-[12px] font-black uppercase tracking-wider text-neutral-700">Target Store</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['Global', 'USA', 'UK'] as const).map(r => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setTargetRegion(r)}
                      className={`py-2 rounded-xl text-[12px] font-extrabold border ${
                        targetRegion === r ? 'bg-black text-white border-black' : 'bg-white text-neutral-700 border-neutral-300'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              {/* Flags */}
              <div className="space-y-1.5">
                <label className="flex items-center justify-between px-3 py-2.5 rounded-xl border border-neutral-200 bg-white text-[12.5px] font-semibold cursor-pointer">
                  <span>48-hour flash drop</span>
                  <input type="checkbox" checked={isFlashSale} onChange={e => setIsFlashSale(e.target.checked)} className="accent-black" />
                </label>
                <label className="flex items-center justify-between px-3 py-2.5 rounded-xl border border-neutral-200 bg-white text-[12.5px] font-semibold cursor-pointer">
                  <span>Numbered collector edition</span>
                  <input type="checkbox" checked={isNumbered} onChange={e => setIsNumbered(e.target.checked)} className="accent-black" />
                </label>
                <label className="flex items-center justify-between px-3 py-2.5 rounded-xl border border-neutral-200 bg-white text-[12.5px] font-semibold cursor-pointer">
                  <span>VIP Vault password gate</span>
                  <input type="checkbox" checked={isVipLockedItem} onChange={e => setIsVipLockedItem(e.target.checked)} className="accent-black" />
                </label>
              </div>

              <button
                type="button"
                onClick={handleCreateProduct}
                disabled={isCreating || (artist.stats.money || 0) < selectedProdCost}
                className="w-full py-3 rounded-xl bg-black hover:bg-neutral-800 text-white font-extrabold text-[13.5px] transition-colors disabled:opacity-40"
              >
                {isCreating ? 'Creating…' : `Launch Product · $${selectedProdCost.toLocaleString()}`}
              </button>
              <p className="text-[11px] text-neutral-500 text-center tabular-nums">
                Treasury: ${(artist.stats.money || 0).toLocaleString()}
              </p>
            </div>
          )}
        </div>

        {/* Send to Retailers Modal */}
        {retailerModalItem && (
          <div className="fixed inset-0 z-[130] bg-black/50 flex items-center justify-center p-4" onClick={() => setRetailerModalItem(null)}>
            <div onClick={e => e.stopPropagation()} className="w-full max-w-[360px] bg-white rounded-2xl p-5 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="text-[16px] font-black text-black">Send to Retailers</h3>
                <button onClick={() => setRetailerModalItem(null)}><X className="w-5 h-5 text-neutral-500" /></button>
              </div>
              <p className="text-[12.5px] text-neutral-600">
                Choose a store for <span className="font-bold text-black">{retailerModalItem.name}</span>. Available stock:{' '}
                <span className="font-bold text-black tabular-nums">{retailerModalItem.stock.toLocaleString()}</span>
              </p>
              <select
                value={selectedRetailerId}
                onChange={e => setSelectedRetailerId(e.target.value)}
                className="w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-[13px] font-semibold text-black"
              >
                {MERCH_RETAILERS.map(r => (
                  <option key={r.id} value={r.id}>{r.name}</option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                max={Math.max(1, retailerModalItem.stock)}
                value={retailerQty}
                onChange={e => setRetailerQty(Math.max(1, parseInt(e.target.value) || 1))}
                className="w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-[13px] font-bold text-black tabular-nums"
              />
              <button
                type="button"
                onClick={handleConfirmSendToRetailer}
                disabled={retailerModalItem.stock <= 0}
                className="w-full py-2.5 rounded-xl bg-black text-white text-[13px] font-extrabold disabled:opacity-40"
              >
                Ship Units
              </button>
            </div>
          </div>
        )}

        {/* Restock Modal */}
        {restockModalItem && (
          <div className="fixed inset-0 z-[130] bg-black/50 flex items-center justify-center p-4" onClick={() => setRestockModalItem(null)}>
            <div onClick={e => e.stopPropagation()} className="w-full max-w-[360px] bg-white rounded-2xl p-5 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="text-[16px] font-black text-black">Restock Product</h3>
                <button onClick={() => setRestockModalItem(null)}><X className="w-5 h-5 text-neutral-500" /></button>
              </div>
              <p className="text-[12.5px] text-neutral-600 truncate">
                <span className="font-bold text-black">{restockModalItem.name}</span> · Cost ${restockModalItem.costPerUnit}/unit
              </p>
              <div className="grid grid-cols-2 gap-2">
                {[500, 1000, 5000, 10000].map(qty => {
                  const cost = qty * restockModalItem.costPerUnit;
                  const canAfford = (artist.stats.money || 0) >= cost;
                  return (
                    <button
                      key={qty}
                      type="button"
                      disabled={!canAfford}
                      onClick={() => handleRestock(restockModalItem.id, qty)}
                      className="py-2.5 px-3 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[12px] font-extrabold disabled:opacity-40"
                    >
                      +{qty >= 1000 ? `${qty / 1000}K` : qty} · ${fmtCompact(cost)}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Price Edit Modal */}
        {priceModalItem && (
          <div className="fixed inset-0 z-[130] bg-black/50 flex items-center justify-center p-4" onClick={() => setPriceModalItem(null)}>
            <div onClick={e => e.stopPropagation()} className="w-full max-w-[340px] bg-white rounded-2xl p-5 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="text-[16px] font-black text-black">Edit Price</h3>
                <button onClick={() => setPriceModalItem(null)}><X className="w-5 h-5 text-neutral-500" /></button>
              </div>
              <p className="text-[12.5px] text-neutral-600 truncate">{priceModalItem.name}</p>
              <input
                type="number"
                min={1}
                step="0.01"
                value={priceDraft}
                onChange={e => setPriceDraft(e.target.value)}
                className="w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-[14px] font-bold text-black tabular-nums"
              />
              <button
                type="button"
                onClick={handleSavePrice}
                className="w-full py-2.5 rounded-xl bg-black text-white text-[13px] font-extrabold"
              >
                Save Price
              </button>
            </div>
          </div>
        )}

        {/* Remove Confirm Modal */}
        {removeModalItem && (
          <div className="fixed inset-0 z-[130] bg-black/50 flex items-center justify-center p-4" onClick={() => setRemoveModalItem(null)}>
            <div onClick={e => e.stopPropagation()} className="w-full max-w-[340px] bg-white rounded-2xl p-5 space-y-4 shadow-2xl">
              <h3 className="text-[16px] font-black text-black">Remove Product?</h3>
              <p className="text-[12.5px] text-neutral-600">
                Remove <span className="font-bold text-black">{removeModalItem.name}</span> from your store?
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setRemoveModalItem(null)}
                  className="flex-1 py-2.5 rounded-xl border border-neutral-300 text-black text-[12.5px] font-bold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmRemove}
                  className="flex-1 py-2.5 rounded-xl bg-red-600 text-white text-[12.5px] font-extrabold"
                >
                  Remove
                </button>
              </div>
            </div>
          </div>
        )}

        {/* SLIDE-OUT CART DRAWER */}
        <CartDrawer
          isOpen={isCartOpen}
          onClose={() => setIsCartOpen(false)}
          cart={cart}
          onUpdateQuantity={handleUpdateQuantity}
          onRemoveItem={handleRemoveCartItem}
          onClearCart={handleClearCart}
          artist={artist}
          onUpdateArtist={onUpdateArtist}
          addNotification={addNotification}
        />

        {/* PRODUCT DETAIL MODAL */}
        <ProductDetailModal
          item={selectedProduct}
          onClose={() => setSelectedProduct(null)}
          onAddToCart={handleAddToCart}
          artist={artist}
          addNotification={addNotification}
        />

        {/* VIP VAULT MODAL */}
        <VipVaultModal
          isOpen={isVipModalOpen}
          onClose={() => setIsVipModalOpen(false)}
          onUnlock={() => setIsVipUnlocked(true)}
          artist={artist}
          addNotification={addNotification}
        />
      </div>
    </div>
  );
};

export default MerchStoreApp;
