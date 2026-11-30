import React, { useMemo, useState } from 'react';
import { ArtistProfile, BookedFestival, Email, FestivalEmailOffer, LicensedSong, LicensingOffer, FilmOffer, FilmShoot, SyncOffer, SyncPlacement, AwardPerformanceOffer, ActiveBoost, YouTubeVideo, Tweet, Song } from '../types';
import { Icons, MONTHS, COVERING_ARTISTS, POP_BASE_AVATAR, COLLAB_REAL_ARTISTS } from '../constants';
import { FestivalPoster } from './FestivalPoster';
import { createFestivalOfferEmail, generateChartDataFestivalTweet, getUpcomingQualifyingFestivals, PRODUCTION_TIERS } from '../src/utils/festivalData';
import { AWARD_SHOW_METADATA, canArtistPerformAtAwardOffer, generateChartDataAwardPerformanceTweet, syncAwardPerformanceOffers } from '../src/utils/awardPerformanceOffers';

interface EmailAppProps {
  artist: ArtistProfile;
  onUpdateArtist: (updatedProfile: ArtistProfile) => void;
  onBack: () => void;
}

export const EmailApp: React.FC<EmailAppProps> = ({ artist, onUpdateArtist, onBack }) => {
  const [activeTab, setActiveTab] = useState<'inbox' | 'licensing' | 'catalog' | 'sync' | 'awards' | 'festivals'>('inbox');
  const [selectedEmailId, setSelectedEmailId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Festival Invite Booking State
  const [festSelectedSongIds, setFestSelectedSongIds] = useState<string[]>([]);
  const [festProductionLevel, setFestProductionLevel] = useState<'Minimal' | 'Live Band' | 'Visuals & Dancers' | 'Stadium Pyro & Drones'>('Minimal');
  const [festSurpriseGuest, setFestSurpriseGuest] = useState<string>('');
  const [festErrorMessage, setFestErrorMessage] = useState<string | null>(null);
  const [festConfirmedBanner, setFestConfirmedBanner] = useState<string | null>(null);

  // Award Performance Stage Production State
  const [perfSelectedSongIds, setPerfSelectedSongIds] = useState<string[]>([]);
  const [perfProductionOption, setPerfProductionOption] = useState<'pyrotechnics' | 'dancers' | 'wire_rigs' | 'acoustic_orchestra'>('pyrotechnics');
  const [perfCustomThumbnail, setPerfCustomThumbnail] = useState<string>('');
  const [perfCustomTitle, setPerfCustomTitle] = useState<string>('');
  const [perfErrorMessage, setPerfErrorMessage] = useState<string | null>(null);
  const [actingErrorMessage, setActingErrorMessage] = useState<string | null>(null);
  const [showElvisInfo, setShowElvisInfo] = useState(false);
  const [perfSuccessDetails, setPerfSuccessDetails] = useState<{
    awardShowName: string;
    slot: string;
    songs: string[];
    views: number;
    surgePct: number;
    thumbnail: string;
    videoTitle: string;
  } | null>(null);

  // Pre-populate welcome emails and default offers if artist.emails is empty
  const emailsList = useMemo(() => {
    let currentEmails = artist.emails || [];
    let seededAny = false;
    if (currentEmails.length === 0) {
      seededAny = true;
      // 1. Create a welcome email from Manager
      const welcomeEmail: Email = {
        id: 'welcome-email-manager',
        sender: 'Executive Manager (Joe)',
        senderAvatar: '💼',
        subject: 'Welcome to Dolly Publishing & Licensing Inc.!',
        content: `Hi there! \n\nCongratulations on launching your songwriting catalog dashboard! \n\nAs you write and record songs (making them "Recorded" or "Released"), top-tier artists in our simulation network will reach out with studio cover proposals. \n\nRemember Dolly Parton's golden rule: "I Will Always Love You" became one of the most profitable songs in history because Dolly kept 100% of her publishing rights, even when Elvis asked for half! Here, you can license your master works, earn huge upfront payments, and claim up to 40% of their streaming and sales royalties as PASSIVE INCOME!\n\nThis is a massive booster for your career wealth. Keep an eye on this inbox for lucrative offers!\n\nBest,\nJoe\nYour Executive Agent`,
        dateStr: `${MONTHS[artist.currentMonth]} ${artist.currentDay}, ${artist.currentYear}`,
        isRead: false,
        type: 'general',
        timestamp: Date.now()
      };

      // 2. Real-world acting offers
      // 3. If artist has recorded songs, pre-create an offer. If not, create a placeholder offer that triggers on their first demo or song
      const baseSongs = artist.songs || [];
      if (baseSongs.length > 0) {
        const demoSong = baseSongs[0];
        const coveringArtist = COVERING_ARTISTS[0]; // Whitney Watson
        const upfrontFee = Math.floor(150000 + Math.random() * 100000);
        const royaltyRate = 30; // 30%

        const initialOffer: Email = {
          id: 'initial-licensing-offer',
          sender: `${coveringArtist.name} (via Management)`,
          senderAvatar: coveringArtist.avatar,
          subject: `STUDIO COVER INQUIRY: "${demoSong.title}"`,
          content: `Dear ${artist.name},\n\nI was listening to your recorded catalog and fell absolutely in love with your song "${demoSong.title}". The songwriting is deeply touching, beautiful, and fits my vocal profile perfectly.\n\nI would love to record a full studio cover version and release it to my fans as a high-budget lead single. Under this exclusive publishing agreement:\n\n- I will pay you an upfront master licensing fee of $${upfrontFee.toLocaleString()}.\n- You will receive a ${royaltyRate}% songwriting royalty on all streaming revenue and sales generated by my cover version.\n\nWe anticipate massive streaming performance and are ready to sign immediately upon your approval. Let's make history together!\n\nWarmest regards,\n${coveringArtist.name}`,
          dateStr: `${MONTHS[artist.currentMonth]} ${artist.currentDay}, ${artist.currentYear}`,
          isRead: false,
          type: 'licensing_offer',
          offer: {
            id: 'initial-offer-details',
            songId: demoSong.id,
            songTitle: demoSong.title,
            coveringArtist: coveringArtist.name,
            coveringArtistGenre: coveringArtist.genre,
            coveringArtistPopularity: coveringArtist.popularity,
            upfrontFee: upfrontFee,
            royaltyRate: royaltyRate,
            status: 'pending'
          },
          timestamp: Date.now() - 60000
        };

        currentEmails = [initialOffer, welcomeEmail];
      } else {
        currentEmails = [welcomeEmail];
      }

      // Also seed a starter sync offer if released songs exist
      const released = (artist.songs || []).filter(s => s.status === 'Released');
      const hasSync = currentEmails.some(e => e.type === 'sync_offer');
      if (!hasSync && released.length > 0) {
        const syncSong = released[0];
        const starterSyncEmail: Email = {
          id: 'starter-sync-licensing-offer',
          sender: 'Warner Bros. Pictures (Music Supervision)',
          senderAvatar: '🎬',
          subject: `SYNC LICENSING OFFER: "${syncSong.title}" for Blockbuster Trailer`,
          content: `Dear ${artist.name},\n\nThe Music Supervision & Licensing Department at Warner Bros. Pictures has selected your track "${syncSong.title}" for a premier trailer sync placement.\n\nProject: Dune: Part Three / Awakening (Official Theatrical Trailer)\nPlacement: Climactic 90-Second Montage\nGuaranteed Upfront Sync Fee: $385,000\nMaster & Publishing Royalty: 25%\nProjected Audience Reach: 50,000,000+ Theatrical & Digital Views\n\nTrailer syncs ignite monumental worldwide Shazam spikes and global streaming momentum. Historically, licensing this placement transforms catalog tracks into viral sleeper hits that re-enter the Spotify Global Top 50 and Billboard Hot 100 months after release.\n\nPlease review and execute below to initiate placement.\n\nBest regards,\nFilm Music Supervision Team\nWarner Bros. Pictures`,
          dateStr: `${MONTHS[artist.currentMonth]} ${artist.currentDay}, ${artist.currentYear}`,
          isRead: false,
          type: 'sync_offer',
          syncOffer: {
            id: `sync-offer-wb-${Date.now()}`,
            songId: syncSong.id,
            songTitle: syncSong.title,
            mediaType: 'Blockbuster Movie Trailer',
            projectTitle: 'Dune: Awakening (Official Theatrical Trailer)',
            studioOrPublisher: 'Warner Bros. Pictures',
            studioLogo: '🎬',
            upfrontFee: 385000,
            royaltyRate: 25,
            audienceReach: '50,000,000+ Theatrical & Digital Views',
            status: 'pending',
            description: 'Climactic 90-second orchestral trailer montage premiering in IMAX worldwide and YouTube.'
          },
          timestamp: Date.now() - 30000
        };
        currentEmails = [starterSyncEmail, ...currentEmails];
      }

      // Update the artist model with these initial emails
    }

    // Sync official Award Show performance invites strictly for shows with >= 1 nomination
    const awardSync = syncAwardPerformanceOffers({
      ...artist,
      emails: currentEmails
    });
    if (awardSync.changed) {
      currentEmails = awardSync.emails;
      seededAny = true;
    }

    // Seed an upcoming qualifying festival invite if the player hasn't received any festival emails yet
    const hasAnyFestivalEmail = currentEmails.some(e => e.type === 'festival_offer');
    if (!hasAnyFestivalEmail) {
      const upcomingQualifying = getUpcomingQualifyingFestivals(
        artist,
        artist.currentDay,
        artist.currentMonth,
        artist.currentYear,
        90
      );
      if (upcomingQualifying.length > 0) {
        const festEmail = createFestivalOfferEmail(
          artist,
          upcomingQualifying[0].festival,
          upcomingQualifying[0].targetYear
        );
        currentEmails = [festEmail, ...currentEmails];
        seededAny = true;
      }
    }

    if (seededAny) {
      setTimeout(() => {
        onUpdateArtist({
          ...artist,
          emails: currentEmails
        });
      }, 0);
    }
    return currentEmails;
  }, [artist, onUpdateArtist]);

  const licensedSongsList = useMemo(() => {
    return artist.licensedSongs || [];
  }, [artist.licensedSongs]);

  // Compute stats
  const totalRoyaltiesEarned = useMemo(() => {
    return licensedSongsList.reduce((sum, s) => sum + s.totalEarned, 0);
  }, [licensedSongsList]);

  const catalogValue = useMemo(() => {
    // Valuation is calculated as: number of licensed songs * $500k + 12x their annual passive run-rate streams royalty
    const yearsSinceRefusal = artist.heldOutElvis ? Math.max(0, artist.currentYear - (artist.elvisRefusalYear || artist.currentYear)) : 0;
    const publishingMultiplier = artist.heldOutElvis ? Math.pow(2, Math.floor(yearsSinceRefusal / 10) + 1) : 1.0;

    const activeStreamsSum = licensedSongsList.reduce((sum, s) => sum + s.dailyStreams, 0);
    const annualRoyaltiesRate = activeStreamsSum * 0.005 * 365 * publishingMultiplier; // $0.005 blended royalty payout per stream * multiplier
    const baseValue = licensedSongsList.length * 500000;
    return baseValue + (annualRoyaltiesRate * 5) + totalRoyaltiesEarned;
  }, [licensedSongsList, totalRoyaltiesEarned, artist.heldOutElvis, artist.currentYear, artist.elvisRefusalYear]);

  // Filter emails
  const filteredEmails = useMemo(() => {
    return emailsList.filter(email => {
      const matchesSearch = email.subject.toLowerCase().includes(searchQuery.toLowerCase()) || 
                            email.sender.toLowerCase().includes(searchQuery.toLowerCase()) ||
                            email.content.toLowerCase().includes(searchQuery.toLowerCase());
      
      if (!matchesSearch) return false;
      if (activeTab === 'awards') {
        return email.type === 'award_performance_offer';
      }
      if (activeTab === 'festivals') {
        return email.type === 'festival_offer';
      }
      if (activeTab === 'licensing') {
        return email.type === 'licensing_offer' || email.type === 'elvis_demand' || email.type === 'acting_offer';
      }
      return true;
    }).sort((a, b) => b.timestamp - a.timestamp);
  }, [emailsList, activeTab, searchQuery]);

  const selectedEmail = useMemo(() => {
    return emailsList.find(e => e.id === selectedEmailId) || null;
  }, [emailsList, selectedEmailId]);

  const unreadCount = useMemo(() => {
    return emailsList.filter(e => !e.isRead).length;
  }, [emailsList]);

  const handleReadEmail = (id: string) => {
    setSelectedEmailId(id);
    setFestErrorMessage(null);
    setFestConfirmedBanner(null);
    setActingErrorMessage(null);
    const targetEmail = emailsList.find(e => e.id === id);
    if (targetEmail?.type === 'award_performance_offer') {
      const released = (artist.songs || []).filter(s => s.status === 'Released' || s.status === 'Recorded');
      if (released.length > 0) {
        const validExisting = perfSelectedSongIds.filter(pid => released.some(r => r.id === pid)).slice(0, 4);
        const initialSelection = validExisting.length > 0 ? validExisting : [released[0].id];
        setPerfSelectedSongIds(initialSelection);
        setPerfCustomThumbnail(released[0].coverArt || '');
        setPerfCustomTitle(`[LIVE] ${artist.name} - ${released[0].title} (${targetEmail.awardPerformanceOffer?.awardShowName || 'Award Show'} Performance)`);
      } else {
        setPerfSelectedSongIds([]);
      }
      setPerfErrorMessage(null);
    }
    if (targetEmail?.type === 'festival_offer' && targetEmail.festivalOffer) {
      const released = (artist.songs || [])
        .filter(s => s.status === 'Released')
        .sort((a, b) => (b.streams || 0) - (a.streams || 0));
      const maxS = targetEmail.festivalOffer.maxSongs || 4;
      setFestSelectedSongIds(released.slice(0, Math.min(maxS, 4)).map(s => s.id));
      setFestProductionLevel('Minimal');
      setFestSurpriseGuest('');
    }
    const updated = emailsList.map(e => e.id === id ? { ...e, isRead: true } : e);
    onUpdateArtist({
      ...artist,
      emails: updated
    });
  };

  const handleAcceptOffer = (emailId: string, offer: LicensingOffer) => {
    // 1. Add money
    const originalMoney = artist.stats.money;
    const newMoney = originalMoney + offer.upfrontFee;

    // 2. Add Licensed Song
    const dateStr = `${MONTHS[artist.currentMonth]} ${artist.currentDay}, ${artist.currentYear}`;
    
    // Calculate simulated active daily streams based on covering artist's popularity
    // A-List superstar (pop 98+) gets 1M-3.5M streams/day
    // Emerging gets 100k-500k
    const baseStreams = Math.floor(offer.coveringArtistPopularity * 18000 * (0.8 + Math.random() * 0.4));

    const newLicensed: LicensedSong = {
      id: `licensed-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      songId: offer.songId,
      songTitle: offer.songTitle,
      coveringArtist: offer.coveringArtist,
      royaltyRate: offer.royaltyRate,
      status: 'active',
      dailyStreams: baseStreams,
      totalEarned: 0,
      upfrontFee: offer.upfrontFee,
      dateLicensedStr: dateStr
    };

    // 3. Update Email status to accepted
    const updatedEmails = emailsList.map(e => {
      if (e.id === emailId && e.offer) {
        return {
          ...e,
          offer: {
            ...e.offer,
            status: 'accepted' as const
          }
        };
      }
      return e;
    });

    const updatedLicensedSongs = [...licensedSongsList, newLicensed];

    onUpdateArtist({
      ...artist,
      stats: {
        ...artist.stats,
        money: newMoney
      },
      emails: updatedEmails,
      licensedSongs: updatedLicensedSongs
    });
  };

  const handleDeclineOffer = (emailId: string) => {
    const updatedEmails = emailsList.map(e => {
      if (e.id === emailId && e.offer) {
        return {
          ...e,
          offer: {
            ...e.offer,
            status: 'declined' as const
          }
        };
      }
      return e;
    });

    onUpdateArtist({
      ...artist,
      emails: updatedEmails
    });
  };

  const handleAcceptActingOffer = (emailId: string, offer: FilmOffer) => {
    setActingErrorMessage(null);
    if (artist.activeFilmShoot && artist.activeFilmShoot.daysRemaining > 0) {
      setActingErrorMessage("You are already shooting a film in Hollywood right now!");
      return;
    }

    const originalMoney = artist.stats.money;
    const newMoney = originalMoney + offer.upfrontFee;

    const activeFilmShoot: FilmShoot = {
      id: `shoot-${Date.now()}`,
      movieTitle: offer.movieTitle,
      role: offer.role,
      type: offer.type,
      daysRemaining: offer.shootingDurationDays,
      totalDays: offer.shootingDurationDays,
      upfrontFee: offer.upfrontFee
    };

    const updatedEmails = emailsList.map(e => {
      if (e.id === emailId && e.actingOffer) {
        return {
          ...e,
          actingOffer: {
            ...e.actingOffer,
            status: 'accepted' as const
          }
        };
      }
      return e;
    });

    onUpdateArtist({
      ...artist,
      stats: {
        ...artist.stats,
        money: newMoney
      },
      emails: updatedEmails,
      activeFilmShoot
    });
  };

  const handleDeclineActingOffer = (emailId: string) => {
    const updatedEmails = emailsList.map(e => {
      if (e.id === emailId && e.actingOffer) {
        return {
          ...e,
          actingOffer: {
            ...e.actingOffer,
            status: 'declined' as const
          }
        };
      }
      return e;
    });

    onUpdateArtist({
      ...artist,
      emails: updatedEmails
    });
  };

  const handleAcceptSyncOffer = (emailId: string, syncOffer: SyncOffer) => {
    const originalMoney = artist.stats.money || 0;
    const newMoney = originalMoney + syncOffer.upfrontFee;
    const dateStr = `${MONTHS[artist.currentMonth]} ${artist.currentDay}, ${artist.currentYear}`;

    const multiplier = syncOffer.mediaType === 'Blockbuster Movie Trailer' 
      ? 5.5 
      : syncOffer.mediaType === 'Summer Netflix Romance Series' 
      ? 6.0 
      : 4.5;

    const baseDailyStreams = syncOffer.mediaType === 'Blockbuster Movie Trailer'
      ? Math.floor(360000 + Math.random() * 220000)
      : syncOffer.mediaType === 'Summer Netflix Romance Series'
      ? Math.floor(480000 + Math.random() * 260000)
      : Math.floor(290000 + Math.random() * 190000);

    const newSyncPlacement: SyncPlacement = {
      id: `sync-placement-${Date.now()}`,
      songId: syncOffer.songId,
      songTitle: syncOffer.songTitle,
      mediaType: syncOffer.mediaType,
      projectTitle: syncOffer.projectTitle,
      studioOrPublisher: syncOffer.studioOrPublisher,
      studioLogo: syncOffer.studioLogo,
      upfrontFee: syncOffer.upfrontFee,
      royaltyRate: syncOffer.royaltyRate,
      audienceReach: syncOffer.audienceReach,
      licensedDateStr: dateStr,
      dateLicensedStr: dateStr,
      isSleeperHit: true,
      sleeperHitMultiplier: multiplier,
      sleeperDaysRemaining: 65,
      dailyStreams: baseDailyStreams,
      totalEarned: syncOffer.upfrontFee,
      totalRoyaltyEarned: syncOffer.upfrontFee,
      sleeperStatus: 'Active Viral Run',
      reEnteredChart: false
    };

    const updatedSongs = (artist.songs || []).map(s => {
      if (s.id === syncOffer.songId) {
        return {
          ...s,
          syncPlacement: newSyncPlacement,
          isSleeperHit: true,
          sleeperHitDaysRemaining: 65,
          sleeperMultiplier: multiplier
        };
      }
      return s;
    });

    const updatedEmails = emailsList.map(e => {
      if (e.id === emailId && e.syncOffer) {
        return {
          ...e,
          isRead: true,
          syncOffer: {
            ...e.syncOffer,
            status: 'accepted' as const
          }
        };
      }
      return e;
    });

    const currentSyncDeals = artist.activeSyncDeals || [];
    const updatedSyncDeals = [newSyncPlacement, ...currentSyncDeals];

    onUpdateArtist({
      ...artist,
      stats: {
        ...artist.stats,
        money: newMoney
      },
      songs: updatedSongs,
      emails: updatedEmails,
      activeSyncDeals: updatedSyncDeals
    });
  };

  const handleDeclineSyncOffer = (emailId: string) => {
    const updatedEmails = emailsList.map(e => {
      if (e.id === emailId && e.syncOffer) {
        return {
          ...e,
          syncOffer: {
            ...e.syncOffer,
            status: 'declined' as const
          }
        };
      }
      return e;
    });

    onUpdateArtist({
      ...artist,
      emails: updatedEmails
    });
  };

  const handleAcceptElvisDemand = (emailId: string, offer: LicensingOffer) => {
    const originalMoney = artist.stats.money;
    const newMoney = originalMoney + offer.upfrontFee;

    const dateStr = `${MONTHS[artist.currentMonth]} ${artist.currentDay}, ${artist.currentYear}`;
    const baseStreams = Math.floor(offer.coveringArtistPopularity * 18000 * (0.8 + Math.random() * 0.4));

    const newLicensed: LicensedSong = {
      id: `licensed-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      songId: offer.songId,
      songTitle: offer.songTitle,
      coveringArtist: offer.coveringArtist,
      royaltyRate: 15, // forced 15% due to 50% buyout
      status: 'active',
      dailyStreams: baseStreams,
      totalEarned: 0,
      upfrontFee: offer.upfrontFee,
      dateLicensedStr: dateStr
    };

    const updatedEmails = emailsList.map(e => {
      if (e.id === emailId && e.offer) {
        return {
          ...e,
          isRead: true,
          offer: {
            ...e.offer,
            status: 'accepted' as const
          }
        };
      }
      return e;
    });

    const updatedLicensedSongs = [...licensedSongsList, newLicensed];

    onUpdateArtist({
      ...artist,
      stats: {
        ...artist.stats,
        money: newMoney
      },
      emails: updatedEmails,
      licensedSongs: updatedLicensedSongs
    });
  };

  const handleHoldOutElvisDemand = (emailId: string, offer: LicensingOffer) => {
    const refusalYear = artist.elvisRefusalYear || artist.currentYear;

    // Hit the song's immediate streaming numbers for 30 days
    const updatedSongs = (artist.songs || []).map(s => {
      if (s.id === offer.songId) {
        return {
          ...s,
          elvisHitDaysRemaining: 30
        };
      }
      return s;
    });

    const updatedEmails = emailsList.map(e => {
      if (e.id === emailId && e.offer) {
        return {
          ...e,
          isRead: true,
          offer: {
            ...e.offer,
            status: 'declined' as const
          }
        };
      }
      return e;
    });

    onUpdateArtist({
      ...artist,
      songs: updatedSongs,
      emails: updatedEmails,
      heldOutElvis: true,
      elvisRefusalYear: refusalYear
    });
  };

  const handleDeleteEmail = (id: string) => {
    const updated = emailsList.filter(e => e.id !== id);
    if (selectedEmailId === id) setSelectedEmailId(null);
    onUpdateArtist({
      ...artist,
      emails: updated
    });
  };

  const STAGE_PRODUCTION_TIERS = {
    pyrotechnics: {
      id: 'pyrotechnics' as const,
      name: 'Arena Pyrotechnics & Cryo Cannons',
      cost: 120000,
      surgePct: 50,
      desc: 'High-temperature stage flame jets, explosive intro drops, cascading spark waterfalls, and high-velocity CO2 cryo cannons.',
      estViews: '1,200,000 - 2,500,000 Views',
      icon: '🔥'
    },
    dancers: {
      id: 'dancers' as const,
      name: '40-Dancer Synchronized Ensemble',
      cost: 180000,
      surgePct: 60,
      desc: 'World-class 40-dancer choreography, custom designer LED wardrobe, rapid formation drill shifts, and center-stage solo dance break.',
      estViews: '2,000,000 - 3,800,000 Views',
      icon: '💃'
    },
    wire_rigs: {
      id: 'wire_rigs' as const,
      name: 'Acrobatic Flying Wire Rigs',
      cost: 250000,
      surgePct: 70,
      desc: 'High-altitude stadium ceiling cable suspension, zero-gravity arena entrance, mid-air vocal bridge, and dramatic aerial dismount.',
      estViews: '3,200,000 - 5,200,000 Views',
      icon: '🎪'
    },
    acoustic_orchestra: {
      id: 'acoustic_orchestra' as const,
      name: '60-Piece Live Philharmonic Orchestra',
      cost: 320000,
      surgePct: 80,
      desc: 'Grand Steinway concert piano, 60-piece live string and brass orchestra, stripped-down emotional vocal masterclass.',
      estViews: '4,500,000 - 7,000,000 Views',
      icon: '🎻'
    }
  };

  const PRESET_STAGE_THUMBNAILS = [
    { label: 'Pyrotechnic Fire Stage', url: 'https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?auto=format&fit=crop&w=1000&q=80' },
    { label: 'Golden Arena Spotlight', url: 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=1000&q=80' },
    { label: 'Neon Choreography Dome', url: 'https://images.unsplash.com/photo-1501386761578-eac5c94b800a?auto=format&fit=crop&w=1000&q=80' },
    { label: 'Symphony Acoustic Stage', url: 'https://images.unsplash.com/photo-1465847899084-d164df4dedc6?auto=format&fit=crop&w=1000&q=80' },
    { label: 'MAMA Worldwide Stage', url: 'https://cdn01.justjared.com/wp-content/uploads/headlines/2022/11/mama-awards-performances-social.jpg' }
  ];

  const handleExecuteAwardPerformance = (emailId: string, offer: AwardPerformanceOffer) => {
    setPerfErrorMessage(null);
    const { eligible } = canArtistPerformAtAwardOffer(artist, offer);
    if (!eligible) {
      setPerfErrorMessage(`You must have at least 1 official nomination at ${offer.awardShowName} before you can perform.`);
      return;
    }

    const songMap = new Map<string, Song>((artist.songs || []).map(s => [s.id, s]));
    const chosenSongs = perfSelectedSongIds
      .map(id => songMap.get(id))
      .filter((s): s is Song => Boolean(s))
      .slice(0, 4);

    if (chosenSongs.length === 0 || chosenSongs.length > 4) {
      setPerfErrorMessage('Please select between 1 and 4 songs to perform.');
      return;
    }

    const tier = STAGE_PRODUCTION_TIERS[perfProductionOption];
    if ((artist.stats.money || 0) < tier.cost) {
      setPerfErrorMessage(`Insufficient budget! You need ${formatCurrency(tier.cost)} to invest in ${tier.name}, but your balance is ${formatCurrency(artist.stats.money || 0)}.`);
      return;
    }

    const videoTitle = perfCustomTitle.trim() || `[LIVE] ${artist.name} - ${chosenSongs.map(s => s.title).join(' / ')} (${offer.awardShowName} Performance)`;
    const videoThumbnail = perfCustomThumbnail.trim() || chosenSongs[0]?.coverArt || PRESET_STAGE_THUMBNAILS[0].url;

    // Slot & setlist impact on global broadcast viewership
    const slotMultiplier = offer.slot === 'Headline Finale' ? 1.45 : offer.slot === 'Medley Spotlight' ? 1.25 : 1.05;
    const setlistBonus = 1 + (chosenSongs.length - 1) * 0.08;
    const baseViews = Math.floor((tier.surgePct * 45000 + (artist.stats.followers || 50000) * 0.32 + Math.random() * 500000) * slotMultiplier * setlistBonus);

    const newVideo: YouTubeVideo = {
      id: `yt-live-award-${Date.now()}`,
      title: videoTitle,
      type: 'Live Performance',
      songId: chosenSongs[0]?.id || '',
      uploadDate: { day: artist.currentDay, month: artist.currentMonth, year: artist.currentYear },
      views: baseViews,
      likes: Math.floor(baseViews * 0.082),
      dislikes: Math.floor(baseViews * 0.002),
      commentsCount: Math.floor(baseViews * 0.015),
      thumbnail: videoThumbnail
    };

    const newBoost: ActiveBoost = {
      id: `boost-award-perf-${Date.now()}`,
      source: `${offer.awardShowName} Live Telecast Streaming Surge (+${tier.surgePct}%)`,
      multiplier: 1 + (tier.surgePct / 100),
      daysLeft: 14,
      type: 'Stream'
    };

    const chartDataTweet = generateChartDataAwardPerformanceTweet({
      artist,
      offer,
      chosenSongs
    });

    const liveTweet: Tweet = {
      id: `popbase-award-perf-${Date.now()}`,
      authorHandle: 'PopBase',
      authorName: 'Pop Base',
      authorAvatar: POP_BASE_AVATAR,
      content: `🚨 SHOW-STOPPER: ${artist.name} delivered a legendary ${chosenSongs.length}-song ${offer.slot} performance of "${chosenSongs.map(s => s.title).join(' / ')}" at the ${offer.awardShowName}! Production featured ${tier.name}. Catalog streams are surging +${tier.surgePct}% globally!`,
      timestamp: 'Just now',
      likes: Math.floor(Math.random() * 95000) + 90000,
      retweets: Math.floor(Math.random() * 28000) + 25000,
      replies: Math.floor(Math.random() * 4500) + 4000,
      views: Math.floor(Math.random() * 2500000) + 2000000,
      isVerified: true,
      media: videoThumbnail,
      isPlayerTweet: false
    };

    const updatedEmails = emailsList.map(e => {
      if (e.id === emailId && e.awardPerformanceOffer) {
        return {
          ...e,
          isRead: true,
          awardPerformanceOffer: {
            ...e.awardPerformanceOffer,
            status: 'completed' as const,
            selectedSongs: chosenSongs.map(s => s.title),
            productionOption: perfProductionOption,
            productionCost: tier.cost,
            customThumbnail: videoThumbnail,
            videoTitle
          }
        };
      }
      return e;
    });

    onUpdateArtist({
      ...artist,
      stats: {
        ...artist.stats,
        money: (artist.stats.money || 0) - tier.cost
      },
      youtubeVideos: [newVideo, ...(artist.youtubeVideos || [])],
      activeBoosts: [newBoost, ...(artist.activeBoosts || [])],
      tweets: [chartDataTweet, liveTweet, ...(artist.tweets || [])],
      emails: updatedEmails
    });

    setPerfSuccessDetails({
      awardShowName: offer.awardShowName,
      slot: offer.slot,
      songs: chosenSongs.map(s => s.title),
      views: baseViews,
      surgePct: tier.surgePct,
      thumbnail: videoThumbnail,
      videoTitle
    });
  };

  const handleDeclineAwardPerformance = (emailId: string) => {
    const updatedEmails = emailsList.map(e => {
      if (e.id === emailId && e.awardPerformanceOffer) {
        return {
          ...e,
          isRead: true,
          awardPerformanceOffer: {
            ...e.awardPerformanceOffer,
            status: 'declined' as const
          }
        };
      }
      return e;
    });

    onUpdateArtist({
      ...artist,
      emails: updatedEmails
    });
  };

  const handleAcceptFestivalOffer = (emailId: string, offer: FestivalEmailOffer) => {
    setFestErrorMessage(null);
    const chosenSongs = (artist.songs || []).filter(s => festSelectedSongIds.includes(s.id));
    if (chosenSongs.length === 0) {
      setFestErrorMessage('Select at least 1 released song for your festival setlist.');
      return;
    }

    const prodTier = PRODUCTION_TIERS[festProductionLevel];
    if ((artist.stats.money || 0) < prodTier.cost) {
      setFestErrorMessage(`Insufficient funds for ${prodTier.label} (${formatCurrency(prodTier.cost)} required).`);
      return;
    }

    const newBooked: BookedFestival = {
      id: `booked-${offer.festivalId}-${offer.year}-${Date.now()}`,
      offerId: offer.id,
      festivalId: offer.festivalId,
      name: offer.festivalName,
      location: offer.location,
      countryCode: offer.countryCode,
      countryFlag: offer.countryFlag,
      day: offer.day,
      month: offer.month,
      year: offer.year,
      datesLabel: offer.datesLabel,
      setlist: chosenSongs.map(s => s.id),
      image: artist.profilePic || '',
      fee: offer.fee,
      capacity: offer.capacity,
      tier: offer.tier,
      billingTier: offer.billingTier,
      stageName: offer.stageName,
      setTime: offer.setTime,
      productionLevel: festProductionLevel,
      surpriseGuest: festSurpriseGuest || undefined,
      posterData: offer.posterData,
      status: 'Booked'
    };

    const chartDataTweet = generateChartDataFestivalTweet(artist, offer);

    const updatedEmails = emailsList.map(e => {
      if (e.id === emailId && e.festivalOffer) {
        return {
          ...e,
          isRead: true,
          festivalOffer: {
            ...e.festivalOffer,
            status: 'accepted' as const,
            selectedSongIds: chosenSongs.map(s => s.id),
            productionLevel: festProductionLevel,
            productionCost: prodTier.cost,
            surpriseGuest: festSurpriseGuest || undefined
          }
        };
      }
      return e;
    });

    onUpdateArtist({
      ...artist,
      stats: {
        ...artist.stats,
        money: (artist.stats.money || 0) - prodTier.cost
      },
      bookedFestivals: [...(artist.bookedFestivals || []), newBooked],
      tweets: [chartDataTweet, ...(artist.tweets || [])],
      emails: updatedEmails
    });

    setFestConfirmedBanner(`Confirmed for ${offer.festivalName} ${offer.year}! Chart Data just posted your lineup announcement & poster.`);
  };

  const handleDeclineFestivalOffer = (emailId: string) => {
    const updatedEmails = emailsList.map(e => {
      if (e.id === emailId && e.festivalOffer) {
        return {
          ...e,
          isRead: true,
          festivalOffer: {
            ...e.festivalOffer,
            status: 'declined' as const
          }
        };
      }
      return e;
    });

    onUpdateArtist({
      ...artist,
      emails: updatedEmails
    });
  };

  const formatCurrency = (val: number) => {
    return '$' + Math.floor(val).toLocaleString();
  };

  const passiveDailyRate = licensedSongsList.reduce(
    (sum, s) => sum + (s.dailyStreams * 0.005 * (s.royaltyRate / 100) + (s.dailyStreams / 150) * 1.29 * (s.royaltyRate / 100)),
    0
  );
  const pendingLicensingCount = emailsList.filter(e => (e.type === 'licensing_offer' || e.type === 'elvis_demand') && e.offer?.status === 'pending').length;
  const pendingSyncCount = emailsList.filter(e => e.type === 'sync_offer' && e.syncOffer?.status === 'pending').length;
  const pendingAwardsCount = emailsList.filter(e => e.type === 'award_performance_offer' && e.awardPerformanceOffer?.status === 'pending').length;
  const pendingFestivalsCount = emailsList.filter(e => e.type === 'festival_offer' && e.festivalOffer?.status === 'pending').length;

  return (
    <div className="h-full w-full bg-[#050507] text-white flex flex-col items-center font-sans overflow-hidden select-none animate-in fade-in duration-500">
      <div className="flex-1 w-full max-w-[430px] mx-auto bg-[#0a0a0c] border-x border-white/10 shadow-2xl flex flex-col overflow-hidden relative">
        {/* Top Banner Header */}
        <div className="bg-gradient-to-r from-zinc-950 via-[#121218] to-zinc-950 px-4 py-3 border-b border-white/5 shrink-0 z-10 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <button 
                onClick={onBack}
                className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center hover:bg-white/10 transition-all shrink-0 cursor-pointer"
              >
                <Icons.ArrowLeft size={16} />
              </button>
              <div className="min-w-0">
                <span className="text-[8px] font-black tracking-[0.2em] text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded-full uppercase inline-block">
                  Dolly-Level Publishing
                </span>
                <h1 className="text-base font-black tracking-tight truncate mt-0.5">
                  Inbox &amp; Publishing
                </h1>
              </div>
            </div>

            {/* Balance */}
            <div className="text-right shrink-0">
              <p className="text-[8px] font-black text-zinc-500 uppercase tracking-wider">Balance</p>
              <p className="text-sm font-black text-green-400 font-mono">{formatCurrency(artist.stats.money)}</p>
            </div>
          </div>

          {/* Slim Wealth & Elvis Clause Bar */}
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/5">
            <div className="min-w-0">
              <span className="text-[9px] font-black text-zinc-500 uppercase tracking-wider">Royalty Stream: </span>
              <span className="text-[11px] font-black text-amber-400 font-mono">
                {formatCurrency(passiveDailyRate)}/day
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowElvisInfo(v => !v)}
              className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-wider border transition-all shrink-0 cursor-pointer ${
                artist.heldOutElvis
                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                  : 'bg-amber-500/10 border-amber-500/20 text-amber-300'
              }`}
            >
              ✊ {artist.heldOutElvis ? `Elvis x${(Math.pow(2, Math.floor(Math.max(0, artist.currentYear - (artist.elvisRefusalYear || artist.currentYear)) / 10) + 1)).toFixed(1)}` : 'Elvis Clause'} {showElvisInfo ? '▲' : '▼'}
            </button>
          </div>

          {/* Expandable Elvis Clause & Publishing Credo */}
          {showElvisInfo && (
            <div className="space-y-2 pt-1 animate-in fade-in duration-200">
              {artist.heldOutElvis ? (
                <div className="bg-[#0e1611] p-3 rounded-xl border border-emerald-500/20 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-black uppercase tracking-widest text-emerald-400">✊ Elvis Clause: Active</span>
                    <span className="text-xs font-black text-emerald-400 font-mono">
                      x{(Math.pow(2, Math.floor(Math.max(0, artist.currentYear - (artist.elvisRefusalYear || artist.currentYear)) / 10) + 1)).toFixed(1)}
                    </span>
                  </div>
                  <p className="text-[10px] text-zinc-400 leading-relaxed">
                    Decades Held Out: {Math.floor(Math.max(0, artist.currentYear - (artist.elvisRefusalYear || artist.currentYear)) / 10)}. Your passive cover royalties multiply every decade!
                  </p>
                </div>
              ) : (
                <div className="bg-[#0e0e12] p-3 rounded-xl border border-white/10">
                  <p className="text-[9px] font-black uppercase tracking-widest text-amber-400 mb-1">✊ The Elvis Clause</p>
                  <p className="text-[10px] text-zinc-400 leading-relaxed">
                    Protect your copyrights like Dolly. Refuse to sell 50% of your songs to double your publishing royalties every decade!
                  </p>
                </div>
              )}
              <div className="bg-gradient-to-b from-[#1b1712] to-[#120f0c] p-3 rounded-xl border border-amber-500/15">
                <p className="text-[10px] text-amber-100/75 italic leading-relaxed">
                  &ldquo;Once I owned my own publishing, I was determined to keep it. That&rsquo;s where the real power is.&rdquo;
                </p>
                <p className="text-[8px] font-black uppercase text-amber-500/60 tracking-wider text-right mt-1">— Dolly Parton Mode</p>
              </div>
            </div>
          )}
        </div>

        {/* Search & Horizontal Tab Strip */}
        <div className="bg-[#0c0c10] border-b border-white/5 px-3 py-2.5 space-y-2 shrink-0">
          <div className="relative">
            <input
              type="text"
              placeholder="Search inbox..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full h-9 pl-9 pr-3 rounded-xl bg-white/[0.04] border border-white/10 font-bold text-xs outline-none focus:border-indigo-500/50 transition-all placeholder:text-zinc-600 text-white"
            />
            <Icons.Search size={13} className="absolute left-3 top-2.5 text-zinc-500" />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <button
              onClick={() => { setActiveTab('inbox'); setSelectedEmailId(null); }}
              className={`px-3 py-1.5 rounded-xl border text-[10px] font-black uppercase tracking-wider shrink-0 flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'inbox'
                  ? 'bg-indigo-500/15 border-indigo-500/40 text-indigo-300'
                  : 'bg-white/[0.02] border-white/5 text-zinc-400 hover:text-white'
              }`}
            >
              <Icons.Inbox size={12} />
              <span>Inbox</span>
              {unreadCount > 0 && (
                <span className="bg-indigo-500 text-black font-black text-[9px] px-1.5 py-0.2 rounded-full">
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              onClick={() => { setActiveTab('licensing'); setSelectedEmailId(null); }}
              className={`px-3 py-1.5 rounded-xl border text-[10px] font-black uppercase tracking-wider shrink-0 flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'licensing'
                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                  : 'bg-white/[0.02] border-white/5 text-zinc-400 hover:text-white'
              }`}
            >
              <Icons.Mail size={12} />
              <span>Licensing</span>
              {pendingLicensingCount > 0 && (
                <span className="bg-amber-500 text-black font-black text-[9px] px-1.5 py-0.2 rounded-full">
                  {pendingLicensingCount}
                </span>
              )}
            </button>

            <button
              onClick={() => { setActiveTab('catalog'); setSelectedEmailId(null); }}
              className={`px-3 py-1.5 rounded-xl border text-[10px] font-black uppercase tracking-wider shrink-0 flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'catalog'
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-white/[0.02] border-white/5 text-zinc-400 hover:text-white'
              }`}
            >
              <Icons.Music size={12} />
              <span>Catalog</span>
              {licensedSongsList.length > 0 && (
                <span className="bg-emerald-500/20 text-emerald-300 font-black text-[9px] px-1.5 py-0.2 rounded-full">
                  {licensedSongsList.length}
                </span>
              )}
            </button>

            <button
              onClick={() => { setActiveTab('sync'); setSelectedEmailId(null); }}
              className={`px-3 py-1.5 rounded-xl border text-[10px] font-black uppercase tracking-wider shrink-0 flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'sync'
                  ? 'bg-purple-500/15 border-purple-500/40 text-purple-300'
                  : 'bg-white/[0.02] border-white/5 text-zinc-400 hover:text-white'
              }`}
            >
              <span>🎬</span>
              <span>Sync</span>
              {(artist.activeSyncDeals?.length || 0) > 0 ? (
                <span className="bg-purple-500/20 text-purple-300 font-black text-[9px] px-1.5 py-0.2 rounded-full">
                  {artist.activeSyncDeals?.length}
                </span>
              ) : pendingSyncCount > 0 ? (
                <span className="bg-purple-500 text-black font-black text-[9px] px-1.5 py-0.2 rounded-full">
                  {pendingSyncCount}
                </span>
              ) : null}
            </button>

            <button
              onClick={() => { setActiveTab('awards'); setSelectedEmailId(null); }}
              className={`px-3 py-1.5 rounded-xl border text-[10px] font-black uppercase tracking-wider shrink-0 flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'awards'
                  ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                  : 'bg-white/[0.02] border-white/5 text-zinc-400 hover:text-white'
              }`}
            >
              <span>🏆</span>
              <span>Awards</span>
              {pendingAwardsCount > 0 && (
                <span className="bg-rose-500 text-white font-black text-[9px] px-1.5 py-0.2 rounded-full">
                  {pendingAwardsCount}
                </span>
              )}
            </button>

            <button
              onClick={() => { setActiveTab('festivals'); setSelectedEmailId(null); }}
              className={`px-3 py-1.5 rounded-xl border text-[10px] font-black uppercase tracking-wider shrink-0 flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'festivals'
                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                  : 'bg-white/[0.02] border-white/5 text-zinc-400 hover:text-white'
              }`}
            >
              <span>🎪</span>
              <span>Festivals</span>
              {pendingFestivalsCount > 0 && (
                <span className="bg-amber-400 text-black font-black text-[9px] px-1.5 py-0.2 rounded-full">
                  {pendingFestivalsCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Workspace Display Area */}
        {activeTab === 'catalog' ? (
          <div className="flex-1 overflow-y-auto p-4 bg-[#09090c] space-y-5 animate-in fade-in duration-300">
            <div>
              <p className="text-[9px] font-black tracking-[0.25em] text-emerald-400 uppercase">Publishing Division</p>
              <h2 className="text-xl font-black tracking-tight uppercase mt-0.5">Songwriting &amp; Cover Royalties</h2>
              <p className="text-zinc-500 text-xs mt-1">Track passive income streams generated from other stars covering your hits.</p>
            </div>

            {/* Catalog Metrics */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="col-span-2 bg-gradient-to-tr from-emerald-500/[0.05] to-indigo-500/[0.05] p-4 rounded-2xl border border-white/10">
                <p className="text-[9px] font-black text-zinc-500 uppercase tracking-widest mb-1">Songwriting Catalog Value</p>
                <p className="text-2xl font-black text-emerald-400 font-mono tracking-tight">{formatCurrency(catalogValue)}</p>
                <div className="flex items-center gap-1.5 mt-1 text-[9px] text-zinc-400 font-black uppercase">
                  <Icons.TrendUp size={11} className="text-emerald-500" />
                  Asset worth based on passive royalties
                </div>
              </div>

              <div className="bg-gradient-to-tr from-amber-500/[0.05] to-red-500/[0.05] p-3.5 rounded-2xl border border-white/10">
                <p className="text-[9px] font-black text-zinc-500 uppercase tracking-widest mb-1">Total Dividends</p>
                <p className="text-lg font-black text-amber-400 font-mono tracking-tight truncate">{formatCurrency(totalRoyaltiesEarned)}</p>
                <p className="text-[9px] text-zinc-500 font-bold uppercase mt-1">Lifetime earnings</p>
              </div>

              <div className="bg-gradient-to-tr from-indigo-500/[0.05] to-purple-500/[0.05] p-3.5 rounded-2xl border border-white/10">
                <p className="text-[9px] font-black text-zinc-500 uppercase tracking-widest mb-1">Studio Covers</p>
                <p className="text-lg font-black text-indigo-400 font-mono tracking-tight">{licensedSongsList.length}</p>
                <p className="text-[9px] text-zinc-500 font-bold uppercase mt-1">Active catalogs</p>
              </div>
            </div>

            {/* Active Covers */}
            <div className="space-y-3">
              <h3 className="text-[11px] font-black uppercase tracking-widest text-zinc-400 flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-emerald-500" />
                Active Cover Agreements
              </h3>

              {licensedSongsList.length === 0 ? (
                <div className="border border-dashed border-white/10 rounded-2xl p-6 text-center bg-white/[0.01]">
                  <div className="w-12 h-12 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center mx-auto mb-3 text-zinc-500">
                    <Icons.Music size={22} />
                  </div>
                  <h4 className="text-sm font-black uppercase tracking-tight">No Active Cover Licenses Yet</h4>
                  <p className="text-zinc-500 text-xs mt-1.5 leading-relaxed">
                    Record songs, check your Inbox, and sign contracts with cover artists to populate your catalog dashboard.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3">
                  {licensedSongsList.map((cover, i) => {
                    const dailyStreams = cover.dailyStreams;
                    const dailyCoverRoyalty = (dailyStreams * 0.005) * (cover.royaltyRate / 100);
                    const dailyCoverSales = Math.floor(dailyStreams / 150);
                    const dailySalesRoyalty = (dailyCoverSales * 1.29) * (cover.royaltyRate / 100);
                    const estimatedDailyTotal = dailyCoverRoyalty + dailySalesRoyalty;

                    return (
                      <div key={cover.id} className="bg-[#0e0e12] border border-white/10 p-4 rounded-2xl relative overflow-hidden">
                        <div className="absolute right-3 bottom-1 text-zinc-900 font-black text-5xl opacity-30 pointer-events-none">
                          #{i + 1}
                        </div>

                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <span className="text-[9px] font-black uppercase tracking-widest text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded-full">
                              {cover.royaltyRate}% Royalty Rate
                            </span>
                            <h4 className="text-base font-black mt-1.5 tracking-tight truncate">&ldquo;{cover.songTitle}&rdquo;</h4>
                            <p className="text-xs text-zinc-500 font-medium mt-0.5">
                              Cover by <span className="text-zinc-300 font-black">{cover.coveringArtist}</span>
                            </p>
                          </div>
                        </div>

                        <div className="h-px bg-white/5 my-3" />

                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <p className="text-[8px] font-black text-zinc-500 uppercase tracking-widest">Cover Streams</p>
                            <p className="text-xs font-black text-zinc-300 font-mono mt-0.5">{dailyStreams.toLocaleString()} / Day</p>
                          </div>
                          <div>
                            <p className="text-[8px] font-black text-zinc-500 uppercase tracking-widest">Cover Sales</p>
                            <p className="text-xs font-black text-zinc-300 font-mono mt-0.5">{dailyCoverSales.toLocaleString()} / Day</p>
                          </div>
                          <div>
                            <p className="text-[8px] font-black text-zinc-500 uppercase tracking-widest">Paid Today</p>
                            <p className="text-xs font-black text-emerald-400 font-mono mt-0.5">{formatCurrency(estimatedDailyTotal)}</p>
                          </div>
                          <div>
                            <p className="text-[8px] font-black text-zinc-500 uppercase tracking-widest">Lifetime Earned</p>
                            <p className="text-xs font-black text-amber-400 font-mono mt-0.5">{formatCurrency(cover.totalEarned || estimatedDailyTotal)}</p>
                          </div>
                        </div>

                        <div className="mt-3 pt-2.5 border-t border-white/5 flex items-center justify-between text-[9px] text-zinc-500 font-bold uppercase tracking-wider">
                          <span>Signed: {cover.dateLicensedStr}</span>
                          <span className="text-emerald-500 flex items-center gap-1 font-black">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            Active
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Songwriting licensing educational panel */}
            <div className="bg-gradient-to-r from-[#0d1511] via-[#090e0c] to-[#0d1511] p-4 rounded-2xl border border-emerald-500/15 space-y-2.5">
              <h3 className="text-sm font-black uppercase text-emerald-400 flex items-center gap-2">
                <Icons.Sparkles size={15} />
                Songwriter Wealth Multiplication
              </h3>
              <p className="text-zinc-400 text-xs leading-relaxed">
                Publishing copyrights are ultimate wealth vehicles. When stars cover your master works:
              </p>
              <ul className="grid grid-cols-1 gap-2 text-[11px] font-bold uppercase text-zinc-400">
                <li className="flex gap-2 items-start"><span className="text-emerald-500">1.</span> <span>Upfront master clearance fees added to your balance.</span></li>
                <li className="flex gap-2 items-start"><span className="text-emerald-500">2.</span> <span>Passive royalty flows ranging from 20% to 40% of daily sales.</span></li>
                <li className="flex gap-2 items-start"><span className="text-emerald-500">3.</span> <span>Boosts your catalog valuation as covers scale globally.</span></li>
                <li className="flex gap-2 items-start"><span className="text-emerald-500">4.</span> <span>Retain 100% ownership of your master files.</span></li>
              </ul>
            </div>
          </div>
        ) : activeTab === 'sync' ? (
          <div className="flex-1 overflow-y-auto p-4 bg-[#09090c] space-y-5 animate-in fade-in duration-300">
            <div>
              <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                <span className="text-[9px] font-black tracking-[0.2em] text-purple-400 uppercase bg-purple-500/10 px-2 py-0.5 rounded-full border border-purple-500/20">
                  Hollywood &amp; Gaming Sync
                </span>
                <span className="text-[9px] font-black tracking-[0.15em] text-amber-400 uppercase bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20">
                  Sleeper Hit Generator
                </span>
              </div>
              <h2 className="text-xl font-black tracking-tight uppercase">Film, TV &amp; Gaming Sync</h2>
              <p className="text-zinc-400 text-xs mt-1 leading-relaxed">
                Licensing tracks for movie trailers, series, and games ignites Shazam spikes that turn catalog cuts into sleeper hits.
              </p>
            </div>

            {/* Sync Division Metrics */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="bg-gradient-to-tr from-purple-500/[0.06] to-indigo-500/[0.06] p-3.5 rounded-2xl border border-purple-500/20">
                <p className="text-[9px] font-black text-zinc-500 uppercase tracking-widest mb-1">Sync Revenue</p>
                <p className="text-lg font-black text-purple-300 font-mono truncate">
                  {formatCurrency((artist.activeSyncDeals || []).reduce((sum, d) => sum + (d.totalEarned || d.upfrontFee), 0))}
                </p>
                <p className="text-[9px] text-zinc-500 font-bold uppercase mt-0.5">Upfront + royalties</p>
              </div>

              <div className="bg-gradient-to-tr from-amber-500/[0.06] to-red-500/[0.06] p-3.5 rounded-2xl border border-amber-500/20">
                <p className="text-[9px] font-black text-zinc-500 uppercase tracking-widest mb-1">Sleeper Hits</p>
                <p className="text-lg font-black text-amber-400 font-mono">
                  {(artist.activeSyncDeals || []).filter(d => d.isSleeperHit && d.sleeperDaysRemaining > 0).length}
                </p>
                <p className="text-[9px] text-zinc-500 font-bold uppercase mt-0.5">Surging now</p>
              </div>

              <div className="bg-gradient-to-tr from-blue-500/[0.06] to-cyan-500/[0.06] p-3.5 rounded-2xl border border-blue-500/20">
                <p className="text-[9px] font-black text-zinc-500 uppercase tracking-widest mb-1">Placements</p>
                <p className="text-lg font-black text-blue-300 font-mono">
                  {(artist.activeSyncDeals || []).length}
                </p>
                <p className="text-[9px] text-zinc-500 font-bold uppercase mt-0.5">Trailers &amp; Games</p>
              </div>

              <div className="bg-gradient-to-tr from-emerald-500/[0.06] to-teal-500/[0.06] p-3.5 rounded-2xl border border-emerald-500/20">
                <p className="text-[9px] font-black text-zinc-500 uppercase tracking-widest mb-1">Chart Re-Entries</p>
                <p className="text-lg font-black text-emerald-400 font-mono">
                  {(artist.activeSyncDeals || []).filter(d => d.reEnteredChart).length}
                </p>
                <p className="text-[9px] text-zinc-500 font-bold uppercase mt-0.5">Global Top 50</p>
              </div>
            </div>

            {/* Pending Sync Proposals */}
            {pendingSyncCount > 0 && (
              <div className="bg-gradient-to-r from-purple-950/40 via-purple-900/20 to-indigo-950/40 border border-purple-500/30 p-4 rounded-2xl flex flex-col gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-purple-500/20 border border-purple-500/30 flex items-center justify-center text-xl shrink-0">
                    🎬
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-xs font-black text-purple-200 uppercase tracking-tight">
                      Pending Sync Proposals ({pendingSyncCount})
                    </h4>
                    <p className="text-zinc-400 text-[11px] mt-0.5">
                      Studios &amp; game publishers requested sync licenses!
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    const firstSync = emailsList.find(e => e.type === 'sync_offer' && e.syncOffer?.status === 'pending');
                    if (firstSync) {
                      setActiveTab('inbox');
                      setSelectedEmailId(firstSync.id);
                    }
                  }}
                  className="w-full py-2.5 bg-purple-500 hover:bg-purple-600 text-white font-black text-xs uppercase tracking-wider rounded-xl transition-all cursor-pointer"
                >
                  Review Sync Inquiries →
                </button>
              </div>
            )}

            {/* Active Sync Deals */}
            <div className="space-y-3">
              <h3 className="text-[11px] font-black uppercase tracking-widest text-zinc-400 flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-purple-500" />
                Licensed Placements &amp; Sleeper Performance
              </h3>

              {(!artist.activeSyncDeals || artist.activeSyncDeals.length === 0) ? (
                <div className="border border-dashed border-white/10 rounded-2xl p-6 text-center bg-white/[0.01]">
                  <div className="w-12 h-12 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center mx-auto mb-3 text-2xl">
                    🎬
                  </div>
                  <h4 className="text-sm font-black uppercase tracking-tight text-white">No Active Sync Deals Yet</h4>
                  <p className="text-zinc-400 text-xs mt-1.5 leading-relaxed">
                    Check your Inbox for sync proposals from Warner Bros., Netflix, and EA Sports for up to 600k extra daily streams.
                  </p>
                  {emailsList.some(e => e.type === 'sync_offer') && (
                    <button
                      onClick={() => {
                        const syncMail = emailsList.find(e => e.type === 'sync_offer');
                        if (syncMail) {
                          setActiveTab('inbox');
                          setSelectedEmailId(syncMail.id);
                        }
                      }}
                      className="mt-4 px-4 py-2 bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 border border-purple-500/40 rounded-xl font-black text-xs uppercase tracking-wider transition-all cursor-pointer"
                    >
                      Open Sync Offer in Inbox
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3">
                  {artist.activeSyncDeals.map((deal) => (
                    <div key={deal.id} className="bg-[#0e0e14] border border-purple-500/20 p-4 rounded-2xl space-y-3">
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-xl shrink-0">
                          {deal.studioLogo || '🎬'}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[9px] font-black uppercase tracking-wider text-purple-300 bg-purple-500/15 px-2 py-0.5 rounded-full border border-purple-500/30">
                              {deal.mediaType}
                            </span>
                            {deal.reEnteredChart && (
                              <span className="text-[9px] font-black uppercase tracking-wider text-amber-300 bg-amber-500/15 px-2 py-0.5 rounded-full border border-amber-500/30">
                                🔥 Sleeper Re-Entry
                              </span>
                            )}
                          </div>
                          <h4 className="text-base font-black mt-1.5 tracking-tight text-white truncate">&ldquo;{deal.songTitle}&rdquo;</h4>
                          <p className="text-[11px] text-zinc-400 font-bold truncate">
                            {deal.projectTitle} • <span className="text-zinc-300">{deal.studioOrPublisher}</span>
                          </p>
                        </div>
                      </div>

                      <div className="bg-white/[0.02] border border-white/5 rounded-xl p-3 space-y-1.5">
                        <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider">
                          <span className="text-amber-400 flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping" />
                            Sleeper Momentum
                          </span>
                          <span className="text-zinc-400 font-mono">
                            {deal.sleeperDaysRemaining > 0 ? `${deal.sleeperDaysRemaining}d Left` : 'Legacy Classic'}
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-purple-500 via-pink-500 to-amber-500 rounded-full transition-all duration-500"
                            style={{ width: `${Math.min(100, Math.max(10, (deal.sleeperDaysRemaining / 65) * 100))}%` }}
                          />
                        </div>
                        <p className="text-[9px] text-zinc-500 uppercase tracking-wider font-bold">
                          +{(deal.dailyStreams || 350000).toLocaleString()} daily discovery streams
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="bg-black/40 p-2.5 rounded-xl border border-white/5">
                          <p className="text-[8px] font-black text-zinc-500 uppercase tracking-widest">Upfront Fee</p>
                          <p className="text-xs font-black text-green-400 font-mono mt-0.5">{formatCurrency(deal.upfrontFee)}</p>
                        </div>
                        <div className="bg-black/40 p-2.5 rounded-xl border border-white/5">
                          <p className="text-[8px] font-black text-zinc-500 uppercase tracking-widest">Royalties</p>
                          <p className="text-xs font-black text-purple-300 font-mono mt-0.5">{formatCurrency(deal.totalEarned || deal.upfrontFee)}</p>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-white/5 flex items-center justify-between gap-2 text-[9px] text-zinc-500 font-bold uppercase tracking-wider">
                        <span>{deal.dateLicensedStr}</span>
                        <span className="text-purple-400 font-black truncate">{deal.audienceReach}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Educational Panel */}
            <div className="bg-gradient-to-r from-[#170e1c] via-[#100a14] to-[#170e1c] p-4 rounded-2xl border border-purple-500/20 space-y-3">
              <h3 className="text-sm font-black uppercase text-purple-300 flex items-center gap-2">
                <span>🍿</span>
                How Sync Placements Create Sleeper Hits
              </h3>
              <div className="grid grid-cols-1 gap-2.5 text-xs text-zinc-400">
                <div className="bg-black/30 p-3 rounded-xl border border-purple-500/10 space-y-1">
                  <p className="text-purple-300 font-black uppercase text-xs">1. Blockbuster Trailers</p>
                  <p className="text-[11px] leading-relaxed">IMAX sound systems and trailer views create instant earworms before premiere.</p>
                </div>
                <div className="bg-black/30 p-3 rounded-xl border border-purple-500/10 space-y-1">
                  <p className="text-pink-300 font-black uppercase text-xs">2. Netflix Romance Series</p>
                  <p className="text-[11px] leading-relaxed">Season-finale scenes trigger instant Shazam spikes back onto Spotify Global charts.</p>
                </div>
                <div className="bg-black/30 p-3 rounded-xl border border-purple-500/10 space-y-1">
                  <p className="text-amber-300 font-black uppercase text-xs">3. Video Game Soundtracks</p>
                  <p className="text-[11px] leading-relaxed">Hundreds of hours in EA FC or GTA cements tracks as evergreen anthems.</p>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* Single-Pane Mobile List <-> Detail Toggle */
          <div className="flex-1 flex flex-col overflow-hidden bg-[#09090c]">
            {!selectedEmail ? (
              <div className="flex-1 overflow-y-auto bg-[#07070a]">
                {filteredEmails.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center p-8 text-center">
                    <div className="w-12 h-12 rounded-xl bg-white/5 flex items-center justify-center mb-3 text-zinc-500">
                      <Icons.Mail size={20} />
                    </div>
                    <p className="text-xs font-black uppercase tracking-widest text-zinc-400">
                      {activeTab === 'awards' ? 'No Award Invites Yet' : 'No messages found'}
                    </p>
                    {activeTab === 'awards' && (
                      <p className="text-[11px] text-zinc-500 mt-2 leading-relaxed max-w-[280px]">
                        Earn at least <strong className="text-zinc-300">1 nomination</strong> at any award show (GRAMMYs, VMAs, BBMAs, AMAs, BRITs, iHeart, JUNOs, MAMA, or Golden Disc) to unlock live performance invitations.
                      </p>
                    )}
                  </div>
                ) : (
                  filteredEmails.map(email => (
                    <button
                      key={email.id}
                      onClick={() => handleReadEmail(email.id)}
                      className="w-full p-4 text-left border-b border-white/5 hover:bg-white/[0.02] transition-all flex items-start gap-3 relative cursor-pointer"
                    >
                      {!email.isRead && (
                        <div className="absolute right-3 top-4 w-2 h-2 rounded-full bg-indigo-500 shadow-[0_0_8px_rgba(99,102,241,0.8)] animate-pulse" />
                      )}

                      <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-base shrink-0">
                        {email.senderAvatar || '✉️'}
                      </div>

                      <div className="flex-1 min-w-0 space-y-1 pr-3">
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="text-[11px] font-black text-zinc-300 truncate tracking-wide uppercase">{email.sender}</h4>
                          <span className="text-[9px] font-bold text-zinc-600 font-mono uppercase shrink-0">{email.dateStr}</span>
                        </div>
                        <h3 className={`text-xs tracking-tight truncate ${!email.isRead ? 'font-black text-white' : 'font-medium text-zinc-400'}`}>
                          {email.subject}
                        </h3>
                        <p className="text-[11px] text-zinc-500 line-clamp-2 leading-relaxed">
                          {email.content.replace(/\\n/g, ' ')}
                        </p>

                        {email.type === 'licensing_offer' && (
                          <div className="pt-1">
                            <span className={`text-[8px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full ${
                              email.offer?.status === 'accepted'
                                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                                : email.offer?.status === 'declined'
                                ? 'bg-zinc-800 text-zinc-500 border border-zinc-700'
                                : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                            }`}>
                              {email.offer?.status === 'accepted' ? 'SIGNED AGREEMENT' : email.offer?.status === 'declined' ? 'DECLINED' : 'PENDING LICENSING'}
                            </span>
                          </div>
                        )}

                        {email.type === 'award_performance_offer' && (
                          <div className="pt-1">
                            <span className={`text-[8px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full ${
                              email.awardPerformanceOffer?.status === 'completed'
                                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                                : email.awardPerformanceOffer?.status === 'declined'
                                ? 'bg-zinc-800 text-zinc-500 border border-zinc-700'
                                : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                            }`}>
                              {email.awardPerformanceOffer?.status === 'completed'
                                ? 'BROADCASTED LIVE'
                                : email.awardPerformanceOffer?.status === 'declined'
                                ? 'DECLINED'
                                : `PERFORMANCE: ${email.awardPerformanceOffer?.slot || 'OFFER'}`}
                            </span>
                          </div>
                        )}

                        {email.type === 'festival_offer' && email.festivalOffer && (
                          <div className="pt-1">
                            <span className={`text-[8px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full ${
                              email.festivalOffer.status === 'accepted'
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                : email.festivalOffer.status === 'completed'
                                ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                                : email.festivalOffer.status === 'declined'
                                ? 'bg-zinc-800 text-zinc-500 border border-zinc-700'
                                : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                            }`}>
                              {email.festivalOffer.status === 'accepted'
                                ? 'BOOKED LINEUP'
                                : email.festivalOffer.status === 'completed'
                                ? 'PERFORMED LIVE'
                                : email.festivalOffer.status === 'declined'
                                ? 'DECLINED'
                                : `${email.festivalOffer.billingTier} · $${email.festivalOffer.fee.toLocaleString()}`}
                            </span>
                          </div>
                        )}
                      </div>
                    </button>
                  ))
                )}
              </div>
            ) : (
              /* Mobile Email Detail View */
              <div className="flex-1 overflow-y-auto bg-[#09090c]">
                {/* Sticky Back & Delete Bar */}
                <div className="sticky top-0 z-20 px-4 py-2.5 bg-[#0c0c10]/95 backdrop-blur-md border-b border-white/10 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedEmailId(null)}
                    className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-indigo-400 hover:text-indigo-300 cursor-pointer"
                  >
                    <Icons.ArrowLeft size={14} />
                    <span>Back to Messages</span>
                  </button>
                  <button
                    onClick={() => handleDeleteEmail(selectedEmail.id)}
                    className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center hover:bg-red-500/10 hover:border-red-500/30 hover:text-red-400 transition-all cursor-pointer"
                    title="Delete inquiry"
                  >
                    <Icons.Trash size={14} />
                  </button>
                </div>

                <div className="p-4 space-y-5 animate-in fade-in duration-300">
                  {/* Subject Header */}
                  <div className="space-y-2.5 border-b border-white/5 pb-4">
                    {selectedEmail.type === 'licensing_offer' && (
                      <span className="text-[9px] font-black uppercase tracking-widest bg-amber-500 text-black px-2 py-0.5 rounded-full inline-block">
                        Master Cover Licensing Proposal
                      </span>
                    )}
                    {selectedEmail.type === 'elvis_demand' && (
                      <span className="text-[9px] font-black uppercase tracking-widest bg-red-600 text-white px-2.5 py-1 rounded-full animate-pulse inline-flex items-center gap-1.5">
                        ⚠️ URGENT RIGHTS BUYOUT DEMAND
                      </span>
                    )}
                    <h2 className="text-lg font-black tracking-tight leading-snug">{selectedEmail.subject}</h2>
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-sm shrink-0">
                        {selectedEmail.senderAvatar || '✉️'}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-black text-zinc-300 uppercase truncate">{selectedEmail.sender}</p>
                        <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest">Received: {selectedEmail.dateStr}</p>
                      </div>
                    </div>
                  </div>

                  {/* Body Text */}
                  <div className="text-zinc-300 text-xs leading-relaxed whitespace-pre-wrap font-medium border-b border-white/5 pb-5">
                    {selectedEmail.content}
                  </div>

                  {/* 1. Interactive Licensing Offer Board */}
                  {selectedEmail.type === 'licensing_offer' && selectedEmail.offer && (
                    <div className="bg-gradient-to-tr from-[#1b1712] via-[#0d0c0b] to-[#1b1712] rounded-2xl border border-amber-500/20 p-4 space-y-4">
                      <div className="flex items-center gap-2 text-amber-400 text-[11px] font-black uppercase tracking-widest">
                        <Icons.Sparkles size={14} />
                        Licensing Deal Review Room
                      </div>

                      <div className="space-y-3">
                        <div className="flex items-center gap-3 bg-white/[0.02] border border-white/5 rounded-xl p-3">
                          <div className="w-10 h-10 bg-zinc-900 border border-white/5 rounded-lg flex items-center justify-center text-base shrink-0">
                            🎼
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-black truncate">&ldquo;{selectedEmail.offer.songTitle}&rdquo;</p>
                            <p className="text-[10px] text-zinc-500 font-bold uppercase">Your Original Written Work</p>
                          </div>
                        </div>

                        <div className="bg-white/[0.02] border border-white/5 rounded-xl p-3 space-y-1 text-xs">
                          <p className="text-zinc-300 font-bold uppercase text-[11px]">Genre: <span className="text-white font-black">{selectedEmail.offer.coveringArtistGenre}</span></p>
                          <p className="text-zinc-400 text-[11px] leading-relaxed">
                            {COVERING_ARTISTS.find(a => a.name === selectedEmail.offer?.coveringArtist)?.bio || 'Top-tier simulation charting legend.'}
                          </p>
                        </div>

                        <div className="bg-black/40 border border-white/5 rounded-2xl p-4 space-y-3">
                          <p className="text-[9px] font-black text-zinc-500 uppercase tracking-widest">Proposed Financial Terms</p>
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-zinc-400 uppercase">Upfront Master Fee</span>
                            <span className="text-base font-black text-green-400 font-mono">{formatCurrency(selectedEmail.offer.upfrontFee)}</span>
                          </div>
                          <div className="h-px bg-white/5" />
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-zinc-400 uppercase">Songwriting Royalty</span>
                            <span className="text-base font-black text-amber-400 font-mono">{selectedEmail.offer.royaltyRate}%</span>
                          </div>

                          <div className="pt-1">
                            {selectedEmail.offer.status === 'pending' ? (
                              <div className="flex gap-2.5">
                                <button
                                  onClick={() => handleAcceptOffer(selectedEmail.id, selectedEmail.offer!)}
                                  className="flex-1 h-10 bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-600 hover:to-green-700 text-black font-black uppercase text-[11px] tracking-wider rounded-xl transition-all cursor-pointer"
                                >
                                  Accept &amp; Sign
                                </button>
                                <button
                                  onClick={() => handleDeclineOffer(selectedEmail.id)}
                                  className="px-4 h-10 bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-400 hover:text-white font-black uppercase text-[11px] tracking-wider rounded-xl transition-all cursor-pointer"
                                >
                                  Decline
                                </button>
                              </div>
                            ) : selectedEmail.offer.status === 'accepted' ? (
                              <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-3 text-center">
                                <p className="text-emerald-400 font-black uppercase text-xs flex items-center justify-center gap-1.5">
                                  <Icons.CheckCircle size={14} />
                                  Deal Signed &amp; Active
                                </p>
                                <p className="text-[10px] text-zinc-500 font-bold uppercase mt-1">{formatCurrency(selectedEmail.offer.upfrontFee)} paid to balance</p>
                              </div>
                            ) : (
                              <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-3 text-center">
                                <p className="text-zinc-500 font-black uppercase text-xs">Proposal Declined</p>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 2. Interactive Elvis Clause Demands */}
                  {selectedEmail.type === 'elvis_demand' && selectedEmail.offer && (
                    <div className="bg-gradient-to-tr from-[#1f1111] via-[#0d0707] to-[#1f1111] rounded-2xl border border-red-500/20 p-4 space-y-4">
                      <div className="flex items-center gap-2 text-red-400 text-[11px] font-black uppercase tracking-widest">
                        <Icons.Sparkles size={14} />
                        Publishing Power Negotiation
                      </div>

                      <div className="space-y-3">
                        <div className="flex items-center gap-3 bg-white/[0.02] border border-white/5 rounded-xl p-3">
                          <div className="w-10 h-10 bg-zinc-900 border border-white/5 rounded-lg flex items-center justify-center text-base shrink-0">
                            🎼
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-black truncate">&ldquo;{selectedEmail.offer.songTitle}&rdquo;</p>
                            <p className="text-[10px] text-zinc-500 font-bold uppercase">Buyer: {selectedEmail.offer.coveringArtist}</p>
                          </div>
                        </div>

                        <div className="bg-white/[0.02] border border-white/5 rounded-xl p-3 text-[11px] text-zinc-400 leading-relaxed font-semibold">
                          Demanding 50% of your copyright. Accepting drops your royalty rate to 15%. Refusing triggers a 30-day playlist hit but doubles your long-term publishing multiplier.
                        </div>

                        <div className="bg-black/40 border border-white/5 rounded-2xl p-4 space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-zinc-400 uppercase">Buyout Price</span>
                            <span className="text-base font-black text-green-400 font-mono">{formatCurrency(selectedEmail.offer.upfrontFee)}</span>
                          </div>
                          <div className="h-px bg-white/5" />
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-zinc-400 uppercase">Halved Royalty</span>
                            <span className="text-base font-black text-red-400 font-mono">{selectedEmail.offer.royaltyRate}%</span>
                          </div>

                          <div className="pt-1">
                            {selectedEmail.offer.status === 'pending' ? (
                              <div className="flex flex-col gap-2">
                                <button
                                  onClick={() => handleAcceptElvisDemand(selectedEmail.id, selectedEmail.offer!)}
                                  className="w-full h-10 bg-gradient-to-r from-red-500 to-red-600 text-white font-black uppercase text-[11px] tracking-wider rounded-xl cursor-pointer"
                                >
                                  Sell 50% Rights (Get Money)
                                </button>
                                <button
                                  onClick={() => handleHoldOutElvisDemand(selectedEmail.id, selectedEmail.offer!)}
                                  className="w-full h-10 bg-gradient-to-r from-amber-500 to-amber-600 text-black font-black uppercase text-[11px] tracking-wider rounded-xl cursor-pointer"
                                >
                                  ✊ Hold Out (Keep 100%)
                                </button>
                              </div>
                            ) : selectedEmail.offer.status === 'accepted' ? (
                              <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-3 text-center">
                                <p className="text-red-400 font-black uppercase text-xs flex items-center justify-center gap-1.5">
                                  <Icons.CheckCircle size={14} />
                                  Rights Sold (50% Buyout)
                                </p>
                              </div>
                            ) : (
                              <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3 text-center">
                                <p className="text-amber-400 font-black uppercase text-xs">✊ Held Out (Elvis Clause Retained)</p>
                                <p className="text-[10px] text-zinc-400 font-bold mt-1">
                                  Long-term publishing multiplier doubles every decade!
                                </p>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 3. Interactive Hollywood Acting Offers */}
                  {selectedEmail.type === 'acting_offer' && selectedEmail.actingOffer && (
                    <div className="bg-gradient-to-tr from-[#131b24] via-[#0b0c0f] to-[#131b24] rounded-2xl border border-blue-500/20 p-4 space-y-4">
                      <div className="flex items-center gap-2 text-blue-400 text-[11px] font-black uppercase tracking-widest font-mono">
                        <Icons.Award size={14} />
                        Hollywood Cast Selection
                      </div>

                      <div className="space-y-3">
                        <div className="flex items-center gap-3 bg-white/[0.02] border border-white/5 rounded-xl p-3">
                          <div className="w-10 h-10 bg-zinc-900 border border-white/5 rounded-lg flex items-center justify-center text-base shrink-0">
                            🎬
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-black text-white truncate">&ldquo;{selectedEmail.actingOffer.movieTitle}&rdquo;</p>
                            <p className="text-[10px] text-blue-400 font-bold uppercase">{selectedEmail.actingOffer.type}</p>
                          </div>
                        </div>

                        <div className="bg-white/[0.02] border border-white/5 rounded-xl p-3 space-y-1 text-xs">
                          <p className="text-zinc-300 font-bold uppercase text-[11px]">Role: <span className="text-white font-black">{selectedEmail.actingOffer.role}</span></p>
                          <p className="text-zinc-400 text-[11px] leading-relaxed">{selectedEmail.actingOffer.description}</p>
                        </div>

                        <div className="bg-black/40 border border-white/5 rounded-2xl p-4 space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-zinc-400 uppercase font-mono">Casting Fee</span>
                            <span className="text-base font-black text-green-400 font-mono">{formatCurrency(selectedEmail.actingOffer.upfrontFee)}</span>
                          </div>
                          <div className="h-px bg-white/5" />
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-zinc-400 uppercase font-mono">Schedule</span>
                            <span className="text-base font-black text-amber-400 font-mono">{selectedEmail.actingOffer.shootingDurationDays} Days</span>
                          </div>
                          <p className="text-[9px] text-zinc-500 uppercase leading-relaxed font-mono pt-1 border-t border-white/5">
                            ⚠️ During shooting you cannot start a Tour, but can release music.
                          </p>

                          {actingErrorMessage && (
                            <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-[11px] font-bold">
                              {actingErrorMessage}
                            </div>
                          )}

                          <div className="pt-1">
                            {selectedEmail.actingOffer.status === 'pending' ? (
                              <div className="flex gap-2.5">
                                <button
                                  onClick={() => handleAcceptActingOffer(selectedEmail.id, selectedEmail.actingOffer!)}
                                  className="flex-1 h-10 bg-gradient-to-r from-blue-500 to-indigo-600 text-white font-black uppercase text-[11px] tracking-wider rounded-xl cursor-pointer"
                                >
                                  Accept Contract
                                </button>
                                <button
                                  onClick={() => handleDeclineActingOffer(selectedEmail.id)}
                                  className="px-4 h-10 bg-white/5 border border-white/10 text-zinc-400 hover:text-white font-black uppercase text-[11px] tracking-wider rounded-xl cursor-pointer"
                                >
                                  Decline
                                </button>
                              </div>
                            ) : selectedEmail.actingOffer.status === 'accepted' ? (
                              <div className="bg-blue-500/10 border border-blue-500/30 rounded-xl p-3 text-center">
                                <p className="text-blue-400 font-black uppercase text-xs flex items-center justify-center gap-1.5">
                                  <Icons.CheckCircle size={14} />
                                  Contract Signed &amp; Shooting!
                                </p>
                              </div>
                            ) : (
                              <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-3 text-center">
                                <p className="text-zinc-500 font-black uppercase text-xs">Offer Declined</p>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 4. Interactive Film, TV & Game Sync Licensing Offers */}
                  {selectedEmail.type === 'sync_offer' && selectedEmail.syncOffer && (
                    <div className="bg-gradient-to-tr from-[#1a1024] via-[#0e0a14] to-[#1a1024] rounded-2xl border border-purple-500/30 p-4 space-y-4">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-1.5 text-purple-300 text-[11px] font-black uppercase tracking-wider font-mono">
                          <span>{selectedEmail.syncOffer.studioLogo || '🎬'}</span>
                          Sync Licensing Offer
                        </div>
                        <span className="text-[9px] font-black uppercase text-purple-300 bg-purple-500/20 px-2.5 py-0.5 rounded-full border border-purple-500/30">
                          {selectedEmail.syncOffer.mediaType}
                        </span>
                      </div>

                      <div className="space-y-3">
                        <div className="flex items-center gap-3 bg-white/[0.03] border border-white/5 rounded-xl p-3">
                          <div className="w-10 h-10 bg-purple-950/40 border border-purple-500/30 rounded-lg flex items-center justify-center text-lg shrink-0">
                            🎵
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-black text-white truncate">&ldquo;{selectedEmail.syncOffer.songTitle}&rdquo;</p>
                            <p className="text-[10px] text-purple-400 font-bold uppercase">{selectedEmail.syncOffer.studioOrPublisher}</p>
                          </div>
                        </div>

                        <div className="bg-white/[0.03] border border-white/5 rounded-xl p-3 space-y-1.5 text-[11px]">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-zinc-400 font-bold uppercase">Project:</span>
                            <span className="text-white font-black text-right truncate">{selectedEmail.syncOffer.projectTitle}</span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-zinc-400 font-bold uppercase">Reach:</span>
                            <span className="text-cyan-300 font-black text-right truncate">{selectedEmail.syncOffer.audienceReach}</span>
                          </div>
                          <p className="text-zinc-400 pt-1.5 border-t border-white/5 leading-relaxed">{selectedEmail.syncOffer.description}</p>
                        </div>

                        <div className="bg-black/50 border border-purple-500/20 rounded-2xl p-4 space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-zinc-400 uppercase font-mono">Upfront Sync Fee</span>
                            <span className="text-lg font-black text-green-400 font-mono">{formatCurrency(selectedEmail.syncOffer.upfrontFee)}</span>
                          </div>
                          <div className="h-px bg-white/5" />
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-zinc-400 uppercase font-mono">Master Royalty</span>
                            <span className="text-base font-black text-purple-300 font-mono">{selectedEmail.syncOffer.royaltyRate}%</span>
                          </div>

                          <div className="bg-gradient-to-r from-amber-500/10 via-purple-500/10 to-pink-500/10 border border-amber-500/30 rounded-xl p-2.5">
                            <p className="text-amber-400 text-[10px] font-black uppercase">🔥 Guaranteed Sleeper Hit Surge</p>
                            <p className="text-[10px] text-zinc-400 mt-0.5 leading-relaxed">
                              +300k to +600k bonus daily streams for 65 days!
                            </p>
                          </div>

                          {selectedEmail.syncOffer.status === 'pending' ? (
                            <div className="flex gap-2.5">
                              <button
                                onClick={() => handleAcceptSyncOffer(selectedEmail.id, selectedEmail.syncOffer!)}
                                className="flex-1 h-10 bg-gradient-to-r from-purple-500 via-indigo-600 to-purple-600 text-white font-black uppercase text-[11px] tracking-wider rounded-xl cursor-pointer"
                              >
                                License Sync Deal
                              </button>
                              <button
                                onClick={() => handleDeclineSyncOffer(selectedEmail.id)}
                                className="px-4 h-10 bg-white/5 border border-white/10 text-zinc-400 hover:text-white font-black uppercase text-[11px] tracking-wider rounded-xl cursor-pointer"
                              >
                                Decline
                              </button>
                            </div>
                          ) : selectedEmail.syncOffer.status === 'accepted' ? (
                            <div className="bg-purple-500/15 border border-purple-500/40 rounded-xl p-3 text-center">
                              <p className="text-purple-300 font-black uppercase text-xs flex items-center justify-center gap-1.5">
                                <Icons.CheckCircle size={14} />
                                Sync Executed • Sleeper Surge Active!
                              </p>
                            </div>
                          ) : (
                            <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-3 text-center">
                              <p className="text-zinc-500 font-black uppercase text-xs">Sync Proposal Declined</p>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 5. Award Show Live Performance Proposal */}
                  {selectedEmail.type === 'award_performance_offer' && selectedEmail.awardPerformanceOffer && (() => {
                    const offer = selectedEmail.awardPerformanceOffer;
                    const meta = AWARD_SHOW_METADATA[offer.awardShow];
                    const eligibility = canArtistPerformAtAwardOffer(artist, offer);
                    const catalogSongs = (artist.songs || []).filter(s => s.status === 'Released' || s.status === 'Recorded');
                    const songLookup = new Map<string, Song>(catalogSongs.map(s => [s.id, s]));
                    const selectedSetlistSongs = perfSelectedSongIds
                      .map(id => songLookup.get(id))
                      .filter((s): s is Song => Boolean(s))
                      .slice(0, 4);
                    const activeProdTier = STAGE_PRODUCTION_TIERS[perfProductionOption];
                    const stageThumbPreview =
                      perfCustomThumbnail ||
                      selectedSetlistSongs[0]?.coverArt ||
                      PRESET_STAGE_THUMBNAILS[0].url;
                    const slotLabels = ['Opener', 'Act II', 'Bridge', 'Finale'];

                    return (
                    <div className="space-y-4 animate-in fade-in duration-300">
                      {/* Hero */}
                      <div className={`bg-gradient-to-br ${meta?.accentFrom || 'from-rose-500/20'} via-[#14111a] ${meta?.accentTo || 'to-zinc-950'} p-4 rounded-2xl border border-white/10 space-y-3`}>
                        <div className="flex items-center gap-3">
                          <div className="flex items-center -space-x-2 shrink-0">
                            <div className="w-12 h-12 rounded-xl bg-zinc-900 border-2 border-white/15 overflow-hidden z-10">
                              <img src={artist.profilePic || POP_BASE_AVATAR} alt={artist.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                            </div>
                            <div className="w-12 h-12 rounded-xl bg-black border-2 border-amber-400/30 overflow-hidden flex items-center justify-center">
                              {offer.awardLogo ? (
                                <img src={offer.awardLogo} alt={offer.awardShowName} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                              ) : (
                                <span className="text-xl">🏆</span>
                              )}
                            </div>
                          </div>
                          <div className="min-w-0 flex-1">
                            <span className="text-[9px] font-bold text-amber-300 uppercase tracking-wider block">
                              {offer.year || artist.currentYear} Official Nominee Telecast
                            </span>
                            <h2 className="text-base font-black text-white leading-tight truncate">{offer.awardShowName}</h2>
                            <p className="text-[11px] text-zinc-300 truncate">
                              {meta?.venue || 'Main Ceremony'} • <span className="text-emerald-300">{meta?.viewers || '40M+ Viewers'}</span>
                            </p>
                          </div>
                        </div>

                        <div className="bg-black/50 border border-white/10 rounded-xl px-3.5 py-2.5 flex items-center justify-between">
                          <div>
                            <p className="text-[9px] font-bold text-zinc-400 uppercase">Broadcast Slot</p>
                            <p className="text-sm font-black text-amber-400">{offer.slot}</p>
                          </div>
                          <div className="text-right">
                            <p className="text-[10px] text-zinc-300 font-mono">1–4 Songs</p>
                            <p className="text-[10px] text-zinc-400">{eligibility.nominations.length} Official Nom{eligibility.nominations.length === 1 ? '' : 's'}</p>
                          </div>
                        </div>

                        <div className="pt-2 border-t border-white/10">
                          {eligibility.eligible ? (
                            <div className="space-y-1.5">
                              <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                                Verified Eligibility ({eligibility.nominations.length} Noms)
                              </p>
                              <div className="grid grid-cols-1 gap-1.5">
                                {eligibility.nominations.slice(0, 4).map((nom) => (
                                  <div key={nom.id} className="bg-black/45 border border-white/10 rounded-lg px-3 py-1.5 flex items-center justify-between gap-2">
                                    <div className="min-w-0">
                                      <p className="text-[10px] font-bold text-amber-300 truncate">{nom.category}</p>
                                      <p className="text-[10px] text-zinc-300 truncate">{nom.workTitle}</p>
                                    </div>
                                    <span className="text-[9px] font-mono text-zinc-400 shrink-0">{nom.year}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ) : (
                            <div className="bg-rose-500/15 border border-rose-500/30 rounded-xl p-3 text-[11px] text-rose-200 font-semibold flex items-center gap-2">
                              <Icons.Lock size={14} className="text-rose-400 shrink-0" />
                              <span>You need at least 1 official nomination at the {offer.awardShowName} before performing.</span>
                            </div>
                          )}
                        </div>
                      </div>

                      {offer.status === 'pending' ? (
                        <div className="space-y-4">
                          {/* Live Stage Telecast Preview */}
                          <div className="rounded-2xl overflow-hidden border border-white/10 bg-[#0d0d12]">
                            <div className="relative h-36 bg-black overflow-hidden">
                              <img src={stageThumbPreview} alt="Broadcast Stage Preview" className="w-full h-full object-cover opacity-80" referrerPolicy="no-referrer" />
                              <div className="absolute inset-0 bg-gradient-to-t from-black via-black/35 to-transparent" />
                              <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 bg-black/75 px-2 py-0.5 rounded-md border border-white/15">
                                {offer.awardLogo && <img src={offer.awardLogo} alt="" className="w-3.5 h-3.5 rounded object-cover" referrerPolicy="no-referrer" />}
                                <span className="text-[9px] font-bold uppercase text-white">Telecast Preview</span>
                              </div>
                              <div className="absolute bottom-2.5 left-3 right-3">
                                <p className="text-[9px] font-bold uppercase text-amber-300 truncate">{activeProdTier.icon} {activeProdTier.name}</p>
                                <p className="text-xs font-black text-white truncate">{artist.name} — {offer.awardShowName}</p>
                              </div>
                            </div>
                            <div className="p-3.5 space-y-2.5">
                              <div className="flex items-center justify-between">
                                <p className="text-[11px] font-black uppercase text-zinc-300">Running Order</p>
                                <span className="text-[11px] font-mono font-bold text-rose-400">{selectedSetlistSongs.length} / 4 Songs</span>
                              </div>
                              {selectedSetlistSongs.length === 0 ? (
                                <div className="p-3 rounded-xl border border-dashed border-white/10 text-[11px] text-zinc-500 text-center">
                                  Select 1 to 4 songs below.
                                </div>
                              ) : (
                                <div className="grid grid-cols-1 gap-1.5">
                                  {selectedSetlistSongs.map((s, idx) => (
                                    <div key={`slot-${s.id}`} className="flex items-center gap-2 bg-white/[0.04] border border-white/10 rounded-xl p-2">
                                      <span className="w-5 h-5 rounded-md bg-rose-500/20 text-rose-300 text-[10px] font-mono font-black flex items-center justify-center shrink-0">
                                        {idx + 1}
                                      </span>
                                      <div className="min-w-0 flex-1">
                                        <p className="text-xs font-bold text-white truncate">{s.title}</p>
                                        <p className="text-[9px] text-zinc-400">
                                          {selectedSetlistSongs.length === 1 ? 'Full Feature Set' : slotLabels[idx] || `Song ${idx + 1}`}
                                        </p>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => setPerfSelectedSongIds(perfSelectedSongIds.filter(id => id !== s.id))}
                                        className="w-6 h-6 rounded text-zinc-400 hover:text-white flex items-center justify-center text-xs"
                                      >
                                        ✕
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Step 1: Song Selection */}
                          <div className="bg-white/[0.02] border border-white/10 rounded-2xl p-4 space-y-3">
                            <div className="flex items-center justify-between">
                              <h3 className="text-xs font-black uppercase tracking-wider text-white">1. Pick Setlist (1–4)</h3>
                              <span className="text-[11px] font-mono font-bold text-rose-300">{perfSelectedSongIds.length} / 4</span>
                            </div>

                            {catalogSongs.length === 0 ? (
                              <div className="p-4 rounded-xl bg-black/40 text-center text-xs text-zinc-500">
                                Record at least 1 song in Studio first.
                              </div>
                            ) : (
                              <div className="grid grid-cols-1 gap-2 max-h-52 overflow-y-auto pr-1">
                                {catalogSongs.map(song => {
                                  const selectedIndex = perfSelectedSongIds.indexOf(song.id);
                                  const isSelected = selectedIndex !== -1;
                                  return (
                                    <button
                                      key={song.id}
                                      type="button"
                                      onClick={() => {
                                        if (isSelected) {
                                          setPerfSelectedSongIds(perfSelectedSongIds.filter(id => id !== song.id));
                                        } else if (perfSelectedSongIds.length >= 4) {
                                          setPerfSelectedSongIds([...perfSelectedSongIds.slice(1), song.id]);
                                        } else {
                                          setPerfSelectedSongIds([...perfSelectedSongIds, song.id]);
                                        }
                                      }}
                                      className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                                        isSelected ? 'bg-rose-500/15 border-rose-500/60' : 'bg-black/35 border-white/10'
                                      }`}
                                    >
                                      <div className="w-9 h-9 rounded-lg bg-zinc-800 flex items-center justify-center shrink-0 overflow-hidden text-xs">
                                        {song.coverArt ? <img src={song.coverArt} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" /> : <span>🎵</span>}
                                      </div>
                                      <div className="min-w-0 flex-1">
                                        <p className="text-xs font-black truncate text-white">{song.title}</p>
                                        <p className="text-[10px] text-zinc-400 truncate font-mono">{(song.streams || 0).toLocaleString()} streams</p>
                                      </div>
                                      <div className={`w-6 h-6 rounded-md border flex items-center justify-center shrink-0 text-[11px] font-mono font-black ${
                                        isSelected ? 'bg-rose-500 border-rose-500 text-white' : 'border-white/20 text-zinc-500'
                                      }`}>
                                        {isSelected ? selectedIndex + 1 : '+'}
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>

                          {/* Step 2: Stage Production */}
                          <div className="bg-white/[0.02] border border-white/10 rounded-2xl p-4 space-y-3">
                            <div className="flex items-center justify-between">
                              <h3 className="text-xs font-black uppercase tracking-wider text-white">2. Stage Production</h3>
                              <span className="text-[11px] font-mono font-black text-emerald-400">{formatCurrency(artist.stats.money || 0)}</span>
                            </div>

                            <div className="grid grid-cols-1 gap-2.5">
                              {Object.values(STAGE_PRODUCTION_TIERS).map(tier => {
                                const isSelected = perfProductionOption === tier.id;
                                const canAfford = (artist.stats.money || 0) >= tier.cost;
                                return (
                                  <button
                                    key={tier.id}
                                    type="button"
                                    onClick={() => setPerfProductionOption(tier.id)}
                                    className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                                      isSelected ? 'bg-amber-500/12 border-amber-500/60' : 'bg-black/35 border-white/10'
                                    }`}
                                  >
                                    <div className="flex items-start justify-between gap-2">
                                      <div className="flex items-center gap-2 min-w-0">
                                        <span className="text-lg">{tier.icon}</span>
                                        <div className="min-w-0">
                                          <h4 className="text-xs font-black text-white truncate">{tier.name}</h4>
                                          <span className="text-[11px] font-mono font-bold text-amber-400">{formatCurrency(tier.cost)}</span>
                                        </div>
                                      </div>
                                      <span className="text-[10px] font-mono font-black text-emerald-300 shrink-0">+{tier.surgePct}%</span>
                                    </div>
                                    <p className="text-[10px] text-zinc-400 mt-1.5 leading-relaxed">{tier.desc}</p>
                                    {!canAfford && <div className="mt-1 text-[10px] font-bold text-rose-400">Insufficient funds</div>}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {/* Step 3: Broadcast Title & Thumbnail */}
                          <div className="bg-white/[0.02] border border-white/10 rounded-2xl p-4 space-y-3">
                            <h3 className="text-xs font-black uppercase tracking-wider text-white">3. Broadcast Title &amp; Thumbnail</h3>
                            <input
                              type="text"
                              value={perfCustomTitle}
                              onChange={e => setPerfCustomTitle(e.target.value)}
                              placeholder={`[LIVE] ${artist.name} (${offer.awardShowName})`}
                              className="w-full h-9 px-3 rounded-xl bg-black/50 border border-white/10 text-xs text-white font-medium outline-none focus:border-rose-500/50"
                            />
                            <input
                              type="text"
                              value={perfCustomThumbnail}
                              onChange={e => setPerfCustomThumbnail(e.target.value)}
                              placeholder="Custom thumbnail URL (https://...)"
                              className="w-full h-9 px-3 rounded-xl bg-black/50 border border-white/10 text-xs text-white font-medium outline-none focus:border-rose-500/50"
                            />
                            <div className="flex flex-wrap gap-1.5">
                              {PRESET_STAGE_THUMBNAILS.map(preset => (
                                <button
                                  key={preset.label}
                                  type="button"
                                  onClick={() => setPerfCustomThumbnail(preset.url)}
                                  className={`px-2 py-1 rounded-lg text-[9px] font-bold border transition-all cursor-pointer ${
                                    perfCustomThumbnail === preset.url
                                      ? 'bg-rose-500/20 border-rose-500 text-rose-300'
                                      : 'bg-white/5 border-white/10 text-zinc-400 hover:text-white'
                                  }`}
                                >
                                  {preset.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          {perfErrorMessage && (
                            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-bold flex items-center gap-2">
                              <span>⚠️</span>
                              <span>{perfErrorMessage}</span>
                            </div>
                          )}

                          {/* Execution Footer */}
                          <div className="bg-black/70 border border-white/10 rounded-2xl p-4 space-y-3">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-bold text-zinc-300">Budget: <strong className="text-amber-400 font-mono">{formatCurrency(activeProdTier.cost)}</strong></span>
                              <span className="text-[11px] text-zinc-400 font-mono">{selectedSetlistSongs.length} Song(s) · +{activeProdTier.surgePct}%</span>
                            </div>
                            <div className="flex items-center gap-2.5">
                              <button
                                type="button"
                                onClick={() => handleDeclineAwardPerformance(selectedEmail.id)}
                                className="px-4 h-10 rounded-xl bg-white/5 border border-white/10 text-zinc-400 hover:text-white text-xs font-black uppercase cursor-pointer"
                              >
                                Decline
                              </button>
                              <button
                                type="button"
                                disabled={!eligibility.eligible || selectedSetlistSongs.length === 0}
                                onClick={() => handleExecuteAwardPerformance(selectedEmail.id, offer)}
                                className="flex-1 h-10 rounded-xl bg-gradient-to-r from-rose-500 via-amber-500 to-rose-600 disabled:opacity-40 text-white font-black text-[11px] uppercase tracking-wider cursor-pointer"
                              >
                                Confirm &amp; Broadcast
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : offer.status === 'completed' ? (
                        <div className="bg-gradient-to-br from-rose-950/35 via-[#111017] to-zinc-950 border border-rose-500/30 rounded-2xl p-4 space-y-3">
                          <div className="flex items-center gap-2.5 text-rose-400">
                            <Icons.CheckCircle size={20} />
                            <div>
                              <h3 className="text-sm font-black uppercase text-white">Performance Aired Live</h3>
                              <p className="text-[10px] text-zinc-400 font-mono">@chartdata posted • Surge active</p>
                            </div>
                          </div>
                          <div className="grid grid-cols-1 gap-2 font-mono">
                            <div className="bg-black/50 p-3 rounded-xl border border-white/5">
                              <p className="text-[9px] text-zinc-500 uppercase">Setlist ({offer.selectedSongs?.length || 1} Songs)</p>
                              <p className="text-xs font-black text-white mt-0.5">{offer.selectedSongs?.join(' · ') || 'Signature Medley'}</p>
                            </div>
                            <div className="bg-black/50 p-3 rounded-xl border border-white/5">
                              <p className="text-[9px] text-zinc-500 uppercase">Production</p>
                              <p className="text-xs font-black text-amber-400 mt-0.5 capitalize">{offer.productionOption?.replace('_', ' ') || 'Arena Production'}</p>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 text-center">
                          <p className="text-zinc-500 font-black uppercase text-xs">Award Performance Invitation Declined</p>
                        </div>
                      )}
                    </div>
                    );
                  })()}

                  {/* 6. Interactive Festival Lineup Invite */}
                  {selectedEmail.type === 'festival_offer' && selectedEmail.festivalOffer && (() => {
                    const fOffer = selectedEmail.festivalOffer;
                    const releasedCatalog = (artist.songs || [])
                      .filter(s => s.status === 'Released')
                      .sort((a, b) => (b.streams || 0) - (a.streams || 0));
                    const guestOptions = COLLAB_REAL_ARTISTS.filter(
                      a => a.name.toLowerCase() !== artist.name.toLowerCase()
                    ).slice(0, 18);
                    const selectedProdCost = PRODUCTION_TIERS[festProductionLevel].cost;

                    return (
                      <div className="space-y-4 animate-in fade-in duration-300">
                        <div className="space-y-3">
                          <FestivalPoster poster={fOffer.posterData} expandable />

                          <div className="bg-[#111116] border border-white/10 rounded-2xl p-4 space-y-3">
                            <div className="flex items-center justify-between text-[11px] font-mono text-amber-300">
                              <span>{fOffer.countryFlag} {fOffer.location}</span>
                              <span>{fOffer.tier}</span>
                            </div>
                            <h2 className="font-['Playfair_Display',serif] text-2xl font-black text-white">
                              {fOffer.festivalName} {fOffer.year}
                            </h2>
                            <p className="text-[11px] font-mono text-zinc-400">{fOffer.datesLabel}</p>

                            <div className="grid grid-cols-2 gap-3 py-3 border-y border-white/10">
                              <div>
                                <p className="text-[9px] font-mono uppercase text-zinc-500">Billing</p>
                                <p className="text-sm font-black text-amber-300">{fOffer.billingTier}</p>
                              </div>
                              <div>
                                <p className="text-[9px] font-mono uppercase text-zinc-500">Fee</p>
                                <p className="text-sm font-mono font-black text-emerald-400">${fOffer.fee.toLocaleString()}</p>
                              </div>
                              <div>
                                <p className="text-[9px] font-mono uppercase text-zinc-500">Stage</p>
                                <p className="text-xs font-bold text-white">{fOffer.stageName}</p>
                                <p className="text-[10px] font-mono text-zinc-400">{fOffer.setTime}</p>
                              </div>
                              <div>
                                <p className="text-[9px] font-mono uppercase text-zinc-500">Crowd</p>
                                <p className="text-xs font-mono font-bold text-white">{fOffer.capacity.toLocaleString()}/day</p>
                                <p className="text-[10px] font-mono text-zinc-400">Up to {fOffer.maxSongs} songs</p>
                              </div>
                            </div>
                          </div>
                        </div>

                        {festConfirmedBanner && (
                          <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold">
                            {festConfirmedBanner}
                          </div>
                        )}

                        {fOffer.status === 'pending' ? (
                          <div className="space-y-4">
                            <div className="bg-white/[0.02] border border-white/5 rounded-2xl p-4 space-y-3">
                              <div className="flex items-center justify-between">
                                <h3 className="text-xs font-black uppercase tracking-wider text-white">
                                  1. Festival Setlist (1–{fOffer.maxSongs})
                                </h3>
                                <span className="text-[11px] font-mono font-bold text-amber-300">
                                  {festSelectedSongIds.length} / {fOffer.maxSongs}
                                </span>
                              </div>
                              {releasedCatalog.length === 0 ? (
                                <p className="text-xs text-rose-400 font-semibold">Release a single or album first!</p>
                              ) : (
                                <div className="grid grid-cols-1 gap-2 max-h-48 overflow-y-auto pr-1">
                                  {releasedCatalog.map(song => {
                                    const selected = festSelectedSongIds.includes(song.id);
                                    return (
                                      <button
                                        key={song.id}
                                        type="button"
                                        onClick={() => {
                                          if (selected) {
                                            setFestSelectedSongIds(festSelectedSongIds.filter(id => id !== song.id));
                                          } else if (festSelectedSongIds.length < fOffer.maxSongs) {
                                            setFestSelectedSongIds([...festSelectedSongIds, song.id]);
                                          } else {
                                            setFestSelectedSongIds([...festSelectedSongIds.slice(1), song.id]);
                                          }
                                        }}
                                        className={`flex items-center gap-2.5 p-2 rounded-xl border text-left transition-all cursor-pointer ${
                                          selected ? 'bg-amber-500/15 border-amber-400/60' : 'bg-black/35 border-white/5'
                                        }`}
                                      >
                                        <div className="w-8 h-8 rounded-lg bg-zinc-800 overflow-hidden shrink-0 flex items-center justify-center text-xs">
                                          {song.coverArt ? <img src={song.coverArt} alt={song.title} className="w-full h-full object-cover" referrerPolicy="no-referrer" /> : '🎵'}
                                        </div>
                                        <div className="min-w-0 flex-1">
                                          <p className="text-xs font-bold text-white truncate">{song.title}</p>
                                          <p className="text-[10px] font-mono text-zinc-400">{(song.streams || 0).toLocaleString()} streams</p>
                                        </div>
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </div>

                            <div className="bg-white/[0.02] border border-white/5 rounded-2xl p-4 space-y-3">
                              <h3 className="text-xs font-black uppercase tracking-wider text-white">2. Stage Production Tier</h3>
                              <div className="grid grid-cols-1 gap-2">
                                {Object.values(PRODUCTION_TIERS).map(tier => {
                                  const active = festProductionLevel === tier.id;
                                  const affordable = (artist.stats.money || 0) >= tier.cost;
                                  return (
                                    <button
                                      key={tier.id}
                                      type="button"
                                      onClick={() => setFestProductionLevel(tier.id)}
                                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                                        active ? 'bg-amber-500/10 border-amber-400/60' : 'bg-black/35 border-white/5'
                                      }`}
                                    >
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="text-xs font-black text-white">{tier.label}</span>
                                        <span className="text-xs font-mono font-bold text-amber-300">
                                          {tier.cost === 0 ? 'Free' : formatCurrency(tier.cost)}
                                        </span>
                                      </div>
                                      <p className="text-[10px] text-zinc-400 mt-1">{tier.desc}</p>
                                      {!affordable && <p className="text-[10px] text-rose-400 font-bold mt-1">Insufficient balance</p>}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            <div className="bg-white/[0.02] border border-white/5 rounded-2xl p-4 space-y-2.5">
                              <h3 className="text-xs font-black uppercase tracking-wider text-white">3. Surprise Guest (Optional)</h3>
                              <select
                                value={festSurpriseGuest}
                                onChange={e => setFestSurpriseGuest(e.target.value)}
                                className="w-full h-10 px-3 rounded-xl bg-black/60 border border-white/10 text-xs text-white font-medium outline-none focus:border-amber-400"
                              >
                                <option value="">No Surprise Guest (Solo Set)</option>
                                {guestOptions.map(g => (
                                  <option key={g.name} value={g.name}>
                                    {g.name} ({g.genre})
                                  </option>
                                ))}
                              </select>
                            </div>

                            {festErrorMessage && (
                              <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-bold">
                                {festErrorMessage}
                              </div>
                            )}

                            <div className="space-y-3 pt-3 border-t border-white/10">
                              <div className="text-xs text-zinc-400 flex items-center justify-between">
                                <span>Cost: <strong className="text-white font-mono">{selectedProdCost === 0 ? '$0' : formatCurrency(selectedProdCost)}</strong></span>
                                <span>Fee: <strong className="text-emerald-400 font-mono">+{formatCurrency(fOffer.fee)}</strong></span>
                              </div>
                              <div className="flex items-center gap-2.5">
                                <button
                                  type="button"
                                  onClick={() => handleDeclineFestivalOffer(selectedEmail.id)}
                                  className="px-4 h-10 rounded-xl bg-white/5 border border-white/10 text-zinc-300 text-xs font-black uppercase cursor-pointer"
                                >
                                  Pass
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleAcceptFestivalOffer(selectedEmail.id, fOffer)}
                                  className="flex-1 h-10 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 font-black text-xs uppercase tracking-wider cursor-pointer"
                                >
                                  Accept &amp; Announce
                                </button>
                              </div>
                            </div>
                          </div>
                        ) : fOffer.status === 'accepted' || fOffer.status === 'completed' ? (
                          <div className="bg-emerald-500/10 border border-emerald-500/25 rounded-2xl p-4 space-y-1.5">
                            <p className="text-xs font-black text-emerald-300 uppercase">
                              {fOffer.status === 'completed' ? 'Festival Performance Completed' : 'Lineup Confirmed & Announced'}
                            </p>
                            <p className="text-[11px] text-zinc-300 leading-relaxed">
                              Locked in as <strong className="text-white">{fOffer.billingTier}</strong> on {fOffer.stageName} ({fOffer.datesLabel}).
                            </p>
                          </div>
                        ) : (
                          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 text-center">
                            <p className="text-zinc-500 font-black uppercase text-xs">Festival Invitation Passed</p>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Success Modal */}
                  {perfSuccessDetails && (
                    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-300">
                      <div className="bg-gradient-to-b from-[#180d1b] to-[#0a070c] border border-rose-500/30 rounded-3xl p-5 max-w-[400px] w-full space-y-4 shadow-2xl relative">
                        <div className="text-center space-y-1.5">
                          <div className="w-12 h-12 rounded-full bg-rose-500/20 border border-rose-500/40 text-rose-400 flex items-center justify-center text-2xl mx-auto mb-2">
                            🏆
                          </div>
                          <span className="text-[9px] font-mono font-bold tracking-widest text-rose-400 bg-rose-500/10 px-2.5 py-0.5 rounded-full uppercase border border-rose-500/20">
                            Telecast Broadcasted Worldwide
                          </span>
                          <h3 className="text-lg font-black text-white tracking-tight">Legendary Live Performance!</h3>
                          <p className="text-xs text-zinc-400 leading-relaxed">
                            Your <strong className="text-white">{perfSuccessDetails.slot}</strong> of <strong className="text-rose-300">&ldquo;{perfSuccessDetails.songs.join(' / ')}&rdquo;</strong> at the {perfSuccessDetails.awardShowName} captivated millions!
                          </p>
                        </div>

                        <div className="bg-black/60 rounded-2xl border border-white/10 overflow-hidden">
                          <div className="aspect-video w-full relative">
                            <img src={perfSuccessDetails.thumbnail} alt="Live Performance" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent flex items-end p-3">
                              <div className="min-w-0">
                                <p className="text-xs font-black text-white truncate">{perfSuccessDetails.videoTitle}</p>
                                <p className="text-[10px] text-zinc-400 font-mono">{perfSuccessDetails.views.toLocaleString()} views • Trending</p>
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5 font-mono text-center">
                          <div className="bg-white/[0.02] p-2.5 rounded-xl border border-white/5">
                            <span className="text-[9px] text-zinc-500 uppercase block">Streaming Surge</span>
                            <span className="text-base font-black text-emerald-400">+{perfSuccessDetails.surgePct}%</span>
                          </div>
                          <div className="bg-white/[0.02] p-2.5 rounded-xl border border-white/5">
                            <span className="text-[9px] text-zinc-500 uppercase block">YouTube Views</span>
                            <span className="text-base font-black text-cyan-400">{perfSuccessDetails.views.toLocaleString()}</span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setPerfSuccessDetails(null)}
                          className="w-full h-11 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs uppercase tracking-wider transition-all cursor-pointer"
                        >
                          Return to Inbox
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
