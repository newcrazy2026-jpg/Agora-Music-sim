import React, { useMemo, useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArtistProfile,
  ReleaseType,
  Song,
  deduplicateTweets,
} from '../types';
import {
  Music,
  Search,
  Star,
  Play,
  Pause,
  ChevronLeft,
  ChevronRight,
  Volume2,
  VolumeX,
  Receipt,
  Check,
  Download,
  BarChart3,
  Tag,
  Library,
  ShieldAlert,
  X,
  SlidersHorizontal,
  Video,
  Bell,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import { REAL_ARTISTS, getAlbumCoverArt, getSongCoverArt } from '../constants';
import {
  ITUNES_ALBUM_PRICE_TIERS,
  ITUNES_SINGLE_PRICE_TIERS,
  ItunesChartEntry,
  ItunesRegion,
  buildItunesTopCharts,
  generateItunesPriceChartDataTweet,
  getEffectiveAlbumItunesPrice,
  getEffectiveSongItunesPrice,
  isProjectReleaseType,
  normalizeItunesGenre,
} from '../src/utils/itunesCharts';

interface ITunesAppProps {
  artist: ArtistProfile;
  onUpdateArtist: (updated: ArtistProfile) => void;
  onBack: () => void;
}

interface iTunesReview {
  id: string;
  songTitle: string;
  author: string;
  stars: number;
  headline: string;
  content: string;
  date: string;
}

interface PreviewTrack {
  id: string;
  title: string;
  artistName: string;
  coverArt: string;
}

type BottomTab = 'Music' | 'Charts' | 'Search' | 'Artist' | 'Library';

const GENRE_FILTERS = [
  'All',
  'Pop',
  'Hip-Hop/Rap',
  'R&B/Soul',
  'Country',
  'Alternative',
  'Rock',
];

const FALLBACK_ARTWORK = '';

const ArtworkTile: React.FC<{
  src?: string | null;
  alt: string;
  className?: string;
}> = ({ src, alt, className = 'w-12 h-12 rounded-lg' }) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={`${className} bg-gradient-to-br from-[#FF2D55] via-[#AF52DE] to-[#007AFF] flex items-center justify-center text-white shrink-0`}
        aria-label={alt}
      >
        <Music className="w-1/2 h-1/2 opacity-90" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${className} object-cover bg-[#E5E5EA] shrink-0`}
    />
  );
};

export const ITunesApp: React.FC<ITunesAppProps> = ({
  artist,
  onUpdateArtist,
  onBack,
}) => {
  // Bottom Tab Bar navigation (real iOS iTunes Store style)
  const [activeTab, setActiveTab] = useState<BottomTab>('Music');

  // Charts view controls
  const [chartType, setChartType] = useState<'songs' | 'albums'>('songs');
  const [chartRegion, setChartRegion] = useState<ItunesRegion>('USA');
  const [chartGenre, setChartGenre] = useState<string>('All');

  // Artist Storefront & Pricing view controls
  const [artistTabMode, setArtistTabMode] = useState<'store' | 'pricing'>('store');
  const [selectedStoreArtistName, setSelectedStoreArtistName] = useState<string>(artist.name);
  const [artistPricingScope, setArtistPricingScope] = useState<'songs' | 'albums'>('songs');
  const [expandedPricingId, setExpandedPricingId] = useState<string | null>(null);
  const [localPurchasedIds, setLocalPurchasedIds] = useState<Set<string>>(() => new Set(artist.itunesPurchasedIds || []));
  const [preOrderedIds, setPreOrderedIds] = useState<Set<string>>(() => new Set());
  const [followedStoreArtists, setFollowedStoreArtists] = useState<Set<string>>(() => new Set([artist.name]));

  const purchasedIds = useMemo(() => {
    const combined = new Set(localPurchasedIds);
    (artist.itunesPurchasedIds || []).forEach((id) => combined.add(id));
    return combined;
  }, [localPurchasedIds, artist.itunesPurchasedIds]);

  const openArtistStorefront = (artistName: string) => {
    setSelectedStoreArtistName(artistName);
    setArtistTabMode('store');
    setActiveTab('Artist');
  };

  // Search view state
  const [searchQuery, setSearchQuery] = useState('');

  // Audio Preview Player states
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTrack, setCurrentTrack] = useState<PreviewTrack | null>(null);
  const [playbackProgress, setPlaybackProgress] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [timerText, setTimerText] = useState('0:00');

  // Purchase / Campaign Modal states
  const [purchaseItem, setPurchaseItem] = useState<{
    song?: Song;
    album?: { title: string; cover: string | null; sales: number; type?: ReleaseType };
    unitPrice: number;
  } | null>(null);
  const [purchaseCopies, setPurchaseCopies] = useState<1 | 5 | 25 | 100>(1);
  const [isProcessingPurchase, setIsProcessingPurchase] = useState(false);
  const [completedInvoice, setCompletedInvoice] = useState<{
    id: string;
    date: string;
    amount: number;
    copies: number;
    chartEligibleCopies: number;
    filteredBulkCopies: number;
    serviceCharge: number;
    total: number;
    artistRoyalty: number;
  } | null>(null);

  // Reviews composer
  const [newReviewStars, setNewReviewStars] = useState(5);
  const [newReviewHeadline, setNewReviewHeadline] = useState('Instant Classic!');
  const [newReviewContent, setNewReviewContent] = useState('');
  const [selectedReviewSong, setSelectedReviewSong] = useState<string>('All Released Songs');

  // Toast message
  const [appNotification, setAppNotification] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setAppNotification(msg);
    setTimeout(() => {
      setAppNotification((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const formatNumber = (num: number) => {
    if (!num) return '0';
    if (num >= 1000000) return (num / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
    return num.toLocaleString();
  };

  const releasedSongs = useMemo(
    () => (artist.songs || []).filter((s) => s.status === 'Released'),
    [artist.songs]
  );

  const scheduledSongs = useMemo(
    () => (artist.songs || []).filter((s) => s.status === 'Scheduled'),
    [artist.songs]
  );

  const playerAlbums = useMemo(() => {
    const groups: Record<
      string,
      {
        title: string;
        cover: string | null;
        type: ReleaseType;
        sales: number;
        year: number;
        genre: string;
        tracks: Song[];
      }
    > = {};

    releasedSongs.forEach((s) => {
      if (isProjectReleaseType(s.releaseType)) {
        const projectTitle = (s.projectTitle || '').trim() || s.title;
        if (!groups[projectTitle]) {
          groups[projectTitle] = {
            title: projectTitle,
            cover: s.coverArt || s.originalCoverArt || null,
            type: s.releaseType || ReleaseType.ALBUM,
            sales: 0,
            year: s.releaseDate?.year || artist.currentYear || 2026,
            genre: normalizeItunesGenre(s.genre),
            tracks: [],
          };
        }
        groups[projectTitle].sales += s.itunesSales || 0;
        groups[projectTitle].tracks.push(s);
      }
    });

    return Object.values(groups).sort((a, b) => b.sales - a.sales);
  }, [releasedSongs, artist.currentYear]);

  const scheduledAlbums = useMemo(() => {
    const groups: Record<
      string,
      {
        title: string;
        cover: string | null;
        type: ReleaseType;
        year: number;
        genre: string;
        tracks: Song[];
      }
    > = {};

    scheduledSongs.forEach((s) => {
      if (isProjectReleaseType(s.releaseType)) {
        const projectTitle = (s.projectTitle || '').trim() || s.title;
        if (!groups[projectTitle]) {
          groups[projectTitle] = {
            title: projectTitle,
            cover: s.coverArt || s.originalCoverArt || null,
            type: s.releaseType || ReleaseType.ALBUM,
            year: s.releaseDate?.year || artist.currentYear || 2026,
            genre: normalizeItunesGenre(s.genre),
            tracks: [],
          };
        }
        groups[projectTitle].tracks.push(s);
      }
    });

    return Object.values(groups);
  }, [scheduledSongs, artist.currentYear]);

  // Real Top 100 Songs & Top 100 Albums Charts (Player + Real Artists)
  const topSongsChart = useMemo(
    () => buildItunesTopCharts(artist, 'songs', chartRegion, chartGenre),
    [artist, chartRegion, chartGenre]
  );

  const topAlbumsChart = useMemo(
    () => buildItunesTopCharts(artist, 'albums', chartRegion, chartGenre),
    [artist, chartRegion, chartGenre]
  );

  // Unfiltered US Top Songs/Albums for Storefront shelves
  const storefrontSongs = useMemo(
    () => buildItunesTopCharts(artist, 'songs', 'USA', 'All'),
    [artist]
  );

  const storefrontAlbums = useMemo(
    () => buildItunesTopCharts(artist, 'albums', 'USA', 'All'),
    [artist]
  );

  const discountedSteals = useMemo(
    () => [
      ...storefrontSongs.filter((e) => e.isDiscounted),
      ...storefrontAlbums.filter((e) => e.isDiscounted),
    ].slice(0, 12),
    [storefrontSongs, storefrontAlbums]
  );

  // Unified Search Results (Player catalog + REAL_ARTISTS songs/albums)
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { songs: [] as ItunesChartEntry[], albums: [] as ItunesChartEntry[] };

    const matchingSongs: ItunesChartEntry[] = [];
    const matchingAlbums: ItunesChartEntry[] = [];
    const seenIds = new Set<string>();

    // First collect from current top charts (includes player + top real entries)
    storefrontSongs.forEach((item) => {
      if (
        item.title.toLowerCase().includes(q) ||
        item.artistName.toLowerCase().includes(q) ||
        item.genre.toLowerCase().includes(q)
      ) {
        seenIds.add(item.id);
        matchingSongs.push(item);
      }
    });

    storefrontAlbums.forEach((item) => {
      if (
        item.title.toLowerCase().includes(q) ||
        item.artistName.toLowerCase().includes(q) ||
        item.genre.toLowerCase().includes(q)
      ) {
        seenIds.add(item.id);
        matchingAlbums.push(item);
      }
    });

    // Also include deeper REAL_ARTISTS entries that didn't land in top 100
    REAL_ARTISTS.forEach((ra) => {
      const canonical =
        ra.name === 'Sexxy Red' ? 'Sexyy Red' : ra.name === 'Chxrry22' ? 'Chxrry' : ra.name;
      (ra.songs || []).forEach((sTitle) => {
        const id = `real-song-${canonical}-${sTitle}`;
        if (seenIds.has(id)) return;
        if (
          sTitle.toLowerCase().includes(q) ||
          canonical.toLowerCase().includes(q)
        ) {
          seenIds.add(id);
          matchingSongs.push({
            id,
            rank: 0,
            movement: 0,
            isNew: false,
            title: sTitle,
            artistName: canonical,
            albumTitle: ra.albums?.[0] || `${sTitle} - Single`,
            genre: 'Pop',
            coverArt: getSongCoverArt(ra.name, sTitle, ra.photo),
            price: 1.29,
            originalPrice: 1.29,
            isDiscounted: false,
            isExplicit: false,
            isPlayer: false,
            dailySales: 0,
            totalSales: 0,
          });
        }
      });

      (ra.albums || []).forEach((aTitle) => {
        const id = `real-album-${canonical}-${aTitle}`;
        if (seenIds.has(id)) return;
        if (
          aTitle.toLowerCase().includes(q) ||
          canonical.toLowerCase().includes(q)
        ) {
          seenIds.add(id);
          matchingAlbums.push({
            id,
            rank: 0,
            movement: 0,
            isNew: false,
            title: aTitle,
            artistName: canonical,
            albumTitle: aTitle,
            genre: 'Pop',
            coverArt: getAlbumCoverArt(ra.name, aTitle, ra.photo),
            price: 9.99,
            originalPrice: 9.99,
            isDiscounted: false,
            isExplicit: false,
            isPlayer: false,
            dailySales: 0,
            totalSales: 0,
          });
        }
      });
    });

    return {
      songs: matchingSongs.slice(0, 30),
      albums: matchingAlbums.slice(0, 20),
    };
  }, [searchQuery, storefrontSongs, storefrontAlbums]);

  // 90-second iTunes Preview Playback Ticker
  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    if (isPlaying && currentTrack) {
      interval = setInterval(() => {
        setPlaybackProgress((prev) => {
          if (prev >= 100) {
            setIsPlaying(false);
            return 0;
          }
          return prev + 1.2;
        });
      }, 500);
    }
    return () => clearInterval(interval);
  }, [isPlaying, currentTrack]);

  useEffect(() => {
    if (!currentTrack) {
      setTimerText('0:00');
      return;
    }
    const elapsedSeconds = Math.min(90, Math.floor((playbackProgress / 100) * 90));
    const m = Math.floor(elapsedSeconds / 60);
    const s = elapsedSeconds % 60;
    setTimerText(`${m}:${s.toString().padStart(2, '0')}`);
  }, [playbackProgress, currentTrack]);

  const [reviewsList, setReviewsList] = useState<iTunesReview[]>([
    {
      id: 'rev-1',
      songTitle: 'Lead Single',
      author: 'applemusic_fan99',
      stars: 5,
      headline: 'Instant iTunes #1 classic',
      content:
        'Purchased the digital single immediately on release night. The vocal clarity and bridge hit so hard on lossless headphones.',
      date: 'Recent',
    },
    {
      id: 'rev-2',
      songTitle: 'Album Release',
      author: 'pop_charts_daily',
      stars: 5,
      headline: 'Worth every penny on the album chart',
      content:
        'Zero skips from start to finish. Supporting real pure sales right here on the iTunes Store.',
      date: 'Recent',
    },
    {
      id: 'rev-3',
      songTitle: 'Catalog Track',
      author: 'vinyl_and_itunes',
      stars: 4,
      headline: 'Crisp production & replay value',
      content:
        'Clean mix, standout chorus, and great value when discounted.',
      date: 'Recent',
    },
  ]);

  const handlePlayPreview = (track: PreviewTrack) => {
    if (currentTrack?.id === track.id) {
      setIsPlaying(!isPlaying);
    } else {
      setCurrentTrack(track);
      setIsPlaying(true);
      setPlaybackProgress(0);
    }
  };

  // Update Song Price / Discount + Post @chartdata Tweet with Profile Pic & Song Cover
  const handleSetSongPrice = (song: Song, newPrice: number) => {
    const currentPricing = getEffectiveSongItunesPrice(song, artist);
    if (Math.abs(currentPricing.price - newPrice) < 0.005) {
      showToast(`"${song.title}" is already set to $${newPrice.toFixed(2)}.`);
      return;
    }

    const baseOriginal = newPrice < 1.29 ? Math.max(currentPricing.originalPrice, 1.29) : newPrice;
    const isDiscount = newPrice < baseOriginal;

    const updatedSongs = artist.songs.map((s) =>
      s.id === song.id
        ? {
            ...s,
            itunesPrice: newPrice,
            itunesOriginalPrice: baseOriginal,
            isItunesDiscounted: isDiscount,
          }
        : s
    );

    const songCover =
      song.coverArt ||
      song.originalCoverArt ||
      artist.profilePic ||
      '';

    const memberMatch =
      song.memberId && artist.groupMembers
        ? artist.groupMembers.find((m) => m.id === song.memberId)
        : undefined;

    const priceTweet = generateItunesPriceChartDataTweet(artist, {
      type: 'song',
      title: song.title,
      coverArt: songCover,
      newPrice,
      originalPrice: currentPricing.price,
      isDiscount: newPrice < currentPricing.price || isDiscount,
      memberId: song.memberId,
      customArtistName: memberMatch?.name || song.artistName || artist.name,
      customArtistPic: memberMatch?.avatar || artist.profilePic,
    });

    onUpdateArtist({
      ...artist,
      songs: updatedSongs,
      tweets: deduplicateTweets([priceTweet, ...(artist.tweets || [])]),
    });

    showToast(
      isDiscount
        ? `"${song.title}" discounted to $${newPrice.toFixed(2)} — posted by @chartdata`
        : `"${song.title}" priced at $${newPrice.toFixed(2)} — posted by @chartdata`
    );
  };

  // Update Album Price / Discount + Post @chartdata Tweet with Profile Pic & Album Cover
  const handleSetAlbumPrice = (
    album: { title: string; cover: string | null; type: ReleaseType; tracks: Song[] },
    newPrice: number
  ) => {
    const currentPricing = getEffectiveAlbumItunesPrice(album.title, artist, album.type);
    if (Math.abs(currentPricing.price - newPrice) < 0.005) {
      showToast(`"${album.title}" is already set to $${newPrice.toFixed(2)}.`);
      return;
    }

    const standardDefault = album.type === ReleaseType.EP ? 6.99 : 9.99;
    const baseOriginal =
      newPrice < standardDefault
        ? Math.max(currentPricing.originalPrice, standardDefault)
        : newPrice;
    const isDiscount = newPrice < baseOriginal;
    const currentTotalDay =
      (artist.currentYear || 2026) * 365 +
      (artist.currentMonth || 0) * 30 +
      (artist.currentDay || 1);

    const updatedAlbumPrices = {
      ...(artist.albumItunesPrices || {}),
      [album.title]: {
        price: newPrice,
        originalPrice: baseOriginal,
        isDiscounted: isDiscount,
        updatedDay: currentTotalDay,
      },
    };

    const albumCover = album.cover || artist.profilePic || '';
    const firstTrack = album.tracks[0];
    const memberMatch =
      firstTrack?.memberId && artist.groupMembers
        ? artist.groupMembers.find((m) => m.id === firstTrack.memberId)
        : undefined;

    const priceTweet = generateItunesPriceChartDataTweet(artist, {
      type: 'album',
      title: album.title,
      coverArt: albumCover,
      newPrice,
      originalPrice: currentPricing.price,
      isDiscount: newPrice < currentPricing.price || isDiscount,
      memberId: firstTrack?.memberId || null,
      customArtistName: memberMatch?.name || artist.name,
      customArtistPic: memberMatch?.avatar || artist.profilePic,
    });

    onUpdateArtist({
      ...artist,
      albumItunesPrices: updatedAlbumPrices,
      tweets: deduplicateTweets([priceTweet, ...(artist.tweets || [])]),
    });

    showToast(
      isDiscount
        ? `"${album.title}" discounted to $${newPrice.toFixed(2)} — posted by @chartdata`
        : `"${album.title}" priced at $${newPrice.toFixed(2)} — posted by @chartdata`
    );
  };

  // Start Purchase Modal for Player Track / Album or preview prompt for real catalog items
  const handlePriceButtonAction = (entry: ItunesChartEntry) => {
    if (entry.isPlayer && entry.playerSong) {
      setPurchaseItem({ song: entry.playerSong, unitPrice: entry.price });
      setPurchaseCopies(1);
      setCompletedInvoice(null);
      return;
    }
    if (entry.isPlayer && entry.playerAlbum) {
      setPurchaseItem({
        album: {
          title: entry.playerAlbum.title,
          cover: entry.playerAlbum.cover,
          sales: entry.playerAlbum.sales,
          type: entry.playerAlbum.type,
        },
        unitPrice: entry.price,
      });
      setPurchaseCopies(1);
      setCompletedInvoice(null);
      return;
    }

    // Real catalog entry
    handlePlayPreview({
      id: entry.id,
      title: entry.title,
      artistName: entry.artistName,
      coverArt: entry.coverArt,
    });
    showToast(`Previewing "${entry.title}" by ${entry.artistName} ($${entry.price.toFixed(2)})`);
  };

  const handleConfirmPurchase = () => {
    if (!purchaseItem) return;
    setIsProcessingPurchase(true);

    const price = purchaseItem.unitPrice;
    const totalRawCost = parseFloat((price * purchaseCopies).toFixed(2));
    const networkServiceCharge = parseFloat((totalRawCost * 0.05).toFixed(2));
    const grandTotal = parseFloat((totalRawCost + networkServiceCharge).toFixed(2));
    const artistEarnedRoyalty = parseFloat((totalRawCost * 0.7).toFixed(2));

    let chartEligibleCopies = 1;
    if (purchaseCopies === 1) chartEligibleCopies = 1;
    else if (purchaseCopies === 5) chartEligibleCopies = 1;
    else if (purchaseCopies === 25) chartEligibleCopies = 2;
    else if (purchaseCopies === 100) chartEligibleCopies = 4;
    const filteredBulkCopies = purchaseCopies - chartEligibleCopies;

    setTimeout(() => {
      let updatedSongs = [...artist.songs];

      const applySalesToSong = (s: Song): Song => {
        const updatedSalesGains = [...(s.dailySalesGains || [])];
        if (updatedSalesGains.length > 0) {
          updatedSalesGains[updatedSalesGains.length - 1] += chartEligibleCopies;
        }
        const updatedUsaSalesGains = [...(s.dailyUsaSalesGains || [])];
        if (updatedUsaSalesGains.length > 0) {
          updatedUsaSalesGains[updatedUsaSalesGains.length - 1] += chartEligibleCopies;
        }
        const updatedItunesSalesGains = [...(s.dailyItunesSalesGains || [])];
        if (updatedItunesSalesGains.length > 0) {
          updatedItunesSalesGains[updatedItunesSalesGains.length - 1] += purchaseCopies;
        }
        const updatedBulkFiltered = [...(s.dailyBulkFilteredSales || [])];
        if (updatedBulkFiltered.length > 0) {
          updatedBulkFiltered[updatedBulkFiltered.length - 1] += filteredBulkCopies;
        } else if (filteredBulkCopies > 0) {
          updatedBulkFiltered.push(filteredBulkCopies);
        }

        return {
          ...s,
          itunesSales: (s.itunesSales || 0) + purchaseCopies,
          sales: (s.sales || 0) + purchaseCopies,
          usaSales: (s.usaSales || 0) + chartEligibleCopies,
          bulkFilteredSalesCount: (s.bulkFilteredSalesCount || 0) + filteredBulkCopies,
          dailySalesGains: updatedSalesGains,
          dailyUsaSalesGains: updatedUsaSalesGains,
          dailyItunesSalesGains: updatedItunesSalesGains,
          dailyBulkFilteredSales: updatedBulkFiltered,
        };
      };

      if (purchaseItem.song) {
        updatedSongs = artist.songs.map((s) =>
          s.id === purchaseItem.song?.id ? applySalesToSong(s) : s
        );
      } else if (purchaseItem.album) {
        updatedSongs = artist.songs.map((s) =>
          s.projectTitle === purchaseItem.album?.title ? applySalesToSong(s) : s
        );
      }

      const fansFormulaGain = purchaseCopies * (purchaseItem.song ? 25 : 180);
      const followersFormulaGain = purchaseCopies * (purchaseItem.song ? 45 : 320);

      const newlyPurchasedId = purchaseItem.song
        ? `song-${purchaseItem.song.id}`
        : purchaseItem.album
        ? `album-${purchaseItem.album.title}`
        : null;
      const nextPurchasedList = Array.from(
        new Set([...(artist.itunesPurchasedIds || []), ...(newlyPurchasedId ? [newlyPurchasedId] : [])])
      );
      if (newlyPurchasedId) {
        setLocalPurchasedIds((prev) => {
          const next = new Set(prev);
          next.add(newlyPurchasedId);
          return next;
        });
      }

      onUpdateArtist({
        ...artist,
        songs: updatedSongs,
        itunesPurchasedIds: nextPurchasedList,
        stats: {
          ...artist.stats,
          followers: (artist.stats.followers || 0) + fansFormulaGain,
          twitterFollowers: (artist.stats.twitterFollowers || 0) + followersFormulaGain,
          money: Math.max(
            0,
            parseFloat(
              ((artist.stats.money || 0) - grandTotal + artistEarnedRoyalty).toFixed(2)
            )
          ),
        },
      });

      setCompletedInvoice({
        id: `ITN-${Math.floor(100000 + Math.random() * 900000)}-AP`,
        date:
          new Date().toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          }) +
          ' ' +
          new Date().toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
          }),
        amount: totalRawCost,
        copies: purchaseCopies,
        chartEligibleCopies,
        filteredBulkCopies,
        serviceCharge: networkServiceCharge,
        total: grandTotal,
        artistRoyalty: artistEarnedRoyalty,
      });

      setIsProcessingPurchase(false);
      showToast(
        filteredBulkCopies > 0
          ? `Bought ${purchaseCopies} copies ($${artistEarnedRoyalty.toFixed(2)} earned, ${chartEligibleCopies} chart-eligible).`
          : `Purchased 1 verified copy ($${artistEarnedRoyalty.toFixed(2)} royalties credited).`
      );
    }, 650);
  };

  const handlePublishReview = () => {
    if (!newReviewContent.trim()) {
      showToast('Enter your review text before posting.');
      return;
    }
    const review: iTunesReview = {
      id: `custom-rev-${Date.now()}`,
      songTitle: selectedReviewSong,
      author: `${artist.name.toLowerCase().replace(/\s+/g, '')}_verified`,
      stars: newReviewStars,
      headline: newReviewHeadline || 'Great Release',
      content: newReviewContent.trim(),
      date: 'Just now',
    };
    setReviewsList((prev) => [review, ...prev]);
    setNewReviewContent('');
    showToast('Review submitted to iTunes Store.');
  };

  // Price button matching real iOS iTunes Store outlined blue button
  const renderPriceButton = (entry: ItunesChartEntry) => (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        handlePriceButtonAction(entry);
      }}
      className="min-h-[34px] min-w-[68px] px-2.5 py-1 rounded-md border border-[#007AFF] hover:bg-[#007AFF] text-[#007AFF] hover:text-white active:scale-95 transition-colors flex flex-col items-center justify-center shrink-0 tabular-nums"
    >
      {entry.isDiscounted && (
        <span className="text-[9px] leading-none line-through opacity-75">
          ${entry.originalPrice.toFixed(2)}
        </span>
      )}
      <span className="text-[12px] font-semibold leading-tight">
        ${entry.price.toFixed(2)}
      </span>
    </button>
  );

  // Hot Tracks 3-row columns for Music Storefront (signature iTunes Store pattern)
  const hotTrackColumns = useMemo(() => {
    const items = storefrontSongs.slice(0, 18);
    const cols: ItunesChartEntry[][] = [];
    for (let i = 0; i < items.length; i += 3) {
      cols.push(items.slice(i, i + 3));
    }
    return cols;
  }, [storefrontSongs]);

  // Active discounts count for Artist tab header
  const activeDiscountCount = useMemo(() => {
    const songDiscounts = releasedSongs.filter(
      (s) => getEffectiveSongItunesPrice(s, artist).isDiscounted
    ).length;
    const albumDiscounts = playerAlbums.filter(
      (a) => getEffectiveAlbumItunesPrice(a.title, artist, a.type).isDiscounted
    ).length;
    return songDiscounts + albumDiscounts;
  }, [releasedSongs, playerAlbums, artist]);

  const totalItunesSalesCount = useMemo(
    () => releasedSongs.reduce((acc, s) => acc + (s.itunesSales || 0), 0),
    [releasedSongs]
  );

  const estimatedTotalRoyalties = useMemo(() => {
    return releasedSongs.reduce((acc, s) => {
      const p = getEffectiveSongItunesPrice(s, artist).price;
      return acc + (s.itunesSales || 0) * p * 0.7;
    }, 0);
  }, [releasedSongs, artist]);

  // Helper to mark an NPC item/video as purchased
  const handleStorefrontPurchaseDirect = (itemId: string, title: string, price: number) => {
    if (purchasedIds.has(itemId)) {
      showToast(`"${title}" is already in your Purchased library.`);
      return;
    }
    const nextList = Array.from(new Set([...(artist.itunesPurchasedIds || []), itemId]));
    setLocalPurchasedIds((prev) => {
      const next = new Set(prev);
      next.add(itemId);
      return next;
    });
    onUpdateArtist({
      ...artist,
      itunesPurchasedIds: nextList,
    });
    showToast(`Purchased "${title}" for $${price.toFixed(2)} ✓`);
  };

  // Storefront data builder for ANY artist (Player or REAL_ARTISTS)
  const storefrontArtistData = useMemo(() => {
    const isPlayerArtist =
      selectedStoreArtistName.toLowerCase() === artist.name.toLowerCase();

    if (isPlayerArtist) {
      const topStoreSongs = [...releasedSongs]
        .sort((a, b) => (b.itunesSales || 0) - (a.itunesSales || 0))
        .map((s) => {
          const pricing = getEffectiveSongItunesPrice(s, artist);
          return {
            id: `song-${s.id}`,
            rawId: s.id,
            title: s.title,
            albumTitle: s.projectTitle || `${s.title} - Single`,
            cover: s.coverArt || s.originalCoverArt || artist.profilePic || null,
            price: pricing.price,
            originalPrice: pricing.originalPrice,
            isDiscounted: pricing.isDiscounted,
            isExplicit: Boolean(s.isExplicit),
            isPreOrder: false,
            playerSong: s,
          };
        });

      const scheduledStoreSongs = scheduledSongs.map((s) => ({
        id: `preorder-song-${s.id}`,
        rawId: s.id,
        title: s.title,
        albumTitle: s.projectTitle || `${s.title} - Single`,
        cover: s.coverArt || s.originalCoverArt || artist.profilePic || null,
        price: 1.29,
        originalPrice: 1.29,
        isDiscounted: false,
        isExplicit: Boolean(s.isExplicit),
        isPreOrder: true,
        playerSong: s,
      }));

      const topStoreAlbums = [
        ...scheduledAlbums.map((alb) => ({
          id: `preorder-album-${alb.title}`,
          title: alb.title,
          cover: alb.cover || artist.profilePic || null,
          year: alb.year,
          trackCount: alb.tracks.length,
          trackIds: alb.tracks.map((t) => `song-${t.id}`),
          price: alb.type === ReleaseType.EP ? 6.99 : 9.99,
          originalPrice: alb.type === ReleaseType.EP ? 6.99 : 9.99,
          isDiscounted: false,
          isExplicit: alb.tracks.some((t) => t.isExplicit),
          isPreOrder: true,
          type: alb.type,
          sales: 0,
        })),
        ...playerAlbums.map((alb) => {
          const pricing = getEffectiveAlbumItunesPrice(alb.title, artist, alb.type);
          return {
            id: `album-${alb.title}`,
            title: alb.title,
            cover: alb.cover || artist.profilePic || null,
            year: alb.year,
            trackCount: alb.tracks.length,
            trackIds: alb.tracks.map((t) => `song-${t.id}`),
            price: pricing.price,
            originalPrice: pricing.originalPrice,
            isDiscounted: pricing.isDiscounted,
            isExplicit: alb.tracks.some((t) => t.isExplicit),
            isPreOrder: false,
            type: alb.type,
            sales: alb.sales,
          };
        }),
      ];

      const storeVideos =
        artist.youtubeVideos && artist.youtubeVideos.length > 0
          ? artist.youtubeVideos.slice(0, 6).map((v) => ({
              id: `mv-${v.id}`,
              title: v.title,
              cover: v.thumbnail || artist.profilePic || null,
              price: 1.99,
            }))
          : releasedSongs.slice(0, 4).map((s) => ({
              id: `mv-${s.id}`,
              title: `${s.title} (Music Video)`,
              cover: s.coverArt || s.originalCoverArt || artist.profilePic || null,
              price: 1.99,
            }));

      return {
        isPlayer: true,
        name: artist.name,
        photo: artist.profilePic || artist.headerPic || null,
        genre: normalizeItunesGenre(artist.mainGenre),
        songs: [...scheduledStoreSongs, ...topStoreSongs],
        albums: topStoreAlbums,
        videos: storeVideos,
        avgRating: reviewsList.length
          ? (
              reviewsList.reduce((acc, r) => acc + r.stars, 0) / reviewsList.length
            ).toFixed(1)
          : '4.9',
        ratingCount: Math.max(142, totalItunesSalesCount + reviewsList.length * 38),
        starBreakdown: [
          { stars: 5, pct: 84 },
          { stars: 4, pct: 11 },
          { stars: 3, pct: 3 },
          { stars: 2, pct: 1 },
          { stars: 1, pct: 1 },
        ],
        reviews: reviewsList.slice(0, 4),
      };
    }

    // Match NPC artist from REAL_ARTISTS
    const npc =
      REAL_ARTISTS.find(
        (r) =>
          r.name.toLowerCase() === selectedStoreArtistName.toLowerCase() ||
          (selectedStoreArtistName === 'Sexyy Red' && r.name === 'Sexxy Red') ||
          (selectedStoreArtistName === 'Chxrry' && r.name === 'Chxrry22')
      ) || REAL_ARTISTS[0];

    const npcCanonical =
      npc.name === 'Sexxy Red' ? 'Sexyy Red' : npc.name === 'Chxrry22' ? 'Chxrry' : npc.name;

    const inferredGenre = normalizeItunesGenre(artist.mainGenre);
    const npcIdx = REAL_ARTISTS.findIndex((r) => r.name === npc.name);
    const pseudoPopularity = 78 + ((npcIdx >= 0 ? npcIdx : 3) % 18);

    const npcSongs = (npc.songs || []).map((title, idx) => ({
      id: `real-song-${npcCanonical}-${title}`,
      rawId: `real-song-${idx}`,
      title,
      albumTitle: npc.albums?.[0] || `${title} - Single`,
      cover: getSongCoverArt(npc.name, title, npc.photo),
      price: idx === 0 && pseudoPopularity > 85 ? 0.69 : 1.29,
      originalPrice: 1.29,
      isDiscounted: idx === 0 && pseudoPopularity > 85,
      isExplicit: inferredGenre === 'Hip-Hop/Rap' || idx % 3 === 0,
      isPreOrder: false,
      playerSong: undefined as Song | undefined,
    }));

    const npcAlbums = (npc.albums || []).map((aTitle, idx) => ({
      id: `real-album-${npcCanonical}-${aTitle}`,
      title: aTitle,
      cover: getAlbumCoverArt(npc.name, aTitle, npc.photo),
      year: artist.currentYear - idx,
      trackCount: 12 + idx * 2,
      trackIds: npcSongs.slice(0, 2).map((s) => s.id),
      price: idx === 1 ? 7.99 : 9.99,
      originalPrice: 9.99,
      isDiscounted: idx === 1,
      isExplicit: inferredGenre === 'Hip-Hop/Rap',
      isPreOrder: false,
      type: ReleaseType.ALBUM,
      sales: 0,
    }));

    const npcVideos = (npc.songs || []).slice(0, 3).map((title) => ({
      id: `real-mv-${npcCanonical}-${title}`,
      title: `${title} (Official Video)`,
      cover: getSongCoverArt(npc.name, title, npc.photo),
      price: 1.99,
    }));

    return {
      isPlayer: false,
      name: npcCanonical,
      photo: npc.photo,
      genre: inferredGenre,
      songs: npcSongs,
      albums: npcAlbums,
      videos: npcVideos,
      avgRating: '4.8',
      ratingCount: 1240 + pseudoPopularity * 29,
      starBreakdown: [
        { stars: 5, pct: 81 },
        { stars: 4, pct: 12 },
        { stars: 3, pct: 4 },
        { stars: 2, pct: 2 },
        { stars: 1, pct: 1 },
      ],
      reviews: [
        {
          id: `npc-rev-1-${npcCanonical}`,
          songTitle: npcAlbums[0]?.title || npcSongs[0]?.title || 'Release',
          author: 'itunes_chart_watcher',
          stars: 5,
          headline: `${npcCanonical} never misses`,
          content: `Immediate digital buy. Sound quality and vocal mixing on this ${inferredGenre} era are top tier.`,
          date: 'Recent',
        },
        {
          id: `npc-rev-2-${npcCanonical}`,
          songTitle: npcSongs[0]?.title || 'Lead Single',
          author: 'lossless_collector',
          stars: 5,
          headline: 'Replay button broken',
          content: `Worth adding straight to my permanent iTunes library.`,
          date: 'Recent',
        },
      ],
    };
  }, [
    selectedStoreArtistName,
    artist,
    releasedSongs,
    scheduledSongs,
    scheduledAlbums,
    playerAlbums,
    reviewsList,
    totalItunesSalesCount,
  ]);

  // Listeners Also Bought shelf
  const listenersAlsoBought = useMemo(() => {
    return REAL_ARTISTS.filter(
      (r) => r.name.toLowerCase() !== storefrontArtistData.name.toLowerCase()
    )
      .slice(0, 6)
      .map((r) => {
        const canonical = r.name === 'Sexxy Red' ? 'Sexyy Red' : r.name === 'Chxrry22' ? 'Chxrry' : r.name;
        const albumTitle = r.albums?.[0] || `${canonical} Essentials`;
        return {
          artistName: canonical,
          albumTitle,
          cover: getAlbumCoverArt(r.name, albumTitle, r.photo),
          price: 9.99,
        };
      });
  }, [storefrontArtistData.name]);

  return (
    <div className="h-full w-full bg-[#E5E5EA] flex justify-center overflow-hidden select-none">
    <div className="h-full w-full max-w-[430px] mx-auto bg-[#F2F2F7] text-[#1C1C1E] flex flex-col font-sans overflow-hidden relative border-x border-[#D1D1D6] shadow-2xl">
      {/* iOS Toast Notification */}
      <AnimatePresence>
        {appNotification && (
          <motion.div
            initial={{ opacity: 0, y: -24 }}
            animate={{ opacity: 1, y: 10 }}
            exit={{ opacity: 0, y: -16 }}
            className="absolute top-14 left-1/2 -translate-x-1/2 z-[120] max-w-[390px] w-[calc(100%-24px)] px-4 py-2.5 bg-[#1C1C1E]/95 text-white rounded-xl text-[12px] font-medium shadow-xl flex items-center gap-2"
          >
            <Check size={14} className="text-[#34C759] shrink-0" />
            <span className="truncate">{appNotification}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* STICKY TRANSLUCENT iOS NAVIGATION HEADER */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-xl border-b border-[#E5E5EA] px-3 h-13 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] min-w-[44px] -ml-1.5 px-2 flex items-center gap-1 text-[#007AFF] hover:opacity-75 active:opacity-50 font-medium text-[15px] whitespace-nowrap shrink-0"
          >
            <ChevronLeft size={20} strokeWidth={2.3} />
            <span>Home</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="w-6 h-6 rounded-md bg-gradient-to-tr from-[#FF2D55] via-[#FF375F] to-[#AF52DE] flex items-center justify-center text-white shadow-sm">
            <Star size={13} className="fill-current" />
          </div>
          <span className="text-[15px] font-semibold tracking-tight text-[#1C1C1E]">
            {activeTab === 'Music'
              ? 'iTunes Store'
              : activeTab === 'Charts'
              ? 'Top Charts'
              : activeTab === 'Search'
              ? 'Search'
              : activeTab === 'Artist'
              ? 'Artist Store'
              : 'Library & Reviews'}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              setArtistTabMode('pricing');
              setActiveTab('Artist');
            }}
            className="min-h-[36px] px-2 py-1 rounded-md text-[#007AFF] hover:bg-[#007AFF]/10 text-[12px] font-medium whitespace-nowrap flex items-center gap-1"
          >
            <Tag size={14} />
            <span>Pricing</span>
          </button>
        </div>
      </header>

      {/* MAIN SCROLLABLE VIEWPORT */}
      <div className="flex-1 overflow-y-auto overscroll-contain">
        <div className="w-full pb-20">
          {/* ==============================================================
              TAB 1: MUSIC STOREFRONT (Authentic iOS iTunes Storefront)
             ============================================================== */}
          {activeTab === 'Music' && (
            <div className="space-y-6 pt-3">
              {/* Top Large Editorial Title + Region */}
              <div className="px-4 flex items-end justify-between">
                <div>
                  <h1 className="text-[28px] font-bold tracking-tight text-[#1C1C1E] leading-tight">
                    Music
                  </h1>
                  <p className="text-[13px] text-[#8E8E93]">
                    Featured Releases &amp; New Hits
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('Charts')}
                  className="min-h-[44px] px-2 text-[14px] font-medium text-[#007AFF] flex items-center gap-0.5 whitespace-nowrap"
                >
                  <span>Top Charts</span>
                  <ChevronRight size={16} />
                </button>
              </div>

              {/* Hero Carousel Cards */}
              <div className="flex gap-3.5 overflow-x-auto px-4 pb-1 snap-x snap-mandatory no-scrollbar">
                {(playerAlbums.length > 0
                  ? [
                      ...playerAlbums.slice(0, 2).map((alb) => ({
                        id: `hero-p-${alb.title}`,
                        kicker: 'YOUR RELEASE',
                        title: alb.title,
                        subtitle: `${artist.name} · ${alb.tracks.length} Tracks`,
                        cover: alb.cover || artist.profilePic || FALLBACK_ARTWORK,
                        price: getEffectiveAlbumItunesPrice(alb.title, artist, alb.type).price,
                        onPress: () =>
                          setPurchaseItem({
                            album: {
                              title: alb.title,
                              cover: alb.cover,
                              sales: alb.sales,
                              type: alb.type,
                            },
                            unitPrice: getEffectiveAlbumItunesPrice(alb.title, artist, alb.type).price,
                          }),
                      })),
                      ...storefrontAlbums.slice(0, 4).map((alb) => ({
                        id: `hero-c-${alb.id}`,
                        kicker: alb.isDiscounted ? 'WEEKLY DEAL' : 'HOT ALBUM',
                        title: alb.title,
                        subtitle: `${alb.artistName} · ${alb.genre}`,
                        cover: alb.coverArt,
                        price: alb.price,
                        onPress: () => handlePriceButtonAction(alb),
                      })),
                    ]
                  : storefrontAlbums.slice(0, 5).map((alb) => ({
                      id: `hero-c-${alb.id}`,
                      kicker: alb.isDiscounted ? 'WEEKLY DEAL' : 'FEATURED ALBUM',
                      title: alb.title,
                      subtitle: `${alb.artistName} · ${alb.genre}`,
                      cover: alb.coverArt,
                      price: alb.price,
                      onPress: () => handlePriceButtonAction(alb),
                    }))
                ).map((card) => (
                  <button
                    key={card.id}
                    type="button"
                    onClick={card.onPress}
                    className="snap-start shrink-0 w-[300px] text-left group"
                  >
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[#007AFF] mb-0.5 truncate">
                      {card.kicker}
                    </p>
                    <p className="text-[18px] font-semibold text-[#1C1C1E] truncate leading-snug">
                      {card.title}
                    </p>
                    <p className="text-[14px] text-[#8E8E93] truncate mb-2">
                      {card.subtitle}
                    </p>
                    <div className="relative h-44 w-full rounded-xl overflow-hidden bg-[#E5E5EA] border border-black/5 shadow-sm">
                      <ArtworkTile
                        src={card.cover}
                        alt={card.title}
                        className="w-full h-full"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent flex items-end justify-between p-3.5">
                        <div className="min-w-0 pr-2">
                          <p className="text-white font-semibold text-[15px] truncate">
                            {card.title}
                          </p>
                          <p className="text-white/80 text-[12px] truncate">
                            {card.subtitle}
                          </p>
                        </div>
                        <span className="px-2.5 py-1 rounded-md bg-white/95 text-[#007AFF] text-[12px] font-bold shrink-0 tabular-nums">
                          ${card.price.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>

              {/* Hot Tracks Section (Authentic iOS horizontal 3-row columns) */}
              <section className="bg-white border-y border-[#E5E5EA] py-4">
                <div className="px-4 pb-2 flex items-center justify-between">
                  <h2 className="text-[20px] font-bold tracking-tight text-[#1C1C1E]">
                    Hot Tracks
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setChartType('songs');
                      setActiveTab('Charts');
                    }}
                    className="min-h-[44px] px-1 text-[14px] font-medium text-[#007AFF] flex items-center gap-0.5"
                  >
                    <span>See All</span>
                    <ChevronRight size={16} />
                  </button>
                </div>

                <div className="flex gap-4 overflow-x-auto px-4 snap-x snap-mandatory no-scrollbar">
                  {hotTrackColumns.map((col, colIdx) => (
                    <div
                      key={colIdx}
                      className="snap-start shrink-0 w-[320px] divide-y divide-[#E5E5EA]"
                    >
                      {col.map((entry) => (
                        <div
                          key={entry.id}
                          onClick={() =>
                            handlePlayPreview({
                              id: entry.id,
                              title: entry.title,
                              artistName: entry.artistName,
                              coverArt: entry.coverArt,
                            })
                          }
                          className="py-2.5 flex items-center gap-3 cursor-pointer active:bg-[#F2F2F7] transition-colors"
                        >
                          <span className="w-5 text-center text-[13px] font-semibold text-[#8E8E93] tabular-nums shrink-0">
                            {entry.rank}
                          </span>
                          <div className="relative w-12 h-12 shrink-0">
                            <ArtworkTile
                              src={entry.coverArt}
                              alt={entry.title}
                              className="w-12 h-12 rounded-lg"
                            />
                            {currentTrack?.id === entry.id && isPlaying && (
                              <div className="absolute inset-0 bg-black/45 rounded-lg flex items-center justify-center text-white">
                                <Pause size={16} className="fill-current" />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <p className="text-[15px] font-medium text-[#1C1C1E] truncate">
                                {entry.title}
                              </p>
                              {entry.isExplicit && (
                                <span className="shrink-0 w-3.5 h-3.5 rounded-[2px] bg-[#8E8E93] text-white text-[9px] font-bold flex items-center justify-center leading-none">
                                  E
                                </span>
                              )}
                            </div>
                            <p
                              onClick={(e) => {
                                e.stopPropagation();
                                openArtistStorefront(entry.artistName);
                              }}
                              className="text-[13px] text-[#007AFF] hover:underline truncate cursor-pointer"
                            >
                              {entry.artistName}
                              {entry.isPlayer ? ' · Yours' : ''}
                            </p>
                          </div>
                          {renderPriceButton(entry)}
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </section>

              {/* Top Albums Grid / Scroller */}
              <section className="bg-white border-y border-[#E5E5EA] py-4">
                <div className="px-4 pb-2 flex items-center justify-between">
                  <h2 className="text-[20px] font-bold tracking-tight text-[#1C1C1E]">
                    Top Albums
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setChartType('albums');
                      setActiveTab('Charts');
                    }}
                    className="min-h-[44px] px-1 text-[14px] font-medium text-[#007AFF] flex items-center gap-0.5"
                  >
                    <span>See All</span>
                    <ChevronRight size={16} />
                  </button>
                </div>

                <div className="flex gap-3.5 overflow-x-auto px-4 pb-1 snap-x snap-mandatory no-scrollbar">
                  {storefrontAlbums.slice(0, 12).map((alb) => (
                    <div
                      key={alb.id}
                      onClick={() => handlePriceButtonAction(alb)}
                      className="snap-start shrink-0 w-32 cursor-pointer group"
                    >
                      <div className="relative aspect-square w-full rounded-xl overflow-hidden border border-black/5 shadow-sm mb-2">
                        <ArtworkTile
                          src={alb.coverArt}
                          alt={alb.title}
                          className="w-full h-full"
                        />
                      </div>
                      <p className="text-[14px] font-medium text-[#1C1C1E] truncate leading-snug">
                        {alb.title}
                      </p>
                      <p
                        onClick={(e) => {
                          e.stopPropagation();
                          openArtistStorefront(alb.artistName);
                        }}
                        className="text-[12px] text-[#007AFF] hover:underline truncate"
                      >
                        {alb.artistName}
                      </p>
                      <p className="text-[12px] font-semibold text-[#007AFF] mt-0.5 tabular-nums">
                        {alb.isDiscounted && (
                          <span className="line-through text-[#8E8E93] mr-1.5 font-normal">
                            ${alb.originalPrice.toFixed(2)}
                          </span>
                        )}
                        ${alb.price.toFixed(2)}
                      </p>
                    </div>
                  ))}
                </div>
              </section>

              {/* Limited-Time Price Drops & Steals */}
              {discountedSteals.length > 0 && (
                <section className="bg-white border-y border-[#E5E5EA] py-4">
                  <div className="px-4 pb-2 flex items-center justify-between">
                    <div>
                      <h2 className="text-[20px] font-bold tracking-tight text-[#1C1C1E]">
                        Limited-Time Price Drops
                      </h2>
                      <p className="text-[12px] text-[#8E8E93]">
                        $0.69 Singles &amp; Discounted Albums
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('Artist')}
                      className="min-h-[44px] px-1 text-[14px] font-medium text-[#007AFF] whitespace-nowrap"
                    >
                      Manage Yours
                    </button>
                  </div>

                  <div className="divide-y divide-[#E5E5EA] px-4">
                    {discountedSteals.slice(0, 6).map((item) => (
                      <div
                        key={`steal-${item.id}`}
                        onClick={() =>
                          handlePlayPreview({
                            id: item.id,
                            title: item.title,
                            artistName: item.artistName,
                            coverArt: item.coverArt,
                          })
                        }
                        className="py-2.5 flex items-center gap-3 cursor-pointer"
                      >
                        <ArtworkTile
                          src={item.coverArt}
                          alt={item.title}
                          className="w-12 h-12 rounded-lg"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-[15px] font-medium text-[#1C1C1E] truncate">
                            {item.title}
                          </p>
                          <p className="text-[13px] text-[#8E8E93] truncate">
                            {item.artistName} · {item.genre}
                          </p>
                        </div>
                        {renderPriceButton(item)}
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}

          {/* ==============================================================
              TAB 2: CHARTS (Real Top 100 Songs & Top 100 Albums)
             ============================================================== */}
          {activeTab === 'Charts' && (
            <div className="pt-3 space-y-3">
              {/* Header + Segmented Controls */}
              <div className="px-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h1 className="text-[28px] font-bold tracking-tight text-[#1C1C1E]">
                    Top Charts
                  </h1>
                  <div className="flex bg-[#E5E5EA] p-0.5 rounded-lg shrink-0">
                    {(['USA', 'Worldwide', 'UK'] as ItunesRegion[]).map((reg) => (
                      <button
                        key={reg}
                        type="button"
                        onClick={() => setChartRegion(reg)}
                        className={`min-h-[34px] px-2.5 py-1 rounded-md text-[12px] font-semibold transition-all whitespace-nowrap ${
                          chartRegion === reg
                            ? 'bg-white text-[#1C1C1E] shadow-sm'
                            : 'text-[#636366] hover:text-[#1C1C1E]'
                        }`}
                      >
                        {reg}
                      </button>
                    ))}
                  </div>
                </div>

                {/* iOS Segmented Control: Top Songs | Top Albums */}
                <div className="bg-[#E5E5EA] p-1 rounded-xl grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    onClick={() => setChartType('songs')}
                    className={`min-h-[38px] rounded-lg text-[14px] font-semibold transition-all ${
                      chartType === 'songs'
                        ? 'bg-white text-[#1C1C1E] shadow-sm'
                        : 'text-[#636366]'
                    }`}
                  >
                    Top Songs
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartType('albums')}
                    className={`min-h-[38px] rounded-lg text-[14px] font-semibold transition-all ${
                      chartType === 'albums'
                        ? 'bg-white text-[#1C1C1E] shadow-sm'
                        : 'text-[#636366]'
                    }`}
                  >
                    Top Albums
                  </button>
                </div>

                {/* Genre Filter Bar */}
                <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                  {GENRE_FILTERS.map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setChartGenre(g)}
                      className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors border ${
                        chartGenre === g
                          ? 'bg-[#007AFF] text-white border-[#007AFF]'
                          : 'bg-white text-[#3A3A3C] border-[#E5E5EA] hover:bg-[#F2F2F7]'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>

              {/* Ranked Chart List */}
              <div className="bg-white border-y border-[#E5E5EA] divide-y divide-[#E5E5EA]">
                {(chartType === 'songs' ? topSongsChart : topAlbumsChart).length === 0 ? (
                  <div className="p-10 text-center text-[#8E8E93] text-[14px]">
                    No {chartType} charting in {chartGenre} right now.
                  </div>
                ) : (
                  (chartType === 'songs' ? topSongsChart : topAlbumsChart).map((entry) => (
                    <div
                      key={entry.id}
                      onClick={() =>
                        handlePlayPreview({
                          id: entry.id,
                          title: entry.title,
                          artistName: entry.artistName,
                          coverArt: entry.coverArt,
                        })
                      }
                      className={`px-4 py-3 flex items-center gap-3 cursor-pointer transition-colors ${
                        entry.isPlayer
                          ? 'bg-[#007AFF]/[0.05] hover:bg-[#007AFF]/[0.08]'
                          : 'hover:bg-[#F2F2F7]/60'
                      }`}
                    >
                      {/* Rank & Movement */}
                      <div className="w-8 flex flex-col items-center justify-center shrink-0 tabular-nums">
                        <span
                          className={`text-[15px] font-bold leading-none ${
                            entry.rank <= 3 ? 'text-[#FF2D55]' : 'text-[#1C1C1E]'
                          }`}
                        >
                          {entry.rank}
                        </span>
                        {entry.isNew ? (
                          <span className="text-[9px] font-bold text-[#007AFF] uppercase mt-1 leading-none">
                            NEW
                          </span>
                        ) : entry.movement > 0 ? (
                          <span className="text-[10px] font-semibold text-[#34C759] flex items-center mt-0.5 leading-none">
                            ▲{entry.movement}
                          </span>
                        ) : entry.movement < 0 ? (
                          <span className="text-[10px] font-semibold text-[#FF3B30] flex items-center mt-0.5 leading-none">
                            ▼{Math.abs(entry.movement)}
                          </span>
                        ) : (
                          <span className="text-[10px] text-[#AEAEB2] mt-0.5 leading-none">
                            —
                          </span>
                        )}
                      </div>

                      {/* Cover Artwork */}
                      <div className="relative w-12 h-12 shrink-0">
                        <ArtworkTile
                          src={entry.coverArt}
                          alt={entry.title}
                          className="w-12 h-12 rounded-lg"
                        />
                        {currentTrack?.id === entry.id && (
                          <div className="absolute inset-0 bg-black/45 rounded-lg flex items-center justify-center text-white">
                            {isPlaying ? (
                              <Pause size={16} className="fill-current" />
                            ) : (
                              <Play size={16} className="fill-current ml-0.5" />
                            )}
                          </div>
                        )}
                      </div>

                      {/* Track Info */}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <p className="text-[15px] font-semibold text-[#1C1C1E] truncate">
                            {entry.title}
                          </p>
                          {entry.isExplicit && (
                            <span className="shrink-0 w-3.5 h-3.5 rounded-[2px] bg-[#8E8E93] text-white text-[9px] font-bold flex items-center justify-center leading-none">
                              E
                            </span>
                          )}
                        </div>
                        <p
                          onClick={(e) => {
                            e.stopPropagation();
                            openArtistStorefront(entry.artistName);
                          }}
                          className="text-[13px] text-[#007AFF] hover:underline truncate cursor-pointer"
                        >
                          {entry.artistName}
                          {entry.isPlayer ? ' · Your Store ›' : ` · ${entry.genre}`}
                        </p>
                      </div>

                      {/* Authentic Outlined Blue Price Button */}
                      {renderPriceButton(entry)}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* ==============================================================
              TAB 3: SEARCH (Real iOS Search across Player & Real Catalog)
             ============================================================== */}
          {activeTab === 'Search' && (
            <div className="p-4 space-y-5">
              <div>
                <h1 className="text-[28px] font-bold tracking-tight text-[#1C1C1E] mb-3">
                  Search
                </h1>
                <div className="relative">
                  <Search className="w-4 h-4 text-[#8E8E93] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Artists, Songs, Albums & Genres"
                    className="w-full min-h-[44px] bg-[#E5E5EA]/85 focus:bg-white border border-transparent focus:border-[#007AFF] rounded-xl pl-10 pr-10 text-[15px] text-[#1C1C1E] placeholder:text-[#8E8E93] outline-none transition-all"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-[#8E8E93] hover:text-[#1C1C1E]"
                      aria-label="Clear search"
                    >
                      <X size={16} />
                    </button>
                  )}
                </div>
              </div>

              {!searchQuery.trim() ? (
                <div className="space-y-4">
                  <h2 className="text-[17px] font-semibold text-[#1C1C1E]">
                    Trending Searches
                  </h2>
                  <div className="bg-white rounded-xl border border-[#E5E5EA] divide-y divide-[#E5E5EA]">
                    {[
                      artist.name,
                      'Sabrina Carpenter',
                      'Kendrick Lamar',
                      'Taylor Swift',
                      'Billie Eilish',
                      'Chappell Roan',
                      'SZA',
                    ]
                      .filter(Boolean)
                      .map((term) => (
                        <button
                          key={term}
                          type="button"
                          onClick={() => setSearchQuery(term)}
                          className="w-full min-h-[46px] px-4 flex items-center justify-between text-left text-[15px] text-[#007AFF] hover:bg-[#F2F2F7]"
                        >
                          <span>{term}</span>
                          <ChevronRight size={16} className="text-[#C7C7CC]" />
                        </button>
                      ))}
                  </div>
                </div>
              ) : searchResults.songs.length === 0 && searchResults.albums.length === 0 ? (
                <div className="bg-white rounded-xl border border-[#E5E5EA] p-10 text-center space-y-1">
                  <p className="text-[16px] font-semibold text-[#1C1C1E]">
                    No Results for &ldquo;{searchQuery}&rdquo;
                  </p>
                  <p className="text-[13px] text-[#8E8E93]">
                    Try another song, album, or artist name on the iTunes Store.
                  </p>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Matching Artist Storefronts */}
                  {(() => {
                    const q = searchQuery.trim().toLowerCase();
                    const matchingArtists = [
                      ...(artist.name.toLowerCase().includes(q)
                        ? [{ name: artist.name, photo: artist.profilePic || '', genre: normalizeItunesGenre(artist.mainGenre), isPlayer: true }]
                        : []),
                      ...REAL_ARTISTS.filter((r) => r.name.toLowerCase().includes(q)).slice(0, 5).map((r) => ({
                        name: r.name === 'Sexxy Red' ? 'Sexyy Red' : r.name === 'Chxrry22' ? 'Chxrry' : r.name,
                        photo: r.photo,
                        genre: normalizeItunesGenre(artist.mainGenre),
                        isPlayer: false,
                      })),
                    ];
                    if (matchingArtists.length === 0) return null;
                    return (
                      <section>
                        <h2 className="text-[17px] font-bold text-[#1C1C1E] mb-2">
                          Artist Storefronts ({matchingArtists.length})
                        </h2>
                        <div className="bg-white rounded-xl border border-[#E5E5EA] divide-y divide-[#E5E5EA]">
                          {matchingArtists.map((a) => (
                            <div
                              key={a.name}
                              onClick={() => openArtistStorefront(a.name)}
                              className="px-4 py-2.5 flex items-center gap-3 cursor-pointer hover:bg-[#F2F2F7]"
                            >
                              <ArtworkTile src={a.photo} alt={a.name} className="w-11 h-11 rounded-full" />
                              <div className="min-w-0 flex-1">
                                <p className="text-[15px] font-semibold text-[#1C1C1E] truncate">{a.name}</p>
                                <p className="text-[12px] text-[#8E8E93] truncate">{a.genre} · Artist Page</p>
                              </div>
                              <ChevronRight size={16} className="text-[#007AFF]" />
                            </div>
                          ))}
                        </div>
                      </section>
                    );
                  })()}

                  {searchResults.songs.length > 0 && (
                    <section>
                      <h2 className="text-[17px] font-bold text-[#1C1C1E] mb-2">
                        Songs ({searchResults.songs.length})
                      </h2>
                      <div className="bg-white rounded-xl border border-[#E5E5EA] divide-y divide-[#E5E5EA]">
                        {searchResults.songs.map((entry) => (
                          <div
                            key={entry.id}
                            onClick={() =>
                              handlePlayPreview({
                                id: entry.id,
                                title: entry.title,
                                artistName: entry.artistName,
                                coverArt: entry.coverArt,
                              })
                            }
                            className="px-4 py-2.5 flex items-center gap-3 cursor-pointer"
                          >
                            <ArtworkTile
                              src={entry.coverArt}
                              alt={entry.title}
                              className="w-12 h-12 rounded-lg"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-[15px] font-medium text-[#1C1C1E] truncate">
                                {entry.title}
                              </p>
                              <p
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openArtistStorefront(entry.artistName);
                                }}
                                className="text-[13px] text-[#007AFF] hover:underline truncate cursor-pointer"
                              >
                                {entry.artistName}
                              </p>
                            </div>
                            {renderPriceButton(entry)}
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  {searchResults.albums.length > 0 && (
                    <section>
                      <h2 className="text-[17px] font-bold text-[#1C1C1E] mb-2">
                        Albums ({searchResults.albums.length})
                      </h2>
                      <div className="bg-white rounded-xl border border-[#E5E5EA] divide-y divide-[#E5E5EA]">
                        {searchResults.albums.map((entry) => (
                          <div
                            key={entry.id}
                            onClick={() => handlePriceButtonAction(entry)}
                            className="px-4 py-2.5 flex items-center gap-3 cursor-pointer"
                          >
                            <ArtworkTile
                              src={entry.coverArt}
                              alt={entry.title}
                              className="w-12 h-12 rounded-lg"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-[15px] font-medium text-[#1C1C1E] truncate">
                                {entry.title}
                              </p>
                              <p
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openArtistStorefront(entry.artistName);
                                }}
                                className="text-[13px] text-[#007AFF] hover:underline truncate cursor-pointer"
                              >
                                {entry.artistName} · Album
                              </p>
                            </div>
                            {renderPriceButton(entry)}
                          </div>
                        ))}
                      </div>
                    </section>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ==============================================================
              TAB 4: ARTIST STOREFRONT + REAL ITUNES PRICING MANAGER
             ============================================================== */}
          {activeTab === 'Artist' && (
            <div className="p-4 space-y-5">
              {/* Top Mode Switcher: Store Page | Manage Pricing */}
              <div className="bg-[#E5E5EA] p-1 rounded-xl grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() => setArtistTabMode('store')}
                  className={`min-h-[38px] rounded-lg text-[13px] font-semibold transition-all ${
                    artistTabMode === 'store'
                      ? 'bg-white text-[#1C1C1E] shadow-sm'
                      : 'text-[#636366]'
                  }`}
                >
                  Artist Store Page
                </button>
                <button
                  type="button"
                  onClick={() => setArtistTabMode('pricing')}
                  className={`min-h-[38px] rounded-lg text-[13px] font-semibold transition-all ${
                    artistTabMode === 'pricing'
                      ? 'bg-white text-[#1C1C1E] shadow-sm'
                      : 'text-[#636366]'
                  }`}
                >
                  Manage Pricing
                </button>
              </div>

              {artistTabMode === 'store' ? (
                /* ---------------------------------------------------------- */
                /* AUTHENTIC CLICKABLE iTUNES ARTIST STOREFRONT               */
                /* ---------------------------------------------------------- */
                <div className="space-y-5">
                  {!storefrontArtistData.isPlayer && (
                    <button
                      type="button"
                      onClick={() => setSelectedStoreArtistName(artist.name)}
                      className="text-[13px] font-medium text-[#007AFF] flex items-center gap-1"
                    >
                      <ChevronLeft size={15} />
                      <span>Back to {artist.name}&apos;s Storefront</span>
                    </button>
                  )}

                  {/* iOS iTunes Artist Header Banner */}
                  <div className="bg-white rounded-2xl border border-[#E5E5EA] p-4 flex items-center gap-3.5 shadow-sm">
                    <ArtworkTile
                      src={storefrontArtistData.photo}
                      alt={storefrontArtistData.name}
                      className="w-16 h-16 rounded-full border border-[#E5E5EA]"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-[#FF2D55]">
                        iTunes Store · {storefrontArtistData.genre}
                      </p>
                      <h1 className="text-[20px] font-bold text-[#1C1C1E] truncate">
                        {storefrontArtistData.name}
                      </h1>
                      <div className="flex items-center gap-1.5 text-[12px] text-[#8E8E93] tabular-nums">
                        <Star size={12} className="text-[#FF9500] fill-[#FF9500]" />
                        <span className="font-semibold text-[#1C1C1E]">{storefrontArtistData.avgRating}</span>
                        <span>({storefrontArtistData.ratingCount.toLocaleString()} Ratings)</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setFollowedStoreArtists((prev) => {
                          const next = new Set(prev);
                          if (next.has(storefrontArtistData.name)) {
                            next.delete(storefrontArtistData.name);
                            showToast(`Release alerts off for ${storefrontArtistData.name}`);
                          } else {
                            next.add(storefrontArtistData.name);
                            showToast(`Alert set for new ${storefrontArtistData.name} releases`);
                          }
                          return next;
                        });
                      }}
                      className={`min-h-[34px] px-3 rounded-full text-[12px] font-semibold flex items-center gap-1 shrink-0 transition-colors ${
                        followedStoreArtists.has(storefrontArtistData.name)
                          ? 'bg-[#007AFF] text-white'
                          : 'bg-[#F2F2F7] text-[#007AFF]'
                      }`}
                    >
                      <Bell size={12} />
                      <span>{followedStoreArtists.has(storefrontArtistData.name) ? 'Alert On' : 'Follow'}</span>
                    </button>
                  </div>

                  {/* TOP SONGS SHELF (with 30s Animated Equalizer + PURCHASED / PRE-ORDER) */}
                  <section className="bg-white rounded-2xl border border-[#E5E5EA] overflow-hidden">
                    <div className="px-4 py-3 border-b border-[#E5E5EA] flex items-center justify-between">
                      <h2 className="text-[18px] font-bold text-[#1C1C1E]">Top Songs</h2>
                      <span className="text-[12px] text-[#8E8E93]">Tap track for 30s preview</span>
                    </div>

                    {storefrontArtistData.songs.length === 0 ? (
                      <div className="p-8 text-center text-[13px] text-[#8E8E93]">
                        No singles released on iTunes yet.
                      </div>
                    ) : (
                      <div className="divide-y divide-[#E5E5EA]">
                        {storefrontArtistData.songs.slice(0, 10).map((songItem, idx) => {
                          const isPreviewing = currentTrack?.id === songItem.id && isPlaying;
                          const isPurchased = purchasedIds.has(songItem.id);
                          const isPreOrdered = preOrderedIds.has(songItem.id);

                          return (
                            <div
                              key={songItem.id}
                              onClick={() =>
                                handlePlayPreview({
                                  id: songItem.id,
                                  title: songItem.title,
                                  artistName: storefrontArtistData.name,
                                  coverArt: songItem.cover || '',
                                })
                              }
                              className="px-4 py-2.5 flex items-center gap-3 cursor-pointer hover:bg-[#F9F9FB] transition-colors"
                            >
                              <span className="w-5 text-center text-[13px] font-semibold text-[#8E8E93] tabular-nums shrink-0">
                                {isPreviewing ? (
                                  <span className="inline-flex items-end gap-0.5 h-3.5 justify-center">
                                    <span className="w-0.5 h-3 bg-[#FF2D55] animate-pulse rounded-full" />
                                    <span className="w-0.5 h-2 bg-[#FF2D55] animate-bounce rounded-full" />
                                    <span className="w-0.5 h-3.5 bg-[#FF2D55] animate-pulse rounded-full" />
                                  </span>
                                ) : (
                                  idx + 1
                                )}
                              </span>

                              <ArtworkTile
                                src={songItem.cover}
                                alt={songItem.title}
                                className="w-11 h-11 rounded-lg"
                              />

                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  <p className={`text-[14px] font-semibold truncate ${isPreviewing ? 'text-[#FF2D55]' : 'text-[#1C1C1E]'}`}>
                                    {songItem.title}
                                  </p>
                                  {songItem.isExplicit && (
                                    <span className="shrink-0 w-3.5 h-3.5 rounded-[2px] bg-[#8E8E93] text-white text-[9px] font-bold flex items-center justify-center leading-none">
                                      E
                                    </span>
                                  )}
                                </div>
                                <p className="text-[12px] text-[#8E8E93] truncate">
                                  {songItem.albumTitle}
                                  {isPreviewing ? ' · Playing 30s Preview' : ''}
                                </p>
                              </div>

                              {isPurchased ? (
                                <span className="min-h-[32px] px-2.5 rounded-md bg-[#E5E5EA] text-[#636366] text-[10px] font-bold flex items-center gap-1 shrink-0 uppercase">
                                  <Check size={12} strokeWidth={2.5} /> Purchased
                                </span>
                              ) : songItem.isPreOrder ? (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setPreOrderedIds((prev) => {
                                      const next = new Set(prev);
                                      next.add(songItem.id);
                                      return next;
                                    });
                                    showToast(`Pre-ordered "${songItem.title}" ($${songItem.price.toFixed(2)})`);
                                  }}
                                  className={`min-h-[32px] px-2.5 rounded-md text-[11px] font-bold shrink-0 uppercase ${
                                    isPreOrdered
                                      ? 'bg-[#34C759]/15 text-[#248A3D] border border-[#34C759]/40'
                                      : 'border border-[#007AFF] text-[#007AFF] hover:bg-[#007AFF] hover:text-white'
                                  }`}
                                >
                                  {isPreOrdered ? 'Pre-Ordered ✓' : `Pre-Order $${songItem.price.toFixed(2)}`}
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (songItem.playerSong) {
                                      setPurchaseItem({
                                        song: songItem.playerSong,
                                        unitPrice: songItem.price,
                                      });
                                      setPurchaseCopies(1);
                                      setCompletedInvoice(null);
                                    } else {
                                      handleStorefrontPurchaseDirect(songItem.id, songItem.title, songItem.price);
                                    }
                                  }}
                                  className="min-h-[34px] min-w-[66px] px-2.5 py-1 rounded-md border border-[#007AFF] hover:bg-[#007AFF] text-[#007AFF] hover:text-white text-[12px] font-semibold flex flex-col items-center justify-center shrink-0 tabular-nums transition-colors"
                                >
                                  {songItem.isDiscounted && (
                                    <span className="text-[9px] leading-none line-through opacity-75">
                                      ${songItem.originalPrice.toFixed(2)}
                                    </span>
                                  )}
                                  <span>${songItem.price.toFixed(2)}</span>
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>

                  {/* TOP ALBUMS SHELF (with PRE-ORDER & Complete My Album Credit Notice) */}
                  <section className="space-y-2.5">
                    <h2 className="text-[18px] font-bold text-[#1C1C1E] px-1">Top Albums</h2>
                    {storefrontArtistData.albums.length === 0 ? (
                      <div className="bg-white rounded-2xl border border-[#E5E5EA] p-6 text-center text-[13px] text-[#8E8E93]">
                        No albums listed yet.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {storefrontArtistData.albums.map((alb) => {
                          const isPurchased = purchasedIds.has(alb.id);
                          const isPreOrdered = preOrderedIds.has(alb.id);
                          const ownedSinglesCount = alb.trackIds.filter((tid) => purchasedIds.has(tid)).length;
                          const completeCredit = ownedSinglesCount > 0 ? Math.min(alb.price - 0.99, ownedSinglesCount * 1.29) : 0;
                          const effectiveAlbumPrice = Math.max(0.99, parseFloat((alb.price - completeCredit).toFixed(2)));

                          return (
                            <div
                              key={alb.id}
                              className="bg-white rounded-2xl border border-[#E5E5EA] p-3.5 space-y-2.5 shadow-sm"
                            >
                              <div className="flex items-center gap-3.5">
                                <ArtworkTile
                                  src={alb.cover}
                                  alt={alb.title}
                                  className="w-16 h-16 rounded-xl border border-black/5"
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5">
                                    <p className="text-[15px] font-bold text-[#1C1C1E] truncate">{alb.title}</p>
                                    {alb.isExplicit && (
                                      <span className="shrink-0 w-3.5 h-3.5 rounded-[2px] bg-[#8E8E93] text-white text-[9px] font-bold flex items-center justify-center leading-none">
                                        E
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-[12px] text-[#8E8E93] truncate">
                                    {alb.year} · {alb.trackCount} {alb.trackCount === 1 ? 'Song' : 'Songs'}
                                  </p>
                                </div>

                                {isPurchased ? (
                                  <span className="min-h-[34px] px-3 rounded-md bg-[#E5E5EA] text-[#636366] text-[10px] font-bold flex items-center gap-1 shrink-0 uppercase">
                                    <Check size={12} strokeWidth={2.5} /> Purchased
                                  </span>
                                ) : alb.isPreOrder ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setPreOrderedIds((prev) => {
                                        const next = new Set(prev);
                                        next.add(alb.id);
                                        return next;
                                      });
                                      showToast(`Pre-ordered album "${alb.title}" ($${alb.price.toFixed(2)})`);
                                    }}
                                    className={`min-h-[36px] px-3 rounded-md text-[11px] font-bold shrink-0 uppercase ${
                                      isPreOrdered
                                        ? 'bg-[#34C759]/15 text-[#248A3D] border border-[#34C759]/40'
                                        : 'border border-[#007AFF] text-[#007AFF] hover:bg-[#007AFF] hover:text-white'
                                    }`}
                                  >
                                    {isPreOrdered ? 'Pre-Ordered ✓' : `Pre-Order $${alb.price.toFixed(2)}`}
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (storefrontArtistData.isPlayer) {
                                        setPurchaseItem({
                                          album: {
                                            title: alb.title,
                                            cover: alb.cover,
                                            sales: alb.sales,
                                            type: alb.type,
                                          },
                                          unitPrice: effectiveAlbumPrice,
                                        });
                                        setPurchaseCopies(1);
                                        setCompletedInvoice(null);
                                      } else {
                                        handleStorefrontPurchaseDirect(alb.id, alb.title, effectiveAlbumPrice);
                                      }
                                    }}
                                    className="min-h-[36px] min-w-[72px] px-3 py-1 rounded-md border border-[#007AFF] hover:bg-[#007AFF] text-[#007AFF] hover:text-white text-[12px] font-semibold flex flex-col items-center justify-center shrink-0 tabular-nums transition-colors"
                                  >
                                    {(alb.isDiscounted || completeCredit > 0) && (
                                      <span className="text-[9px] leading-none line-through opacity-75">
                                        ${alb.originalPrice.toFixed(2)}
                                      </span>
                                    )}
                                    <span>${effectiveAlbumPrice.toFixed(2)}</span>
                                  </button>
                                )}
                              </div>

                              {/* Complete My Album Credit Notice */}
                              {!isPurchased && !alb.isPreOrder && completeCredit > 0 && (
                                <div className="px-3 py-2 rounded-xl bg-[#007AFF]/[0.08] border border-[#007AFF]/20 flex items-center justify-between gap-2 text-[11.5px] text-[#007AFF]">
                                  <span className="font-semibold flex items-center gap-1.5">
                                    <Sparkles size={13} />
                                    Complete My Album · {ownedSinglesCount} single{ownedSinglesCount > 1 ? 's' : ''} owned
                                  </span>
                                  <span className="font-bold tabular-nums">-${completeCredit.toFixed(2)} credit</span>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>

                  {/* MUSIC VIDEOS SHELF */}
                  {storefrontArtistData.videos.length > 0 && (
                    <section className="bg-white rounded-2xl border border-[#E5E5EA] py-3.5 space-y-2.5">
                      <div className="px-4 flex items-center justify-between">
                        <h2 className="text-[18px] font-bold text-[#1C1C1E] flex items-center gap-1.5">
                          <Video size={17} className="text-[#FF2D55]" />
                          <span>Music Videos</span>
                        </h2>
                        <span className="text-[12px] text-[#8E8E93]">HD Purchase</span>
                      </div>
                      <div className="flex gap-3 overflow-x-auto px-4 pb-1 no-scrollbar">
                        {storefrontArtistData.videos.map((mv) => {
                          const isPurchased = purchasedIds.has(mv.id);
                          return (
                            <div key={mv.id} className="w-44 shrink-0 space-y-1.5">
                              <div
                                onClick={() =>
                                  handlePlayPreview({
                                    id: mv.id,
                                    title: mv.title,
                                    artistName: storefrontArtistData.name,
                                    coverArt: mv.cover || '',
                                  })
                                }
                                className="aspect-video rounded-xl overflow-hidden bg-[#E5E5EA] relative cursor-pointer border border-black/5"
                              >
                                <ArtworkTile src={mv.cover} alt={mv.title} className="w-full h-full" />
                                <div className="absolute inset-0 bg-black/20 flex items-center justify-center">
                                  <div className="w-8 h-8 rounded-full bg-white/85 flex items-center justify-center text-[#1C1C1E] shadow">
                                    <Play size={13} className="fill-current ml-0.5" />
                                  </div>
                                </div>
                              </div>
                              <p className="text-[13px] font-semibold text-[#1C1C1E] truncate">{mv.title}</p>
                              {isPurchased ? (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase text-[#636366] bg-[#E5E5EA] px-2 py-0.5 rounded">
                                  <Check size={10} /> Purchased
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleStorefrontPurchaseDirect(mv.id, mv.title, mv.price)}
                                  className="px-2.5 py-0.5 rounded border border-[#007AFF] text-[#007AFF] hover:bg-[#007AFF] hover:text-white text-[11px] font-semibold tabular-nums transition-colors"
                                >
                                  ${mv.price.toFixed(2)}
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  )}

                  {/* CUSTOMER RATINGS 5-STAR BREAKDOWN & REVIEWS */}
                  <section className="bg-white rounded-2xl border border-[#E5E5EA] p-4 space-y-4">
                    <div className="flex items-center justify-between">
                      <h2 className="text-[18px] font-bold text-[#1C1C1E]">Ratings &amp; Reviews</h2>
                      <button
                        type="button"
                        onClick={() => setActiveTab('Library')}
                        className="text-[12px] font-semibold text-[#007AFF]"
                      >
                        Write a Review
                      </button>
                    </div>

                    <div className="flex items-center gap-5">
                      <div className="text-center shrink-0">
                        <p className="text-[36px] font-black text-[#1C1C1E] leading-none tabular-nums">
                          {storefrontArtistData.avgRating}
                        </p>
                        <p className="text-[11px] font-semibold text-[#8E8E93] mt-1">out of 5</p>
                      </div>

                      <div className="flex-1 space-y-1">
                        {storefrontArtistData.starBreakdown.map((row) => (
                          <div key={row.stars} className="flex items-center gap-2">
                            <span className="text-[10px] font-bold text-[#8E8E93] w-4 text-right tabular-nums">
                              {row.stars}★
                            </span>
                            <div className="flex-1 h-1.5 rounded-full bg-[#E5E5EA] overflow-hidden">
                              <div
                                className="h-full bg-[#FF9500] rounded-full"
                                style={{ width: `${row.pct}%` }}
                              />
                            </div>
                          </div>
                        ))}
                        <p className="text-[11px] text-[#8E8E93] text-right tabular-nums pt-0.5">
                          {storefrontArtistData.ratingCount.toLocaleString()} Ratings
                        </p>
                      </div>
                    </div>

                    <div className="space-y-2.5 pt-2 border-t border-[#E5E5EA]">
                      {storefrontArtistData.reviews.slice(0, 3).map((rev) => (
                        <div key={rev.id} className="p-3 rounded-xl bg-[#F2F2F7] space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-[13px] font-bold text-[#1C1C1E] truncate">{rev.headline}</p>
                            <div className="flex items-center gap-0.5 shrink-0">
                              {Array.from({ length: 5 }).map((_, i) => (
                                <Star
                                  key={i}
                                  size={10}
                                  className={i < rev.stars ? 'text-[#FF9500] fill-[#FF9500]' : 'text-[#D1D1D6]'}
                                />
                              ))}
                            </div>
                          </div>
                          <p className="text-[11px] text-[#8E8E93]">{rev.author} · {rev.songTitle}</p>
                          <p className="text-[12px] text-[#3A3A3C] leading-snug">{rev.content}</p>
                        </div>
                      ))}
                    </div>
                  </section>

                  {/* LISTENERS ALSO BOUGHT SHELF */}
                  <section className="bg-white rounded-2xl border border-[#E5E5EA] py-3.5 space-y-2.5">
                    <div className="px-4">
                      <h2 className="text-[18px] font-bold text-[#1C1C1E]">Listeners Also Bought</h2>
                    </div>
                    <div className="flex gap-3.5 overflow-x-auto px-4 pb-1 no-scrollbar">
                      {listenersAlsoBought.map((item) => (
                        <div
                          key={`${item.artistName}-${item.albumTitle}`}
                          onClick={() => openArtistStorefront(item.artistName)}
                          className="w-28 shrink-0 cursor-pointer group"
                        >
                          <div className="aspect-square rounded-xl overflow-hidden border border-black/5 shadow-sm mb-1.5">
                            <ArtworkTile src={item.cover} alt={item.albumTitle} className="w-full h-full" />
                          </div>
                          <p className="text-[12.5px] font-semibold text-[#1C1C1E] truncate">{item.albumTitle}</p>
                          <p className="text-[11px] text-[#007AFF] truncate">{item.artistName}</p>
                          <p className="text-[11px] font-semibold text-[#8E8E93] tabular-nums">${item.price.toFixed(2)}</p>
                        </div>
                      ))}
                    </div>
                  </section>
                </div>
              ) : (
                /* ---------------------------------------------------------- */
                /* MANAGE PRICING DASHBOARD (EXISTING MECHANIC PRESERVED)     */
                /* ---------------------------------------------------------- */
                <div className="space-y-5">
                  {/* Verified Artist Banner Card */}
                  <div className="bg-white rounded-2xl border border-[#E5E5EA] p-4 flex items-center gap-3.5 shadow-sm">
                    <ArtworkTile
                      src={artist.profilePic}
                      alt={artist.name}
                      className="w-16 h-16 rounded-full border border-[#E5E5EA]"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-[#FF2D55]">
                        iTunes Price Manager
                      </p>
                      <h1 className="text-[20px] font-bold text-[#1C1C1E] truncate">
                        {artist.name}
                      </h1>
                      <p className="text-[13px] text-[#8E8E93] tabular-nums">
                        {releasedSongs.length} Singles · {playerAlbums.length} Albums ·{' '}
                        {activeDiscountCount} Active {activeDiscountCount === 1 ? 'Discount' : 'Discounts'}
                      </p>
                    </div>
                  </div>

                  {/* Info Notice about @chartdata & Sales Boost */}
                  <div className="bg-white rounded-xl border border-[#E5E5EA] px-4 py-3 text-[13px] text-[#636366] leading-snug">
                    Set official iTunes store prices or launch a <strong className="text-[#FF2D55]">$0.69 single</strong> or <strong className="text-[#FF2D55]">$4.99 album discount</strong> to boost daily pure sales and climb the US &amp; Worldwide iTunes Charts. Price updates are reported by <strong className="text-[#1C1C1E]">@chartdata</strong>.
                  </div>

                  {/* Scope Switcher: Singles | Albums */}
                  <div className="bg-[#E5E5EA] p-1 rounded-xl grid grid-cols-2 gap-1">
                    <button
                      type="button"
                      onClick={() => setArtistPricingScope('songs')}
                      className={`min-h-[38px] rounded-lg text-[14px] font-semibold transition-all ${
                        artistPricingScope === 'songs'
                          ? 'bg-white text-[#1C1C1E] shadow-sm'
                          : 'text-[#636366]'
                      }`}
                    >
                      Songs ({releasedSongs.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setArtistPricingScope('albums')}
                      className={`min-h-[38px] rounded-lg text-[14px] font-semibold transition-all ${
                        artistPricingScope === 'albums'
                          ? 'bg-white text-[#1C1C1E] shadow-sm'
                          : 'text-[#636366]'
                      }`}
                    >
                      Albums ({playerAlbums.length})
                    </button>
                  </div>

                  {/* SONGS PRICING LIST */}
                  {artistPricingScope === 'songs' && (
                    <div className="space-y-3">
                      {releasedSongs.length === 0 ? (
                        <div className="bg-white rounded-xl border border-[#E5E5EA] p-10 text-center space-y-1">
                          <p className="text-[15px] font-semibold text-[#1C1C1E]">
                            No Released Songs Yet
                          </p>
                          <p className="text-[13px] text-[#8E8E93]">
                            Release a single or album first to manage iTunes Store pricing.
                          </p>
                        </div>
                      ) : (
                        releasedSongs.map((song) => {
                          const pricing = getEffectiveSongItunesPrice(song, artist);
                          const isExpanded = expandedPricingId === `song-${song.id}`;
                          return (
                            <div
                              key={song.id}
                              className="bg-white rounded-xl border border-[#E5E5EA] overflow-hidden"
                            >
                              <div className="p-3.5 flex items-center gap-3">
                                <ArtworkTile
                                  src={song.coverArt || song.originalCoverArt || artist.profilePic}
                                  alt={song.title}
                                  className="w-12 h-12 rounded-lg"
                                />
                                <div className="min-w-0 flex-1">
                                  <p className="text-[15px] font-semibold text-[#1C1C1E] truncate">
                                    {song.title}
                                  </p>
                                  <p className="text-[12px] text-[#8E8E93] truncate tabular-nums">
                                    {formatNumber(song.itunesSales || 0)} iTunes Sales ·{' '}
                                    {pricing.isDiscounted ? (
                                      <span className="text-[#FF2D55] font-semibold">
                                        On Sale (${pricing.price.toFixed(2)})
                                      </span>
                                    ) : (
                                      <span>${pricing.price.toFixed(2)}</span>
                                    )}
                                  </p>
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                  {!pricing.isDiscounted ? (
                                    <button
                                      type="button"
                                      onClick={() => handleSetSongPrice(song, 0.69)}
                                      className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#FF2D55] hover:bg-[#E0244A] text-white text-[12px] font-semibold whitespace-nowrap active:scale-95 transition-all"
                                    >
                                      Discount $0.69
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => handleSetSongPrice(song, 1.29)}
                                      className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#007AFF] text-[#007AFF] hover:bg-[#007AFF]/10 text-[12px] font-semibold whitespace-nowrap active:scale-95 transition-all"
                                    >
                                      Reset $1.29
                                    </button>
                                  )}

                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedPricingId(isExpanded ? null : `song-${song.id}`)
                                    }
                                    className="min-h-[38px] min-w-[38px] rounded-lg bg-[#F2F2F7] text-[#1C1C1E] flex items-center justify-center hover:bg-[#E5E5EA]"
                                    aria-label="Choose price tier"
                                  >
                                    <SlidersHorizontal size={16} />
                                  </button>
                                </div>
                              </div>

                              {isExpanded && (
                                <div className="px-3.5 pb-3.5 pt-2 border-t border-[#E5E5EA] bg-[#F9F9FB]">
                                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#8E8E93] mb-2">
                                    Select Official iTunes Single Price
                                  </p>
                                  <div className="grid grid-cols-2 gap-2">
                                    {ITUNES_SINGLE_PRICE_TIERS.map((tier) => {
                                      const isSelected = Math.abs(pricing.price - tier.price) < 0.005;
                                      return (
                                        <button
                                          key={tier.price}
                                          type="button"
                                          onClick={() => handleSetSongPrice(song, tier.price)}
                                          className={`min-h-[44px] px-3 py-2 rounded-lg border text-left transition-all ${
                                            isSelected
                                              ? 'border-[#007AFF] bg-[#007AFF]/10 text-[#007AFF]'
                                              : 'border-[#E5E5EA] bg-white text-[#1C1C1E] hover:bg-[#F2F2F7]'
                                          }`}
                                        >
                                          <p className="text-[14px] font-bold tabular-nums leading-tight">
                                            {tier.label}
                                          </p>
                                          <p className="text-[11px] text-[#8E8E93] leading-tight mt-0.5">
                                            {tier.tag}
                                          </p>
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}

                  {/* ALBUMS PRICING LIST */}
                  {artistPricingScope === 'albums' && (
                    <div className="space-y-3">
                      {playerAlbums.length === 0 ? (
                        <div className="bg-white rounded-xl border border-[#E5E5EA] p-10 text-center space-y-1">
                          <p className="text-[15px] font-semibold text-[#1C1C1E]">
                            No Released Albums or EPs Yet
                          </p>
                          <p className="text-[13px] text-[#8E8E93]">
                            Release an album or EP to set album pricing and launch sale weeks.
                          </p>
                        </div>
                      ) : (
                        playerAlbums.map((album) => {
                          const pricing = getEffectiveAlbumItunesPrice(
                            album.title,
                            artist,
                            album.type
                          );
                          const isExpanded = expandedPricingId === `album-${album.title}`;
                          const standardPrice = album.type === ReleaseType.EP ? 6.99 : 9.99;
                          return (
                            <div
                              key={album.title}
                              className="bg-white rounded-xl border border-[#E5E5EA] overflow-hidden"
                            >
                              <div className="p-3.5 flex items-center gap-3">
                                <ArtworkTile
                                  src={album.cover || artist.profilePic}
                                  alt={album.title}
                                  className="w-14 h-14 rounded-lg"
                                />
                                <div className="min-w-0 flex-1">
                                  <p className="text-[15px] font-semibold text-[#1C1C1E] truncate">
                                    {album.title}
                                  </p>
                                  <p className="text-[12px] text-[#8E8E93] truncate tabular-nums">
                                    {album.tracks.length} Tracks · {formatNumber(album.sales)} Sales ·{' '}
                                    {pricing.isDiscounted ? (
                                      <span className="text-[#FF2D55] font-semibold">
                                        Discounted (${pricing.price.toFixed(2)})
                                      </span>
                                    ) : (
                                      <span>${pricing.price.toFixed(2)}</span>
                                    )}
                                  </p>
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                  {!pricing.isDiscounted ? (
                                    <button
                                      type="button"
                                      onClick={() => handleSetAlbumPrice(album, 4.99)}
                                      className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#FF2D55] hover:bg-[#E0244A] text-white text-[12px] font-semibold whitespace-nowrap active:scale-95 transition-all"
                                    >
                                      Discount $4.99
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => handleSetAlbumPrice(album, standardPrice)}
                                      className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#007AFF] text-[#007AFF] hover:bg-[#007AFF]/10 text-[12px] font-semibold whitespace-nowrap active:scale-95 transition-all"
                                    >
                                      Reset ${standardPrice.toFixed(2)}
                                    </button>
                                  )}

                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedPricingId(
                                        isExpanded ? null : `album-${album.title}`
                                      )
                                    }
                                    className="min-h-[38px] min-w-[38px] rounded-lg bg-[#F2F2F7] text-[#1C1C1E] flex items-center justify-center hover:bg-[#E5E5EA]"
                                    aria-label="Choose album price tier"
                                  >
                                    <SlidersHorizontal size={16} />
                                  </button>
                                </div>
                              </div>

                              {isExpanded && (
                                <div className="px-3.5 pb-3.5 pt-2 border-t border-[#E5E5EA] bg-[#F9F9FB]">
                                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#8E8E93] mb-2">
                                    Select Official iTunes Album Price
                                  </p>
                                  <div className="grid grid-cols-2 gap-2">
                                    {ITUNES_ALBUM_PRICE_TIERS.map((tier) => {
                                      const isSelected = Math.abs(pricing.price - tier.price) < 0.005;
                                      return (
                                        <button
                                          key={tier.price}
                                          type="button"
                                          onClick={() => handleSetAlbumPrice(album, tier.price)}
                                          className={`min-h-[44px] px-3 py-2 rounded-lg border text-left transition-all ${
                                            isSelected
                                              ? 'border-[#007AFF] bg-[#007AFF]/10 text-[#007AFF]'
                                              : 'border-[#E5E5EA] bg-white text-[#1C1C1E] hover:bg-[#F2F2F7]'
                                          }`}
                                        >
                                          <p className="text-[14px] font-bold tabular-nums leading-tight">
                                            {tier.label}
                                          </p>
                                          <p className="text-[11px] text-[#8E8E93] leading-tight mt-0.5">
                                            {tier.tag}
                                          </p>
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ==============================================================
              TAB 5: LIBRARY & CUSTOMER REVIEWS
             ============================================================== */}
          {activeTab === 'Library' && (
            <div className="p-4 space-y-5">
              <h1 className="text-[28px] font-bold tracking-tight text-[#1C1C1E]">
                Library &amp; Reviews
              </h1>

              {/* Sales & Royalties KPI Strip */}
              <div className="grid grid-cols-3 gap-2.5">
                <div className="bg-white rounded-xl border border-[#E5E5EA] p-3">
                  <p className="text-[11px] font-medium text-[#8E8E93]">Pure Downloads</p>
                  <p className="text-[18px] font-bold text-[#1C1C1E] tabular-nums mt-0.5">
                    {formatNumber(totalItunesSalesCount)}
                  </p>
                </div>
                <div className="bg-white rounded-xl border border-[#E5E5EA] p-3">
                  <p className="text-[11px] font-medium text-[#8E8E93]">Est. Royalties</p>
                  <p className="text-[18px] font-bold text-[#34C759] tabular-nums mt-0.5">
                    ${formatNumber(Math.round(estimatedTotalRoyalties))}
                  </p>
                </div>
                <div className="bg-white rounded-xl border border-[#E5E5EA] p-3">
                  <p className="text-[11px] font-medium text-[#8E8E93]">Wallet Balance</p>
                  <p className="text-[18px] font-bold text-[#007AFF] tabular-nums mt-0.5">
                    ${formatNumber(Math.round(artist.stats.money || 0))}
                  </p>
                </div>
              </div>

              {/* Released Catalog Quick Purchase & Audit List */}
              {releasedSongs.length > 0 && (
                <section className="space-y-2">
                  <h2 className="text-[17px] font-bold text-[#1C1C1E]">
                    Your Store Catalog
                  </h2>
                  <div className="bg-white rounded-xl border border-[#E5E5EA] divide-y divide-[#E5E5EA]">
                    {releasedSongs.map((song) => {
                      const pricing = getEffectiveSongItunesPrice(song, artist);
                      return (
                        <div
                          key={song.id}
                          className="px-3.5 py-2.5 flex items-center gap-3"
                        >
                          <ArtworkTile
                            src={song.coverArt || song.originalCoverArt || artist.profilePic}
                            alt={song.title}
                            className="w-11 h-11 rounded-lg"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-[14px] font-semibold text-[#1C1C1E] truncate">
                              {song.title}
                            </p>
                            <p className="text-[12px] text-[#8E8E93] tabular-nums truncate">
                              {formatNumber(song.itunesSales || 0)} iTunes Sales
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setPurchaseItem({ song, unitPrice: pricing.price });
                              setPurchaseCopies(1);
                              setCompletedInvoice(null);
                            }}
                            className="min-h-[34px] px-3 py-1 rounded-md border border-[#007AFF] text-[#007AFF] hover:bg-[#007AFF] hover:text-white text-[12px] font-semibold tabular-nums shrink-0 transition-colors"
                          >
                            ${pricing.price.toFixed(2)}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Write a Customer Review */}
              <section className="bg-white rounded-2xl border border-[#E5E5EA] p-4 space-y-3">
                <h2 className="text-[16px] font-bold text-[#1C1C1E]">
                  Write a Store Review
                </h2>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((starVal) => (
                      <button
                        key={starVal}
                        type="button"
                        onClick={() => setNewReviewStars(starVal)}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center"
                        aria-label={`Rate ${starVal} stars`}
                      >
                        <Star
                          size={20}
                          className={
                            starVal <= newReviewStars
                              ? 'text-[#FF9500] fill-[#FF9500]'
                              : 'text-[#D1D1D6]'
                          }
                        />
                      </button>
                    ))}
                  </div>
                  <select
                    value={selectedReviewSong}
                    onChange={(e) => setSelectedReviewSong(e.target.value)}
                    className="min-h-[38px] px-2.5 py-1 rounded-lg bg-[#F2F2F7] border border-[#E5E5EA] text-[13px] text-[#1C1C1E] outline-none"
                  >
                    <option value="All Released Songs">All Released Songs</option>
                    {releasedSongs.map((s) => (
                      <option key={s.id} value={s.title}>
                        {s.title}
                      </option>
                    ))}
                  </select>
                </div>

                <input
                  type="text"
                  value={newReviewHeadline}
                  onChange={(e) => setNewReviewHeadline(e.target.value)}
                  placeholder="Headline"
                  className="w-full min-h-[40px] px-3 rounded-lg bg-[#F2F2F7] border border-[#E5E5EA] text-[14px] text-[#1C1C1E] outline-none focus:bg-white focus:border-[#007AFF]"
                />
                <textarea
                  rows={2}
                  value={newReviewContent}
                  onChange={(e) => setNewReviewContent(e.target.value)}
                  placeholder="Share customer review feedback..."
                  className="w-full p-3 rounded-lg bg-[#F2F2F7] border border-[#E5E5EA] text-[14px] text-[#1C1C1E] outline-none focus:bg-white focus:border-[#007AFF] resize-none"
                />
                <button
                  type="button"
                  onClick={handlePublishReview}
                  className="w-full min-h-[44px] rounded-xl bg-[#007AFF] hover:bg-[#0066D6] text-white text-[14px] font-semibold transition-colors"
                >
                  Submit Review
                </button>
              </section>

              {/* Customer Reviews Feed */}
              <section className="space-y-2">
                <h2 className="text-[17px] font-bold text-[#1C1C1E]">
                  Ratings &amp; Reviews
                </h2>
                <div className="space-y-2.5">
                  {reviewsList.map((rev) => (
                    <div
                      key={rev.id}
                      className="bg-white rounded-xl border border-[#E5E5EA] p-4 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[14px] font-semibold text-[#1C1C1E] truncate">
                          {rev.headline}
                        </p>
                        <span className="text-[11px] text-[#8E8E93] shrink-0">
                          {rev.date}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-0.5">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <Star
                              key={i}
                              size={12}
                              className={
                                i < rev.stars
                                  ? 'text-[#FF9500] fill-[#FF9500]'
                                  : 'text-[#E5E5EA]'
                              }
                            />
                          ))}
                        </div>
                        <span className="text-[12px] text-[#8E8E93] truncate">
                          {rev.author} · {rev.songTitle}
                        </span>
                      </div>
                      <p className="text-[13px] text-[#3A3A3C] leading-relaxed">
                        {rev.content}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}
        </div>
      </div>

      {/* SLIM MINI AUDIO PREVIEW BAR (DOCKED ABOVE BOTTOM TAB BAR) */}
      <AnimatePresence>
        {currentTrack && (
          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 20, opacity: 0 }}
            className="bg-white/95 backdrop-blur-xl border-t border-[#E5E5EA] px-3.5 py-2 shrink-0 z-30"
          >
            <div className="w-full flex items-center gap-3">
              <ArtworkTile
                src={currentTrack.coverArt}
                alt={currentTrack.title}
                className="w-10 h-10 rounded-md"
              />
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold text-[#1C1C1E] truncate">
                  {currentTrack.title}
                </p>
                <div className="flex items-center gap-2 text-[11px] text-[#8E8E93] tabular-nums">
                  <span className="truncate">{currentTrack.artistName}</span>
                  <span>·</span>
                  <span>{timerText} / 1:30</span>
                </div>
                <div className="w-full h-1 bg-[#E5E5EA] rounded-full overflow-hidden mt-1">
                  <div
                    className="h-full bg-[#FF2D55] transition-all duration-300"
                    style={{ width: `${Math.min(100, playbackProgress)}%` }}
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsMuted(!isMuted)}
                className="min-h-[44px] min-w-[38px] flex items-center justify-center text-[#636366] hover:text-[#1C1C1E]"
                aria-label={isMuted ? 'Unmute preview' : 'Mute preview'}
              >
                {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
              </button>
              <button
                type="button"
                onClick={() => setIsPlaying(!isPlaying)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#1C1C1E]"
                aria-label={isPlaying ? 'Pause preview' : 'Play preview'}
              >
                {isPlaying ? (
                  <Pause size={20} className="fill-current" />
                ) : (
                  <Play size={20} className="fill-current ml-0.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setCurrentTrack(null);
                }}
                className="min-h-[44px] min-w-[36px] flex items-center justify-center text-[#8E8E93] hover:text-[#1C1C1E]"
                aria-label="Close preview"
              >
                <X size={17} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* AUTHENTIC iOS BOTTOM TAB BAR */}
      <nav className="bg-white/95 backdrop-blur-xl border-t border-[#E5E5EA] h-16 px-1 flex items-center justify-around shrink-0 z-30">
        {(
          [
            { id: 'Music', label: 'Music', icon: Music },
            { id: 'Charts', label: 'Charts', icon: BarChart3 },
            { id: 'Search', label: 'Search', icon: Search },
            { id: 'Artist', label: 'Artist', icon: Tag },
            { id: 'Library', label: 'Library', icon: Library },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[48px] flex-1 flex flex-col items-center justify-center gap-0.5 transition-colors ${
                isActive ? 'text-[#FF2D55]' : 'text-[#8E8E93] hover:text-[#1C1C1E]'
              }`}
            >
              <Icon size={21} strokeWidth={isActive ? 2.3 : 1.9} />
              <span className="text-[10.5px] font-medium leading-none">
                {tab.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* iOS SHEET MODAL: CHECKOUT & APPLE BILLING RECEIPT */}
      <AnimatePresence>
        {purchaseItem && (
          <div className="absolute inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 30 }}
              className="w-full bg-[#F2F2F7] rounded-t-2xl overflow-hidden shadow-2xl flex flex-col max-h-[88%]"
            >
              {/* Modal Header */}
              <div className="bg-white px-4 py-3.5 border-b border-[#E5E5EA] flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2">
                  <Receipt size={18} className="text-[#FF2D55]" />
                  <span className="text-[16px] font-semibold text-[#1C1C1E]">
                    iTunes Store Checkout
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setPurchaseItem(null)}
                  className="min-h-[36px] px-2.5 text-[14px] font-medium text-[#007AFF]"
                >
                  Cancel
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-4 select-text">
                {!completedInvoice ? (
                  <>
                    {/* Item Preview */}
                    <div className="bg-white rounded-xl border border-[#E5E5EA] p-3.5 flex items-center gap-3.5">
                      <ArtworkTile
                        src={
                          purchaseItem.song
                            ? purchaseItem.song.coverArt ||
                              purchaseItem.song.originalCoverArt ||
                              artist.profilePic
                            : purchaseItem.album?.cover || artist.profilePic
                        }
                        alt={
                          purchaseItem.song
                            ? purchaseItem.song.title
                            : purchaseItem.album?.title || 'Release'
                        }
                        className="w-16 h-16 rounded-lg"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-[#007AFF]">
                          {purchaseItem.song ? 'Digital Single' : 'Digital Album'}
                        </p>
                        <h3 className="text-[16px] font-bold text-[#1C1C1E] truncate">
                          {purchaseItem.song
                            ? purchaseItem.song.title
                            : purchaseItem.album?.title}
                        </h3>
                        <p className="text-[13px] text-[#8E8E93] truncate">
                          {artist.name} · ${purchaseItem.unitPrice.toFixed(2)} each
                        </p>
                      </div>
                    </div>

                    {/* Billboard & Luminate Audit Notice */}
                    <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-start gap-2.5 text-[12px] text-amber-900">
                      <ShieldAlert size={16} className="text-amber-600 shrink-0 mt-0.5" />
                      <p className="leading-snug">
                        <strong>Luminate Chart Rule:</strong> Digital downloads are capped at 1 copy per unique card/IP per week for Billboard points. Bulk drives still earn 70% artist royalties.
                      </p>
                    </div>

                    {/* Copies Selector */}
                    <div className="space-y-2">
                      {[
                        {
                          copies: 1 as const,
                          title: 'Single Verified Purchase (1x)',
                          desc: '100% chart-eligible customer sale.',
                          filtered: 0,
                        },
                        {
                          copies: 5 as const,
                          title: 'Stan Buying Party (5x)',
                          desc: '1 copy chart-eligible; 4 bulk duplicates filtered.',
                          filtered: 4,
                        },
                        {
                          copies: 25 as const,
                          title: 'Fandom Campaign Drive (25x)',
                          desc: '2 unique copies chart-eligible; 23 filtered.',
                          filtered: 23,
                        },
                        {
                          copies: 100 as const,
                          title: 'Mass Sweep Campaign (100x)',
                          desc: '4 unique copies chart-eligible; 96 filtered.',
                          filtered: 96,
                        },
                      ].map((tier) => {
                        const cost = purchaseItem.unitPrice * tier.copies;
                        const hasFunds = (artist.stats.money || 0) >= cost;
                        const isActive = purchaseCopies === tier.copies;
                        return (
                          <button
                            key={tier.copies}
                            type="button"
                            disabled={!hasFunds}
                            onClick={() => setPurchaseCopies(tier.copies)}
                            className={`w-full p-3 rounded-xl border text-left flex items-center justify-between gap-3 transition-all ${
                              !hasFunds
                                ? 'opacity-45 bg-white border-[#E5E5EA] cursor-not-allowed'
                                : isActive
                                ? 'bg-[#007AFF]/[0.06] border-[#007AFF]'
                                : 'bg-white border-[#E5E5EA] hover:bg-[#F9F9FB]'
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="text-[14px] font-semibold text-[#1C1C1E]">
                                {tier.title}
                              </p>
                              <p className="text-[12px] text-[#8E8E93]">{tier.desc}</p>
                            </div>
                            <span className="text-[14px] font-bold text-[#007AFF] tabular-nums shrink-0">
                              ${cost.toFixed(2)}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Wallet & Buy Button */}
                    <div className="bg-white rounded-xl border border-[#E5E5EA] p-3.5 space-y-1.5 text-[13px]">
                      <div className="flex justify-between">
                        <span className="text-[#8E8E93]">Wallet Balance</span>
                        <span className="font-semibold tabular-nums text-[#1C1C1E]">
                          ${(artist.stats.money || 0).toFixed(2)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#8E8E93]">70% Artist Royalty Credit</span>
                        <span className="font-semibold tabular-nums text-[#34C759]">
                          +${(purchaseItem.unitPrice * purchaseCopies * 0.7).toFixed(2)}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={
                        isProcessingPurchase ||
                        (artist.stats.money || 0) <
                          purchaseItem.unitPrice * purchaseCopies
                      }
                      onClick={handleConfirmPurchase}
                      className="w-full min-h-[48px] rounded-xl bg-[#007AFF] hover:bg-[#0066D6] disabled:opacity-45 text-white text-[15px] font-semibold flex items-center justify-center gap-2 transition-colors"
                    >
                      {isProcessingPurchase ? (
                        <span>Authorizing Apple Purchase...</span>
                      ) : (
                        <>
                          <Download size={16} />
                          <span>
                            Pay ${(purchaseItem.unitPrice * purchaseCopies).toFixed(2)}
                          </span>
                        </>
                      )}
                    </button>
                  </>
                ) : (
                  /* Receipt Screen */
                  <div className="space-y-4">
                    <div className="text-center py-2 space-y-1">
                      <div className="w-12 h-12 rounded-full bg-[#34C759]/15 text-[#34C759] flex items-center justify-center mx-auto">
                        <Check size={24} />
                      </div>
                      <h4 className="text-[17px] font-bold text-[#1C1C1E]">
                        Purchase Complete
                      </h4>
                      <p className="text-[12px] text-[#8E8E93]">
                        Apple Receipt {completedInvoice.id}
                      </p>
                    </div>

                    <div className="bg-white rounded-xl border border-[#E5E5EA] p-4 space-y-2 text-[13px]">
                      <div className="flex justify-between">
                        <span className="text-[#8E8E93]">Gross Copies</span>
                        <span className="font-semibold tabular-nums">
                          {completedInvoice.copies}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#8E8E93]">Chart-Eligible Copies</span>
                        <span className="font-semibold text-[#34C759] tabular-nums">
                          +{completedInvoice.chartEligibleCopies}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#8E8E93]">Audited / Filtered</span>
                        <span className="font-semibold text-[#FF3B30] tabular-nums">
                          {completedInvoice.filteredBulkCopies}
                        </span>
                      </div>
                      <div className="border-t border-[#E5E5EA] pt-2 flex justify-between">
                        <span className="text-[#8E8E93]">Total Charged</span>
                        <span className="font-semibold tabular-nums">
                          ${completedInvoice.total.toFixed(2)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#8E8E93]">70% Artist Royalty Earned</span>
                        <span className="font-bold text-[#34C759] tabular-nums">
                          +${completedInvoice.artistRoyalty.toFixed(2)}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setPurchaseItem(null)}
                      className="w-full min-h-[46px] rounded-xl bg-[#007AFF] text-white text-[15px] font-semibold"
                    >
                      Done
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
    </div>
  );
};

export default ITunesApp;
