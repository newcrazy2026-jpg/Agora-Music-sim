import React, { useState, useMemo, useRef } from 'react';
import { motion } from 'motion/react';
import { ArtistProfile, MerchItem, ReleaseType, Song } from '../types';
import {
  ShoppingBag,
  ArrowLeft,
  Package,
  Lock,
  Unlock,
  Upload,
  Plus,
} from 'lucide-react';
import { MerchMockup } from './merch/MerchMockup';
import { CartDrawer, CartLineItem } from './merch/CartDrawer';
import { ProductDetailModal } from './merch/ProductDetailModal';
import { VipVaultModal } from './merch/VipVaultModal';
import { MERCH_STORE_TEMPLATES, COLORWAY_PRESETS, MerchTemplatePreset } from './merch/MerchTemplates';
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

export const MerchStoreApp: React.FC<MerchStoreAppProps> = ({
  artist,
  onUpdateArtist,
  onBack,
  addNotification
}) => {
  const [activeTab, setActiveTab] = useState<'Shop' | 'Studio' | 'Inventory'>('Shop');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  // Modals and Drawer State
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [cart, setCart] = useState<CartLineItem[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<MerchItem | null>(null);
  const [isVipModalOpen, setIsVipModalOpen] = useState(false);
  const [isVipUnlocked, setIsVipUnlocked] = useState(false);

  // Studio Creation State
  const [selectedTemplate, setSelectedTemplate] = useState<MerchTemplatePreset>(MERCH_STORE_TEMPLATES[0]);
  const [customName, setCustomName] = useState<string>('');
  const [customRetailPrice, setCustomRetailPrice] = useState<number>(48);
  const [selectedColor] = useState(COLORWAY_PRESETS[0]);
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

  // Derive unique album projects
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

  // Derive latest album or song for default hero era
  const currentProject = useMemo(() => {
    const albums = (artist.songs || []).filter(s =>
      s.releaseType === ReleaseType.ALBUM ||
      s.releaseType === ReleaseType.EP ||
      s.releaseType === ReleaseType.DELUXE
    );
    if (albums.length > 0) {
      return albums[albums.length - 1];
    }
    return artist.songs && artist.songs.length > 0 ? artist.songs[artist.songs.length - 1] : null;
  }, [artist.songs]);

  // Only show real merch created by the player
  const displayItems = useMemo(() => {
    return [...(artist.merch || [])];
  }, [artist.merch]);

  // Filter items by category
  const filteredItems = useMemo(() => {
    return displayItems.filter(item => {
      if (selectedCategory === 'All') return true;
      if (selectedCategory === 'Music') return item.type === 'Vinyl' || item.type === 'CD' || item.type === 'Cassingle';
      if (selectedCategory === 'Apparel') return item.type === 'Tee' || item.type === 'Hoodie' || item.type === 'Outerwear' || item.type === 'Apparel';
      if (selectedCategory === 'Accessories') return item.type === 'Hat' || item.type === 'Poster' || item.type === 'Accessory';
      if (selectedCategory === 'Limited') return item.isVipLocked || (item.flashSaleHoursLeft && item.flashSaleHoursLeft > 0) || item.editionNumbering;
      if (selectedCategory === 'Bundles') return item.isBundle || item.category === 'Bundles';
      return true;
    });
  }, [displayItems, selectedCategory]);

  // Store-level aggregate stats
  const totalShipped = useMemo(
    () => (artist.merch || []).reduce((sum, i) => sum + (i.shippedUnits ?? i.unitsSold ?? 0), 0),
    [artist.merch]
  );
  const totalPending = useMemo(
    () => (artist.merch || []).reduce((sum, i) => sum + (i.pendingUnits || 0), 0),
    [artist.merch]
  );
  const totalRevenue = useMemo(
    () => (artist.merch || []).reduce((sum, i) => sum + (i.totalRevenue || 0), 0),
    [artist.merch]
  );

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

  const handleClearCart = () => {
    setCart([]);
  };

  // Image Upload helper
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>, type: 'design' | 'banner') => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (type === 'design') setDesignGraphic(reader.result as string);
        else if (type === 'banner') {
          onUpdateArtist({ ...artist, storeBanner: reader.result as string });
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const selectedLeadDays = getLeadTimeDays(selectedTemplate.type, selectedTemplate.isBundle);
  const selectedProdCost = initialStockOrder * selectedTemplate.baseCost;
  const selectedGrossRev = initialStockOrder * customRetailPrice;
  const selectedMarginPct = customRetailPrice > 0
    ? Math.round(((customRetailPrice - selectedTemplate.baseCost) / customRetailPrice) * 100)
    : 0;

  // Create Product in Studio with realistic manufacturing lead time
  const handleCreateProduct = () => {
    const totalCost = initialStockOrder * selectedTemplate.baseCost;
    if ((artist.stats.money || 0) < totalCost) {
      if (addNotification) {
        addNotification('Insufficient Capital', `You need $${totalCost.toLocaleString()} in your treasury to manufacture this drop.`, 'Error');
      }
      return;
    }

    setIsCreating(true);
    setTimeout(() => {
      const selectedSong = (artist.songs || []).find(s => s.id === linkedProjectId);
      const selectedProjectTitle = (artist.songs || []).find(s => s.projectTitle === linkedProjectId)?.projectTitle;

      let defaultName = selectedTemplate.name;
      if (selectedSong) {
        defaultName = `${selectedSong.title} — ${selectedTemplate.name}`;
      } else if (selectedProjectTitle) {
        defaultName = `${selectedProjectTitle} — ${selectedTemplate.name}`;
      }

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
        costPerUnit: selectedTemplate.baseCost,
        color: selectedTemplate.vinylVariantColor || selectedColor.hex,
        status: 'Active',
        stock: initialStockOrder,
        totalStockPurchased: initialStockOrder,
        unitsSold: 0,
        totalRevenue: 0,
        productImage: targetCoverArt,
        backProductImage: selectedTemplate.backImage || null,
        releaseDate: { day: artist.currentDay, month: artist.currentMonth, year: artist.currentYear },
        targetRegion,
        formatVariant: selectedTemplate.name.includes('Vinyl') ? 'Collector Wax' : selectedTemplate.name.includes('CD') ? 'CD Single' : 'Era Drop',
        editionNumbering: isNumbered,
        totalNumberedCap: isNumbered ? initialStockOrder : undefined,
        flashSaleHoursLeft: isFlashSale ? 48 : undefined,
        description: selectedTemplate.description,
        fabricDetails: selectedTemplate.fabricDetails,
        vinylVariantColor: selectedTemplate.vinylVariantColor,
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
        vinylVariantColor: newItem.vinylVariantColor || (newItem.type === 'Vinyl' ? '#34d399' : undefined),
        formatVariant: newItem.formatVariant || (newItem.type === 'CD' ? 'CD Single' : newItem.type === 'Vinyl' ? 'Standard Vinyl' : newItem.type),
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
          money: (artist.stats.money || 0) - totalCost
        }
      });

      setIsCreating(false);
      setActiveTab('Shop');

      if (addNotification) {
        addNotification(
          'Pre-Order Live',
          `"${newItem.name}" is open for ${initialStockOrder.toLocaleString()} pre-orders. Manufacturing takes ${formatLeadTime(leadDays)} before units ship and count for charts.`,
          'Success'
        );
      }
    }, 650);
  };

  // Restock handler in Inventory Tab (re-enters realistic manufacturing queue)
  const handleRestock = (itemId: string, qty: number) => {
    const item = (artist.merch || []).find(m => m.id === itemId);
    if (!item) return;

    const cost = qty * item.costPerUnit;
    if ((artist.stats.money || 0) < cost) {
      if (addNotification) {
        addNotification('Insufficient Funds', `Restocking ${qty.toLocaleString()} units costs $${cost.toLocaleString()}.`, 'Error');
      }
      return;
    }

    const leadDays = item.leadTimeDays || getLeadTimeDays(item.type, item.isBundle);

    const updatedMerch = (artist.merch || []).map(m => {
      if (m.id === itemId) {
        return {
          ...m,
          stock: m.stock + qty,
          totalStockPurchased: m.totalStockPurchased + qty,
          leadTimeDays: leadDays,
          manufacturingDaysLeft: Math.max(m.manufacturingDaysLeft || 0, leadDays),
        };
      }
      return m;
    });

    onUpdateArtist({
      ...artist,
      merch: updatedMerch,
      stats: {
        ...artist.stats,
        money: (artist.stats.money || 0) - cost
      }
    });

    if (addNotification) {
      addNotification(
        'Production Batch Ordered',
        `+${qty.toLocaleString()} units queued for "${item.name}". Estimated ship window: ${formatLeadTime(leadDays)}.`,
        'Success'
      );
    }
  };

  const categories = ['All', 'Music', 'Apparel', 'Accessories', 'Limited', 'Bundles'];

  return (
    <div className="h-full w-full bg-black text-white flex flex-col overflow-hidden font-sans select-none">
      <div className="flex-1 w-full max-w-[430px] mx-auto bg-black border-x border-white/10 flex flex-col overflow-hidden">

        {/* TOP HEADER */}
        <header className="px-4 py-3.5 bg-black/95 backdrop-blur-xl z-40 flex items-center justify-between gap-3 shrink-0 border-b border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={onBack}
              aria-label="Back"
              className="w-8 h-8 rounded-full flex items-center justify-center text-white/70 hover:text-black hover:bg-white transition-colors shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="text-[15px] font-bold tracking-[0.08em] uppercase text-white truncate leading-tight">
                Store
              </h1>
              <p className="text-[11px] text-white/50 leading-tight truncate tabular-nums">
                ${(artist.stats.money || 0).toLocaleString()}
              </p>
            </div>
          </div>

          <button
            onClick={() => setIsCartOpen(true)}
            className="relative flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white text-black hover:bg-neutral-200 transition-colors text-[12px] font-bold shrink-0"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span className="tabular-nums">{cart.reduce((a, b) => a + b.quantity, 0)}</span>
          </button>
        </header>

        {/* SIMPLE TAB NAVIGATION */}
        <nav className="flex border-b border-white/10 bg-black px-4 gap-6 shrink-0">
          {([
            { id: 'Shop', label: 'Shop' },
            { id: 'Studio', label: 'Create' },
            { id: 'Inventory', label: 'Inventory' },
          ] as const).map(tab => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`relative py-2.5 text-[12px] uppercase tracking-[0.12em] font-semibold transition-colors ${
                  active ? 'text-white' : 'text-white/40 hover:text-white/80'
                }`}
              >
                {tab.label}
                {tab.id === 'Inventory' && totalPending > 0 && (
                  <span className="ml-1.5 text-[10px] tabular-nums text-white/60">
                    {totalPending.toLocaleString()}
                  </span>
                )}
                {active && (
                  <motion.div
                    layoutId="merch-tab-indicator"
                    className="absolute bottom-0 left-0 right-0 h-[2px] bg-white"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* SCROLLABLE BODY */}
        <div className="flex-1 overflow-y-auto">

          {/* ======================= STOREFRONT ======================= */}
          {activeTab === 'Shop' && (
            <div className="pb-16 bg-black">

              {/* Minimal Black & White Hero Banner */}
              <div className="px-4 pt-4">
                <div className="relative w-full h-[182px] rounded-2xl bg-white overflow-hidden border border-white/15">
                  <img
                    loading="lazy"
                    decoding="async"
                    src={artist.storeBanner || currentProject?.coverArt || 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&q=80&w=1600'}
                    alt="Collection Banner"
                    className="w-full h-full object-cover grayscale contrast-125 opacity-80"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />

                  <button
                    type="button"
                    onClick={() => bannerInputRef.current?.click()}
                    className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-white text-black hover:bg-neutral-200 text-[10px] font-bold uppercase tracking-wider transition-colors"
                  >
                    Edit cover
                  </button>
                  <input
                    type="file"
                    ref={bannerInputRef}
                    className="hidden"
                    accept="image/*"
                    onChange={(e) => handleImageUpload(e, 'banner')}
                  />

                  <div className="absolute inset-x-0 bottom-0 p-4 flex items-end justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[10px] uppercase tracking-[0.18em] text-white/75 truncate">
                        {currentProject?.projectTitle || currentProject?.title || artist.name}
                      </p>
                      <h2 className="text-[22px] font-black tracking-tight uppercase text-white leading-tight truncate">
                        {artist.name} Merch
                      </h2>
                    </div>
                    <button
                      onClick={() => setActiveTab('Studio')}
                      className="px-4 py-1.5 rounded-full bg-white text-black text-[11px] font-bold uppercase tracking-wider hover:bg-neutral-200 transition-colors shrink-0"
                    >
                      New drop
                    </button>
                  </div>
                </div>
              </div>

              {displayItems.length === 0 ? (
                <div className="px-4 pt-6">
                  <div className="text-center py-14 px-6 bg-white text-black rounded-2xl space-y-3">
                    <ShoppingBag className="w-7 h-7 text-black/40 mx-auto" />
                    <div className="space-y-1">
                      <p className="text-[14px] font-bold uppercase tracking-wide text-black">No merch yet</p>
                      <p className="text-[12px] text-black/60">Create your first vinyl, CD, or apparel drop.</p>
                    </div>
                    <button
                      onClick={() => setActiveTab('Studio')}
                      className="px-5 py-2 rounded-full bg-black text-white font-bold text-[11px] uppercase tracking-wider hover:bg-neutral-800 transition-colors"
                    >
                      Create merch
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {/* Category Filter Row */}
                  <div id="merch-grid" className="px-4 pt-5 pb-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 overflow-x-auto scrollbar-none">
                      {categories.map((cat) => {
                        const active = selectedCategory === cat;
                        return (
                          <button
                            key={cat}
                            onClick={() => setSelectedCategory(cat)}
                            className={`text-[11px] uppercase tracking-wider font-bold whitespace-nowrap px-3 py-1 rounded-full transition-colors border ${
                              active
                                ? 'bg-white text-black border-white'
                                : 'bg-transparent text-white/60 border-white/15 hover:text-white hover:border-white/40'
                            }`}
                          >
                            {cat}
                          </button>
                        );
                      })}
                    </div>
                    <button
                      onClick={() => {
                        if (isVipUnlocked) setSelectedCategory('Limited');
                        else setIsVipModalOpen(true);
                      }}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-full border border-white/20 text-[10px] font-bold uppercase tracking-wider text-white/80 hover:bg-white hover:text-black transition-colors shrink-0"
                    >
                      {isVipUnlocked ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                      <span>VIP</span>
                    </button>
                  </div>

                  {/* 2-Column Crisp White Card Grid on Black */}
                  <div className="px-4 pt-1 grid grid-cols-2 gap-x-3 gap-y-4">
                    {filteredItems.map((item) => {
                      const isLocked = item.isVipLocked && !isVipUnlocked;
                      const daysLeft = item.manufacturingDaysLeft || 0;
                      const isPreorder = daysLeft > 0;
                      const subLabel = isPreorder
                        ? `Ships ${formatLeadTime(daysLeft)}`
                        : item.stock <= 0
                        ? 'Sold out'
                        : item.type;

                      return (
                        <motion.div
                          key={item.id}
                          layout
                          onClick={() => {
                            if (isLocked) setIsVipModalOpen(true);
                            else setSelectedProduct(item);
                          }}
                          className="group cursor-pointer flex flex-col bg-white text-black rounded-2xl overflow-hidden border border-white/15"
                        >
                          <div className="relative w-full aspect-square bg-neutral-100 overflow-hidden flex items-center justify-center p-3">
                            <MerchMockup
                              item={item}
                              size="md"
                              className="w-full h-full group-hover:scale-[1.04] transition-transform duration-300"
                            />

                            {(isPreorder || item.targetRegion === 'UK') && !isLocked && (
                              <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full bg-black text-white text-[9.5px] font-bold uppercase tracking-wider">
                                {isPreorder ? 'Pre-order' : 'UK'}
                              </span>
                            )}

                            {isLocked && (
                              <div className="absolute inset-0 bg-black/85 backdrop-blur-sm flex flex-col items-center justify-center gap-1 text-center">
                                <Lock className="w-4 h-4 text-white" />
                                <span className="text-[10px] font-bold uppercase tracking-wider text-white">VIP Vault</span>
                              </div>
                            )}

                            {!isLocked && item.stock > 0 && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleAddToCart(item, 1, item.type.includes('Tee') || item.type.includes('Hoodie') ? 'L' : undefined);
                                }}
                                aria-label={`Add ${item.name} to bag`}
                                className="absolute bottom-2.5 right-2.5 w-8 h-8 rounded-full bg-black text-white shadow-md flex items-center justify-center hover:scale-105 active:scale-95 transition-transform"
                              >
                                <Plus className="w-4 h-4" />
                              </button>
                            )}
                          </div>

                          <div className="p-2.5 space-y-0.5 bg-white">
                            <h3
                              className={`font-bold text-black whitespace-nowrap truncate leading-snug tracking-tight ${
                                item.name.length > 26
                                  ? 'text-[9.5px]'
                                  : item.name.length > 18
                                  ? 'text-[11px]'
                                  : 'text-[12.5px]'
                              }`}
                            >
                              {item.name}
                            </h3>
                            <div className="flex items-center justify-between gap-2 text-[11.5px]">
                              <span className="font-bold tabular-nums text-black">
                                ${item.price.toFixed(2)}
                              </span>
                              <span className="text-[10px] uppercase tracking-wider font-semibold text-black/50 truncate">
                                {subLabel}
                              </span>
                            </div>
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>

                  {filteredItems.length === 0 && (
                    <div className="px-4 py-12 text-center">
                      <p className="text-[12px] uppercase tracking-wider text-white/40">No items in {selectedCategory}.</p>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* ======================= CREATOR STUDIO ======================= */}
          {activeTab === 'Studio' && (
            <div className="px-4 py-5 space-y-6 pb-16">
              <div className="space-y-1">
                <h2 className="text-[18px] font-semibold tracking-tight text-white">
                  New Merch Drop
                </h2>
                <p className="text-[12px] text-zinc-400 leading-relaxed">
                  Physical formats press to order. Vinyls take 6 weeks, CDs 3 weeks, and apparel 7–10 days before shipping and charting.
                </p>
              </div>

              {/* Preview Card */}
              <div className="p-4 rounded-2xl bg-[#121216] border border-white/[0.07] space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-medium text-zinc-300">Preview</span>
                  <button
                    onClick={() => designInputRef.current?.click()}
                    className="px-3 py-1 rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-zinc-100 text-[11px] font-medium flex items-center gap-1.5 transition-colors"
                  >
                    <Upload className="w-3 h-3" />
                    <span>Upload art</span>
                  </button>
                  <input
                    type="file"
                    ref={designInputRef}
                    className="hidden"
                    accept="image/*"
                    onChange={(e) => handleImageUpload(e, 'design')}
                  />
                </div>

                <div className="flex items-center justify-center py-4 bg-zinc-950/70 rounded-xl border border-white/[0.05]">
                  <MerchMockup
                    item={{
                      id: 'preview',
                      name: customName || selectedTemplate.name,
                      type: selectedTemplate.type,
                      projectId: linkedProjectId || null,
                      price: customRetailPrice,
                      costPerUnit: selectedTemplate.baseCost,
                      color: selectedTemplate.vinylVariantColor || selectedColor.hex,
                      status: 'Active',
                      stock: initialStockOrder,
                      totalStockPurchased: initialStockOrder,
                      unitsSold: 0,
                      totalRevenue: 0,
                      productImage: designGraphic || currentProject?.coverArt || selectedTemplate.image,
                      releaseDate: { day: 1, month: 1, year: 2026 },
                      editionNumbering: isNumbered,
                      flashSaleHoursLeft: isFlashSale ? 48 : undefined,
                      targetRegion,
                      vinylVariantColor: selectedTemplate.vinylVariantColor
                    }}
                    size="md"
                  />
                </div>

                {/* Clean 4-metric economics strip */}
                <div className="grid grid-cols-4 gap-2 pt-1 text-center">
                  <div>
                    <span className="block text-[10px] text-zinc-500">Cost</span>
                    <span className="block text-[12px] font-medium tabular-nums text-white mt-0.5">
                      ${selectedProdCost.toLocaleString()}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-zinc-500">Gross</span>
                    <span className="block text-[12px] font-medium tabular-nums text-zinc-200 mt-0.5">
                      ${selectedGrossRev.toLocaleString()}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-zinc-500">Margin</span>
                    <span className="block text-[12px] font-medium tabular-nums text-emerald-400 mt-0.5">
                      {selectedMarginPct}%
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-zinc-500">Lead time</span>
                    <span className="block text-[12px] font-medium tabular-nums text-zinc-200 mt-0.5">
                      {formatLeadTime(selectedLeadDays)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Format Presets */}
              <div className="space-y-2">
                <label className="block text-[12px] font-medium text-zinc-300">
                  Format
                </label>
                <div className="space-y-1.5 max-h-[240px] overflow-y-auto pr-1">
                  {MERCH_STORE_TEMPLATES.map((tpl) => {
                    const isActive = selectedTemplate.id === tpl.id;
                    const tplLead = getLeadTimeDays(tpl.type, tpl.isBundle);
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => {
                          setSelectedTemplate(tpl);
                          setCustomRetailPrice(tpl.retailPrice);
                          setCustomName(tpl.name);
                          setIsFlashSale(tpl.isFlashSaleDefault || false);
                          setIsNumbered(tpl.isNumberedDefault || false);
                          setTargetRegion(tpl.isUkExclusivePreset ? 'UK' : 'Global');
                        }}
                        className={`w-full px-3 py-2.5 rounded-xl border text-left flex items-center justify-between transition-colors ${
                          isActive
                            ? 'bg-white/[0.09] border-white/30 text-white'
                            : 'bg-[#121216] hover:bg-[#17171c] border-white/[0.06] text-zinc-300'
                        }`}
                      >
                        <div className="min-w-0 pr-2">
                          <div className="text-[12.5px] font-medium truncate">{tpl.name}</div>
                          <div className="text-[11px] text-zinc-500 mt-0.5 tabular-nums">
                            Cost ${tpl.baseCost} · {formatLeadTime(tplLead)} lead
                          </div>
                        </div>
                        <span className="text-[12.5px] font-medium tabular-nums text-zinc-100 shrink-0">
                          ${tpl.retailPrice}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Name & Linked Release */}
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="block text-[12px] font-medium text-zinc-300">
                    Product name
                  </label>
                  <input
                    type="text"
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder={selectedTemplate.name}
                    className="w-full bg-[#121216] border border-white/[0.09] rounded-xl px-3 py-2.5 text-[13px] text-white placeholder:text-zinc-600 focus:border-white/30 focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[12px] font-medium text-zinc-300">
                    Link release (chart credit)
                  </label>
                  <select
                    value={linkedProjectId}
                    onChange={(e) => {
                      const newId = e.target.value;
                      setLinkedProjectId(newId);
                      const s = (artist.songs || []).find(song => song.id === newId);
                      if (s) setCustomName(`${s.title} — ${selectedTemplate.name}`);
                      else if (newId) setCustomName(`${newId} — ${selectedTemplate.name}`);
                      else setCustomName(selectedTemplate.name);
                    }}
                    className="w-full bg-[#121216] border border-white/[0.09] rounded-xl px-3 py-2.5 text-[13px] text-white focus:border-white/30 focus:outline-none"
                  >
                    <option value="">General merch (unlinked)</option>
                    {uniqueAlbumProjects.filter(p => p.isAlbum).length > 0 && (
                      <optgroup label="Albums & Projects">
                        {uniqueAlbumProjects.filter(p => p.isAlbum).map(p => (
                          <option key={`proj-${p.title}`} value={p.title}>
                            Album: {p.title}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    <optgroup label="Singles & Tracks">
                      {(artist.songs || []).map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.title}{s.projectTitle ? ` (${s.projectTitle})` : ''}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="block text-[12px] font-medium text-zinc-300">Retail price</label>
                    <input
                      type="number"
                      min="1"
                      value={customRetailPrice}
                      onChange={(e) => setCustomRetailPrice(Math.max(1, parseInt(e.target.value) || 1))}
                      className="w-full bg-[#121216] border border-white/[0.09] rounded-xl px-3 py-2.5 text-white text-[13px] tabular-nums focus:border-white/30 focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-[12px] font-medium text-zinc-300">Batch size</label>
                    <select
                      value={initialStockOrder}
                      onChange={(e) => setInitialStockOrder(parseInt(e.target.value))}
                      className="w-full bg-[#121216] border border-white/[0.09] rounded-xl px-2.5 py-2.5 text-white text-[13px] tabular-nums focus:border-white/30 focus:outline-none"
                    >
                      {[100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 75000, 100000].map((qty) => (
                        <option key={qty} value={qty}>
                          {qty.toLocaleString()} units
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Target Market */}
                <div className="space-y-1.5">
                  <label className="block text-[12px] font-medium text-zinc-300">Target store</label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['Global', 'USA', 'UK'] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setTargetRegion(r)}
                        className={`py-2 rounded-xl text-[12px] font-medium border transition-colors ${
                          targetRegion === r
                            ? 'bg-white text-black border-white'
                            : 'bg-[#121216] text-zinc-400 border-white/[0.07] hover:text-white'
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Edition options */}
                <div className="space-y-2 pt-1">
                  <label className="block text-[12px] font-medium text-zinc-300">Edition options</label>
                  <div className="space-y-1.5 text-[12.5px] text-zinc-200">
                    <label className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-[#121216] border border-white/[0.06] cursor-pointer">
                      <span>48-hour flash drop window</span>
                      <input
                        type="checkbox"
                        checked={isFlashSale}
                        onChange={(e) => setIsFlashSale(e.target.checked)}
                        className="accent-white"
                      />
                    </label>
                    <label className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-[#121216] border border-white/[0.06] cursor-pointer">
                      <span>Numbered collector edition</span>
                      <input
                        type="checkbox"
                        checked={isNumbered}
                        onChange={(e) => setIsNumbered(e.target.checked)}
                        className="accent-white"
                      />
                    </label>
                    <label className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-[#121216] border border-white/[0.06] cursor-pointer">
                      <span>VIP Vault password gate</span>
                      <input
                        type="checkbox"
                        checked={isVipLockedItem}
                        onChange={(e) => setIsVipLockedItem(e.target.checked)}
                        className="accent-white"
                      />
                    </label>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleCreateProduct}
                  disabled={isCreating || (artist.stats.money || 0) < selectedProdCost}
                  className="w-full py-3 rounded-full bg-white hover:bg-zinc-200 text-black font-medium text-[13px] transition-colors disabled:opacity-35"
                >
                  {isCreating
                    ? 'Submitting press order…'
                    : `Launch pre-order · $${selectedProdCost.toLocaleString()}`}
                </button>
                <p className="text-[11px] text-zinc-500 text-center">
                  Units ship automatically after {formatLeadTime(selectedLeadDays)} in production.
                </p>
              </div>
            </div>
          )}

          {/* ======================= INVENTORY ======================= */}
          {activeTab === 'Inventory' && (
            <div className="px-4 py-4 space-y-4 pb-16">
              {/* Simple Summary Row */}
              <div className="grid grid-cols-3 divide-x divide-white/[0.06] rounded-2xl bg-[#141417] py-3.5">
                <div className="px-3 text-center">
                  <span className="block text-[10.5px] text-zinc-500">Revenue</span>
                  <span className="block text-[14px] font-semibold tabular-nums text-white mt-0.5">
                    ${totalRevenue.toLocaleString()}
                  </span>
                </div>
                <div className="px-3 text-center">
                  <span className="block text-[10.5px] text-zinc-500">Pending</span>
                  <span className="block text-[14px] font-semibold tabular-nums text-zinc-200 mt-0.5">
                    {totalPending.toLocaleString()}
                  </span>
                </div>
                <div className="px-3 text-center">
                  <span className="block text-[10.5px] text-zinc-500">Shipped</span>
                  <span className="block text-[14px] font-semibold tabular-nums text-emerald-400 mt-0.5">
                    {totalShipped.toLocaleString()}
                  </span>
                </div>
              </div>

              {/* Clean SKU list */}
              <div className="space-y-2.5">
                {(artist.merch || []).length === 0 ? (
                  <div className="text-center py-14 px-6 bg-white/[0.02] rounded-2xl border border-white/[0.06] space-y-3">
                    <Package className="w-7 h-7 text-zinc-600 mx-auto" />
                    <p className="text-[13px] text-zinc-400">No items in inventory yet.</p>
                    <button
                      onClick={() => setActiveTab('Studio')}
                      className="px-4 py-2 rounded-full bg-white text-black font-medium text-[12px]"
                    >
                      Create merch
                    </button>
                  </div>
                ) : (
                  (artist.merch || []).map((item) => {
                    const leadBase = item.leadTimeDays || getLeadTimeDays(item.type, item.isBundle);
                    const daysLeft = item.manufacturingDaysLeft || 0;
                    const isManufacturing = daysLeft > 0;
                    const progressPct = isManufacturing
                      ? Math.max(8, Math.min(98, Math.round(((leadBase - daysLeft) / Math.max(1, leadBase)) * 100)))
                      : 100;
                    const shipped = item.shippedUnits ?? item.unitsSold ?? 0;
                    const pending = item.pendingUnits || 0;

                    return (
                      <div
                        key={item.id}
                        className="bg-[#141417] rounded-2xl p-3.5 space-y-3"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 shrink-0 rounded-xl overflow-hidden bg-black/40 flex items-center justify-center">
                            <MerchMockup item={item} size="sm" className="!w-full !h-full !p-1" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <h4 className="text-[13px] font-medium text-white truncate">
                              {item.name}
                            </h4>
                            <p className="text-[11px] text-zinc-500 flex items-center gap-1.5 mt-0.5 tabular-nums">
                              <span>{item.stock.toLocaleString()} left</span>
                              <span>·</span>
                              {isManufacturing ? (
                                <span className="text-zinc-300">Ships in {daysLeft}d</span>
                              ) : (
                                <span className="text-emerald-400">In stock</span>
                              )}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="block text-[13px] font-semibold tabular-nums text-white">
                              ${(item.totalRevenue || 0).toLocaleString()}
                            </span>
                            <span className="block text-[10.5px] text-zinc-500 tabular-nums">
                              {shipped.toLocaleString()} sold
                            </span>
                          </div>
                        </div>

                        {isManufacturing && (
                          <div className="w-full h-1 rounded-full bg-white/[0.07] overflow-hidden">
                            <div
                              className="h-full bg-white rounded-full transition-all duration-500"
                              style={{ width: `${progressPct}%` }}
                            />
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-2 pt-0.5">
                          <span className="text-[11px] text-zinc-500 tabular-nums truncate">
                            {pending > 0 ? `${pending.toLocaleString()} pre-ordered` : `Restock (${formatLeadTime(leadBase)})`}
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {[500, 1000, 5000, 10000].map((qty) => (
                              <button
                                key={qty}
                                onClick={() => handleRestock(item.id, qty)}
                                disabled={(artist.stats.money || 0) < (qty * item.costPerUnit)}
                                className="px-2.5 py-1 rounded-full bg-white/[0.07] hover:bg-white hover:text-black text-zinc-200 text-[11px] font-medium tabular-nums transition-colors disabled:opacity-25"
                              >
                                +{qty >= 1000 ? `${qty / 1000}k` : qty}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

        </div>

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
          onUnlock={() => {
            setIsVipUnlocked(true);
            setSelectedCategory('Limited');
          }}
          artist={artist}
          addNotification={addNotification}
        />

      </div>
    </div>
  );
};

export default MerchStoreApp;
