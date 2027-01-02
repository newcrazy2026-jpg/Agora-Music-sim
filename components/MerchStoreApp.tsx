import React, { useState, useMemo, useRef } from 'react';
import { ArtistProfile, MerchItem, ReleaseType, Song } from '../types';
import {
  ShoppingBag,
  ArrowLeft,
  Search,
  Lock,
  Upload,
  Plus,
  X,
  Check,
  PackagePlus,
  Tag,
  Trash2,
  Camera,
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

const getMerchTitleClass = (name: string): string => {
  const len = (name || '').length;
  if (len > 42) return 'text-[9.5px] leading-[1.15]';
  if (len > 30) return 'text-[10.5px] leading-[1.18]';
  if (len > 22) return 'text-[11.5px] leading-[1.2]';
  if (len > 16) return 'text-[12.5px] leading-[1.22]';
  return 'text-[13.5px] leading-[1.22]';
};

export const MerchStoreApp: React.FC<MerchStoreAppProps> = ({
  artist,
  onUpdateArtist,
  onBack,
  addNotification
}) => {
  const [activeTab, setActiveTab] = useState<'Storefront' | 'Create'>('Storefront');
  const [selectedCategory, setSelectedCategory] = useState<'All' | 'Music' | 'Apparel' | 'Accessories' | 'Bundles'>('All');
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Modals and Drawer State
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [cart, setCart] = useState<CartLineItem[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<MerchItem | null>(null);
  const [isVipModalOpen, setIsVipModalOpen] = useState(false);
  const [isVipUnlocked, setIsVipUnlocked] = useState(false);

  // Per-card action modals (no window.prompt / window.confirm)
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

  const allItems = useMemo(() => [...(artist.merch || [])], [artist.merch]);

  const displayItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allItems.filter(i => {
      const catMatch =
        selectedCategory === 'All' ||
        (selectedCategory === 'Music' && (i.type === 'Vinyl' || i.type === 'CD' || i.type === 'Cassingle')) ||
        (selectedCategory === 'Apparel' && (i.type === 'Tee' || i.type === 'Hoodie' || i.type === 'Outerwear' || i.type === 'Apparel')) ||
        (selectedCategory === 'Accessories' && (i.type === 'Hat' || i.type === 'Poster' || (i.type === 'Accessory' && !i.isBundle))) ||
        (selectedCategory === 'Bundles' && (i.isBundle || i.category === 'Bundles'));
      if (!catMatch) return false;
      if (!q) return true;
      return (
        (i.name || '').toLowerCase().includes(q) ||
        (i.type || '').toLowerCase().includes(q) ||
        (i.formatVariant || '').toLowerCase().includes(q)
      );
    });
  }, [allItems, selectedCategory, searchQuery]);

  const totalInStock = useMemo(() => allItems.reduce((sum, i) => sum + Math.max(0, i.stock || 0), 0), [allItems]);
  const totalSold = useMemo(() => allItems.reduce((sum, i) => sum + (i.shippedUnits ?? i.unitsSold ?? 0), 0), [allItems]);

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

  const productCount = allItems.length;
  const artistNameLen = (artist.name || '').length;

  return (
    <div className="h-full w-full bg-[#f6f6f7] text-black flex flex-col overflow-hidden font-sans select-none">
      <div className="flex-1 w-full max-w-[430px] mx-auto bg-white flex flex-col overflow-hidden border-x border-neutral-200/80 shadow-xl relative">

        {/* TOP HEADER */}
        <header className="px-3.5 py-3 bg-white/95 backdrop-blur-md z-40 flex items-center justify-between gap-2 shrink-0 border-b border-neutral-100">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <button
              onClick={activeTab === 'Create' ? () => setActiveTab('Storefront') : onBack}
              aria-label="Back"
              className="w-8 h-8 rounded-full flex items-center justify-center text-neutral-900 hover:bg-neutral-100 active:scale-95 transition-all shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0 flex-1">
              <h1
                className={`font-black uppercase tracking-[-0.03em] text-black leading-none whitespace-nowrap truncate ${
                  artistNameLen > 20 ? 'text-[13px]' : artistNameLen > 14 ? 'text-[16px]' : 'text-[19px]'
                }`}
              >
                {artist.name}
              </h1>
              <p className="text-[11px] font-semibold text-neutral-400 mt-1 leading-none truncate">
                {productCount} {productCount === 1 ? 'product' : 'products'} · ${(artist.stats.money || 0).toLocaleString()}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() => setActiveTab(activeTab === 'Create' ? 'Storefront' : 'Create')}
              className="h-8.5 px-3 rounded-full bg-black text-white text-[11px] font-bold flex items-center gap-1 hover:bg-neutral-800 active:scale-95 transition-all shadow-sm"
            >
              {activeTab === 'Create' ? (
                <>
                  <X className="w-3.5 h-3.5" />
                  <span>Close</span>
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </>
              )}
            </button>
            {activeTab === 'Storefront' && (
              <button
                onClick={() => setShowSearch(s => !s)}
                aria-label="Search store"
                className={`w-8.5 h-8.5 rounded-full flex items-center justify-center transition-colors ${
                  showSearch ? 'bg-neutral-100 text-black' : 'text-neutral-700 hover:bg-neutral-100'
                }`}
              >
                <Search className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={() => setIsCartOpen(true)}
              aria-label="Open bag"
              className="relative w-8.5 h-8.5 rounded-full flex items-center justify-center text-neutral-700 hover:bg-neutral-100 transition-colors"
            >
              <ShoppingBag className="w-4 h-4" />
              {cart.length > 0 && (
                <span className="absolute top-0.5 right-0.5 min-w-[15px] h-[15px] px-1 rounded-full bg-black text-white text-[9px] font-black flex items-center justify-center tabular-nums">
                  {cart.reduce((a, b) => a + b.quantity, 0)}
                </span>
              )}
            </button>
          </div>
        </header>

        {/* Expandable Search Input */}
        {showSearch && activeTab === 'Storefront' && (
          <div className="px-3.5 py-2 bg-neutral-50 border-b border-neutral-100 flex items-center gap-2 shrink-0">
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

        {/* SCROLLABLE CONTENT */}
        <div className="flex-1 overflow-y-auto bg-[#fafafa]">

          {/* ======================= STOREFRONT ======================= */}
          {activeTab === 'Storefront' && (
            <div className="pb-16">
              {/* Polished Hero Banner */}
              <div className="relative w-full h-[188px] bg-neutral-900 overflow-hidden">
                <img
                  loading="lazy"
                  decoding="async"
                  src={artist.storeBanner || currentProject?.coverArt || 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&q=80&w=1600'}
                  alt="Store Banner"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-black/15 pointer-events-none" />

                <button
                  type="button"
                  onClick={() => bannerInputRef.current?.click()}
                  className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-white/90 hover:bg-white backdrop-blur-md text-black text-[10px] font-bold flex items-center gap-1 shadow-sm transition-colors"
                >
                  <Camera className="w-3 h-3" />
                  <span>Edit cover</span>
                </button>
                <input
                  type="file"
                  ref={bannerInputRef}
                  className="hidden"
                  accept="image/*"
                  onChange={e => handleImageUpload(e, 'banner')}
                />

                <div className="absolute bottom-3.5 left-4 right-4 flex items-end justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/75 truncate">
                      Official Store
                    </p>
                    <h2
                      className={`font-black text-white uppercase tracking-tight leading-tight whitespace-nowrap truncate drop-shadow ${
                        artistNameLen > 20 ? 'text-[16px]' : 'text-[22px]'
                      }`}
                    >
                      {currentProject?.projectTitle || currentProject?.title || artist.name}
                    </h2>
                  </div>
                </div>
              </div>

              {/* Clean Minimal Store Stats Strip */}
              <div className="bg-white border-b border-neutral-200/70 grid grid-cols-3 divide-x divide-neutral-100 py-2.5">
                <div className="text-center px-2">
                  <p className="text-[14px] font-black text-black tabular-nums leading-none">{productCount}</p>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400 mt-1">Items</p>
                </div>
                <div className="text-center px-2">
                  <p className="text-[14px] font-black text-black tabular-nums leading-none">{fmtCompact(totalInStock)}</p>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400 mt-1">In Stock</p>
                </div>
                <div className="text-center px-2">
                  <p className="text-[14px] font-black text-black tabular-nums leading-none">{fmtCompact(totalSold)}</p>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400 mt-1">Sold</p>
                </div>
              </div>

              {/* Category Filter Chips */}
              {allItems.length > 0 && (
                <div className="px-3.5 pt-3.5 pb-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {(['All', 'Music', 'Apparel', 'Accessories', 'Bundles'] as const).map(cat => {
                    const active = selectedCategory === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setSelectedCategory(cat)}
                        className={`px-3.5 py-1.5 rounded-full text-[11.5px] font-bold shrink-0 transition-all ${
                          active
                            ? 'bg-black text-white shadow-sm'
                            : 'bg-white text-neutral-600 border border-neutral-200 hover:border-neutral-400'
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              )}

              {displayItems.length === 0 ? (
                <div className="mx-4 mt-6 rounded-2xl bg-white border border-neutral-200/80 py-14 px-6 text-center space-y-3 shadow-sm">
                  <div className="w-12 h-12 rounded-2xl bg-neutral-100 flex items-center justify-center mx-auto">
                    <ShoppingBag className="w-5 h-5 text-neutral-400" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-[15px] font-black text-black">
                      {searchQuery || selectedCategory !== 'All' ? 'No matching products' : 'Your store is empty'}
                    </p>
                    <p className="text-[12px] text-neutral-500">
                      {searchQuery || selectedCategory !== 'All'
                        ? 'Try another filter or search term.'
                        : 'Tap “Add” above to drop a vinyl, CD, or merch item.'}
                    </p>
                  </div>
                  {!searchQuery && selectedCategory === 'All' && (
                    <button
                      onClick={() => setActiveTab('Create')}
                      className="px-5 py-2.5 rounded-full bg-black text-white text-[12px] font-bold shadow-sm hover:bg-neutral-800 transition-colors"
                    >
                      + Add Product
                    </button>
                  )}
                </div>
              ) : (
                <div className="px-3.5 pt-3 grid grid-cols-2 gap-3">
                  {displayItems.map(item => {
                    const isLocked = item.isVipLocked && !isVipUnlocked;
                    const soldCount = item.shippedUnits ?? item.unitsSold ?? 0;
                    const isSoldOut = (item.stock || 0) <= 0;
                    const isVinylOrCd = item.type === 'Vinyl' || item.type === 'CD';
                    const isPreorder = (item.manufacturingDaysLeft || 0) > 0;

                    return (
                      <div
                        key={item.id}
                        className="bg-white rounded-2xl border border-neutral-200/80 shadow-[0_2px_10px_rgba(0,0,0,0.035)] overflow-hidden flex flex-col"
                      >
                        {/* Product Image + SOLD OUT Bar */}
                        <div
                          onClick={() => {
                            if (isLocked) setIsVipModalOpen(true);
                            else setSelectedProduct(item);
                          }}
                          className="relative w-full aspect-square overflow-hidden bg-neutral-50 cursor-pointer border-b border-neutral-100"
                        >
                          <MerchMockup
                            item={item}
                            size="md"
                            lightTheme={isVinylOrCd}
                            hideSoldOutOverlay
                            className="w-full h-full"
                          />

                          {/* Subtle Format Pill */}
                          {!isSoldOut && !isLocked && (
                            <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-white/90 backdrop-blur-sm border border-black/5 text-[9px] font-extrabold uppercase tracking-wider text-neutral-800 shadow-sm">
                              {isPreorder ? 'Pre-order' : item.type}
                            </span>
                          )}

                          {/* Full-width SOLD OUT Bar */}
                          {isSoldOut && !isLocked && (
                            <div className="absolute inset-x-0 bottom-0 h-[34%] bg-[#141414]/92 backdrop-blur-[2px] flex items-center justify-center">
                              <span className="text-[#ef8a6c] text-[13.5px] font-black tracking-[0.14em] uppercase">
                                SOLD OUT
                              </span>
                            </div>
                          )}

                          {isLocked && (
                            <div className="absolute inset-0 bg-black/80 backdrop-blur-sm flex flex-col items-center justify-center gap-1">
                              <Lock className="w-4 h-4 text-white" />
                              <span className="text-[10px] font-extrabold text-white uppercase tracking-wider">VIP Vault</span>
                            </div>
                          )}
                        </div>

                        {/* Card Details */}
                        <div className="p-2.5 flex flex-col flex-1 gap-2">
                          <div
                            onClick={() => {
                              if (isLocked) setIsVipModalOpen(true);
                              else setSelectedProduct(item);
                            }}
                            className="text-center cursor-pointer flex-1 flex flex-col justify-center gap-0.5 min-h-[42px]"
                          >
                            <p
                              className={`font-extrabold text-black break-words text-center ${getMerchTitleClass(item.name)}`}
                            >
                              {item.name}
                            </p>
                            <p className="text-[12.5px] font-black text-black tabular-nums leading-tight mt-0.5">
                              ${item.price.toFixed(2)} <span className="text-[10px] font-bold text-neutral-400">USD</span>
                            </p>
                          </div>

                          {/* Stock / Sold Hairline Box */}
                          <div className="grid grid-cols-2 divide-x divide-neutral-100 rounded-lg bg-neutral-50 border border-neutral-100 py-1.5 text-center tabular-nums">
                            <div className="px-1">
                              <span className="block text-[9px] font-bold uppercase tracking-wider text-neutral-400">Stock</span>
                              <span className={`block text-[11.5px] font-black ${isSoldOut ? 'text-red-600' : 'text-black'}`}>
                                {fmtCompact(Math.max(0, item.stock || 0))}
                              </span>
                            </div>
                            <div className="px-1">
                              <span className="block text-[9px] font-bold uppercase tracking-wider text-neutral-400">Sold</span>
                              <span className="block text-[11.5px] font-black text-black">
                                {fmtCompact(soldCount)}
                              </span>
                            </div>
                          </div>

                          {/* Restock | Price | Remove */}
                          <div className="grid grid-cols-3 gap-1">
                            <button
                              type="button"
                              onClick={() => setRestockModalItem(item)}
                              title="Restock"
                              className="py-1.5 rounded-lg border border-emerald-200/90 bg-emerald-50/70 hover:bg-emerald-100 text-emerald-700 text-[10px] font-extrabold flex flex-col items-center justify-center gap-0.5 transition-colors active:scale-95"
                            >
                              <PackagePlus className="w-3 h-3" />
                              <span>Restock</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setPriceModalItem(item);
                                setPriceDraft(String(item.price));
                              }}
                              title="Edit Price"
                              className="py-1.5 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-100 text-neutral-800 text-[10px] font-extrabold flex flex-col items-center justify-center gap-0.5 transition-colors active:scale-95"
                            >
                              <Tag className="w-3 h-3" />
                              <span>Price</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setRemoveModalItem(item)}
                              title="Remove"
                              className="py-1.5 rounded-lg border border-red-200/90 bg-red-50/70 hover:bg-red-100 text-red-700 text-[10px] font-extrabold flex flex-col items-center justify-center gap-0.5 transition-colors active:scale-95"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Remove</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ======================= SIMPLIFIED CREATE PRODUCT ======================= */}
          {activeTab === 'Create' && (
            <div className="p-4 space-y-5 pb-16 bg-white min-h-full">
              <div>
                <h2 className="text-[20px] font-black text-black tracking-tight">New Product</h2>
                <p className="text-[12px] text-neutral-500 mt-0.5">
                  Pick a format, name it whatever you want, and customize its design &amp; color.
                </p>
              </div>

              {/* Live Preview Card */}
              <div className="rounded-2xl border border-neutral-200 bg-neutral-50/80 p-4 space-y-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-neutral-400">Preview</span>
                  <button
                    type="button"
                    onClick={() => designInputRef.current?.click()}
                    className="px-3 py-1 rounded-full bg-white border border-neutral-200 hover:border-black text-black text-[11px] font-bold flex items-center gap-1.5 shadow-sm transition-colors"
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
                  <div className="w-[184px] aspect-square rounded-xl overflow-hidden bg-white border border-neutral-200/90 shadow-sm">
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

                <div className="grid grid-cols-4 gap-2 text-center pt-1 border-t border-neutral-200/70">
                  <div>
                    <span className="block text-[9.5px] font-bold uppercase tracking-wider text-neutral-400">Cost</span>
                    <span className="block text-[12.5px] font-black text-black tabular-nums mt-0.5">${fmtCompact(selectedProdCost)}</span>
                  </div>
                  <div>
                    <span className="block text-[9.5px] font-bold uppercase tracking-wider text-neutral-400">Gross</span>
                    <span className="block text-[12.5px] font-black text-black tabular-nums mt-0.5">${fmtCompact(selectedGrossRev)}</span>
                  </div>
                  <div>
                    <span className="block text-[9.5px] font-bold uppercase tracking-wider text-neutral-400">Margin</span>
                    <span className="block text-[12.5px] font-black text-emerald-700 tabular-nums mt-0.5">{selectedMarginPct}%</span>
                  </div>
                  <div>
                    <span className="block text-[9.5px] font-bold uppercase tracking-wider text-neutral-400">Ships</span>
                    <span className="block text-[12.5px] font-black text-black tabular-nums mt-0.5">{formatLeadTime(selectedLeadDays)}</span>
                  </div>
                </div>
              </div>

              {/* Format Grid (1 clean choice per type — 1 Vinyl, 1 CD, etc.) */}
              <div className="space-y-2">
                <label className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-500">Format</label>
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
                        className={`px-3 py-2.5 rounded-xl border text-left transition-all ${
                          active
                            ? 'bg-black text-white border-black shadow-sm'
                            : 'bg-white text-black border-neutral-200 hover:border-neutral-400'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[13px] font-extrabold truncate">{tpl.name}</span>
                          <span className={`text-[11px] font-bold tabular-nums ${active ? 'text-white/80' : 'text-neutral-500'}`}>
                            ${tpl.retailPrice}
                          </span>
                        </div>
                        <p className={`text-[10.5px] tabular-nums mt-0.5 ${active ? 'text-white/65' : 'text-neutral-400'}`}>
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
                  <label className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-500">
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
                  <label className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-500">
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
                          active ? 'border-black scale-110 shadow-sm' : 'border-neutral-300'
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
                <label className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-500">Product Name</label>
                <input
                  type="text"
                  value={customName}
                  onChange={e => setCustomName(e.target.value)}
                  placeholder={`e.g. ${currentProject?.title || 'Album'} ${selectedTemplate.name}`}
                  className="w-full rounded-xl border border-neutral-200 bg-neutral-50/50 px-3 py-2.5 text-[13px] font-medium text-black placeholder:text-neutral-400 focus:border-black focus:bg-white focus:outline-none transition-colors"
                />
              </div>

              {/* Linked Release */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-500">Link Release (Chart Credit)</label>
                <select
                  value={linkedProjectId}
                  onChange={e => setLinkedProjectId(e.target.value)}
                  className="w-full rounded-xl border border-neutral-200 bg-neutral-50/50 px-3 py-2.5 text-[13px] font-medium text-black focus:border-black focus:bg-white focus:outline-none"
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
                  <label className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-500">Price ($)</label>
                  <input
                    type="number"
                    min="1"
                    value={customRetailPrice}
                    onChange={e => setCustomRetailPrice(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-full rounded-xl border border-neutral-200 bg-neutral-50/50 px-3 py-2.5 text-[13px] font-bold text-black tabular-nums focus:border-black focus:bg-white focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-500">Stock Batch</label>
                  <select
                    value={initialStockOrder}
                    onChange={e => setInitialStockOrder(parseInt(e.target.value))}
                    className="w-full rounded-xl border border-neutral-200 bg-neutral-50/50 px-2.5 py-2.5 text-[13px] font-bold text-black tabular-nums focus:border-black focus:bg-white focus:outline-none"
                  >
                    {[100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000].map(q => (
                      <option key={q} value={q}>{q.toLocaleString()} units</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Target Region */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-500">Target Store</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['Global', 'USA', 'UK'] as const).map(r => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setTargetRegion(r)}
                      className={`py-2 rounded-xl text-[12px] font-extrabold border transition-colors ${
                        targetRegion === r ? 'bg-black text-white border-black' : 'bg-white text-neutral-700 border-neutral-200'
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
                className="w-full py-3.5 rounded-full bg-black hover:bg-neutral-800 text-white font-extrabold text-[13.5px] shadow-md transition-all active:scale-[0.98] disabled:opacity-40"
              >
                {isCreating ? 'Creating…' : `Launch Product · $${selectedProdCost.toLocaleString()}`}
              </button>
              <p className="text-[11px] text-neutral-400 text-center tabular-nums">
                Treasury: ${(artist.stats.money || 0).toLocaleString()}
              </p>
            </div>
          )}
        </div>

        {/* Restock Modal */}
        {restockModalItem && (
          <div className="fixed inset-0 z-[130] bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4" onClick={() => setRestockModalItem(null)}>
            <div onClick={e => e.stopPropagation()} className="w-full max-w-[350px] bg-white rounded-2xl p-5 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="text-[16px] font-black text-black">Restock Product</h3>
                <button onClick={() => setRestockModalItem(null)}><X className="w-5 h-5 text-neutral-500" /></button>
              </div>
              <p className="text-[12.5px] text-neutral-600 break-words">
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
                      className="py-2.5 px-3 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[12px] font-extrabold disabled:opacity-40 transition-colors"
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
          <div className="fixed inset-0 z-[130] bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4" onClick={() => setPriceModalItem(null)}>
            <div onClick={e => e.stopPropagation()} className="w-full max-w-[340px] bg-white rounded-2xl p-5 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="text-[16px] font-black text-black">Edit Price</h3>
                <button onClick={() => setPriceModalItem(null)}><X className="w-5 h-5 text-neutral-500" /></button>
              </div>
              <p className="text-[12.5px] text-neutral-600 break-words">{priceModalItem.name}</p>
              <input
                type="number"
                min={1}
                step="0.01"
                value={priceDraft}
                onChange={e => setPriceDraft(e.target.value)}
                className="w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-[14px] font-bold text-black tabular-nums focus:border-black focus:outline-none"
              />
              <button
                type="button"
                onClick={handleSavePrice}
                className="w-full py-2.5 rounded-full bg-black text-white text-[13px] font-extrabold"
              >
                Save Price
              </button>
            </div>
          </div>
        )}

        {/* Remove Confirm Modal */}
        {removeModalItem && (
          <div className="fixed inset-0 z-[130] bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4" onClick={() => setRemoveModalItem(null)}>
            <div onClick={e => e.stopPropagation()} className="w-full max-w-[340px] bg-white rounded-2xl p-5 space-y-4 shadow-2xl">
              <h3 className="text-[16px] font-black text-black">Remove Product?</h3>
              <p className="text-[12.5px] text-neutral-600 break-words">
                Remove <span className="font-bold text-black">{removeModalItem.name}</span> from your store?
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setRemoveModalItem(null)}
                  className="flex-1 py-2.5 rounded-full border border-neutral-300 text-black text-[12.5px] font-bold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmRemove}
                  className="flex-1 py-2.5 rounded-full bg-red-600 text-white text-[12.5px] font-extrabold"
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
