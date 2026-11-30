import React, { useState, useRef, useMemo, useEffect } from "react";
import {
  ArtistProfile,
  VideoType,
  YouTubeVideo,
  Tweet,
  deduplicateTweets,
  YouTubeShort,
  ShortCategory,
  YouTubeShortComment
} from "../types";
import { Icons, MONTHS, POP_BASE_AVATAR } from "../constants";

export const YouTubeShortsLogo = ({
  className = "w-5 h-5",
  size = 20,
}: {
  className?: string;
  size?: number;
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    className={className}
  >
    <path
      d="M17.77 10.32l-1.2-.5-1.1-.46 1.07-.62a4.4 4.4 0 002.16-3.8 4.47 4.47 0 00-4.47-4.47 4.4 4.4 0 00-2.39.71L4.81 5.92A4.45 4.45 0 002.5 9.77c0 1.58.83 3.03 2.19 3.84l1.2.5 1.1.46-1.07.62a4.4 4.4 0 00-2.16 3.8 4.47 4.47 0 004.47 4.47c.88 0 1.71-.25 2.4-.71l7.03-4.74a4.45 4.45 0 002.31-3.85c0-1.58-.83-3.03-2.2-3.84z"
      fill="#FF0000"
    />
    <polygon points="10 14.5 15 11.5 10 8.5 10 14.5" fill="#FFFFFF" />
  </svg>
);

export const ThumbsUpIcon = ({
  className = "w-6 h-6",
  filled = false,
}: {
  className?: string;
  filled?: boolean;
}) => (
  <svg
    viewBox="0 0 24 24"
    width="24"
    height="24"
    fill={filled ? "currentColor" : "none"}
    stroke="currentColor"
    strokeWidth={filled ? "0" : "2"}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"></path>
  </svg>
);

export const ThumbsDownIcon = ({
  className = "w-6 h-6",
  filled = false,
}: {
  className?: string;
  filled?: boolean;
}) => (
  <svg
    viewBox="0 0 24 24"
    width="24"
    height="24"
    fill={filled ? "currentColor" : "none"}
    stroke="currentColor"
    strokeWidth={filled ? "0" : "2"}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <path d="M10 15v4a3 3 0 0 0 3 3l4-9V2H5.72a2 2 0 0 0-2 1.7l-1.38 9a2 2 0 0 0 2 2.3zm7-13h3a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-3"></path>
  </svg>
);

export interface ExternalTrendingSound {
  id: string;
  title: string;
  artist: string;
  count: number;
  gradient: string;
}

export const VevoLogo = ({
  className = "h-4",
  width,
  height,
}: {
  className?: string;
  width?: number | string;
  height?: number | string;
}) => (
  <svg
    viewBox="0 0 3000 536"
    width={width}
    height={height}
    fill="currentColor"
    className={`inline-block shrink-0 w-auto ${className}`}
  >
    <g transform="translate(820.39362,106.35973)">
      <path d="M 1654.8446,428.43735 C 1542.4656,422.63101 1486.2594,386.42737 1467.044,307.47095 C 1460.0844,278.87377 1459.0541,256.20502 1459.6631,145.06754 C 1459.9623,90.452536 1460.5503,55.353306 1461.2723,49.007176 C 1472.1443,-46.561144 1519.7202,-90.779924 1624.7926,-102.97475 C 1652.5732,-106.199 1681.7952,-106.64905 1835.8834,-106.22576 C 1967.7983,-105.86339 1990.0637,-105.58985 2004.3834,-104.15567 C 2052.6246,-99.324114 2086.7801,-89.424994 2112.125,-72.929464 C 2122.5522,-66.142984 2124.7686,-64.371664 2133.7404,-55.654914 C 2160.3824,-29.770244 2174.6687,7.1139259 2178.3459,59.507176 C 2179.6777,78.482036 2179.6777,244.53232 2178.3459,263.50718 C 2174.5821,317.13401 2160.217,353.3607 2132.0416,380.28007 C 2104.3184,406.76727 2065.4424,421.04756 2004.3834,427.17268 C 1989.9032,428.62526 1968.4813,428.85469 1829.3834,429.04696 C 1742.2084,429.16745 1663.6659,428.89313 1654.8446,428.43735 z M 1952.1112,293.16805 C 1989.7936,286.64865 2005.8798,269.63569 2012.4513,229.35181 C 2014.1733,218.79564 2014.9286,124.79534 2013.4211,108.65676 C 2010.0372,72.430866 1997.8569,51.069546 1973.9914,39.506596 C 1963.363,34.357046 1953.0812,31.346886 1940.061,29.572936 C 1934.908,28.870866 1893.7879,28.509186 1819.561,28.513076 C 1700.7339,28.519286 1697.8595,28.615066 1680.9242,33.132426 C 1672.3356,35.423396 1657.7399,42.663606 1651.9496,47.505416 C 1641.3014,56.409296 1633.4248,69.588276 1629.5358,85.007676 C 1625.1989,102.20319 1624.8834,107.56014 1624.8834,164.00718 C 1624.8834,224.20865 1625.4805,231.84005 1631.6493,250.48106 C 1640.9766,278.66641 1662.0082,291.93465 1701.3834,294.47427 C 1708.2584,294.91769 1765.4084,295.1644 1828.3834,295.02252 C 1927.9172,294.79827 1944.0896,294.55587 1952.1112,293.16805 z M -679.75512,161.47325 L -820.39362,-100.50364 L -732.40412,-100.24823 L -644.41452,-99.992824 L -542.2694,94.257176 C -486.08959,201.09468 -439.89756,288.4916 -439.62044,288.47256 C -439.34332,288.45352 -393.20139,201.04102 -337.08282,94.222556 L -235.04904,-99.992824 L -147.33282,-100.24828 C -99.088891,-100.38879 -59.640881,-100.16379 -59.670561,-99.748284 C -59.700241,-99.332784 -122.84509,18.457176 -199.99245,162.00718 L -340.26037,423.00718 L -439.68848,423.22867 L -539.11659,423.45015 L -679.75512,161.47325 z M 5.383409,161.50718 L 5.383409,-100.49282 L 291.88339,-100.49282 L 578.38339,-100.49282 L 578.38339,-39.995204 L 578.38339,20.502416 L 372.13339,20.754796 L 165.88341,21.007176 L 165.88341,63.007176 L 165.88341,105.00718 L 361.13339,105.25969 L 556.38339,105.5122 L 556.38339,159.50969 L 556.38339,213.50718 L 360.88339,213.50718 L 165.38341,213.50718 L 165.38341,255.50718 L 165.38341,297.50718 L 376.38339,297.50718 L 587.38339,297.50718 L 587.38339,360.50718 L 587.38339,423.50718 L 296.38339,423.50718 L 5.383409,423.50718 L 5.383409,161.50718 z M 800.38342,208.30588 C 736.85839,89.966866 673.56679,-27.926694 659.73549,-53.679804 L 634.58759,-100.50365 L 722.54929,-100.24823 L 810.51112,-99.992824 L 912.65802,94.246386 C 971.13492,205.44409 1015.1796,288.11101 1015.6812,287.6094 C 1016.1631,287.12749 1062.3104,199.71984 1118.2308,93.370186 L 1219.9041,-99.992824 L 1307.7529,-100.2483 C 1377.9196,-100.45236 1395.4995,-100.25109 1395.0943,-99.248304 C 1394.8153,-98.557794 1331.6093,19.232176 1254.6367,162.50718 L 1114.6863,423.00718 L 1015.2849,423.23745 L 915.88342,423.46772 L 800.38342,208.30588 z" />
    </g>
  </svg>
);

export const TRENDING_EXTERNAL_SOUNDS: ExternalTrendingSound[] = [
  {
    id: "ext-1",
    title: "Espresso",
    artist: "Sabrina Carpenter",
    count: 4800000,
    gradient: "from-amber-600 via-yellow-700 to-amber-950",
  },
  {
    id: "ext-2",
    title: "BIRDS OF A FEATHER",
    artist: "Billie Eilish",
    count: 3400000,
    gradient: "from-sky-700 via-blue-900 to-slate-950",
  },
  {
    id: "ext-3",
    title: "Not Like Us",
    artist: "Kendrick Lamar",
    count: 5200000,
    gradient: "from-emerald-800 via-neutral-900 to-black",
  },
  {
    id: "ext-4",
    title: "Cruel Summer",
    artist: "Taylor Swift",
    count: 6100000,
    gradient: "from-pink-600 via-purple-900 to-black",
  },
  {
    id: "ext-5",
    title: "Good Luck, Babe!",
    artist: "Chappell Roan",
    count: 2700000,
    gradient: "from-rose-600 via-red-900 to-stone-950",
  },
  {
    id: "ext-6",
    title: "Apple",
    artist: "Charli xcx",
    count: 3900000,
    gradient: "from-lime-500 via-emerald-800 to-black",
  },
  {
    id: "ext-7",
    title: "MILLION DOLLAR BABY",
    artist: "Tommy Richman",
    count: 4200000,
    gradient: "from-orange-600 via-red-800 to-black",
  },
  {
    id: "ext-8",
    title: "Die With A Smile",
    artist: "Lady Gaga & Bruno Mars",
    count: 2800000,
    gradient: "from-red-700 via-indigo-900 to-black",
  },
  {
    id: "ext-9",
    title: "vampire",
    artist: "Olivia Rodrigo",
    count: 2400000,
    gradient: "from-violet-700 via-purple-950 to-black",
  },
  {
    id: "ext-10",
    title: "APT.",
    artist: "ROSÉ & Bruno Mars",
    count: 3600000,
    gradient: "from-pink-500 via-rose-800 to-neutral-950",
  },
];

interface YouTubeAppProps {
  artist: ArtistProfile;
  onUpdateArtist: (updated: ArtistProfile) => void;
  onBack: () => void;
}

const YouTubeApp: React.FC<YouTubeAppProps> = ({
  artist,
  onUpdateArtist,
  onBack,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<
    "Home" | "Videos" | "Shorts" | "Live" | "Releases" | "Playlists" | "Community"
  >("Videos");
  const [filter, setFilter] = useState<"Latest" | "Popular" | "Oldest">(
    "Latest",
  );
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [selectedSongId, setSelectedSongId] = useState("");
  const [selectedVideoType, setSelectedVideoType] = useState<VideoType>(
    "Official Music Video",
  );
  const [selectedDirectorType, setSelectedDirectorType] = useState<
    "A-List" | "Indie" | "Standard"
  >("Standard");
  const [thumbnail, setThumbnail] = useState<string | null>(null);
  const [isVevoBranded, setIsVevoBranded] = useState(false);
  const [playingVideo, setPlayingVideo] = useState<YouTubeVideo | null>(null);
  const thumbnailInputRef = useRef<HTMLInputElement>(null);

  // Shorts state
  const [activeShortFilter, setActiveShortFilter] = useState<string>("All");
  const [playingShort, setPlayingShort] = useState<YouTubeShort | null>(null);
  const [playingShortIndex, setPlayingShortIndex] = useState<number>(0);
  const [showCreateShortModal, setShowCreateShortModal] = useState(false);
  const [showShortComments, setShowShortComments] = useState(false);
  const [likedShorts, setLikedShorts] = useState<Record<string, boolean>>({});
  const [dislikedShorts, setDislikedShorts] = useState<Record<string, boolean>>({});
  const [isSubscribedShorts, setIsSubscribedShorts] = useState(false);
  const [newShortCommentText, setNewShortCommentText] = useState("");
  const [copiedToast, setCopiedToast] = useState(false);
  const [selectedSoundModal, setSelectedSoundModal] = useState<{
    soundTitle: string;
    soundArtist: string;
    count: number;
    songId?: string;
  } | null>(null);
  const [viralCelebration, setViralCelebration] = useState<{
    shortTitle: string;
    views: number;
    subs: number;
    soundTitle: string;
  } | null>(null);

  // Create Short form state
  const [shortSoundTab, setShortSoundTab] = useState<"my-songs" | "trending">("my-songs");
  const [shortSelectedSongId, setShortSelectedSongId] = useState<string>("");
  const [shortSelectedTrendingId, setShortSelectedTrendingId] = useState<string>("ext-1");
  const [shortCategory, setShortCategory] = useState<ShortCategory>("Dance Challenge");
  const [shortCaption, setShortCaption] = useState<string>("");
  const [shortThumbnail, setShortThumbnail] = useState<string | null>(null);
  const [shortProductionTier, setShortProductionTier] = useState<
    | "Casual / DIY ($0)"
    | "Selfie & Ring Light ($200)"
    | "Pro Studio / Choreography ($800)"
    | "Viral Algorithm Spike ($5,000)"
    | "Global Megahit / 1M Subs ($10,000)"
  >("Casual / DIY ($0)");
  const shortThumbnailInputRef = useRef<HTMLInputElement>(null);

  const [showCustomizeModal, setShowCustomizeModal] = useState(false);
  const [editBio, setEditBio] = useState("");
  const [editProfilePic, setEditProfilePic] = useState<string | null>(null);
  const [editHeaderPic, setEditHeaderPic] = useState<string | null>(null);
  const ytProfileInputRef = useRef<HTMLInputElement>(null);
  const ytHeaderInputRef = useRef<HTMLInputElement>(null);

  const openCustomizeModal = () => {
    setEditBio(
      artist.youtubeBio ||
        `Official YouTube Channel of ${artist.name}. Subscribe for the latest music videos, performances, and behind-the-scenes.`,
    );
    setEditProfilePic(artist.youtubeProfilePic || null);
    setEditHeaderPic(artist.youtubeHeaderPic || null);
    setShowCustomizeModal(true);
  };

  const handleYtImageUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    type: "profile" | "header",
  ) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (type === "profile") {
          setEditProfilePic(reader.result as string);
        } else {
          setEditHeaderPic(reader.result as string);
        }
      };
      reader.readAsDataURL(file);
    }
    e.target.value = '';
  };

  const handleSaveCustomization = () => {
    onUpdateArtist({
      ...artist,
      youtubeBio: editBio,
      youtubeProfilePic: editProfilePic,
      youtubeHeaderPic: editHeaderPic,
      profilePic: editProfilePic || artist.profilePic,
    });
    setShowCustomizeModal(false);
  };

  const getSoundUsageCount = (
    songId?: string,
    fallbackTitle?: string,
    fallbackCount?: number,
  ): number => {
    if (songId) {
      if (
        artist.youtubeSoundUsage &&
        typeof artist.youtubeSoundUsage[songId] === "number"
      ) {
        return artist.youtubeSoundUsage[songId];
      }
      const song = artist.songs?.find((s) => s.id === songId);
      const streams = song?.streams || 150000;
      const computed = Math.max(
        18500,
        Math.floor(streams / 12) +
          (song?.title ? song.title.length * 14000 : 35000),
      );
      return computed;
    }
    if (fallbackCount && fallbackCount > 0) return fallbackCount;
    const match = TRENDING_EXTERNAL_SOUNDS.find(
      (s) => s.title.toLowerCase() === (fallbackTitle || "").toLowerCase(),
    );
    return match ? match.count : 1200000;
  };

  const allShorts = useMemo<YouTubeShort[]>(() => {
    if (artist.youtubeShorts && artist.youtubeShorts.length > 0) {
      return artist.youtubeShorts;
    }

    const topSong =
      artist.songs && artist.songs.length > 0 ? artist.songs[0] : null;
    const secondSong =
      artist.songs && artist.songs.length > 1 ? artist.songs[1] : null;
    const extSound = TRENDING_EXTERNAL_SOUNDS[0];

    const starters: YouTubeShort[] = [];

    if (topSong) {
      starters.push({
        id: "short-starter-1",
        title: `Wait for the bridge choreography 🔥💃 Who is trying this? #${topSong.title.replace(/\s+/g, "")} #Shorts #DanceChallenge`,
        category: "Dance Challenge",
        views: 3850000,
        likes: 395000,
        commentsCount: 2840,
        thumbnail: topSong.coverArt || null,
        backdropGradient: "from-purple-900 via-rose-900 to-black",
        uploadDate: {
          day: Math.max(1, artist.currentDay - 3),
          month: artist.currentMonth,
          year: artist.currentYear,
        },
        songId: topSong.id,
        soundTitle: topSong.title,
        soundArtist: artist.name,
        soundShortsCount: getSoundUsageCount(topSong.id),
        isViralSpike: true,
        isPlayerSound: true,
        comments: [
          {
            id: "c1",
            author: "choreo_queen",
            text: "The choreography on that hook is already stuck in my head! 💃",
            likes: 1840,
            timeAgo: "2 days ago",
            isArtistLiked: true,
          },
          {
            id: "c2",
            author: "popupdates",
            text: "Over 500k creators made a Short to this sound this weekend alone 📈",
            likes: 920,
            timeAgo: "3 days ago",
          },
          {
            id: "c3",
            author: "musiclover_99",
            text: "The vocals in the background are sending me to another dimension",
            likes: 430,
            timeAgo: "3 days ago",
          },
        ],
      });
    }

    starters.push({
      id: "short-starter-2",
      title: `Can't get this song out of my head during tour rehearsal 😭✨ #Espresso #Shorts #ForFun`,
      category: "Chorus Lip-Sync",
      views: 1420000,
      likes: 184000,
      commentsCount: 1120,
      thumbnail: null,
      backdropGradient: extSound.gradient,
      uploadDate: {
        day: Math.max(1, artist.currentDay - 8),
        month: artist.currentMonth,
        year: artist.currentYear,
      },
      soundTitle: extSound.title,
      soundArtist: extSound.artist,
      soundShortsCount: extSound.count,
      isViralSpike: false,
      isPlayerSound: false,
      comments: [
        {
          id: "c4",
          author: "vibe_check",
          text: "Your energy is so contagious haha love seeing artists support other artists!",
          likes: 640,
          timeAgo: "1 week ago",
          isArtistLiked: true,
        },
        {
          id: "c5",
          author: "daily_stan",
          text: "The outfit!! We need a tour outfit breakdown next please",
          likes: 290,
          timeAgo: "1 week ago",
        },
      ],
    });

    if (secondSong) {
      starters.push({
        id: "short-starter-3",
        title: `3 AM vocal harmonies behind the microphone 🎙️👀 #Studio #Shorts #${secondSong.title.replace(/\s+/g, "")}`,
        category: "Studio Teaser",
        views: 790000,
        likes: 92000,
        commentsCount: 710,
        thumbnail: secondSong.coverArt || null,
        backdropGradient: "from-amber-900 via-neutral-900 to-black",
        uploadDate: {
          day: Math.max(1, artist.currentDay - 16),
          month: artist.currentMonth,
          year: artist.currentYear,
        },
        songId: secondSong.id,
        soundTitle: secondSong.title,
        soundArtist: artist.name,
        soundShortsCount: getSoundUsageCount(secondSong.id),
        isViralSpike: false,
        isPlayerSound: true,
        comments: [
          {
            id: "c6",
            author: "sound_engineer",
            text: "Those raw harmonies without autotune prove true vocal agility!",
            likes: 510,
            timeAgo: "2 weeks ago",
          },
        ],
      });
    }

    return starters;
  }, [
    artist.youtubeShorts,
    artist.songs,
    artist.currentDay,
    artist.currentMonth,
    artist.currentYear,
    artist.name,
  ]);

  const filteredShorts = useMemo(() => {
    if (activeShortFilter === "All") return allShorts;
    if (activeShortFilter === "Viral Spikes 🔥") {
      return allShorts.filter((s) => s.isViralSpike);
    }
    return allShorts.filter((s) => s.category === activeShortFilter);
  }, [allShorts, activeShortFilter]);

  const handleOpenShort = (short: YouTubeShort) => {
    const idx = filteredShorts.findIndex((s) => s.id === short.id);
    setPlayingShort(short);
    setPlayingShortIndex(idx >= 0 ? idx : 0);
    setShowShortComments(false);
  };

  useEffect(() => {
    if (!playingShort) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPlayingShort(null);
        setShowShortComments(false);
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        if (filteredShorts.length === 0) return;
        const nextIdx = (playingShortIndex + 1) % filteredShorts.length;
        setPlayingShortIndex(nextIdx);
        setPlayingShort(filteredShorts[nextIdx]);
        setShowShortComments(false);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        if (filteredShorts.length === 0) return;
        const prevIdx =
          (playingShortIndex - 1 + filteredShorts.length) % filteredShorts.length;
        setPlayingShortIndex(prevIdx);
        setPlayingShort(filteredShorts[prevIdx]);
        setShowShortComments(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [playingShort, playingShortIndex, filteredShorts]);

  const handleToggleLike = (shortId: string) => {
    setLikedShorts((prev) => ({
      ...prev,
      [shortId]: !prev[shortId],
    }));
    if (dislikedShorts[shortId]) {
      setDislikedShorts((prev) => ({ ...prev, [shortId]: false }));
    }
  };

  const handleToggleDislike = (shortId: string) => {
    setDislikedShorts((prev) => ({
      ...prev,
      [shortId]: !prev[shortId],
    }));
    if (likedShorts[shortId]) {
      setLikedShorts((prev) => ({ ...prev, [shortId]: false }));
    }
  };

  const handleToggleSubscribe = () => {
    setIsSubscribedShorts((prev) => {
      const next = !prev;
      if (next) {
        onUpdateArtist({
          ...artist,
          stats: {
            ...artist.stats,
            youtubeSubscribers: (artist.stats.youtubeSubscribers || 0) + 1,
            followers: (artist.stats.followers || 0) + 1,
          },
        });
      }
      return next;
    });
  };

  const handleShareShort = (_short: YouTubeShort) => {
    setCopiedToast(true);
    setTimeout(() => setCopiedToast(false), 2400);
  };

  const handleAddShortComment = () => {
    if (!newShortCommentText.trim() || !playingShort) return;
    const newC: YouTubeShortComment = {
      id: `c-user-${Date.now()}`,
      author: artist.name,
      text: newShortCommentText.trim(),
      likes: 1,
      timeAgo: "Just now",
      isArtistLiked: true,
    };
    const updatedComments = [newC, ...(playingShort.comments || [])];
    const updatedShort: YouTubeShort = {
      ...playingShort,
      commentsCount: playingShort.commentsCount + 1,
      comments: updatedComments,
    };
    setPlayingShort(updatedShort);
    setNewShortCommentText("");

    const currentShortsList =
      artist.youtubeShorts && artist.youtubeShorts.length > 0
        ? artist.youtubeShorts
        : allShorts;
    const updatedAllShorts = currentShortsList.map((s) =>
      s.id === updatedShort.id ? updatedShort : s,
    );
    onUpdateArtist({
      ...artist,
      youtubeShorts: updatedAllShorts,
    });
  };

  const handleShortThumbnailUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setShortThumbnail(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleGenerateCaptionSuggestion = () => {
    let soundTitle = "";
    if (shortSoundTab === "my-songs") {
      const chosenSong =
        artist.songs?.find((s) => s.id === shortSelectedSongId) ||
        artist.songs?.[0];
      soundTitle = chosenSong?.title || "My Track";
    } else {
      const ext =
        TRENDING_EXTERNAL_SOUNDS.find((s) => s.id === shortSelectedTrendingId) ||
        TRENDING_EXTERNAL_SOUNDS[0];
      soundTitle = ext.title;
    }

    const suggestions: Record<ShortCategory, string[]> = {
      "Dance Challenge": [
        `Tried the official choreography for '${soundTitle}' 🔥💃 Who is learning this? #Shorts #DanceChallenge`,
        `When the beat drops on '${soundTitle}' and you can't stand still 🕺✨ #Shorts #Choreography`,
        `The bridge dance challenge for '${soundTitle}' goes crazy!! Tag me in yours #Shorts`,
      ],
      "Chorus Lip-Sync": [
        `Singing '${soundTitle}' in the car like my life depends on it 😭🎶 #Shorts #LipSync #Mood`,
        `This chorus of '${soundTitle}' has been stuck in my head for 48 hours straight ✨ #Shorts #Vibes`,
        `POV: You know every single vocal inflection in '${soundTitle}' 🎤 #Shorts #Relatable`,
      ],
      "Studio Teaser": [
        `3 AM raw vocal takes recording '${soundTitle}' 🎙️ Should we drop this? #Shorts #Studio #BehindTheScenes`,
        `Cooking up the harmony stacks for '${soundTitle}' with no autotune 🎹👀 #Shorts #NewMusic`,
        `The exact moment the melody for '${soundTitle}' was born in the booth ✨ #Shorts #StudioLife`,
      ],
      "Tour Bloopers": [
        `What REALLY happens backstage 2 minutes before going on stage 💀 #Shorts #TourBloopers #BehindTheScenes`,
        `When the mic pack unclips mid-chorus during soundcheck 😂 #Shorts #TourLife #LiveMusic`,
        `Tour bus chaos trying to learn TikTok trends between city stops 🚌💨 #Shorts #TourVlog`,
      ],
      "Acoustic Jam": [
        `Stripped back acoustic piano version of '${soundTitle}' 🎹 Just raw vocals & soul #Shorts #Acoustic`,
        `Late night acoustic chords on the dressing room couch 🎸✨ #Shorts #Unplugged`,
        `Raw acoustic vocals with zero reverb for '${soundTitle}' 🎙️ #Shorts #LiveSession`,
      ],
      "Meme / Trend": [
        `POV: When '${soundTitle}' comes on shuffle at 2 AM and the aux cord is yours 🚗💨 #Shorts #Trend`,
        `Nobody: ... Me listening to '${soundTitle}' on repeat for the 47th time today 💀 #Shorts #Viral`,
        `Using the algorithm to find anyone else whose brain runs entirely on '${soundTitle}' 📈 #Shorts #Relatable`,
      ],
    };

    const list = suggestions[shortCategory] || suggestions["Dance Challenge"];
    const picked = list[Math.floor(Math.random() * list.length)];
    setShortCaption(picked);
  };

  const handlePublishShort = () => {
    const cost =
      shortProductionTier === "Casual / DIY ($0)"
        ? 0
        : shortProductionTier === "Selfie & Ring Light ($200)"
          ? 200
          : shortProductionTier === "Pro Studio / Choreography ($800)"
            ? 800
            : shortProductionTier === "Viral Algorithm Spike ($5,000)"
              ? 5000
              : 10000;

    if (artist.stats.money < cost) {
      alert("Insufficient funds to produce this YouTube Short.");
      return;
    }

    let soundTitle = "";
    let soundArtist = "";
    let soundCount = 1200000;
    let songId: string | undefined = undefined;
    let isPlayer = false;

    if (shortSoundTab === "my-songs") {
      const chosenSong =
        artist.songs?.find((s) => s.id === shortSelectedSongId) ||
        artist.songs?.[0];
      if (!chosenSong) {
        alert("Please select a song from your discography.");
        return;
      }
      soundTitle = chosenSong.title;
      soundArtist = artist.name;
      songId = chosenSong.id;
      soundCount = getSoundUsageCount(chosenSong.id);
      isPlayer = true;
    } else {
      const ext =
        TRENDING_EXTERNAL_SOUNDS.find((s) => s.id === shortSelectedTrendingId) ||
        TRENDING_EXTERNAL_SOUNDS[0];
      soundTitle = ext.title;
      soundArtist = ext.artist;
      soundCount = ext.count;
      isPlayer = false;
    }

    // Roll for Algorithmic Viral Spike
    let viralChance = 0.22;
    if (shortProductionTier === "Global Megahit / 1M Subs ($10,000)") {
      viralChance = 1.0;
    } else if (shortProductionTier === "Viral Algorithm Spike ($5,000)") {
      viralChance = 0.99;
    } else {
      if (cost >= 800) viralChance += 0.08;
      if (
        shortCategory === "Dance Challenge" ||
        shortCategory === "Chorus Lip-Sync"
      )
        viralChance += 0.05;
      if (artist.stats.followers > 40000) viralChance += 0.05;
    }

    const isViral = Math.random() < viralChance;

    let views = 0;
    let likes = 0;
    let commentsCount = 0;
    let subGained = 0;

    if (shortProductionTier === "Global Megahit / 1M Subs ($10,000)") {
      // 100% Guaranteed 1 Million Subscribers
      subGained = 1000000;
      views = Math.floor(65000000 + Math.random() * 45000000); // 65M to 110M views
      likes = Math.floor(views * (0.09 + Math.random() * 0.03));
      commentsCount = Math.floor(views * (0.002 + Math.random() * 0.001));
    } else if (isViral) {
      // 5.2M to 28M views
      views = Math.floor(5200000 + Math.random() * 22800000);
      likes = Math.floor(views * (0.08 + Math.random() * 0.04));
      commentsCount = Math.floor(views * (0.0012 + Math.random() * 0.001));
      subGained = Math.floor(12000 + Math.random() * 48000);
    } else {
      // 55K to 580K views
      views = Math.floor(55000 + Math.random() * 525000);
      likes = Math.floor(views * (0.07 + Math.random() * 0.03));
      commentsCount = Math.floor(views * (0.001 + Math.random() * 0.0008));
      subGained = Math.floor(450 + Math.random() * 3200);
    }

    const updatedSoundUsage = { ...(artist.youtubeSoundUsage || {}) };
    if (songId) {
      const currentSoundUsage = getSoundUsageCount(songId);
      const soundUsageBump = isViral
        ? Math.floor(18000 + Math.random() * 75000)
        : Math.floor(450 + Math.random() * 2800);
      updatedSoundUsage[songId] = currentSoundUsage + soundUsageBump + 1;
    }

    const defaultComments: YouTubeShortComment[] = isViral
      ? [
          {
            id: `c-v1-${Date.now()}`,
            author: "stan_central",
            text: "THE ALGORITHM BROUGHT ME HERE AND I AM ASCENDING 😭🔥",
            likes: Math.floor(likes * 0.04),
            timeAgo: "1h ago",
            isArtistLiked: true,
          },
          {
            id: `c-v2-${Date.now()}`,
            author: "tiktoktrendz",
            text: "This sound is literally on 80% of my feed right now and I’m not even mad",
            likes: Math.floor(likes * 0.02),
            timeAgo: "2h ago",
          },
          {
            id: `c-v3-${Date.now()}`,
            author: "musiccritic_sam",
            text: "The hook is genuinely undeniable. Massive hit potential.",
            likes: Math.floor(likes * 0.01),
            timeAgo: "3h ago",
          },
        ]
      : [
          {
            id: `c-n1-${Date.now()}`,
            author: "loyal_fan",
            text: "Obsessed with this energy!! Need a full behind-the-scenes soon 💖",
            likes: Math.floor(likes * 0.03),
            timeAgo: "30m ago",
            isArtistLiked: true,
          },
          {
            id: `c-n2-${Date.now()}`,
            author: "vibe_collector",
            text: "Shorts algorithm finally giving quality music the attention it deserves",
            likes: Math.floor(likes * 0.015),
            timeAgo: "1h ago",
          },
        ];

    const gradients = [
      "from-rose-600 via-purple-900 to-black",
      "from-indigo-600 via-pink-700 to-zinc-950",
      "from-amber-600 via-red-900 to-neutral-950",
      "from-emerald-600 via-teal-900 to-black",
      "from-cyan-600 via-blue-900 to-slate-950",
      "from-fuchsia-600 via-violet-900 to-black",
    ];
    const pickedGradient =
      gradients[Math.floor(Math.random() * gradients.length)];

    const finalCaption =
      shortCaption.trim() ||
      `${shortCategory} to ${soundTitle}! 🎶 #Shorts #${shortCategory.replace(/\s+/g, "")}`;

    const newShort: YouTubeShort = {
      id: `short-${Date.now()}`,
      title: finalCaption,
      category: shortCategory,
      views,
      likes,
      commentsCount,
      thumbnail: shortThumbnail,
      backdropGradient: pickedGradient,
      uploadDate: {
        day: artist.currentDay,
        month: artist.currentMonth,
        year: artist.currentYear,
      },
      songId,
      soundTitle,
      soundArtist,
      soundShortsCount: songId
        ? updatedSoundUsage[songId]
        : soundCount + (isViral ? 12000 : 800),
      isViralSpike: isViral,
      isPlayerSound: isPlayer,
      comments: defaultComments,
    };

    const currentShortsList =
      artist.youtubeShorts && artist.youtubeShorts.length > 0
        ? artist.youtubeShorts
        : allShorts;
    const updatedShorts = [newShort, ...currentShortsList];

    let updatedTweets = [...(artist.tweets || [])];
    if (isViral) {
      updatedTweets.unshift({
        id: `tweet-short-viral-${Date.now()}`,
        authorHandle: "chartdata",
        authorName: "chart data",
        authorAvatar:
          "https://pbs.twimg.com/profile_images/1410651700680073220/q9HnE33c_400x400.jpg",
        content: `🔥 ${artist.name}'s new YouTube Short for '${soundTitle}' has caught the algorithm and surpassed ${(views / 1000000).toFixed(1)}M views on YouTube!`,
        timestamp: "Just now",
        likes: Math.floor(views * 0.003),
        retweets: Math.floor(views * 0.0006),
        replies: Math.floor(views * 0.0002),
        views: Math.floor(views * 0.4),
        isVerified: true,
      });
    }

    const updatedArtist: ArtistProfile = {
      ...artist,
      youtubeShorts: updatedShorts,
      youtubeSoundUsage: updatedSoundUsage,
      tweets: deduplicateTweets(updatedTweets),
      stats: {
        ...artist.stats,
        money: Math.max(0, artist.stats.money - cost),
        youtubeSubscribers: (artist.stats.youtubeSubscribers || 0) + subGained,
        followers: (artist.stats.followers || 0) + subGained,
      },
    };

    onUpdateArtist(updatedArtist);
    setShowCreateShortModal(false);
    setShortCaption("");
    setShortThumbnail(null);

    if (isViral) {
      setViralCelebration({
        shortTitle: finalCaption,
        views,
        subs: subGained,
        soundTitle,
      });
    }
  };

  const getRelativeDate = (uploadDate: {
    day: number;
    month: number;
    year: number;
  }) => {
    const curTotal =
      artist.currentYear * 365 + artist.currentMonth * 30 + artist.currentDay;
    const upTotal =
      uploadDate.year * 365 + uploadDate.month * 30 + uploadDate.day;
    const diff = curTotal - upTotal;

    if (diff <= 0) return "just now";
    if (diff === 1) return "1 day ago";
    if (diff < 30) return `${diff} days ago`;

    const months = Math.floor(diff / 30);
    if (months === 1) return "1 month ago";
    if (months < 12) return `${months} months ago`;

    const years = Math.floor(diff / 365);
    if (years === 1) return "1 year ago";
    return `${years} years ago`;
  };

  const handleThumbnailUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setThumbnail(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleUpload = () => {
    const song = artist.songs.find((s) => s.id === selectedSongId);
    if (!song) return;

    const directorCosts = {
      "A-List": 500000,
      Indie: 50000,
      Standard: 10000,
    };

    const directorCost =
      selectedVideoType === "Official Music Video"
        ? directorCosts[selectedDirectorType]
        : 0;

    const totalCost = directorCost;

    if (artist.stats.money < totalCost) {
      alert(`Not enough cash! You need $${totalCost.toLocaleString()} to fund this video (${selectedDirectorType} Director: $${directorCost.toLocaleString()}).`);
      return;
    }

    // Check if an Official Music Video already exists for this song
    if (selectedVideoType === "Official Music Video") {
      const existingMV = (artist.youtubeVideos || []).find(
        (v) => v.songId === song.id && v.type === "Official Music Video",
      );
      if (existingMV) {
        return;
      }
    }

    const videoMemberId = song.memberId || artist.activeMemberPerspectiveId || undefined;
    const authorMember = (artist.groupMembers || []).find(m => m.id === videoMemberId || (song.artistName && m.name.toLowerCase() === song.artistName.toLowerCase()));
    const resolvedVideoMemberId = authorMember ? authorMember.id : videoMemberId;
    const videoArtistName = authorMember ? authorMember.name : (song.artistName || artist.name);
    const videoHeaderMedia = authorMember ? (authorMember.avatar || artist.profilePic) : artist.profilePic;

    let videoTitle = `${videoArtistName} - ${song.title} (${selectedVideoType})`;

    if (selectedVideoType === "MV Teaser") {
      const existingTeasers = (artist.youtubeVideos || []).filter(
        (v) => v.songId === song.id && v.type === "MV Teaser",
      );
      if (existingTeasers.length >= 3) {
        alert(
          "You have already uploaded the maximum of 3 teasers for this song!",
        );
        return;
      }
      const teaserNumber = existingTeasers.length + 1;
      videoTitle = `${videoArtistName} "${song.title}" Official MV Teaser ${teaserNumber}`;
    } else if (selectedVideoType === "Behind The Scenes") {
      const hasMV = (artist.youtubeVideos || []).some(
        (v) => v.songId === song.id && v.type === "Official Music Video",
      );
      if (!hasMV) {
        alert(
          "You can only release Behind The Scenes for songs that already have an Official Music Video!",
        );
        return;
      }
      const existingBTS = (artist.youtubeVideos || []).filter(
        (v) => v.songId === song.id && v.type === "Behind The Scenes",
      );
      if (existingBTS.length >= 2) {
        alert(
          "You have already uploaded the maximum of 2 BTS parts for this music video!",
        );
        return;
      }
      const btsPart = existingBTS.length + 1;
      videoTitle = `“${song.title}” Behind The Scenes Pt.${btsPart} | ${videoArtistName}`;
    } else if (selectedVideoType === "Choreography Version") {
      const hasMV = (artist.youtubeVideos || []).some(
        (v) => v.songId === song.id && v.type === "Official Music Video",
      );
      if (!hasMV) {
        alert(
          "You can only release a Choreography Version for songs that already have an Official Music Video!",
        );
        return;
      }
      const existingChoreo = (artist.youtubeVideos || []).some(
        (v) => v.songId === song.id && v.type === "Choreography Version",
      );
      if (existingChoreo) {
        alert(
          "You have already uploaded the Choreography Version for this music video!",
        );
        return;
      }
      videoTitle = `“${song.title}” MV (Choreography Ver.) | ${videoArtistName}`;
    } else if (selectedVideoType === "Performance Video") {
      const existingPerf = (artist.youtubeVideos || []).some(
        (v) => v.songId === song.id && v.type === "Performance Video",
      );
      if (existingPerf) {
        alert(
          "You have already uploaded a Performance Video for this single!",
        );
        return;
      }
      videoTitle = `“${song.title}” Performance Video | ${videoArtistName}`;
    }

    const mvStreams = (song.firstDayStreams && song.firstDayStreams > 0)
      ? song.firstDayStreams
      : (song.dailyStreamGains?.[0] || song.streams || 100000);
    let mvMultiplier = 0.55;
    if (selectedDirectorType === "A-List") mvMultiplier *= 2.0;
    else if (selectedDirectorType === "Indie") mvMultiplier *= 1.3;
    const mvPotential = Math.max(50000, Math.floor(mvStreams * mvMultiplier));
    const mvGrowthFactor = selectedDirectorType === "Indie"
      ? (Math.log10(2) / Math.log10(180))
      : (Math.log10(2) / Math.log10(31));
    const initialDebutViews = selectedVideoType === "Official Music Video"
      ? Math.max(50000, Math.floor(mvPotential * mvGrowthFactor))
      : undefined;

    const newVideo: YouTubeVideo = {
      id: Math.random().toString(36).substring(2, 11) + Date.now().toString(36),
      songId: song.id,
      memberId: resolvedVideoMemberId,
      title: videoTitle,
      type: selectedVideoType,
      views: 0,
      likes: 0,
      dislikes: 0,
      commentsCount: 0,
      thumbnail: thumbnail,
      isVevo: isVevoBranded,
      debutViews: undefined,
      directorType:
        selectedVideoType === "Official Music Video"
          ? selectedDirectorType
          : undefined,
      uploadDate: {
        day: artist.currentDay,
        month: artist.currentMonth,
        year: artist.currentYear,
      },
    };

    // Add boost if it's an Official Music Video, MV Teaser, BTS, Choreography Ver, or Performance Video
    let updatedBoosts = [...(artist.activeBoosts || [])];
    if (selectedVideoType === "Official Music Video") {
      let mvMultiplier =
        selectedDirectorType === "A-List"
          ? 1.5
          : selectedDirectorType === "Indie"
            ? 1.2
            : 1.1;

      updatedBoosts.push({
        id: `mv-boost-${newVideo.id}`,
        multiplier: mvMultiplier,
        daysLeft: selectedDirectorType === "Indie" ? 60 : 21,
        songId: song.id,
      });
    } else if (selectedVideoType === "MV Teaser") {
      updatedBoosts.push({
        id: `teaser-boost-${newVideo.id}`,
        multiplier: 1.25,
        daysLeft: 21,
        songId: song.id,
      });
    } else if (selectedVideoType === "Behind The Scenes") {
      updatedBoosts.push({
        id: `bts-boost-${newVideo.id}`,
        multiplier: 1.15,
        daysLeft: 14,
        songId: song.id,
      });
    } else if (selectedVideoType === "Choreography Version") {
      updatedBoosts.push({
        id: `choreo-boost-${newVideo.id}`,
        multiplier: 1.2,
        daysLeft: 18,
        songId: song.id,
      });
    } else if (selectedVideoType === "Performance Video") {
      updatedBoosts.push({
        id: `perf-boost-${newVideo.id}`,
        multiplier: 1.18,
        daysLeft: 16,
        songId: song.id,
      });
    }

    const bonusSubscribers =
      selectedVideoType === "MV Teaser"
        ? Math.floor(Math.random() * 5000 + 3000)
        : selectedVideoType === "Behind The Scenes"
          ? Math.floor(Math.random() * 4000 + 2000)
          : selectedVideoType === "Choreography Version"
            ? Math.floor(Math.random() * 4500 + 3000)
            : selectedVideoType === "Performance Video"
              ? Math.floor(Math.random() * 4000 + 2500)
              : 0;

    const songSlug = (song.title || "video").toLowerCase().replace(/[^a-z0-9]/g, '');
    const videoMedia = thumbnail || song.coverArt || artist.profilePic;
    const baseLikes = Math.max(1500, Math.floor((artist.stats.followers || 10000) * 0.04 + 600));

    let uploadTweet: Tweet | null = null;

    if (selectedVideoType === "Behind The Scenes") {
      const btsPart = (artist.youtubeVideos.filter((v) => v.songId === song.id && v.type === "Behind The Scenes").length || 0) + 1;
      uploadTweet = {
        id: `yt-tweet-bts-${newVideo.id}-${Date.now()}`,
        authorHandle: 'PopBase',
        authorName: 'Pop Base',
        memberId: resolvedVideoMemberId,
        authorAvatar: POP_BASE_AVATAR,
        content: `${videoArtistName} shares an exclusive look behind the scenes of the "${song.title}" music video shoot. Part ${btsPart} is out now on YouTube!\n\nyoutu.be/bts_${songSlug}_pt${btsPart}`,
        timestamp: 'Just now',
        likes: baseLikes,
        retweets: Math.floor(baseLikes * 0.18),
        replies: Math.floor(baseLikes * 0.04),
        views: baseLikes * 16,
        isVerified: true,
        media: videoMedia,
        headerMedia: videoHeaderMedia,
        aspectRatio: '16/9'
      };
    } else if (selectedVideoType === "Official Music Video") {
      const mvLikes = Math.max(3000, Math.floor((artist.stats.followers || 10000) * 0.08 + 1500));
      uploadTweet = {
        id: `yt-tweet-mv-${newVideo.id}-${Date.now()}`,
        authorHandle: 'PopBase',
        authorName: 'Pop Base',
        memberId: resolvedVideoMemberId,
        authorAvatar: POP_BASE_AVATAR,
        content: `From the teasers to the full release, ${videoArtistName} did not miss a single beat with "${song.title}". Watch the official video now:\n\nyoutu.be/${songSlug}_mv`,
        timestamp: 'Just now',
        likes: mvLikes,
        retweets: Math.floor(mvLikes * 0.22),
        replies: Math.floor(mvLikes * 0.06),
        views: mvLikes * 20,
        isVerified: true,
        media: videoMedia,
        headerMedia: videoHeaderMedia,
        aspectRatio: '16/9'
      };
    } else if (selectedVideoType === "MV Teaser") {
      const teaserNum = (artist.youtubeVideos.filter((v) => v.songId === song.id && v.type === "MV Teaser").length || 0) + 1;
      uploadTweet = {
        id: `yt-tweet-teaser-${newVideo.id}-${Date.now()}`,
        authorHandle: 'PopBase',
        authorName: 'Pop Base',
        memberId: resolvedVideoMemberId,
        authorAvatar: POP_BASE_AVATAR,
        content: `${videoArtistName} drops the official teaser ${teaserNum} for "${song.title}". Watch now:\n\nyoutu.be/${songSlug}_teaser${teaserNum}`,
        timestamp: 'Just now',
        likes: Math.floor(baseLikes * 0.8),
        retweets: Math.floor(baseLikes * 0.15),
        replies: Math.floor(baseLikes * 0.03),
        views: baseLikes * 14,
        isVerified: true,
        media: videoMedia,
        headerMedia: videoHeaderMedia,
        aspectRatio: '16/9'
      };
    } else if (selectedVideoType === "Choreography Version") {
      const choreoLikes = Math.floor(baseLikes * 1.1);
      uploadTweet = {
        id: `yt-tweet-choreo-${newVideo.id}-${Date.now()}`,
        authorHandle: 'PopBase',
        authorName: 'Pop Base',
        memberId: resolvedVideoMemberId,
        authorAvatar: POP_BASE_AVATAR,
        content: `${videoArtistName} releases the official Choreography Version for "${song.title}"! Watch now:\n\nyoutu.be/${songSlug}_choreo`,
        timestamp: 'Just now',
        likes: choreoLikes,
        retweets: Math.floor(choreoLikes * 0.19),
        replies: Math.floor(choreoLikes * 0.05),
        views: choreoLikes * 18,
        isVerified: true,
        media: videoMedia,
        headerMedia: videoHeaderMedia,
        aspectRatio: '16/9'
      };
    } else if (selectedVideoType === "Performance Video") {
      const perfLikes = Math.floor(baseLikes * 0.95);
      uploadTweet = {
        id: `yt-tweet-perf-${newVideo.id}-${Date.now()}`,
        authorHandle: 'PopBase',
        authorName: 'Pop Base',
        memberId: resolvedVideoMemberId,
        authorAvatar: POP_BASE_AVATAR,
        content: `${videoArtistName} delivers a special Performance Video for "${song.title}". Watch now:\n\nyoutu.be/${songSlug}_perf`,
        timestamp: 'Just now',
        likes: perfLikes,
        retweets: Math.floor(perfLikes * 0.17),
        replies: Math.floor(perfLikes * 0.04),
        views: perfLikes * 15,
        isVerified: true,
        media: videoMedia,
        headerMedia: videoHeaderMedia,
        aspectRatio: '16/9'
      };
    }

    const updatedTweets = deduplicateTweets(uploadTweet 
      ? [uploadTweet, ...(artist.tweets || [])] 
      : (artist.tweets || []));

    onUpdateArtist({
      ...artist,
      stats: {
        ...artist.stats,
        money: artist.stats.money - totalCost,
        youtubeSubscribers:
          (artist.stats.youtubeSubscribers || 0) + bonusSubscribers,
        followers:
          artist.stats.followers +
          (selectedVideoType === "MV Teaser"
            ? Math.floor(Math.random() * 4000 + 2000)
            : 0),
      },
      youtubeVideos: [...artist.youtubeVideos, newVideo],
      activeBoosts: updatedBoosts,
      tweets: updatedTweets,
    });
    setShowUploadModal(false);
    setSelectedSongId("");
    setThumbnail(null);
    setIsVevoBranded(false);
    setSelectedDirectorType("Standard");
  };

  const getVideoStats = (video: YouTubeVideo) => {
    if (video.type === "Live Performance" || video.type === "Interview") {
      const baseViews = video.views || 500000;
      const curTotal =
        artist.currentYear * 365 + artist.currentMonth * 30 + artist.currentDay;
      const upTotal =
        video.uploadDate.year * 365 +
        video.uploadDate.month * 30 +
        video.uploadDate.day;
      const daysSinceUpload = Math.max(1, curTotal - upTotal);

      let growthFactor = 1.0;
      if (daysSinceUpload <= 1) {
        growthFactor = 1.0;
      } else if (daysSinceUpload <= 7) {
        growthFactor = 1.0 + (daysSinceUpload - 1) * 0.025;
      } else {
        growthFactor = 1.15 + (daysSinceUpload - 7) * 0.0002;
      }
      const views = Math.floor(baseViews * growthFactor);

      const likes = Math.floor(views * 0.04);
      const dislikes = Math.floor(likes * (0.005 + Math.random() * 0.01));
      const comments = Math.floor(views * 0.003);

      return { views, likes, dislikes, comments };
    }

    if (video.type === "MV Teaser") {
      const curTotal =
        artist.currentYear * 365 + artist.currentMonth * 30 + artist.currentDay;
      const upTotal =
        video.uploadDate.year * 365 +
        video.uploadDate.month * 30 +
        video.uploadDate.day;
      const daysSinceUpload = Math.max(1, curTotal - upTotal);
      const song = artist.songs.find((s) => s.id === video.songId);
      const yearsAgo = Math.max(0, artist.currentYear - video.uploadDate.year);

      // Distinguish Teaser 1, 2, 3 so sequential teasers for the same song have realistic drop-off / hype differences
      const isTeaser1 = video.title.includes("Teaser 1");
      const isTeaser2 = video.title.includes("Teaser 2");
      const isTeaser3 = video.title.includes("Teaser 3");
      const teaserOrderMultiplier = isTeaser1 ? 1.08 : isTeaser2 ? 0.84 : isTeaser3 ? 0.94 : 1.0;

      // Deterministic hash based on video id + title so every teaser gets its own unique view count
      let hash = 0;
      const seedStr = video.id + (video.title || "");
      for (let i = 0; i < seedStr.length; i++) {
        hash = ((hash << 5) - hash) + seedStr.charCodeAt(i);
        hash |= 0;
      }
      const variance = 0.86 + (Math.abs(hash % 280) / 1000); // 0.86 to 1.14 unique variance

      // Growth over time: new teasers surge during the first 14 days; older teasers from years ago continue catalog accumulation
      let growthFactor = 1.0;
      if (daysSinceUpload <= 14) {
        growthFactor = Math.min(1.0, Math.log10(daysSinceUpload + 1) / Math.log10(14));
      } else {
        growthFactor = 1.0 + Math.min(0.70, Math.log10(daysSinceUpload - 13) * 0.18);
      }

      // If the song was released, tie teaser potential to song streams and its release era
      let basePotential = 0;
      if (song && song.streams > 0) {
        const songBase = Math.floor(song.streams * 0.12);
        const subBase = Math.floor(
          (artist.stats.youtubeSubscribers || 100000) * 0.28 +
            artist.stats.followers * 0.15,
        );
        basePotential = Math.max(25000, Math.floor(songBase * 0.7 + subBase * 0.3));
        if (yearsAgo > 0) {
          const eraScale = Math.max(0.35, 1.0 - yearsAgo * 0.12);
          basePotential = Math.max(15000, Math.floor(basePotential * eraScale));
        }
      } else {
        basePotential = Math.max(
          35000,
          Math.floor(
            (artist.stats.youtubeSubscribers || 100000) * 0.28 +
              artist.stats.followers * 0.15,
          ),
        );
      }

      const views = Math.max(
        5000,
        Math.floor(basePotential * teaserOrderMultiplier * variance * growthFactor),
      );
      const likes = Math.floor(views * (0.07 + (Math.abs(hash % 20) / 1000)));
      const dislikes = Math.floor(likes * (0.003 + (Math.abs(hash % 10) / 2000)));
      const comments = Math.floor(views * (0.012 + (Math.abs(hash % 15) / 2000)));
      return { views, likes, dislikes, comments };
    }

    if (video.type === "Behind The Scenes") {
      const mv = artist.youtubeVideos.find(
        (v) => v.songId === video.songId && v.type === "Official Music Video",
      );
      const song = artist.songs.find((s) => s.id === video.songId);
      const mvViews = mv
        ? mv.views || Math.floor((song?.streams || 100000) * 0.55)
        : Math.floor((song?.streams || 100000) * 0.55);
      const curTotal =
        artist.currentYear * 365 + artist.currentMonth * 30 + artist.currentDay;
      const upTotal =
        video.uploadDate.year * 365 +
        video.uploadDate.month * 30 +
        video.uploadDate.day;
      const daysSinceUpload = Math.max(1, curTotal - upTotal);
      const isPt1 = video.title.includes("Pt.1");
      const baseRatio = isPt1 ? 0.32 : 0.24;
      const totalPotential = Math.max(25000, Math.floor(mvViews * baseRatio));
      const growthFactor = Math.min(
        1.0,
        Math.log10(daysSinceUpload + 1) / Math.log10(28),
      );
      const views = Math.floor(totalPotential * growthFactor);
      const likes = Math.floor(views * 0.065);
      const dislikes = Math.floor(likes * 0.004);
      const comments = Math.floor(views * 0.009);
      return { views, likes, dislikes, comments };
    }

    if (video.type === "Choreography Version") {
      const song = artist.songs.find((s) => s.id === video.songId);
      const mv = artist.youtubeVideos.find(
        (v) => v.songId === video.songId && v.type === "Official Music Video",
      );
      const mvViews = mv
        ? mv.views || Math.floor((song?.streams || 100000) * 0.55)
        : Math.floor((song?.streams || 100000) * 0.55);
      const curTotal =
        artist.currentYear * 365 + artist.currentMonth * 30 + artist.currentDay;
      const upTotal =
        video.uploadDate.year * 365 +
        video.uploadDate.month * 30 +
        video.uploadDate.day;
      const daysSinceUpload = Math.max(1, curTotal - upTotal);
      const totalPotential = Math.max(35000, Math.floor(mvViews * 0.58));
      const growthFactor = Math.min(
        1.0,
        Math.log10(daysSinceUpload + 1) / Math.log10(45),
      );
      const views = Math.floor(totalPotential * growthFactor);
      const likes = Math.floor(views * 0.078);
      const dislikes = Math.floor(likes * 0.004);
      const comments = Math.floor(views * 0.012);
      return { views, likes, dislikes, comments };
    }

    if (video.type === "Performance Video") {
      const song = artist.songs.find((s) => s.id === video.songId);
      const streams = song?.streams || 100000;
      const curTotal =
        artist.currentYear * 365 + artist.currentMonth * 30 + artist.currentDay;
      const upTotal =
        video.uploadDate.year * 365 +
        video.uploadDate.month * 30 +
        video.uploadDate.day;
      const daysSinceUpload = Math.max(1, curTotal - upTotal);
      const totalPotential = Math.max(30000, Math.floor(streams * 0.34));
      const growthFactor = Math.min(
        1.0,
        Math.log10(daysSinceUpload + 1) / Math.log10(38),
      );
      const views = Math.floor(totalPotential * growthFactor);
      const likes = Math.floor(views * 0.068);
      const dislikes = Math.floor(likes * 0.005);
      const comments = Math.floor(views * 0.010);
      return { views, likes, dislikes, comments };
    }

    const song = artist.songs.find((s) => s.id === video.songId);
    if (!song) return { views: 0, likes: 0, dislikes: 0, comments: 0 };

    const ratios = {
      "Official Music Video": 0.55,
      "Official Lyric Video": 0.22,
      "Official Audio": 0.15,
      "Official Visualizer": 0.18,
    };

    // Calculate "day by day" growth factor
    const curTotal =
      artist.currentYear * 365 + artist.currentMonth * 30 + artist.currentDay;
    const upTotal =
      video.uploadDate.year * 365 +
      video.uploadDate.month * 30 +
      video.uploadDate.day;
    const daysSinceUpload = Math.max(1, curTotal - upTotal);

    // Base views from song streams, but scaled by time
    // If it's a new video, it should have a surge
    let videoMultiplier = ratios[video.type as keyof typeof ratios] || 0.1;

    // Director Boosts
    if (video.directorType === "A-List") {
      videoMultiplier *= 2.0; // 2x boost for A-List
    } else if (video.directorType === "Indie") {
      videoMultiplier *= 1.3; // Moderate boost
    }

    const totalPotentialViews = Math.floor(song.streams * videoMultiplier);

    // Growth curve: fast at first, then slows down
    // Indie directors create "Cult Classics" that grow slower but longer
    let growthFactor;
    if (video.directorType === "Indie") {
      // Slower initial growth, but potentially higher ceiling over a long time
      growthFactor = Math.min(
        1.2,
        Math.log10(daysSinceUpload + 1) / Math.log10(180),
      );
    } else {
      growthFactor = Math.min(
        1,
        Math.log10(daysSinceUpload + 1) / Math.log10(31),
      );
    }

    const computedViews = Math.floor(totalPotentialViews * growthFactor);
    const views = Math.max(computedViews, video.views || 0, (video.debutViews && daysSinceUpload >= 1) ? video.debutViews : 0);

    // Realistic like ratio (usually 3-10% of views for music)
    const engagementMultiplier =
      video.type === "Official Music Video" ? 1.3 : 1.0;
    const likeRatio =
      (0.05 + Math.sin(video.id.length) * 0.03) * engagementMultiplier;

    const likes = Math.floor(views * likeRatio);
    // Dislikes are hidden on real YouTube now, but we show them for "realism" in the app
    const dislikes = Math.floor(likes * (0.005 + Math.random() * 0.01));
    const comments = Math.floor(views * 0.008 * engagementMultiplier);

    return { views, likes, dislikes, comments };
  };

  const formatNumber = (num: number) => {
    if (num === undefined || num === null) return "0";
    if (num >= 1000000000)
      return (num / 1000000000).toFixed(1).replace(/\.0$/, "") + "B";
    if (num >= 1000000)
      return (num / 1000000).toFixed(1).replace(/\.0$/, "") + "M";
    if (num >= 1000) return (num / 1000).toFixed(1).replace(/\.0$/, "") + "K";
    return num.toLocaleString();
  };

  const sortedVideos = [...(artist.youtubeVideos || [])].sort((a, b) => {
    const dateA =
      a.uploadDate.year * 365 + a.uploadDate.month * 30 + a.uploadDate.day;
    const dateB =
      b.uploadDate.year * 365 + b.uploadDate.month * 30 + b.uploadDate.day;

    if (filter === "Popular") {
      return getVideoStats(b).views - getVideoStats(a).views;
    }
    if (filter === "Oldest") {
      return dateA - dateB;
    }
    return dateB - dateA;
  });

  if (playingVideo) {
    const song = artist.songs.find((s) => s.id === playingVideo.songId);
    const { views, likes, dislikes, comments } = getVideoStats(playingVideo);

    return (
      <div className="h-full w-full bg-black flex justify-center overflow-hidden">
        <div className="h-full w-full max-w-[430px] mx-auto bg-[#0f0f0f] text-white flex flex-col overflow-hidden border-x border-white/10 shadow-2xl animate-in fade-in duration-500">
          {/* Header */}
          <div className="flex items-center justify-between gap-2 px-3 py-2 bg-[#0f0f0f] shrink-0 sticky top-0 z-50 border-b border-white/5">
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => setPlayingVideo(null)}
                className="p-1.5 hover:bg-white/10 rounded-full transition-colors"
              >
                <Icons.ArrowLeft />
              </button>
              <div
                className="flex items-center gap-1 font-bold text-base tracking-tighter cursor-pointer"
                onClick={() => setPlayingVideo(null)}
              >
                <div className="w-7 h-5 bg-red-600 rounded-sm flex items-center justify-center">
                  <Icons.Play size={12} />
                </div>
                <span className="text-sm">YouTube</span>
              </div>
            </div>

            <div className="flex-1 min-w-0 flex items-center">
              <input
                type="text"
                placeholder="Search"
                className="w-full bg-[#121212] border border-white/10 rounded-l-full py-1.5 pl-3 pr-2 text-xs focus:border-blue-500 outline-none"
              />
              <button className="bg-white/10 border border-l-0 border-white/10 rounded-r-full px-3 py-1.5 hover:bg-white/20 transition-colors shrink-0">
                <Icons.Search size={16} />
              </button>
            </div>

            <div className="w-7 h-7 rounded-full bg-indigo-500 flex items-center justify-center font-bold text-xs overflow-hidden border border-white/10 shrink-0">
              {artist.youtubeProfilePic || artist.profilePic ? (
                <img
                  src={artist.youtubeProfilePic || artist.profilePic || ""}
                  className="w-full h-full object-cover"
                />
              ) : (
                artist.name[0]
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto custom-scroll bg-[#0f0f0f]">
            <div className="w-full flex flex-col gap-4">
              {/* Player Area */}
              <div className="space-y-4">
                <div className="aspect-video w-full bg-black overflow-hidden relative group shadow-2xl border-b border-white/10">
                  {playingVideo.thumbnail ? (
                    <img
                      src={playingVideo.thumbnail}
                      className="w-full h-full object-cover"
                    />
                  ) : song?.coverArt ? (
                    <img
                      src={song.coverArt}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center opacity-20">
                      <Icons.Play size={48} />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                  <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-500">
                    <div className="w-14 h-14 bg-white/10 backdrop-blur-xl rounded-full flex items-center justify-center transition-all hover:scale-110 cursor-pointer border border-white/20 shadow-2xl">
                      <div className="text-white ml-0.5">
                        <Icons.Play className="fill-current" />
                      </div>
                    </div>
                  </div>
                  {playingVideo.isVevo && (
                    <div className="absolute bottom-3 left-3 p-1 z-20 pointer-events-none">
                      <VevoLogo className="h-6 text-white drop-shadow-[0_4px_16px_rgba(0,0,0,0.95)]" />
                    </div>
                  )}
                  <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/10">
                    <div className="h-full bg-red-600 w-[72%] relative">
                      <div className="absolute right-0 top-1/2 -translate-y-1/2 w-3 h-3 bg-red-600 rounded-full scale-0 group-hover:scale-100 transition-transform shadow-[0_0_15px_rgba(220,38,38,0.8)]" />
                    </div>
                  </div>
                </div>

                <div className="px-4 space-y-4">
                  <h1 className="text-lg font-black leading-tight tracking-tight text-zinc-100">
                    {playingVideo.title}
                  </h1>

                  <div className="flex flex-col gap-3 py-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className="w-10 h-10 rounded-full bg-zinc-800 shrink-0 overflow-hidden cursor-pointer border border-white/10"
                          onClick={() => setPlayingVideo(null)}
                        >
                      {artist.youtubeProfilePic || artist.profilePic ? (
                        <img
                          src={
                            artist.youtubeProfilePic || artist.profilePic || ""
                          }
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <Icons.User size={20} />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1">
                        <p
                          className="font-black text-sm hover:text-zinc-300 cursor-pointer transition-colors truncate"
                          onClick={() => setPlayingVideo(null)}
                        >
                          {artist.name}
                        </p>
                        <div className="text-blue-500 shrink-0">
                          <Icons.Verified size={14} />
                        </div>
                      </div>
                      <p className="text-[11px] text-zinc-400 font-medium">
                        {formatNumber(artist.stats.youtubeSubscribers)}{" "}
                        subscribers
                      </p>
                    </div>
                      </div>
                    <button className="bg-white text-black px-4 py-1.5 rounded-full text-xs font-black hover:bg-zinc-200 transition-all active:scale-95 shadow-lg shrink-0">
                      Subscribe
                    </button>
                  </div>

                  <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                    <div className="flex bg-white/5 hover:bg-white/10 rounded-full overflow-hidden shrink-0 border border-white/10 transition-colors">
                      <button className="px-3.5 py-2 hover:bg-white/10 flex items-center gap-1.5 border-r border-white/10 text-xs font-black transition-colors">
                        <Icons.TrendUp size={15} />
                        {formatNumber(likes)}
                      </button>
                      <button className="px-3 py-2 hover:bg-white/10 text-xs font-black transition-colors">
                        <Icons.TrendDown size={15} className="rotate-180" />
                      </button>
                    </div>
                    <button className="px-3.5 py-2 bg-white/5 hover:bg-white/10 rounded-full text-xs font-black flex items-center gap-1.5 shrink-0 transition-all border border-white/10 active:scale-95">
                      <Icons.Share size={15} /> Share
                    </button>
                    <button className="px-3.5 py-2 bg-white/5 hover:bg-white/10 rounded-full text-xs font-black flex items-center gap-1.5 shrink-0 transition-all border border-white/10 active:scale-95">
                      <Icons.Download size={15} /> Download
                    </button>
                    <button className="w-8 h-8 bg-white/5 hover:bg-white/10 rounded-full flex items-center justify-center font-bold shrink-0 transition-all border border-white/10 active:scale-95">
                      <Icons.More size={15} />
                    </button>
                  </div>
                </div>

                <div className="p-3.5 bg-white/5 rounded-2xl text-xs leading-relaxed space-y-2.5 hover:bg-white/10 transition-all cursor-pointer border border-white/10 shadow-inner">
                  <div className="flex flex-wrap items-center gap-2 font-black text-zinc-100">
                    <span>{formatNumber(views)} views</span>
                    <span>{getRelativeDate(playingVideo.uploadDate)}</span>
                    {playingVideo.directorType && (
                      <span className="text-purple-400 px-2 py-0.5 bg-purple-500/10 rounded-md border border-purple-500/20 text-[10px]">
                        Directed by {playingVideo.directorType} Director
                      </span>
                    )}
                    <div className="flex flex-wrap gap-1.5">
                      <span className="text-blue-400 hover:underline">
                        #NewMusic
                      </span>
                      <span className="text-blue-400 hover:underline">
                        #{artist.mainGenre.replace(/\s+/g, "")}
                      </span>
                      <span className="text-blue-400 hover:underline">
                        #{artist.name.replace(/\s+/g, "")}
                      </span>
                    </div>
                  </div>
                  <p className="text-zinc-300 font-medium leading-relaxed text-[11px]">
                    Official distribution via Agora Independent. Available on
                    all streaming platforms now. Experience the latest visual
                    journey from {artist.name}. Directed by Agora Creative.
                    <br />
                    <br />
                    Follow {artist.name}:
                    <br />
                    Instagram: @{artist.name.replace(/\s+/g, "").toLowerCase()}
                    <br />
                    Twitter: @{artist.name.replace(/\s+/g, "").toLowerCase()}
                  </p>
                  <div className="pt-1 text-[10px] font-black text-zinc-400 uppercase tracking-[0.2em] hover:text-white transition-colors">
                    Show more
                  </div>
                </div>

                {/* Comments Section */}
                <div className="pt-3 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-black tracking-tight">
                      {formatNumber(comments)} Comments
                    </h2>
                    <button className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.15em] text-zinc-400 hover:text-white transition-colors">
                      <Icons.List size={14} /> Sort by
                    </button>
                  </div>
                  <div className="flex gap-3">
                    <div className="w-8 h-8 rounded-full bg-indigo-600 flex items-center justify-center font-bold text-xs shrink-0 overflow-hidden border border-white/10 shadow-lg">
                      {artist.youtubeProfilePic || artist.profilePic ? (
                        <img
                          src={
                            artist.youtubeProfilePic || artist.profilePic || ""
                          }
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        artist.name[0]
                      )}
                    </div>
                    <div className="flex-1 border-b border-white/10 pb-1.5 group">
                      <input
                        type="text"
                        placeholder="Add a comment..."
                        className="w-full bg-transparent outline-none text-xs py-1 placeholder:text-zinc-500"
                      />
                      <div className="h-0.5 w-0 bg-white group-focus-within:w-full transition-all duration-300" />
                    </div>
                  </div>

                  {/* Mock Comments for Realism */}
                  <div className="space-y-4 pt-2">
                    {[
                      {
                        user: "MusicLover99",
                        text: "This is literally on repeat! The production is insane.",
                        likes: "2.4K",
                        time: "2 hours ago",
                      },
                      {
                        user: "AgoraFan",
                        text: "The visuals match the vibe perfectly. Best release this year so far.",
                        likes: "842",
                        time: "5 hours ago",
                      },
                      {
                        user: "VibeCheck",
                        text: "Can't wait for the album if this is the lead single! 🔥🔥🔥",
                        likes: "1.1K",
                        time: "12 hours ago",
                      },
                    ].map((comment, i) => (
                      <div
                        key={i}
                        className="flex gap-3 animate-in fade-in slide-in-from-bottom-2 duration-500"
                        style={{ animationDelay: `${i * 100}ms` }}
                      >
                        <div className="w-8 h-8 rounded-full bg-zinc-800 flex items-center justify-center font-bold text-xs shrink-0 border border-white/5">
                          {comment.user[0]}
                        </div>
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-black text-zinc-100">
                              @{comment.user.toLowerCase()}
                            </span>
                            <span className="text-[10px] text-zinc-500 font-medium">
                              {comment.time}
                            </span>
                          </div>
                          <p className="text-xs text-zinc-300 leading-relaxed">
                            {comment.text}
                          </p>
                          <div className="flex items-center gap-4 pt-0.5">
                            <div className="flex items-center gap-1 text-zinc-400 hover:text-white cursor-pointer transition-colors">
                              <Icons.TrendUp size={13} />
                              <span className="text-[10px] font-black">
                                {comment.likes}
                              </span>
                            </div>
                            <div className="text-zinc-400 hover:text-white cursor-pointer transition-colors">
                              <Icons.TrendDown
                                size={13}
                                className="rotate-180"
                              />
                            </div>
                            <span className="text-[10px] font-black text-zinc-400 hover:text-white cursor-pointer transition-colors">
                              Reply
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Recommendations Sidebar */}
            <div className="w-full shrink-0 space-y-4 px-4 pb-8 pt-2 border-t border-white/5">
              <div className="flex gap-2 pb-1 overflow-x-auto no-scrollbar bg-[#0f0f0f]">
                {[
                  "All",
                  "From " + artist.name,
                  "Music",
                  "Related",
                  "Recently uploaded",
                  "Watched",
                ].map((chip) => (
                  <button
                    key={chip}
                    className="px-3 py-1.5 bg-white/5 hover:bg-white/10 rounded-xl text-[11px] font-black whitespace-nowrap transition-all border border-white/10 active:scale-95"
                  >
                    {chip}
                  </button>
                ))}
              </div>
              <div className="space-y-3.5">
                {sortedVideos
                  .filter((v) => v.id !== playingVideo.id)
                  .map((video, i) => {
                    const vSong = artist.songs.find(
                      (s) => s.id === video.songId,
                    );
                    const vStats = getVideoStats(video);
                    return (
                      <div
                        key={video.id}
                        className="flex gap-3 group cursor-pointer animate-in fade-in duration-500"
                        style={{ animationDelay: `${i * 50}ms` }}
                        onClick={() => {
                          setPlayingVideo(video);
                          window.scrollTo(0, 0);
                        }}
                      >
                        <div className="relative w-36 aspect-video rounded-xl overflow-hidden bg-zinc-900 shrink-0 shadow-lg ring-1 ring-white/5">
                          {video.thumbnail ? (
                            <img
                              src={video.thumbnail}
                              className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                            />
                          ) : (
                            <img
                              src={vSong?.coverArt || ""}
                              className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                            />
                          )}
                          <div className="absolute bottom-1.5 right-1.5 bg-black/90 px-1 py-0.5 rounded text-[9px] font-black z-10 shadow-lg">
                            {vSong?.duration || "3:00"}
                          </div>
                          {video.isVevo && (
                            <div className="absolute bottom-1.5 left-1.5 z-20 pointer-events-none">
                              <VevoLogo className="h-2.5 text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]" />
                            </div>
                          )}
                          <div className="absolute inset-0 bg-white/0 group-hover:bg-white/5 transition-colors duration-300" />
                        </div>
                        <div className="flex flex-col min-w-0 py-0.5">
                          <h3 className="text-xs font-black line-clamp-2 leading-tight group-hover:text-blue-400 transition-colors text-zinc-100">
                            {video.title}
                          </h3>
                          <div className="flex items-center gap-1 mt-1 text-zinc-400">
                            <p className="text-[11px] font-bold hover:text-zinc-200 transition-colors truncate">
                              {artist.name}
                            </p>
                            <div className="text-zinc-500 shrink-0">
                              <Icons.Verified size={10} />
                            </div>
                          </div>
                          <p className="text-[10px] text-zinc-500 font-medium mt-0.5">
                            {formatNumber(vStats.views)} views •{" "}
                            {getRelativeDate(video.uploadDate)}
                          </p>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full w-full bg-black flex justify-center overflow-hidden">
      <div className="h-full w-full max-w-[430px] mx-auto bg-[#0f0f0f] text-white flex flex-col overflow-hidden border-x border-white/10 shadow-2xl animate-in fade-in duration-300 relative">
        <div className="flex items-center justify-between gap-2 px-3 py-2 bg-[#0f0f0f] border-b border-white/5 shrink-0">
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={onBack}
              className="p-1.5 hover:bg-white/10 rounded-full transition-colors"
            >
              <Icons.ArrowLeft />
            </button>
            <div className="flex items-center gap-1 font-bold text-base tracking-tighter">
              <div className="w-7 h-5 bg-red-600 rounded-md flex items-center justify-center">
                <Icons.Play size={12} />
              </div>
              <span className="text-sm">YouTube</span>
              <span className="text-[9px] font-medium text-zinc-500 self-start mt-0.5">
                PK
              </span>
            </div>
          </div>
        <div className="flex-1 min-w-0 flex items-center">
          <input
            type="text"
            placeholder="Search"
            className="w-full bg-[#121212] border border-white/10 rounded-l-full py-1.5 pl-3 pr-2 text-xs focus:border-blue-500 outline-none"
          />
          <button className="bg-white/10 border border-l-0 border-white/10 rounded-r-full px-3 py-1.5 hover:bg-white/20 transition-colors shrink-0">
            <Icons.Search size={16} />
          </button>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => setShowUploadModal(true)}
            className="p-1.5 hover:bg-white/10 rounded-full"
          >
            <Icons.Upload />
          </button>
          <div className="w-7 h-7 rounded-full bg-indigo-500 flex items-center justify-center font-bold text-xs overflow-hidden">
            {artist.youtubeProfilePic || artist.profilePic ? (
              <img
                src={artist.youtubeProfilePic || artist.profilePic || ""}
                className="w-full h-full object-cover"
              />
            ) : (
              artist.name[0]
            )}
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto custom-scroll bg-[#0f0f0f]">
        <div className="w-full px-4 pt-3">
          <div className="w-full aspect-[4/1] rounded-xl overflow-hidden relative">
            {artist.youtubeHeaderPic || artist.headerPic ? (
              <img
                src={artist.youtubeHeaderPic || artist.headerPic || ""}
                className="w-full h-full object-cover"
                alt="Banner"
              />
            ) : (
              <div className="w-full h-full bg-zinc-800" />
            )}
          </div>

          <div className="mt-3 flex flex-col items-start gap-3">
            <div className="w-20 h-20 rounded-full overflow-hidden shrink-0 border-4 border-[#0f0f0f] relative -mt-12 shadow-2xl ring-1 ring-white/10">
              {artist.youtubeProfilePic || artist.profilePic ? (
                <img
                  src={artist.youtubeProfilePic || artist.profilePic || ""}
                  className="w-full h-full object-cover"
                  alt="Profile"
                />
              ) : (
                <div className="w-full h-full bg-zinc-800 flex items-center justify-center">
                  <Icons.User size={28} />
                </div>
              )}
            </div>
            <div className="space-y-2 w-full">
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-black tracking-tight text-zinc-100 truncate">
                  {artist.name}
                </h1>
                <div className="text-blue-500 shrink-0">
                  <Icons.Verified size={18} />
                </div>
              </div>
              <div className="flex flex-wrap items-center text-xs text-zinc-400 gap-x-2 gap-y-0.5 font-medium">
                <span className="text-zinc-100 font-black">
                  @{artist.name.replace(/\s+/g, "").toLowerCase()}
                </span>
                <span className="text-zinc-600">•</span>
                <span className="text-zinc-300">
                  {formatNumber(artist.stats.youtubeSubscribers)} subscribers
                </span>
                <span className="text-zinc-600">•</span>
                <span className="text-zinc-300">
                  {(artist.youtubeVideos || []).length} videos
                </span>
                <span className="text-zinc-600">•</span>
                <span className="text-zinc-300">
                  {allShorts.length} shorts
                </span>
              </div>
              <div className="text-xs text-zinc-400 cursor-pointer hover:text-white line-clamp-2 leading-relaxed transition-colors">
                {artist.youtubeBio ||
                  `Official YouTube Channel of ${artist.name}. Subscribe for the latest music videos, performances, and behind-the-scenes.`}{" "}
                <span className="text-zinc-100 font-black">...more</span>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  onClick={() => setShowUploadModal(true)}
                  className="bg-white text-black px-3 py-2 rounded-full text-xs font-black flex items-center justify-center gap-1.5 hover:bg-zinc-200 transition-all active:scale-95 shadow-lg"
                >
                  <Icons.Upload size={14} /> Upload Video
                </button>
                <button
                  onClick={() => setShowCreateShortModal(true)}
                  className="bg-red-600 hover:bg-red-700 text-white px-3 py-2 rounded-full text-xs font-black flex items-center justify-center gap-1.5 transition-all active:scale-95 shadow-lg shadow-red-950/40"
                >
                  <YouTubeShortsLogo size={14} /> Create Short
                </button>
                <button
                  onClick={openCustomizeModal}
                  className="bg-white/5 hover:bg-white/10 px-3 py-2 rounded-full text-xs font-black transition-all border border-white/10 active:scale-95 text-center"
                >
                  Customize channel
                </button>
                <button className="bg-white/5 hover:bg-white/10 px-3 py-2 rounded-full text-xs font-black transition-all border border-white/10 active:scale-95 text-center">
                  Manage videos
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="px-4 mt-4 border-b border-white/10">
          <div className="flex gap-5 overflow-x-auto no-scrollbar">
            {[
              "Home",
              "Videos",
              "Shorts",
              "Live",
              "Releases",
              "Playlists",
              "Community",
            ].map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveSubTab(tab as any)}
                className={`pb-2.5 text-xs font-bold tracking-wide transition-all relative whitespace-nowrap ${
                  activeSubTab === tab
                    ? "text-white"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                {tab}
                {activeSubTab === tab && (
                  <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-white rounded-t-full" />
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="px-4 py-4 space-y-5">
          {activeSubTab === "Shorts" ? (
            /* DEDICATED YOUTUBE SHORTS FEED */
            <div className="space-y-4">
              {/* Viral Audio Trends Bar */}
              <div className="bg-gradient-to-r from-red-950/40 via-zinc-900 to-zinc-900/80 border border-red-500/20 rounded-2xl p-3.5 flex flex-col items-start gap-3 shadow-xl">
                <div className="flex items-start gap-2.5">
                  <div className="w-9 h-9 rounded-full bg-red-600/20 border border-red-500/30 flex items-center justify-center shrink-0">
                    <YouTubeShortsLogo size={18} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm font-black text-white">
                        YouTube Shorts
                      </h2>
                      <span className="bg-red-500/20 text-red-400 text-[9px] font-black px-2 py-0.5 rounded-full border border-red-500/30 uppercase tracking-wider">
                        Trending Audio
                      </span>
                    </div>
                    {(() => {
                      const topSong = artist.songs && artist.songs.length > 0 ? artist.songs[0] : null;
                      const soundUsage = topSong ? getSoundUsageCount(topSong.id) : 1200000;
                      return (
                        <p className="text-[11px] text-zinc-300 mt-0.5 leading-snug">
                          {topSong ? (
                            <>
                              🔥 Top sound: <span className="text-white font-bold cursor-pointer hover:underline" onClick={() => setSelectedSoundModal({ soundTitle: topSong.title, soundArtist: artist.name, count: soundUsage, songId: topSong.id })}>'{topSong.title}'</span> has <span className="text-red-400 font-black">{formatNumber(soundUsage)} Shorts made with this sound</span>.
                            </>
                          ) : (
                            <>
                              🔥 Post vertical shorts to trending sounds to trigger algorithmic viral spikes and grow channel subscribers!
                            </>
                          )}
                        </p>
                      );
                    })()}
                  </div>
                </div>

                <div className="w-full">
                  <button
                    onClick={() => setShowCreateShortModal(true)}
                    className="w-full bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-full text-xs font-black flex items-center justify-center gap-2 transition-all active:scale-95 shadow-lg shadow-red-950/40"
                  >
                    <YouTubeShortsLogo size={14} /> Create Short
                  </button>
                </div>
              </div>

              {/* Filter Chips */}
              <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                {[
                  "All",
                  "Dance Challenge",
                  "Chorus Lip-Sync",
                  "Studio Teaser",
                  "Tour Bloopers",
                  "Acoustic Jam",
                  "Meme / Trend",
                  "Viral Spikes 🔥",
                ].map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setActiveShortFilter(cat)}
                    className={`px-3 py-1.5 rounded-full text-[11px] font-bold transition-all whitespace-nowrap ${
                      activeShortFilter === cat
                        ? "bg-white text-black shadow-md"
                        : "bg-white/5 text-zinc-300 hover:bg-white/10 border border-white/10"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {/* 9:16 Shorts Grid */}
              {filteredShorts.length > 0 ? (
                <div className="grid grid-cols-2 gap-2.5">
                  {filteredShorts.map((short, i) => (
                    <div
                      key={short.id}
                      onClick={() => handleOpenShort(short)}
                      className="group relative aspect-[9/16] rounded-2xl overflow-hidden cursor-pointer bg-zinc-900 border border-white/10 hover:border-red-500/50 shadow-xl transition-all duration-300 hover:scale-[1.03] hover:shadow-2xl hover:shadow-red-950/40 flex flex-col justify-between p-3 select-none"
                    >
                      {/* Background Visual */}
                      {short.thumbnail ? (
                        <img
                          src={short.thumbnail}
                          alt={short.title}
                          className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                      ) : (
                        <div
                          className={`absolute inset-0 bg-gradient-to-b ${
                            short.backdropGradient || "from-indigo-900 via-neutral-900 to-black"
                          }`}
                        >
                          <div className="absolute inset-0 opacity-20 flex items-center justify-center">
                            <Icons.Music size={64} className="text-white animate-pulse" />
                          </div>
                        </div>
                      )}

                      {/* Vignette gradients */}
                      <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/80 via-black/30 to-transparent pointer-events-none" />
                      <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-black via-black/80 to-transparent pointer-events-none" />

                      {/* Top Badges */}
                      <div className="relative z-10 flex items-start justify-between gap-1">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-black/60 backdrop-blur-md text-zinc-200 border border-white/10 truncate max-w-[110px]">
                          {short.category}
                        </span>
                        {short.isViralSpike && (
                          <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full bg-gradient-to-r from-red-600 to-amber-500 text-white shadow-md animate-pulse shrink-0">
                            🔥 VIRAL
                          </span>
                        )}
                      </div>

                      {/* Center Play Icon Hover */}
                      <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none z-10">
                        <div className="w-12 h-12 rounded-full bg-black/60 backdrop-blur-md border border-white/20 flex items-center justify-center text-white transform group-hover:scale-110 transition-transform">
                          <Icons.Play size={20} fill="white" className="ml-0.5" />
                        </div>
                      </div>

                      {/* Bottom Info Overlay */}
                      <div className="relative z-10 flex flex-col gap-1">
                        <div className="flex items-center gap-1.5 text-xs font-black text-white drop-shadow-md">
                          <Icons.Play size={12} fill="white" />
                          <span>{formatNumber(short.views)}</span>
                        </div>

                        <p className="text-xs font-bold line-clamp-2 text-zinc-100 group-hover:text-red-400 transition-colors leading-tight drop-shadow-md">
                          {short.title}
                        </p>

                        <div className="flex items-center gap-1 text-[10px] text-zinc-300 truncate mt-0.5">
                          <Icons.Music size={10} className="text-red-400 shrink-0" />
                          <span className="truncate">
                            {short.soundTitle} • {formatNumber(short.soundShortsCount)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-24 text-center space-y-4 border-2 border-dashed border-white/10 rounded-[2rem]">
                  <div className="w-16 h-16 bg-red-600/10 rounded-full flex items-center justify-center mx-auto text-red-400">
                    <YouTubeShortsLogo size={32} />
                  </div>
                  <p className="text-zinc-400 text-sm font-bold">
                    No Shorts found in category "{activeShortFilter}".
                  </p>
                  <button
                    onClick={() => setShowCreateShortModal(true)}
                    className="bg-white text-black px-5 py-2 rounded-full text-xs font-black hover:bg-zinc-200 transition-colors"
                  >
                    Create a Short
                  </button>
                </div>
              )}
            </div>
          ) : activeSubTab === "Home" ? (
            /* YOUTUBE CHANNEL HOME WITH SHORTS SHELF */
            <div className="space-y-6">
              {/* Featured / Hero Video */}
              {sortedVideos.length > 0 && (
                <div
                  onClick={() => setPlayingVideo(sortedVideos[0])}
                  className="relative rounded-2xl overflow-hidden bg-zinc-900 border border-white/10 cursor-pointer group shadow-2xl p-3.5 flex flex-col items-start gap-3"
                >
                  <div className="relative w-full aspect-video rounded-xl overflow-hidden bg-black shrink-0">
                    {sortedVideos[0].thumbnail ? (
                      <img
                        src={sortedVideos[0].thumbnail}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-zinc-800">
                        <Icons.Play size={36} className="text-white/40" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-black/20 group-hover:bg-transparent transition-colors" />
                    <div className="absolute bottom-2 right-2 bg-black/90 px-2 py-0.5 rounded text-[10px] font-bold text-white">
                      Featured
                    </div>
                  </div>
                  <div className="w-full space-y-1.5">
                    <span className="text-red-500 font-black text-[10px] uppercase tracking-widest">
                      Latest Release
                    </span>
                    <h2 className="text-lg font-black text-white group-hover:text-red-400 transition-colors leading-tight">
                      {sortedVideos[0].title}
                    </h2>
                    <p className="text-xs text-zinc-400 font-medium">
                      {formatNumber(getVideoStats(sortedVideos[0]).views)} views •{" "}
                      {getRelativeDate(sortedVideos[0].uploadDate)}
                    </p>
                    <button className="bg-white text-black px-4 py-2 rounded-full font-bold text-xs hover:bg-zinc-200 transition-colors flex items-center gap-1.5 mt-1">
                      <Icons.Play size={12} fill="black" /> Watch Video
                    </button>
                  </div>
                </div>
              )}

              {/* Shorts Shelf */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <YouTubeShortsLogo size={18} />
                    <h2 className="text-base font-black text-white">Shorts</h2>
                  </div>
                  <button
                    onClick={() => setActiveSubTab("Shorts")}
                    className="text-xs font-bold text-red-400 hover:text-red-300 transition-colors"
                  >
                    View all ({allShorts.length}) →
                  </button>
                </div>

                <div className="flex gap-3 overflow-x-auto no-scrollbar pb-2">
                  {allShorts.slice(0, 8).map((short) => (
                    <div
                      key={short.id}
                      onClick={() => handleOpenShort(short)}
                      className="group relative w-[135px] aspect-[9/16] rounded-2xl overflow-hidden shrink-0 cursor-pointer bg-zinc-900 border border-white/10 hover:border-red-500/50 shadow-lg hover:scale-105 transition-all p-2.5 flex flex-col justify-between select-none"
                    >
                      {short.thumbnail ? (
                        <img
                          src={short.thumbnail}
                          className="absolute inset-0 w-full h-full object-cover"
                        />
                      ) : (
                        <div
                          className={`absolute inset-0 bg-gradient-to-b ${
                            short.backdropGradient || "from-purple-900 to-black"
                          }`}
                        />
                      )}
                      <div className="absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-black/80 to-transparent pointer-events-none" />
                      <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black via-black/80 to-transparent pointer-events-none" />

                      <div className="relative z-10 flex justify-between items-center">
                        <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-black/60 text-zinc-300 backdrop-blur-sm">
                          {short.category}
                        </span>
                        {short.isViralSpike && (
                          <span className="text-[9px] font-black text-amber-400">🔥</span>
                        )}
                      </div>

                      <div className="relative z-10 space-y-1">
                        <div className="flex items-center gap-1 text-[11px] font-black text-white">
                          <Icons.Play size={10} fill="white" />
                          <span>{formatNumber(short.views)}</span>
                        </div>
                        <p className="text-xs font-bold line-clamp-2 text-zinc-100 group-hover:text-red-400 transition-colors leading-tight">
                          {short.title}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Recent Videos Section */}
              <div className="space-y-3">
                <h2 className="text-base font-black text-white">Videos</h2>
                <div className="grid grid-cols-1 gap-4">
                  {sortedVideos.slice(0, 8).map((video) => {
                    const song = artist.songs.find((s) => s.id === video.songId);
                    const { views } = getVideoStats(video);
                    return (
                      <div
                        key={video.id}
                        onClick={() => setPlayingVideo(video)}
                        className="flex flex-col gap-2.5 group cursor-pointer"
                      >
                        <div className="relative aspect-video rounded-xl overflow-hidden bg-zinc-900">
                          {video.thumbnail ? (
                            <img
                              src={video.thumbnail}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                            />
                          ) : (
                            <img
                              src={song?.coverArt || ""}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                            />
                          )}
                          <div className="absolute bottom-2 right-2 bg-black/90 px-1.5 py-0.5 rounded text-[10px] font-bold">
                            {song?.duration || "3:00"}
                          </div>
                        </div>
                        <div>
                          <h3 className="text-sm font-bold text-white group-hover:text-blue-400 line-clamp-2">
                            {video.title}
                          </h3>
                          <p className="text-xs text-zinc-400 mt-1">
                            {formatNumber(views)} views • {getRelativeDate(video.uploadDate)}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            /* VIDEOS & OTHER TABS */
            <div className="space-y-4">
              <div className="flex gap-2">
                {["Latest", "Popular", "Oldest"].map((f) => (
                  <button
                    key={f}
                    onClick={() => setFilter(f as any)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                      filter === f
                        ? "bg-white text-black"
                        : "bg-white/10 text-white hover:bg-white/20"
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-5">
                {sortedVideos.length > 0 ? (
                  sortedVideos.map((video, i) => {
                    const song = artist.songs.find((s) => s.id === video.songId);
                    const { views } = getVideoStats(video);
                    return (
                      <div
                        key={video.id}
                        className="flex flex-col gap-2.5 group cursor-pointer animate-in fade-in slide-in-from-bottom-4 duration-500"
                        style={{ animationDelay: `${i * 50}ms` }}
                        onClick={() => setPlayingVideo(video)}
                      >
                        <div className="relative aspect-video rounded-2xl overflow-hidden bg-zinc-900 shadow-xl ring-1 ring-white/5">
                          {video.thumbnail ? (
                            <img
                              src={video.thumbnail}
                              className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                            />
                          ) : song?.coverArt ? (
                            <img
                              src={song.coverArt}
                              className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center opacity-20">
                              <Icons.Play size={32} />
                            </div>
                          )}

                          <div className="absolute bottom-2 right-2 bg-black/90 px-1.5 py-0.5 rounded text-[11px] font-black z-10 shadow-lg">
                            {song?.duration || "3:00"}
                          </div>

                          {video.isVevo && (
                            <div className="absolute bottom-2 left-2 z-20 pointer-events-none">
                              <VevoLogo className="h-4 text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]" />
                            </div>
                          )}
                          <div className="absolute inset-0 bg-white/0 group-hover:bg-white/5 transition-colors duration-300" />
                        </div>
                        <div className="flex gap-3 items-start px-1">
                          <div className="flex flex-col min-w-0 flex-1">
                            <h3 className="text-sm font-black line-clamp-2 leading-tight text-zinc-100 group-hover:text-blue-400 transition-colors">
                              {video.title}
                            </h3>
                            <div className="text-xs text-zinc-500 mt-1 flex flex-col font-medium">
                              <div className="flex gap-1.5 items-center">
                                <span className="text-zinc-400">
                                  {formatNumber(views)} views
                                </span>
                                <span className="text-[10px] text-zinc-700">•</span>
                                <span>{getRelativeDate(video.uploadDate)}</span>
                              </div>
                            </div>
                          </div>
                          <button className="p-1 text-zinc-500 hover:text-white transition-all">
                            <Icons.More size={18} />
                          </button>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="py-16 text-center space-y-3 border-2 border-dashed border-white/5 rounded-2xl">
                    <div className="w-12 h-12 bg-white/5 rounded-full flex items-center justify-center mx-auto text-zinc-700">
                      <Icons.Play size={24} />
                    </div>
                    <p className="text-zinc-500 text-xs font-black uppercase tracking-widest">
                      This channel doesn't have any videos.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {showUploadModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-3">
          <div className="glass-card w-full max-w-[390px] max-h-[90vh] overflow-y-auto rounded-3xl p-5 space-y-5 border-white/10 animate-in zoom-in-95 custom-scroll">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-black uppercase tracking-widest">
                New Upload
              </h2>
              <button
                onClick={() => setShowUploadModal(false)}
                className="text-zinc-500 hover:text-white"
              >
                <Icons.Exit />
              </button>
            </div>

            <div className="space-y-4">
              {/* Video Type Selection */}
              <div className="space-y-2">
                <label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">
                  Video Type
                </label>
                <div className="grid grid-cols-1 gap-2">
                  {[
                    { type: "Official Music Video" as VideoType, label: "Official Music Video", desc: "High-impact visual release" },
                    { type: "Choreography Version" as VideoType, label: "(Choreography Ver.)", desc: "MV dance choreography version" },
                    { type: "Performance Video" as VideoType, label: "Performance Video", desc: "Visual single performance stage" },
                    { type: "Official Lyric Video" as VideoType, label: "Official Lyric Video", desc: "Animated lyrics track" },
                    { type: "Official Audio" as VideoType, label: "Official Audio", desc: "Standard audio stream" },
                    { type: "Official Visualizer" as VideoType, label: "Official Visualizer", desc: "Looping aesthetic visuals" },
                    { type: "MV Teaser" as VideoType, label: "MV Teaser", desc: "Pre-release hype (Max 3)" },
                    { type: "Behind The Scenes" as VideoType, label: "Behind The Scenes", desc: "MV making-of (Max 2 Pts)" },
                  ].map(({ type: t, label: l, desc }) => {
                    let badge = "";
                    let isDisabled = false;

                    if (selectedSongId) {
                      if (t === "Official Music Video") {
                        const isAlreadyMV = (artist.youtubeVideos || []).some(
                          (v) => v.songId === selectedSongId && v.type === "Official Music Video"
                        );
                        if (isAlreadyMV) {
                          badge = "Already Uploaded";
                          isDisabled = true;
                        }
                      } else if (t === "Choreography Version") {
                        const hasMV = (artist.youtubeVideos || []).some(
                          (v) => v.songId === selectedSongId && v.type === "Official Music Video"
                        );
                        const isAlreadyChoreo = (artist.youtubeVideos || []).some(
                          (v) => v.songId === selectedSongId && v.type === "Choreography Version"
                        );
                        if (isAlreadyChoreo) {
                          badge = "Already Uploaded";
                          isDisabled = true;
                        } else if (!hasMV) {
                          badge = "Needs MV";
                          isDisabled = true;
                        }
                      } else if (t === "Performance Video") {
                        const isAlreadyPerf = (artist.youtubeVideos || []).some(
                          (v) => v.songId === selectedSongId && v.type === "Performance Video"
                        );
                        if (isAlreadyPerf) {
                          badge = "Already Uploaded";
                          isDisabled = true;
                        }
                      } else if (t === "MV Teaser") {
                        const count = (artist.youtubeVideos || []).filter(
                          (v) => v.songId === selectedSongId && v.type === "MV Teaser"
                        ).length;
                        if (count >= 3) {
                          badge = "3/3 Uploaded";
                          isDisabled = true;
                        } else {
                          badge = `Teaser ${count + 1}`;
                        }
                      } else if (t === "Behind The Scenes") {
                        const hasMV = (artist.youtubeVideos || []).some(
                          (v) => v.songId === selectedSongId && v.type === "Official Music Video"
                        );
                        if (!hasMV) {
                          badge = "Needs MV";
                          isDisabled = true;
                        } else {
                          const count = (artist.youtubeVideos || []).filter(
                            (v) => v.songId === selectedSongId && v.type === "Behind The Scenes"
                          ).length;
                          if (count >= 2) {
                            badge = "2/2 Uploaded";
                            isDisabled = true;
                          } else {
                            badge = `Pt. ${count + 1}`;
                          }
                        }
                      }
                    }

                    return (
                      <button
                        key={t}
                        onClick={() => !isDisabled && setSelectedVideoType(t)}
                        disabled={isDisabled}
                        className={`p-3 rounded-xl border text-xs font-bold text-left transition-all ${
                          selectedVideoType === t
                            ? "border-red-500 bg-red-500/10 text-red-400"
                            : isDisabled
                              ? "border-white/5 bg-zinc-800/40 text-zinc-600 cursor-not-allowed"
                              : "border-white/5 hover:border-white/20"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="truncate">{l}</span>
                          {badge && (
                            <span
                              className={`text-[8px] font-black uppercase px-1.5 py-0.5 rounded shrink-0 ${
                                isDisabled
                                  ? "bg-zinc-700 text-zinc-400"
                                  : "bg-red-500/20 text-red-300"
                              }`}
                            >
                              {badge}
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-zinc-500 font-normal mt-0.5">{desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Song Selection */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">
                    {selectedVideoType === "MV Teaser"
                      ? "Select Track (Pre-Release / Unreleased)"
                      : selectedVideoType === "Behind The Scenes" || selectedVideoType === "Choreography Version"
                        ? "Select Song with Official MV"
                        : selectedVideoType === "Performance Video"
                          ? "Select Single / Released Track"
                          : "Select Released Song"}
                  </label>
                  {selectedVideoType === "MV Teaser" && (
                    <span className="text-[9px] font-bold text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded-full">
                      Max 3 Teasers
                    </span>
                  )}
                  {selectedVideoType === "Behind The Scenes" && (
                    <span className="text-[9px] font-bold text-blue-400 bg-blue-400/10 px-2 py-0.5 rounded-full">
                      Max 2 Parts
                    </span>
                  )}
                  {selectedVideoType === "Choreography Version" && (
                    <span className="text-[9px] font-bold text-pink-400 bg-pink-400/10 px-2 py-0.5 rounded-full">
                      MV Dance Ver.
                    </span>
                  )}
                  {selectedVideoType === "Performance Video" && (
                    <span className="text-[9px] font-bold text-purple-400 bg-purple-400/10 px-2 py-0.5 rounded-full">
                      Single Stage
                    </span>
                  )}
                </div>

                <select
                  value={selectedSongId}
                  onChange={(e) => setSelectedSongId(e.target.value)}
                  className="w-full h-12 px-4 rounded-xl glass-input font-bold appearance-none cursor-pointer"
                >
                  <option value="" disabled className="text-black bg-white">
                    Choose a track...
                  </option>
                  {selectedVideoType === "MV Teaser" ? (
                    <>
                      {(artist.songs || []).filter((s) => s.status !== "Released").length > 0 ? (
                        (artist.songs || [])
                          .filter((s) => s.status !== "Released")
                          .map((s) => {
                            const teasersCount = (artist.youtubeVideos || []).filter(
                              (v) => v.songId === s.id && v.type === "MV Teaser"
                            ).length;
                            return (
                              <option key={s.id} value={s.id} className="text-black bg-white">
                                {s.title} ({s.status}) {teasersCount > 0 ? `[${teasersCount}/3 Teasers Posted]` : ""}
                              </option>
                            );
                          })
                      ) : (
                        (artist.songs || []).map((s) => (
                          <option key={s.id} value={s.id} className="text-black bg-white">
                            {s.title} ({s.status})
                          </option>
                        ))
                      )}
                    </>
                  ) : selectedVideoType === "Behind The Scenes" || selectedVideoType === "Choreography Version" ? (
                    <>
                      {(artist.songs || []).filter((s) =>
                        (artist.youtubeVideos || []).some((v) => v.songId === s.id && v.type === "Official Music Video")
                      ).length > 0 ? (
                        (artist.songs || [])
                          .filter((s) =>
                            (artist.youtubeVideos || []).some((v) => v.songId === s.id && v.type === "Official Music Video")
                          )
                          .map((s) => {
                            const count = selectedVideoType === "Behind The Scenes"
                              ? (artist.youtubeVideos || []).filter((v) => v.songId === s.id && v.type === "Behind The Scenes").length
                              : (artist.youtubeVideos || []).filter((v) => v.songId === s.id && v.type === "Choreography Version").length;
                            const tag = selectedVideoType === "Behind The Scenes"
                              ? (count > 0 ? `[${count}/2 Parts Posted]` : "")
                              : (count > 0 ? `[Choreo Uploaded]` : "");
                            return (
                              <option key={s.id} value={s.id} className="text-black bg-white">
                                {s.title} {tag}
                              </option>
                            );
                          })
                      ) : (
                        <option value="" disabled className="text-zinc-500 bg-white">
                          No songs with Official Music Videos found yet
                        </option>
                      )}
                    </>
                  ) : selectedVideoType === "Performance Video" ? (
                    <>
                      {(artist.songs || []).filter((s) => s.status === "Released").length > 0 ? (
                        (artist.songs || [])
                          .filter((s) => s.status === "Released")
                          .map((s) => {
                            const perfUploaded = (artist.youtubeVideos || []).some(
                              (v) => v.songId === s.id && v.type === "Performance Video"
                            );
                            const isSingle = s.releaseType === "Single" || (s as any).isSingle;
                            return (
                              <option key={s.id} value={s.id} className="text-black bg-white">
                                {s.title} {isSingle ? "[Single]" : ""} {perfUploaded ? "[Perf Video Uploaded]" : ""}
                              </option>
                            );
                          })
                      ) : (
                        <option value="" disabled className="text-zinc-500 bg-white">
                          No released songs found
                        </option>
                      )}
                    </>
                  ) : (
                    (artist.songs || [])
                      .filter((s) => s.status === "Released")
                      .map((s) => (
                        <option key={s.id} value={s.id} className="text-black bg-white">
                          {s.title}
                        </option>
                      ))
                  )}
                </select>
              </div>

              {/* Video Title Preview */}
              {selectedSongId && (
                <div className="p-3 bg-white/5 rounded-xl border border-white/10 space-y-1">
                  <p className="text-[10px] font-black uppercase tracking-widest text-zinc-500">
                    Video Title Preview
                  </p>
                  <p className="text-xs font-bold text-zinc-200">
                    {selectedVideoType === "MV Teaser"
                      ? `${artist.name} "${(artist.songs || []).find((s) => s.id === selectedSongId)?.title || ""}" Official MV Teaser ${(artist.youtubeVideos || []).filter((v) => v.songId === selectedSongId && v.type === "MV Teaser").length + 1}`
                      : selectedVideoType === "Behind The Scenes"
                        ? `“${(artist.songs || []).find((s) => s.id === selectedSongId)?.title || ""}” Behind The Scenes Pt.${(artist.youtubeVideos || []).filter((v) => v.songId === selectedSongId && v.type === "Behind The Scenes").length + 1} | ${artist.name}`
                        : selectedVideoType === "Choreography Version"
                          ? `“${(artist.songs || []).find((s) => s.id === selectedSongId)?.title || ""}” MV (Choreography Ver.) | ${artist.name}`
                          : selectedVideoType === "Performance Video"
                            ? `“${(artist.songs || []).find((s) => s.id === selectedSongId)?.title || ""}” Performance Video | ${artist.name}`
                            : `${artist.name} - ${(artist.songs || []).find((s) => s.id === selectedSongId)?.title || ""} (${selectedVideoType})`}
                  </p>
                </div>
              )}

              {selectedVideoType === "Official Music Video" && (
                <div className="space-y-2 animate-in slide-in-from-top-2 duration-300">
                  <label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">
                    Production Director
                  </label>
                  <div className="grid grid-cols-1 gap-2">
                    {[
                      {
                        type: "A-List",
                        cost: "$500,000",
                        perk: "Guaranteed VMA Nom + High Views",
                      },
                      {
                        type: "Indie",
                        cost: "$50,000",
                        perk: "Cult Classic (Long-term growth)",
                      },
                      {
                        type: "Standard",
                        cost: "$10,000",
                        perk: "Basic Production",
                      },
                    ].map((d) => (
                      <button
                        key={d.type}
                        onClick={() => setSelectedDirectorType(d.type as any)}
                        className={`p-3 rounded-xl border text-xs font-bold text-left transition-all ${
                          selectedDirectorType === d.type
                            ? "border-purple-500 bg-purple-500/10 text-purple-400"
                            : "border-white/5 hover:border-white/20"
                        }`}
                      >
                        <div className="flex justify-between items-center">
                          <span>{d.type} Director</span>
                          <span className="text-zinc-400">{d.cost}</span>
                        </div>
                        <p className="text-[10px] text-zinc-500 mt-1 font-medium">
                          {d.perk}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div
                className="flex items-center justify-between p-4 bg-white/5 rounded-xl border border-white/10 group cursor-pointer hover:border-white/20 transition-all"
                onClick={() => setIsVevoBranded(!isVevoBranded)}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400">
                      VEVO Branding
                    </p>
                    <VevoLogo className="h-2.5 text-zinc-300" />
                  </div>
                  <p className="text-xs font-bold text-zinc-200">
                    Apply official VEVO watermark to video thumbnail & player
                  </p>
                </div>
                <div
                  className={`w-12 h-6 rounded-full transition-all relative ${isVevoBranded ? "bg-red-600" : "bg-zinc-700"}`}
                >
                  <div
                    className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${isVevoBranded ? "left-7" : "left-1"}`}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">
                  Video Thumbnail
                </label>
                <div
                  onClick={() => thumbnailInputRef.current?.click()}
                  className="w-full aspect-video bg-zinc-900 border-2 border-dashed border-white/10 rounded-xl flex flex-col items-center justify-center text-zinc-500 hover:text-white hover:border-red-500 cursor-pointer overflow-hidden transition-all relative"
                >
                  {thumbnail ? (
                    <>
                      <img
                        src={thumbnail}
                        className="w-full h-full object-cover"
                      />
                      {isVevoBranded && (
                        <div className="absolute bottom-2 left-2 z-20 pointer-events-none">
                          <VevoLogo className="h-4 text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]" />
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      <Icons.Camera />
                      <span className="mt-2 text-[10px] font-bold uppercase">
                        Upload Thumbnail
                      </span>
                      {isVevoBranded && (
                        <div className="absolute bottom-2 left-2 z-20 pointer-events-none opacity-80">
                          <VevoLogo className="h-3 text-white" />
                        </div>
                      )}
                    </>
                  )}
                </div>
                <input
                  type="file"
                  ref={thumbnailInputRef}
                  className="hidden"
                  accept="image/*"
                  onChange={handleThumbnailUpload}
                />
              </div>

              {/* Cost Summary Banner */}
              {(() => {
                const totCost = selectedVideoType === "Official Music Video"
                  ? (selectedDirectorType === "A-List" ? 500000 : selectedDirectorType === "Indie" ? 50000 : 10000)
                  : 0;
                const hasFunds = artist.stats.money >= totCost;

                return (
                  <div className={`p-4 rounded-xl border flex items-center justify-between ${
                    hasFunds ? 'bg-white/5 border-white/10' : 'bg-red-500/10 border-red-500/30'
                  }`}>
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400 block">
                        Total Production Cost
                      </span>
                      <span className="text-xs text-zinc-400">
                        {totCost > 0 ? `${selectedDirectorType} Director ($${totCost.toLocaleString()})` : 'Free Upload'}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className={`text-base font-black ${hasFunds ? 'text-green-400' : 'text-red-400'}`}>
                        ${totCost.toLocaleString()}
                      </span>
                      <span className="text-[10px] text-zinc-500 block">
                        Balance: ${artist.stats.money.toLocaleString()}
                      </span>
                    </div>
                  </div>
                );
              })()}

              <button
                onClick={handleUpload}
                disabled={!selectedSongId}
                className="w-full py-4 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white rounded-xl font-black uppercase tracking-[0.2em] transition-all"
              >
                Post Video
              </button>
            </div>
          </div>
        </div>
      )}

      {showCustomizeModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-3">
          <div className="glass-card w-full max-w-[390px] max-h-[90vh] overflow-y-auto rounded-3xl p-5 space-y-5 border-white/10 animate-in zoom-in-95 custom-scroll">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-black uppercase tracking-widest">
                Customize Channel
              </h2>
              <button
                onClick={() => setShowCustomizeModal(false)}
                className="text-zinc-500 hover:text-white"
              >
                <Icons.Exit />
              </button>
            </div>

            <div className="space-y-6">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">
                  Channel Banner
                </label>
                <div
                  onClick={() => ytHeaderInputRef.current?.click()}
                  className="w-full aspect-[4/1] bg-zinc-900 border-2 border-dashed border-white/10 rounded-xl flex flex-col items-center justify-center text-zinc-500 hover:text-white hover:border-blue-500 cursor-pointer overflow-hidden transition-all relative"
                >
                  {editHeaderPic || artist.headerPic ? (
                    <img
                      src={editHeaderPic || artist.headerPic || ""}
                      className="w-full h-full object-cover opacity-50"
                    />
                  ) : null}
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <Icons.Camera />
                    <span className="mt-2 text-[10px] font-bold uppercase">
                      Change Banner
                    </span>
                  </div>
                </div>
                <input
                  type="file"
                  ref={ytHeaderInputRef}
                  className="hidden"
                  accept="image/*"
                  onChange={(e) => handleYtImageUpload(e, "header")}
                />
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">
                  Profile Picture
                </label>
                <div className="flex items-center gap-4">
                  <div
                    onClick={() => ytProfileInputRef.current?.click()}
                    className="w-20 h-20 rounded-full bg-zinc-900 border-2 border-dashed border-white/10 flex flex-col items-center justify-center text-zinc-500 hover:text-white hover:border-blue-500 cursor-pointer overflow-hidden transition-all relative shrink-0"
                  >
                    {editProfilePic || artist.profilePic ? (
                      <img
                        src={editProfilePic || artist.profilePic || ""}
                        className="w-full h-full object-cover opacity-50"
                      />
                    ) : null}
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <Icons.Camera size={16} />
                    </div>
                  </div>
                  <div className="text-xs text-zinc-400">
                    Click to upload a custom profile picture just for YouTube.
                  </div>
                  <input
                    type="file"
                    ref={ytProfileInputRef}
                    className="hidden"
                    accept="image/*"
                    onChange={(e) => handleYtImageUpload(e, "profile")}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">
                  Channel Description (Bio)
                </label>
                <textarea
                  value={editBio}
                  onChange={(e) => setEditBio(e.target.value)}
                  className="w-full h-32 p-4 rounded-xl glass-input font-medium text-sm resize-none text-white"
                  placeholder="Tell viewers about your channel..."
                />
              </div>

              <button
                onClick={handleSaveCustomization}
                className="w-full py-4 bg-white hover:bg-zinc-200 text-black rounded-xl font-black uppercase tracking-[0.2em] transition-all"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* REALISTIC YOUTUBE SHORTS FULLSCREEN PLAYER MODAL        */}
      {/* ======================================================== */}
      {playingShort && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center bg-black/95 backdrop-blur-md p-2 select-none">
          {/* Ambient backlight glow */}
          <div
            className={`absolute w-[380px] h-[640px] rounded-full blur-[120px] opacity-25 pointer-events-none bg-gradient-to-b ${
              playingShort.backdropGradient || "from-red-600 via-purple-600 to-blue-600"
            }`}
          />

          {/* Main 9:16 Vertical Phone Container */}
          <div className="relative w-full max-w-[390px] aspect-[9/16] max-h-[94vh] rounded-[28px] overflow-hidden bg-black border border-white/15 shadow-[0_0_100px_rgba(0,0,0,0.9)] flex flex-col justify-between">
            {/* Visual Content (Thumbnail or Graphic) */}
            {playingShort.thumbnail ? (
              <img
                src={playingShort.thumbnail}
                alt={playingShort.title}
                className="absolute inset-0 w-full h-full object-cover"
              />
            ) : (
              <div
                className={`absolute inset-0 bg-gradient-to-b ${
                  playingShort.backdropGradient || "from-purple-900 via-neutral-900 to-black"
                } flex flex-col items-center justify-center`}
              >
                {/* Visualizer animation waves */}
                <div className="flex items-center gap-1.5 opacity-60">
                  <span className="w-1.5 h-12 bg-white rounded-full animate-bounce [animation-delay:-0.3s]" />
                  <span className="w-1.5 h-20 bg-white rounded-full animate-bounce [animation-delay:-0.15s]" />
                  <span className="w-1.5 h-14 bg-white rounded-full animate-bounce [animation-delay:-0.45s]" />
                  <span className="w-1.5 h-24 bg-white rounded-full animate-bounce [animation-delay:-0.2s]" />
                  <span className="w-1.5 h-16 bg-white rounded-full animate-bounce [animation-delay:-0.35s]" />
                </div>
                <p className="text-white/60 text-xs font-black uppercase tracking-widest mt-6">
                  {playingShort.category}
                </p>
              </div>
            )}

            {/* Vignette Gradients */}
            <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/85 via-black/40 to-transparent pointer-events-none z-10" />
            <div className="absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-black via-black/80 to-transparent pointer-events-none z-10" />

            {/* Top Navigation Bar */}
            <div className="relative z-20 flex items-center justify-between p-4">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setPlayingShort(null);
                    setShowShortComments(false);
                  }}
                  className="p-2 rounded-full bg-black/40 text-white backdrop-blur-md"
                >
                  <Icons.ArrowLeft size={18} />
                </button>
                <div className="flex items-center gap-1.5 bg-black/40 backdrop-blur-md px-3 py-1 rounded-full border border-white/10">
                  <YouTubeShortsLogo size={18} />
                  <span className="text-xs font-black text-white tracking-wide">
                    Shorts
                  </span>
                </div>
              </div>

              {/* Sound Ticker Pill at Top */}
              <button
                onClick={() =>
                  setSelectedSoundModal({
                    soundTitle: playingShort.soundTitle,
                    soundArtist: playingShort.soundArtist,
                    count: playingShort.soundShortsCount,
                    songId: playingShort.songId,
                  })
                }
                className="flex items-center gap-2 bg-black/50 hover:bg-black/80 backdrop-blur-md border border-white/15 rounded-full py-1.5 px-3 text-xs text-white max-w-[190px] shadow-lg transition-all active:scale-95"
              >
                <Icons.Music size={13} className="text-red-400 shrink-0" />
                <span className="truncate font-medium text-[11px]">
                  {playingShort.soundTitle} • {formatNumber(playingShort.soundShortsCount)}
                </span>
              </button>
            </div>

            {/* Right Action Rail (Authentic YouTube Shorts Buttons) */}
            <div className="absolute right-2.5 sm:right-3.5 bottom-16 sm:bottom-20 z-20 flex flex-col items-center gap-4 select-none">
              {/* Like Button */}
              <button
                onClick={() => handleToggleLike(playingShort.id)}
                className="flex flex-col items-center gap-1 group"
              >
                <div
                  className={`w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center backdrop-blur-md border transition-all active:scale-90 shadow-lg ${
                    likedShorts[playingShort.id]
                      ? "bg-red-600 text-white border-red-500 shadow-red-950/60"
                      : "bg-black/50 hover:bg-black/70 text-white border-white/15"
                  }`}
                >
                  <ThumbsUpIcon
                    className="w-5 h-5 sm:w-6 sm:h-6"
                    filled={likedShorts[playingShort.id]}
                  />
                </div>
                <span className="text-[11px] font-bold text-white drop-shadow-md">
                  {formatNumber(
                    playingShort.likes + (likedShorts[playingShort.id] ? 1 : 0),
                  )}
                </span>
              </button>

              {/* Dislike Button */}
              <button
                onClick={() => handleToggleDislike(playingShort.id)}
                className="flex flex-col items-center gap-1 group"
              >
                <div
                  className={`w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center backdrop-blur-md border transition-all active:scale-90 shadow-lg ${
                    dislikedShorts[playingShort.id]
                      ? "bg-zinc-800 text-red-400 border-red-500/50"
                      : "bg-black/50 hover:bg-black/70 text-white border-white/15"
                  }`}
                >
                  <ThumbsDownIcon
                    className="w-5 h-5 sm:w-6 sm:h-6"
                    filled={dislikedShorts[playingShort.id]}
                  />
                </div>
                <span className="text-[11px] font-bold text-white drop-shadow-md">
                  Dislike
                </span>
              </button>

              {/* Comments Button */}
              <button
                onClick={() => setShowShortComments(!showShortComments)}
                className="flex flex-col items-center gap-1 group"
              >
                <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-black/50 hover:bg-black/70 text-white backdrop-blur-md border border-white/15 flex items-center justify-center transition-all active:scale-90 shadow-lg">
                  <Icons.MessageCircle size={22} />
                </div>
                <span className="text-[11px] font-bold text-white drop-shadow-md">
                  {formatNumber(playingShort.commentsCount)}
                </span>
              </button>

              {/* Share Button */}
              <button
                onClick={() => handleShareShort(playingShort)}
                className="flex flex-col items-center gap-1 group"
              >
                <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-black/50 hover:bg-black/70 text-white backdrop-blur-md border border-white/15 flex items-center justify-center transition-all active:scale-90 shadow-lg">
                  <Icons.Share size={20} />
                </div>
                <span className="text-[11px] font-bold text-white drop-shadow-md">
                  Share
                </span>
              </button>

              {/* Spinning Sound Vinyl Disc */}
              <button
                onClick={() =>
                  setSelectedSoundModal({
                    soundTitle: playingShort.soundTitle,
                    soundArtist: playingShort.soundArtist,
                    count: playingShort.soundShortsCount,
                    songId: playingShort.songId,
                  })
                }
                title="View sound details & usage"
                className="relative mt-1 group"
              >
                <div className="w-10 h-10 rounded-full border-2 border-white/40 overflow-hidden shadow-xl animate-[spin_4s_linear_infinite] bg-zinc-900 flex items-center justify-center">
                  {playingShort.thumbnail ? (
                    <img
                      src={playingShort.thumbnail}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Icons.Music size={16} className="text-white" />
                  )}
                </div>
                <div className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-red-600 text-white flex items-center justify-center text-[9px] font-black border border-black">
                  ♫
                </div>
              </button>
            </div>

            {/* Bottom Content & Creator Info Overlay */}
            <div className="relative z-20 p-4 pb-3 flex flex-col gap-2.5 max-w-[78%]">
              {/* Creator Channel Tag & Subscribe */}
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full overflow-hidden bg-zinc-800 border-2 border-white/20 shrink-0 shadow-md">
                  {artist.youtubeProfilePic || artist.profilePic ? (
                    <img
                      src={artist.youtubeProfilePic || artist.profilePic || ""}
                      className="w-full h-full object-cover"
                      alt={artist.name}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-white">
                      <Icons.User size={16} />
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-1.5 truncate">
                  <span className="text-xs font-black text-white drop-shadow-md truncate">
                    @{artist.name.replace(/\s+/g, "").toLowerCase()}
                  </span>
                  <div className="text-blue-400">
                    <Icons.Verified size={14} />
                  </div>
                </div>
                <button
                  onClick={handleToggleSubscribe}
                  className={`px-3 py-1 rounded-full text-[11px] font-black transition-all active:scale-95 shrink-0 shadow-md ${
                    isSubscribedShorts
                      ? "bg-white/20 text-white backdrop-blur-md border border-white/20"
                      : "bg-white text-black hover:bg-zinc-200"
                  }`}
                >
                  {isSubscribedShorts ? "Subscribed" : "Subscribe"}
                </button>
              </div>

              {/* Caption & Title with Hashtags */}
              <p className="text-xs font-medium text-white leading-relaxed line-clamp-3 drop-shadow-md">
                {playingShort.title.split(" ").map((word, idx) =>
                  word.startsWith("#") ? (
                    <span key={idx} className="text-[#3ea6ff] font-bold mr-1">
                      {word}{" "}
                    </span>
                  ) : (
                    <span key={idx}>{word} </span>
                  ),
                )}
              </p>

              {/* Sound usage ticker marquee */}
              <div
                onClick={() =>
                  setSelectedSoundModal({
                    soundTitle: playingShort.soundTitle,
                    soundArtist: playingShort.soundArtist,
                    count: playingShort.soundShortsCount,
                    songId: playingShort.songId,
                  })
                }
                className="flex items-center gap-2 text-[11px] text-zinc-200 cursor-pointer hover:text-white bg-black/40 backdrop-blur-md px-2.5 py-1 rounded-full border border-white/10 w-fit max-w-full truncate"
              >
                <Icons.Music size={12} className="text-red-400 shrink-0" />
                <span className="truncate font-bold">
                  {playingShort.soundTitle} — {playingShort.soundArtist} •{" "}
                  {formatNumber(playingShort.soundShortsCount)} Shorts
                </span>
              </div>

              {/* Red Progress Bar */}
              <div className="w-full h-1 bg-white/25 rounded-full overflow-hidden mt-1">
                <div className="h-full bg-red-600 rounded-full animate-pulse w-4/5 shadow-[0_0_8px_rgba(255,0,0,0.8)]" />
              </div>
            </div>

            {/* Slide-Up Comments Drawer */}
            {showShortComments && (
              <div className="absolute inset-x-0 bottom-0 top-[30%] bg-[#121212]/95 backdrop-blur-2xl rounded-t-[28px] border-t border-white/15 p-4 flex flex-col z-30 shadow-2xl animate-in slide-in-from-bottom duration-300">
                {/* Header */}
                <div className="flex items-center justify-between pb-3 border-b border-white/10 shrink-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-black text-white">Comments</h3>
                    <span className="text-xs text-zinc-400 font-bold">
                      {formatNumber(playingShort.commentsCount)}
                    </span>
                  </div>
                  <button
                    onClick={() => setShowShortComments(false)}
                    className="p-1 rounded-full hover:bg-white/10 text-zinc-400 hover:text-white"
                  >
                    <Icons.Close size={18} />
                  </button>
                </div>

                {/* Comments List */}
                <div className="flex-1 overflow-y-auto py-3 space-y-4 no-scrollbar">
                  {(playingShort.comments || []).map((c) => (
                    <div key={c.id} className="flex gap-2.5 items-start text-xs">
                      <div className="w-7 h-7 rounded-full bg-zinc-800 border border-white/10 flex items-center justify-center shrink-0 text-[10px] font-bold text-white">
                        {c.author.charAt(0).toUpperCase()}
                      </div>
                      <div className="flex-1 space-y-1">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-zinc-300">
                            @{c.author}
                          </span>
                          <span className="text-[10px] text-zinc-500">
                            {c.timeAgo}
                          </span>
                          {c.isArtistLiked && (
                            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-red-500/20 text-red-400 font-bold flex items-center gap-0.5">
                              ❤️ Liked by creator
                            </span>
                          )}
                        </div>
                        <p className="text-zinc-200 leading-snug">{c.text}</p>
                        <div className="flex items-center gap-3 pt-0.5 text-zinc-400 text-[10px]">
                          <span className="flex items-center gap-1 cursor-pointer hover:text-white">
                            <ThumbsUpIcon className="w-3.5 h-3.5" />
                            {c.likes}
                          </span>
                          <span className="cursor-pointer hover:text-white">
                            Reply
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Add Comment Input Bar */}
                <div className="pt-2 border-t border-white/10 flex items-center gap-2 shrink-0">
                  <input
                    type="text"
                    value={newShortCommentText}
                    onChange={(e) => setNewShortCommentText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleAddShortComment();
                    }}
                    placeholder={`Comment as @${artist.name.toLowerCase()}...`}
                    className="flex-1 bg-white/5 border border-white/10 rounded-full px-4 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-red-500"
                  />
                  <button
                    onClick={handleAddShortComment}
                    disabled={!newShortCommentText.trim()}
                    className="bg-white disabled:opacity-40 text-black px-4 py-2 rounded-full text-xs font-black hover:bg-zinc-200 transition-colors shrink-0"
                  >
                    Post
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Desktop Up/Down Navigation Rail */}
          <div className="hidden flex-col gap-3 ml-6 z-[160] select-none">
            <button
              onClick={() => {
                if (filteredShorts.length === 0) return;
                const prevIdx =
                  (playingShortIndex - 1 + filteredShorts.length) %
                  filteredShorts.length;
                setPlayingShortIndex(prevIdx);
                setPlayingShort(filteredShorts[prevIdx]);
                setShowShortComments(false);
              }}
              title="Previous Short (Arrow Up)"
              className="w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-white flex items-center justify-center transition-transform active:scale-95 shadow-xl"
            >
              <Icons.ChevronDown size={24} className="rotate-180" />
            </button>
            <button
              onClick={() => {
                if (filteredShorts.length === 0) return;
                const nextIdx = (playingShortIndex + 1) % filteredShorts.length;
                setPlayingShortIndex(nextIdx);
                setPlayingShort(filteredShorts[nextIdx]);
                setShowShortComments(false);
              }}
              title="Next Short (Arrow Down)"
              className="w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-white flex items-center justify-center transition-transform active:scale-95 shadow-xl"
            >
              <Icons.ChevronDown size={24} />
            </button>
            <div className="text-[10px] text-zinc-500 text-center font-bold">
              ↑ / ↓ Keys
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* CREATE SHORT MODAL                                      */}
      {/* ======================================================== */}
      {showCreateShortModal && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/85 backdrop-blur-md p-3 select-none">
          <div className="glass-card w-full max-w-[395px] max-h-[92vh] overflow-y-auto rounded-3xl p-5 space-y-4 border-white/15 animate-in zoom-in-95 shadow-2xl custom-scroll">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-red-600/20 border border-red-500/30 flex items-center justify-center">
                  <YouTubeShortsLogo size={18} />
                </div>
                <div>
                  <h2 className="text-base font-black text-white">
                    Create YouTube Short
                  </h2>
                  <p className="text-[11px] text-zinc-400">
                    High-energy 9:16 short with viral spike potential
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowCreateShortModal(false)}
                className="p-2 hover:bg-white/10 rounded-full text-zinc-400 hover:text-white transition-colors"
              >
                <Icons.Close size={18} />
              </button>
            </div>

            {/* Audio Track Selector Tabs */}
            <div className="space-y-3">
              <label className="text-[11px] font-black uppercase tracking-widest text-zinc-400 flex items-center gap-1.5">
                <Icons.Music size={14} className="text-red-500" />
                Select Audio Track
              </label>

              <div className="grid grid-cols-2 gap-2 bg-white/5 p-1 rounded-2xl border border-white/10">
                <button
                  type="button"
                  onClick={() => setShortSoundTab("my-songs")}
                  className={`py-2 text-xs font-bold rounded-xl transition-all ${
                    shortSoundTab === "my-songs"
                      ? "bg-red-600 text-white shadow-md"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  My Discography
                </button>
                <button
                  type="button"
                  onClick={() => setShortSoundTab("trending")}
                  className={`py-2 text-xs font-bold rounded-xl transition-all ${
                    shortSoundTab === "trending"
                      ? "bg-red-600 text-white shadow-md"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  Trending Sounds (For Fun)
                </button>
              </div>

              {shortSoundTab === "my-songs" ? (
                <div className="space-y-2 max-h-48 overflow-y-auto custom-scroll pr-1">
                  {artist.songs && artist.songs.length > 0 ? (
                    artist.songs.map((s) => {
                      const soundCount = getSoundUsageCount(s.id);
                      const isSelected =
                        shortSelectedSongId === s.id ||
                        (!shortSelectedSongId && artist.songs[0].id === s.id);
                      return (
                        <div
                          key={s.id}
                          onClick={() => setShortSelectedSongId(s.id)}
                          className={`p-3 rounded-2xl border cursor-pointer flex items-center justify-between transition-all ${
                            isSelected
                              ? "bg-red-950/40 border-red-500 shadow-md"
                              : "bg-white/5 border-white/10 hover:bg-white/10"
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-xl overflow-hidden bg-zinc-800 shrink-0">
                              {s.coverArt ? (
                                <img
                                  src={s.coverArt}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-white/40">
                                  <Icons.Music size={16} />
                                </div>
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-black text-white truncate">
                                {s.title}
                              </p>
                              <p className="text-[11px] text-red-400 font-bold">
                                {formatNumber(soundCount)} Shorts made with this sound
                              </p>
                            </div>
                          </div>
                          {isSelected && (
                            <div className="w-5 h-5 rounded-full bg-red-600 text-white flex items-center justify-center shrink-0 text-xs font-black">
                              ✓
                            </div>
                          )}
                        </div>
                      );
                    })
                  ) : (
                    <p className="text-xs text-zinc-500 italic p-3 text-center">
                      No songs in discography yet.
                    </p>
                  )}
                </div>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto custom-scroll pr-1">
                  {TRENDING_EXTERNAL_SOUNDS.map((ext) => {
                    const isSelected = shortSelectedTrendingId === ext.id;
                    return (
                      <div
                        key={ext.id}
                        onClick={() => setShortSelectedTrendingId(ext.id)}
                        className={`p-3 rounded-2xl border cursor-pointer flex items-center justify-between transition-all ${
                          isSelected
                            ? "bg-red-950/40 border-red-500 shadow-md"
                            : "bg-white/5 border-white/10 hover:bg-white/10"
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-10 h-10 rounded-xl bg-gradient-to-br ${ext.gradient} flex items-center justify-center shrink-0 text-white font-black text-xs shadow-md`}
                          >
                            ♫
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-black text-white truncate">
                              {ext.title}
                            </p>
                            <p className="text-[11px] text-zinc-400 font-medium">
                              {ext.artist} •{" "}
                              <span className="text-red-400 font-bold">
                                {formatNumber(ext.count)} Shorts
                              </span>
                            </p>
                          </div>
                        </div>
                        {isSelected && (
                          <div className="w-5 h-5 rounded-full bg-red-600 text-white flex items-center justify-center shrink-0 text-xs font-black">
                            ✓
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Category Selector */}
            <div className="space-y-2">
              <label className="text-[11px] font-black uppercase tracking-widest text-zinc-400">
                Short Video Type
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    "Dance Challenge",
                    "Chorus Lip-Sync",
                    "Studio Teaser",
                    "Tour Bloopers",
                    "Acoustic Jam",
                    "Meme / Trend",
                  ] as ShortCategory[]
                ).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setShortCategory(cat)}
                    className={`py-2.5 px-3 rounded-2xl text-xs font-bold border transition-all text-center ${
                      shortCategory === cat
                        ? "bg-white text-black border-white shadow-lg"
                        : "bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Caption & Title */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-black uppercase tracking-widest text-zinc-400">
                  Caption & Hashtags
                </label>
                <button
                  type="button"
                  onClick={handleGenerateCaptionSuggestion}
                  className="text-[11px] font-bold text-red-400 hover:text-red-300 transition-colors flex items-center gap-1"
                >
                  ✨ Suggest Caption
                </button>
              </div>
              <textarea
                value={shortCaption}
                onChange={(e) => setShortCaption(e.target.value)}
                placeholder="Write a viral caption with #Shorts #DanceChallenge..."
                className="w-full h-20 p-3 rounded-2xl glass-input font-medium text-xs text-white resize-none"
              />
            </div>

            {/* Production Quality Tier */}
            <div className="space-y-2">
              <label className="text-[11px] font-black uppercase tracking-widest text-zinc-400">
                Production Budget
              </label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  {
                    name: "Casual / DIY ($0)",
                    sub: "Zero cost, raw phone video",
                  },
                  {
                    name: "Selfie & Ring Light ($200)",
                    sub: "+8% viral algorithm bonus",
                  },
                  {
                    name: "Pro Studio / Choreography ($800)",
                    sub: "+16% viral algorithm spike",
                  },
                  {
                    name: "Viral Algorithm Spike ($5,000)",
                    sub: "99% viral algorithm spike",
                  },
                  {
                    name: "Global Megahit / 1M Subs ($10,000)",
                    sub: "⚡ +1,000,000 Guaranteed Subs",
                  },
                ].map((tier) => (
                  <button
                    key={tier.name}
                    type="button"
                    onClick={() =>
                      setShortProductionTier(
                        tier.name as
                          | "Casual / DIY ($0)"
                          | "Selfie & Ring Light ($200)"
                          | "Pro Studio / Choreography ($800)"
                          | "Viral Algorithm Spike ($5,000)"
                          | "Global Megahit / 1M Subs ($10,000)",
                      )
                    }
                    className={`p-2.5 rounded-2xl border text-left flex flex-col justify-between transition-all ${
                      shortProductionTier === tier.name
                        ? "bg-red-950/50 border-red-500 shadow-md text-white"
                        : "bg-white/5 border-white/10 text-zinc-400 hover:bg-white/10"
                    }`}
                  >
                    <span className="text-xs font-black leading-tight text-white">
                      {tier.name}
                    </span>
                    <span className="text-[10px] text-zinc-400 mt-1">
                      {tier.sub}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Custom Thumbnail (Optional) */}
            <div className="space-y-2">
              <label className="text-[11px] font-black uppercase tracking-widest text-zinc-400">
                Custom Thumbnail (Optional)
              </label>
              <div className="flex items-center gap-3">
                <div
                  onClick={() => shortThumbnailInputRef.current?.click()}
                  className="w-16 h-24 rounded-2xl border-2 border-dashed border-white/20 hover:border-red-500 flex flex-col items-center justify-center cursor-pointer overflow-hidden bg-white/5 transition-colors relative"
                >
                  {shortThumbnail ? (
                    <img
                      src={shortThumbnail}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Icons.Camera size={18} className="text-zinc-500" />
                  )}
                </div>
                <div className="text-xs text-zinc-400 space-y-1">
                  <p className="font-bold text-white">Vertical 9:16 Frame</p>
                  <p className="text-[11px]">
                    Leave blank to auto-generate from vibrant album visualizers.
                  </p>
                </div>
                <input
                  type="file"
                  ref={shortThumbnailInputRef}
                  className="hidden"
                  accept="image/*"
                  onChange={handleShortThumbnailUpload}
                />
              </div>
            </div>

            {/* Publish Button */}
            <div className="pt-2">
              <button
                onClick={handlePublishShort}
                className="w-full py-4 bg-red-600 hover:bg-red-700 text-white rounded-2xl font-black text-sm uppercase tracking-wider transition-all active:scale-95 shadow-xl shadow-red-950/60 flex items-center justify-center gap-2"
              >
                <YouTubeShortsLogo size={18} /> Publish to YouTube Shorts
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* SOUND INFO & USAGE MODAL                                */}
      {/* ======================================================== */}
      {selectedSoundModal && (
        <div className="fixed inset-0 z-[160] flex items-center justify-center bg-black/85 backdrop-blur-md p-3 select-none">
          <div className="glass-card w-full max-w-[390px] rounded-3xl p-5 space-y-4 border-white/15 animate-in zoom-in-95 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div className="flex items-center gap-2">
                <YouTubeShortsLogo size={20} />
                <span className="text-xs font-black uppercase tracking-widest text-zinc-400">
                  Audio Details
                </span>
              </div>
              <button
                onClick={() => setSelectedSoundModal(null)}
                className="p-2 hover:bg-white/10 rounded-full text-zinc-400 hover:text-white"
              >
                <Icons.Close size={18} />
              </button>
            </div>

            <div className="flex flex-col items-center text-center space-y-3">
              <div className="w-24 h-24 rounded-full border-4 border-white/20 bg-zinc-900 shadow-2xl flex items-center justify-center overflow-hidden animate-[spin_8s_linear_infinite]">
                <Icons.Music size={36} className="text-red-400" />
              </div>

              <div>
                <h3 className="text-2xl font-black text-white">
                  {selectedSoundModal.soundTitle}
                </h3>
                <p className="text-sm font-bold text-zinc-400">
                  {selectedSoundModal.soundArtist}
                </p>
              </div>

              {/* Sound Usage Counter Highlight */}
              <div className="bg-red-950/40 border border-red-500/30 rounded-2xl px-6 py-3 shadow-lg">
                <span className="text-xs font-bold text-zinc-300 block">
                  Viral Audio Reach
                </span>
                <span className="text-xl sm:text-2xl font-black text-red-400">
                  {formatNumber(selectedSoundModal.count)} Shorts made with this sound
                </span>
              </div>

              <p className="text-xs text-zinc-400 leading-relaxed px-4">
                This sound acts as an organic flywheel on YouTube Shorts. Thousands of creators use it for choreographies, lip-syncs, and memes, driving massive reach and organic channel engagement!
              </p>
            </div>

            <div className="pt-2 flex flex-col gap-2">
              <button
                onClick={() => {
                  const s = selectedSoundModal;
                  setSelectedSoundModal(null);
                  if (s.songId) {
                    setShortSoundTab("my-songs");
                    setShortSelectedSongId(s.songId);
                  } else {
                    setShortSoundTab("trending");
                  }
                  setShowCreateShortModal(true);
                }}
                className="w-full py-3.5 bg-red-600 hover:bg-red-700 text-white rounded-2xl font-black text-xs uppercase tracking-wider transition-all active:scale-95 shadow-lg shadow-red-950/40 flex items-center justify-center gap-2"
              >
                <Icons.Plus size={16} /> Use this sound in a Short
              </button>
              <button
                onClick={() => setSelectedSoundModal(null)}
                className="w-full py-3 bg-white/5 hover:bg-white/10 text-zinc-300 rounded-2xl font-bold text-xs transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* VIRAL CELEBRATION MODAL                                  */}
      {/* ======================================================== */}
      {viralCelebration && (
        <div 
          className="fixed inset-0 z-[170] flex items-center justify-center bg-black/80 p-3 select-none"
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) setViralCelebration(null);
          }}
          onClick={() => setViralCelebration(null)}
        >
          <div 
            className="w-full max-w-[390px] rounded-3xl p-5 space-y-4 border border-red-500/40 bg-zinc-950 text-center relative shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Instant Close X Button */}
            <button
              type="button"
              onPointerDown={() => setViralCelebration(null)}
              onClick={() => setViralCelebration(null)}
              className="absolute top-5 right-5 p-2 rounded-full bg-white/10 hover:bg-white/20 text-zinc-300 hover:text-white transition-colors cursor-pointer"
            >
              <Icons.Close size={18} />
            </button>

            <div className="w-20 h-20 rounded-full bg-gradient-to-tr from-red-600 to-amber-500 flex items-center justify-center mx-auto text-4xl shadow-xl shadow-red-950/60">
              🔥
            </div>

            <div className="space-y-2">
              <span className="text-xs font-black uppercase tracking-[0.25em] text-red-400">
                Algorithm Jackpot!
              </span>
              <h2 className="text-3xl font-black text-white leading-tight">
                VIRAL SHORTS SPIKE!
              </h2>
              <p className="text-xs text-zinc-300 font-medium">
                Your Short has caught the YouTube Shorts recommendation algorithm!
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="bg-white/5 p-4 rounded-2xl border border-white/10">
                <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">
                  Shorts Views
                </span>
                <span className="text-2xl font-black text-white">
                  {(viralCelebration.views / 1000000).toFixed(1)}M
                </span>
              </div>
              <div className="bg-white/5 p-4 rounded-2xl border border-white/10">
                <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">
                  YouTube Subs
                </span>
                <span className="text-2xl font-black text-red-400">
                  +{formatNumber(viralCelebration.subs)}
                </span>
              </div>
            </div>

            <div className="bg-red-950/40 border border-red-500/30 rounded-2xl p-4 text-left">
              <div className="flex items-center gap-2 text-red-400 font-black text-xs mb-1">
                <span>🔥</span> Channel Algorithmic Surge
              </div>
              <p className="text-[11px] text-zinc-300 leading-relaxed">
                Your Short has exploded across YouTube feeds, bringing <span className="text-white font-black">+{formatNumber(viralCelebration.subs)} new subscribers</span> to your channel!
              </p>
            </div>

            <button
              type="button"
              onPointerDown={() => setViralCelebration(null)}
              onClick={() => setViralCelebration(null)}
              className="w-full py-4 bg-white hover:bg-zinc-200 active:bg-zinc-300 text-black rounded-2xl font-black text-sm uppercase tracking-wider transition-all shadow-xl cursor-pointer"
            >
              Collect Rewards
            </button>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* COPIED LINK TOAST                                        */}
      {/* ======================================================== */}
      {copiedToast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[200] bg-zinc-900 border border-white/20 text-white px-4 py-2 rounded-full shadow-2xl text-xs font-bold flex items-center justify-center gap-2 max-w-[380px] w-[90%] animate-in fade-in slide-in-from-bottom-4">
          <Icons.Check size={16} className="text-emerald-400 shrink-0" />
          <span className="truncate">YouTube Shorts link copied to clipboard!</span>
        </div>
      )}
      </div>
    </div>
  );
};

export default YouTubeApp;
