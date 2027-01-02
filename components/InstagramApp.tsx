import React, { useState, useMemo } from 'react';
import { ArtistProfile, InstagramPost, InstagramComment } from '../types';
import { loadSafeMediaFile } from '../src/utils/safeMediaUpload';
import { motion, AnimatePresence } from 'motion/react';
import {
  Bookmark,
  Heart,
  MessageCircle,
  Repeat2,
  Send,
  MoreHorizontal,
  ChevronLeft,
  ChevronDown,
  UserPlus,
  Play,
  Plus,
  SquarePlus,
  Menu,
  Home,
  Search,
  Lock,
  X,
  Camera,
  Image as ImageIcon,
  Music2,
  Volume2,
  VolumeX,
  Pin,
  Layers,
  Trash2,
} from 'lucide-react';

interface InstagramAppProps {
  artist: ArtistProfile;
  onUpdateArtist: (updated: ArtistProfile) => void;
  onBack: () => void;
}

const formatNumber = (num: number) => {
  if (num === undefined || num === null) return '0';
  if (num >= 1000000000) return (num / 1000000000).toFixed(1).replace(/\.0$/, '') + 'B';
  if (num >= 1000000) return (num / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
  if (num >= 1000) return (num / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
  return num.toLocaleString();
};

const isVideoMedia = (src: string | null | undefined): boolean => {
  if (!src || typeof src !== 'string') return false;
  const s = src.toLowerCase().trim();
  if (s.startsWith('data:video/')) return true;
  if (s.startsWith('blob:') && (s.includes('video') || !s.includes('image'))) return true;
  if (s.startsWith('video:')) return true;
  const clean = s.split('?')[0].split('#')[0];
  return clean.endsWith('.mp4') || clean.endsWith('.webm') || clean.endsWith('.mov') || clean.endsWith('.ogg') || clean.endsWith('.m4v');
};

export const VerifiedBadge: React.FC<{ className?: string; size?: number }> = ({ className = "w-3.5 h-3.5", size = 14 }) => (
  <svg 
    viewBox="0 0 24 24" 
    width={size} 
    height={size} 
    fill="#0095F6" 
    className={`inline-block shrink-0 ${className}`}
  >
    <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10 10-4.5 10-10S17.5 2 12 2zm-1.9 14.7l-4.2-4.2 1.4-1.4 2.8 2.8 6.8-6.8 1.4 1.4-8.2 8.2z" />
  </svg>
);

export const InstagramApp: React.FC<InstagramAppProps> = ({ artist, onUpdateArtist, onBack }) => {
  // Navigation & view states
  const [profileTab, setProfileTab] = useState<'grid' | 'reels' | 'tagged'>('grid');
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const [showCommentsModal, setShowCommentsModal] = useState<boolean>(false);
  const [commentsPostId, setCommentsPostId] = useState<string | null>(null);
  const [isFollowing, setIsFollowing] = useState<boolean>(true);
  const [isMuted, setIsMuted] = useState<boolean>(true);
  
  // Likes & interaction state
  const [likedPosts, setLikedPosts] = useState<Set<string>>(new Set());
  const [savedPosts, setSavedPosts] = useState<Set<string>>(new Set());
  const [likedComments, setLikedComments] = useState<Set<string>>(new Set());
  const [expandedReplies, setExpandedReplies] = useState<Set<string>>(new Set());
  const [replyingTo, setReplyingTo] = useState<{ commentId: string; username: string } | null>(null);
  const [commentInputText, setCommentInputText] = useState<string>('');
  const [shareToast, setShareToast] = useState<boolean>(false);
  
  // Creation modals
  const [isCreatingPost, setIsCreatingPost] = useState(false);
  const [isCreatingStory, setIsCreatingStory] = useState(false);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [viewingStoryIndex, setViewingStoryIndex] = useState<number | null>(null);

  // New post form state
  const [newPostImage, setNewPostImage] = useState('');
  const [newPostCaption, setNewPostCaption] = useState('');
  const [newPostType, setNewPostType] = useState<'Standard' | 'Teaser' | 'Reel'>('Standard');
  const [newTeaserType, setNewTeaserType] = useState<'Artwork' | 'Tracklist' | 'Tour'>('Artwork');
  const [newLinkedProjectId, setNewLinkedProjectId] = useState<string>('');
  const [selectedBrandDealId, setSelectedBrandDealId] = useState<string>('');

  // Profile fields
  const username = useMemo(() => {
    return artist.name.toLowerCase().replace(/[^a-z0-9_]/g, '');
  }, [artist.name]);

  const instaBio = artist.instagramBio ?? '';
  const instaProfilePic = artist.instagramProfilePic || artist.profilePic || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=500&auto=format&fit=crop&q=80';

  const [editBio, setEditBio] = useState(instaBio);
  const [editPic, setEditPic] = useState(instaProfilePic);

  // Seed default curated aesthetic posts if the artist has none yet
  const defaultAestheticPosts: InstagramPost[] = useMemo(() => {
    const pPic = instaProfilePic;
    const song1 = artist.songs[0]?.title || 'NEW ERA';
    const songCover = artist.songs[0]?.coverArt || pPic;

    return [
      {
        id: 'seed-post-1',
        username: username,
        authorName: artist.name,
        avatar: pPic,
        image: 'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=900&auto=format&fit=crop&q=80',
        likes: Math.max(1800000, Math.floor((artist.stats.followers || 5000000) * 0.3)),
        caption: 'NOT BAD\n\nA special short film made with my best friends...',
        time: 'January 27',
        isVerified: true,
        postType: 'Standard',
        views: 23900000,
        comments: []
      },
      {
        id: 'seed-post-2',
        username: username,
        authorName: artist.name,
        avatar: pPic,
        image: 'https://images.unsplash.com/photo-1529139574466-a303027c1d8b?w=900&auto=format&fit=crop&q=80',
        likes: Math.max(1400000, Math.floor((artist.stats.followers || 5000000) * 0.25)),
        caption: 'le bonheur',
        time: 'June 30',
        isVerified: true,
        postType: 'Standard',
        views: 830000,
        comments: []
      },
      {
        id: 'seed-post-3',
        username: username,
        authorName: artist.name,
        avatar: pPic,
        image: songCover,
        likes: Math.max(920000, Math.floor((artist.stats.followers || 5000000) * 0.18)),
        caption: `moments from the ${song1} visual diary ✨`,
        time: 'May 14',
        isVerified: true,
        postType: 'Standard',
        views: 1200000,
        comments: []
      },
      {
        id: 'seed-post-4',
        username: username,
        authorName: artist.name,
        avatar: pPic,
        image: 'https://images.unsplash.com/photo-1509631179647-0177331693ae?w=900&auto=format&fit=crop&q=80',
        likes: Math.max(760000, Math.floor((artist.stats.followers || 5000000) * 0.15)),
        caption: 'midnight grocery runs 🥤',
        time: 'April 2',
        isVerified: true,
        postType: 'Standard',
        views: 4500000,
        comments: []
      },
      {
        id: 'seed-post-5',
        username: username,
        authorName: artist.name,
        avatar: pPic,
        image: 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=900&auto=format&fit=crop&q=80',
        likes: Math.max(1100000, Math.floor((artist.stats.followers || 5000000) * 0.22)),
        caption: 'backstage at the tonight show 📺⚡',
        time: 'March 18',
        isVerified: true,
        postType: 'Reel',
        views: 18400000,
        comments: []
      },
      {
        id: 'seed-post-6',
        username: username,
        authorName: artist.name,
        avatar: pPic,
        image: 'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=900&auto=format&fit=crop&q=80',
        likes: Math.max(890000, Math.floor((artist.stats.followers || 5000000) * 0.17)),
        caption: 'fitting day with the family ✨',
        time: 'February 9',
        isVerified: true,
        postType: 'Standard',
        views: 940000,
        comments: []
      }
    ];
  }, [artist, username, instaProfilePic]);

  const allPosts: InstagramPost[] = useMemo(() => {
    const posts = artist.instagramPosts || [];
    if (artist.activeMemberPerspectiveId) {
      return posts.filter(
        (p) =>
          p.memberId === artist.activeMemberPerspectiveId ||
          (p.authorName === artist.name && !p.memberId)
      );
    }
    return posts;
  }, [artist.instagramPosts, artist.activeMemberPerspectiveId, artist.name]);

  const activePostForDetail = useMemo(() => {
    if (!selectedPostId) return null;
    return allPosts.find((p) => p.id === selectedPostId) || allPosts[0] || null;
  }, [selectedPostId, allPosts]);

  const activePostForComments = useMemo(() => {
    const id = commentsPostId || selectedPostId;
    if (!id) return allPosts[0] || null;
    return allPosts.find((p) => p.id === id) || allPosts[0] || null;
  }, [commentsPostId, selectedPostId, allPosts]);

  const toggleLike = (postId: string) => {
    const newLiked = new Set(likedPosts);
    if (newLiked.has(postId)) newLiked.delete(postId);
    else newLiked.add(postId);
    setLikedPosts(newLiked);
  };

  const toggleSave = (postId: string) => {
    const newSaved = new Set(savedPosts);
    if (newSaved.has(postId)) newSaved.delete(postId);
    else newSaved.add(postId);
    setSavedPosts(newSaved);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, callback: (url: string) => void) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const result = await loadSafeMediaFile(file, { allowVideo: true, maxDim: 1000, quality: 0.82 });
      if (result) {
        callback(result.url);
      }
    } catch {
      // Ignore invalid media without crashing
    }
  };

  const handleCreatePost = () => {
    if (!newPostImage) return;

    const currentIgFollowers = Math.max(0, artist.stats.instagramFollowers || 0);
    const engagementBase = Math.max(25, currentIgFollowers || artist.stats.followers || 100);
    const recentJustNowCount = (artist.instagramPosts || []).filter((p) => p.time === 'Just now').length;
    const spamPenalty = recentJustNowCount >= 3 ? 0.15 : recentJustNowCount >= 2 ? 0.35 : recentJustNowCount >= 1 ? 0.65 : 1.0;

    let minGain = 5;
    let maxGain = 22;
    if (currentIgFollowers >= 25_000_000) {
      minGain = 120;
      maxGain = 520;
    } else if (currentIgFollowers >= 10_000_000) {
      minGain = 260;
      maxGain = 1100;
    } else if (currentIgFollowers >= 5_000_000) {
      minGain = 320;
      maxGain = 1350;
    } else if (currentIgFollowers >= 1_000_000) {
      minGain = 220;
      maxGain = 900;
    } else if (currentIgFollowers >= 100_000) {
      minGain = 85;
      maxGain = 360;
    } else if (currentIgFollowers >= 10_000) {
      minGain = 25;
      maxGain = 95;
    }
    const reelBonus = newPostType === 'Reel' ? 1.25 : 1.0;
    const followerGain = Math.max(
      1,
      Math.floor((minGain + Math.random() * (maxGain - minGain)) * reelBonus * spamPenalty)
    );

    const newPost: InstagramPost = {
      id: `ig-post-${Date.now()}`,
      username: username,
      authorName: artist.name,
      memberId: artist.activeMemberPerspectiveId || undefined,
      avatar: instaProfilePic,
      image: newPostImage,
      likes: Math.max(3, Math.floor(engagementBase * (0.04 + Math.random() * 0.065))),
      caption: newPostCaption || '✨',
      time: 'Just now',
      isVerified: true,
      comments: [],
      postType: newPostType,
      linkedProjectId: newLinkedProjectId || undefined,
      teaserType: newPostType === 'Teaser' ? newTeaserType : undefined,
      views:
        newPostType === 'Reel'
          ? Math.max(80, Math.floor(engagementBase * (0.28 + Math.random() * 0.85)))
          : undefined,
    };

    const updatedPosts = [newPost, ...(artist.instagramPosts || [])];

    onUpdateArtist({
      ...artist,
      instagramPosts: updatedPosts,
      stats: {
        ...artist.stats,
        instagramFollowers: currentIgFollowers + followerGain,
        followers: (artist.stats.followers || 0) + followerGain,
      },
    });

    setIsCreatingPost(false);
    setNewPostImage('');
    setNewPostCaption('');
    setSelectedBrandDealId('');
    setNewPostType('Standard');
    setNewLinkedProjectId('');
  };

  const handleSaveProfile = () => {
    onUpdateArtist({
      ...artist,
      instagramBio: editBio,
      instagramProfilePic: editPic,
      profilePic: editPic || artist.profilePic,
    });
    setIsEditingProfile(false);
  };

  const getTotalCommentCount = (comments: InstagramComment[] = []) =>
    comments.reduce((acc, c) => acc + 1 + (c.replies?.length || 0), 0);

  const toggleCommentLike = (commentId: string) => {
    setLikedComments((prev) => {
      const next = new Set(prev);
      if (next.has(commentId)) next.delete(commentId);
      else next.add(commentId);
      return next;
    });
  };

  const toggleExpandReplies = (commentId: string) => {
    setExpandedReplies((prev) => {
      const next = new Set(prev);
      if (next.has(commentId)) next.delete(commentId);
      else next.add(commentId);
      return next;
    });
  };

  const handleDeleteComment = (commentId: string, parentCommentId?: string) => {
    if (!activePostForComments) return;
    const updatedComments = parentCommentId
      ? (activePostForComments.comments || []).map((c) =>
          c.id === parentCommentId
            ? { ...c, replies: (c.replies || []).filter((r) => r.id !== commentId) }
            : c
        )
      : (activePostForComments.comments || []).filter((c) => c.id !== commentId);

    const updatedPostsList = (artist.instagramPosts || []).map((p) =>
      p.id === activePostForComments.id ? { ...p, comments: updatedComments } : p
    );
    onUpdateArtist({ ...artist, instagramPosts: updatedPostsList });
  };

  const handleAddComment = (textToAdd?: string) => {
    const text = textToAdd ?? commentInputText;
    if (!text.trim() || !activePostForComments) return;

    const newComment: InstagramComment = {
      id: `comm-${Date.now()}`,
      username: username,
      avatar: instaProfilePic,
      text: text.trim(),
      time: 'Now',
      likes: 0,
      isAuthor: true,
    };

    const updatedComments = replyingTo
      ? (activePostForComments.comments || []).map((c) =>
          c.id === replyingTo.commentId
            ? { ...c, replies: [...(c.replies || []), newComment] }
            : c
        )
      : [...(activePostForComments.comments || []), newComment];

    if (replyingTo) {
      setExpandedReplies((prev) => new Set(prev).add(replyingTo.commentId));
    }

    const updatedPost = { ...activePostForComments, comments: updatedComments };
    const updatedPostsList = (artist.instagramPosts || []).map((p) =>
      p.id === activePostForComments.id ? updatedPost : p
    );

    onUpdateArtist({
      ...artist,
      instagramPosts: updatedPostsList,
    });

    setCommentInputText('');
    setReplyingTo(null);
  };

  const handleCreateStory = () => {
    if (!newPostImage) return;

    const totalDays = artist.currentYear * 365 + artist.currentMonth * 30 + artist.currentDay;
    const newStory = {
      id: `story-${Date.now()}`,
      authorName: artist.name,
      image: newPostImage,
      dayPosted: totalDays,
      views: 0,
    };

    onUpdateArtist({
      ...artist,
      instagramStories: [...(artist.instagramStories || []), newStory],
    });

    setIsCreatingStory(false);
    setNewPostImage('');
  };

  return (
    <div className="h-full w-full bg-black text-white flex flex-col font-sans overflow-hidden select-none relative max-w-[430px] mx-auto border-x border-zinc-900 shadow-2xl">
      
      {/* Authentic Instagram Mobile Header */}
      <header className="flex items-center justify-between px-3.5 h-[50px] shrink-0 bg-black z-30">
        {selectedPostId ? (
          <>
            <button
              type="button"
              onClick={() => setSelectedPostId(null)}
              className="flex items-center text-white active:opacity-60 transition-opacity cursor-pointer"
              aria-label="Back to profile"
            >
              <ChevronLeft className="w-7 h-7 -ml-1.5 stroke-[2]" />
            </button>
            <div className="flex flex-col items-center leading-tight">
              <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#A8A8A8]">
                {username}
              </span>
              <span className="text-[15px] font-bold text-white">Posts</span>
            </div>
            <div className="w-7" />
          </>
        ) : (
          <>
            <div className="flex items-center gap-1 min-w-0">
              <button
                type="button"
                onClick={onBack}
                className="flex items-center justify-center text-white active:opacity-60 transition-opacity -ml-1.5 mr-0.5 cursor-pointer"
                aria-label="Back to Apps"
              >
                <ChevronLeft className="w-6 h-6 stroke-[2]" />
              </button>
              <button
                type="button"
                onClick={() => setIsEditingProfile(true)}
                className="flex items-center gap-1.5 min-w-0 active:opacity-70 transition-opacity cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5 text-white shrink-0 hidden" />
                <span className="text-[21px] font-bold tracking-[-0.02em] text-white truncate">
                  {username}
                </span>
                <VerifiedBadge size={15} />
                <ChevronDown className="w-4 h-4 text-white shrink-0 stroke-[2.2]" />
              </button>
            </div>

            <div className="flex items-center gap-4 shrink-0">
              <button
                type="button"
                onClick={() => setIsCreatingPost(true)}
                className="text-white hover:text-zinc-300 active:scale-95 transition-all cursor-pointer"
                title="Create Post"
                aria-label="Create Post"
              >
                <SquarePlus className="w-[25px] h-[25px] stroke-[1.75]" />
              </button>
              <button
                type="button"
                onClick={() => setIsEditingProfile(true)}
                className="text-white hover:text-zinc-300 active:scale-95 transition-all cursor-pointer"
                title="Edit Profile"
                aria-label="Profile Menu"
              >
                <Menu className="w-[26px] h-[26px] stroke-[1.75]" />
              </button>
            </div>
          </>
        )}
      </header>

      {/* Main Scrollable View */}
      <main className="flex-1 overflow-y-auto no-scrollbar pb-4">
        
        {/* POST DETAIL VIEW (Screenshots 3 & 5) */}
        {selectedPostId && activePostForDetail ? (
          <div className="flex flex-col bg-black min-h-full">
            {/* Post Subheader */}
            <div className="px-4 py-2 border-b border-white/5 flex items-center justify-between text-xs text-zinc-400">
              <div className="flex flex-col">
                <span className="font-bold text-sm text-white">Posts</span>
                <span className="text-[11px] text-zinc-400">{username}</span>
              </div>
              <button 
                onClick={() => setIsFollowing(!isFollowing)}
                className="text-[#0095F6] font-bold text-xs hover:text-blue-400"
              >
                {isFollowing ? 'Following' : 'Follow'}
              </button>
            </div>

            {/* Post Header */}
            <div className="flex items-center justify-between px-3.5 py-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full p-[1.5px] bg-gradient-to-tr from-amber-400 via-rose-500 to-purple-600">
                  <div className="w-full h-full rounded-full border border-black overflow-hidden bg-zinc-900">
                    <img 
                      src={activePostForDetail.avatar || instaProfilePic} 
                      className="w-full h-full object-cover" 
                      alt={username} 
                      referrerPolicy="no-referrer"
                    />
                  </div>
                </div>
                <div className="flex flex-col leading-tight">
                  <div className="flex items-center gap-1">
                    <span className="text-sm font-black text-white">{username}</span>
                    <VerifiedBadge size={13} />
                  </div>
                  <div className="flex items-center gap-1 text-[11px] text-zinc-300 mt-0.5">
                    <Music2 className="w-3 h-3 text-zinc-400 inline" />
                    <span className="truncate max-w-[220px]">
                      {artist.name} • {artist.songs[0]?.title || 'Original audio'}
                    </span>
                  </div>
                </div>
              </div>
              <button className="text-zinc-300 hover:text-white p-1">
                <MoreHorizontal className="w-5 h-5" />
              </button>
            </div>

            {/* Post Image with Badges */}
            <div 
              className="relative aspect-[4/5] sm:aspect-square bg-zinc-950 overflow-hidden w-full select-none cursor-pointer"
              onDoubleClick={() => toggleLike(activePostForDetail.id)}
            >
              {isVideoMedia(activePostForDetail.image) ? (
                <video 
                  src={activePostForDetail.image} 
                  className="w-full h-full object-cover" 
                  autoPlay 
                  loop 
                  muted={isMuted} 
                  playsInline 
                />
              ) : (
                <img 
                  src={activePostForDetail.image} 
                  className="w-full h-full object-cover" 
                  alt="Instagram post" 
                  referrerPolicy="no-referrer"
                />
              )}

              {/* Video length badge (Screenshot 5) */}
              <div className="absolute top-3.5 right-3.5 bg-black/60 backdrop-blur-md px-2 py-0.5 rounded-md text-[11px] font-bold text-white tracking-wide">
                2:08
              </div>

              {/* Mute speaker button in bottom right (Screenshot 3 & 5) */}
              <button 
                onClick={(e) => {
                  e.stopPropagation();
                  setIsMuted(!isMuted);
                }}
                className="absolute bottom-3.5 right-3.5 bg-black/60 backdrop-blur-md p-1.5 rounded-full text-white hover:bg-black/80 transition-colors shadow-lg"
              >
                {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>

              {/* Carousel dots at bottom center */}
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5">
                <div className="w-1.5 h-1.5 rounded-full bg-[#0095F6]" />
                <div className="w-1.5 h-1.5 rounded-full bg-white/40" />
                <div className="w-1.5 h-1.5 rounded-full bg-white/40" />
              </div>
            </div>

            {/* Actions Bar (Exactly like screenshots 3 & 5) */}
            <div className="flex items-center justify-between px-3.5 py-3 border-b border-white/5">
              <div className="flex items-center gap-5">
                {/* Heart / Like */}
                <button 
                  onClick={() => toggleLike(activePostForDetail.id)}
                  className="flex items-center gap-1.5 text-white active:scale-125 transition-transform"
                >
                  <Heart 
                    className={`w-6 h-6 stroke-[2] ${likedPosts.has(activePostForDetail.id) ? 'fill-[#FE2C55] text-[#FE2C55]' : 'text-white'}`} 
                  />
                  <span className="text-sm font-bold tracking-tight">
                    {formatNumber(activePostForDetail.likes + (likedPosts.has(activePostForDetail.id) ? 1 : 0))}
                  </span>
                </button>

                {/* Comment */}
                <button 
                  onClick={() => {
                    setCommentsPostId(activePostForDetail.id);
                    setShowCommentsModal(true);
                  }}
                  className="flex items-center gap-1.5 text-white hover:opacity-80 transition-opacity"
                >
                  <MessageCircle className="w-6 h-6 stroke-[2] -scale-x-100" />
                  <span className="text-sm font-bold tracking-tight tabular-nums">
                    {formatNumber(getTotalCommentCount(activePostForDetail.comments))}
                  </span>
                </button>

                {/* Repost / Cycle */}
                <button className="flex items-center gap-1.5 text-white hover:opacity-80 transition-opacity">
                  <Repeat2 className="w-6 h-6 stroke-[2]" />
                  <span className="text-sm font-bold tracking-tight tabular-nums">
                    {formatNumber(Math.floor(activePostForDetail.likes * 0.04))}
                  </span>
                </button>

                {/* Share / Paper Plane */}
                <button 
                  onClick={() => {
                    setCommentsPostId(activePostForDetail.id);
                    setShowCommentsModal(true);
                  }}
                  className="flex items-center gap-1.5 text-white hover:opacity-80 transition-opacity"
                >
                  <Send className="w-6 h-6 stroke-[2]" />
                  <span className="text-sm font-bold tracking-tight tabular-nums">
                    {formatNumber(Math.floor(activePostForDetail.likes * 0.025))}
                  </span>
                </button>
              </div>

              {/* Bookmark */}
              <button 
                onClick={() => toggleSave(activePostForDetail.id)}
                className="text-white hover:opacity-80 transition-opacity"
              >
                <Bookmark 
                  className={`w-6 h-6 stroke-[2] ${savedPosts.has(activePostForDetail.id) ? 'fill-white text-white' : 'text-white'}`} 
                />
              </button>
            </div>

            {/* Likes Count */}
            <div className="px-3.5 pt-2.5">
              <p className="text-xs font-bold text-white tabular-nums">
                {formatNumber(activePostForDetail.likes + (likedPosts.has(activePostForDetail.id) ? 1 : 0))} likes
              </p>
            </div>

            {/* Caption & Comments */}
            <div className="px-3.5 py-2 space-y-1.5 text-sm">
              <p className="leading-snug">
                <span className="font-black text-white mr-2">{username}</span>
                <span className="text-zinc-100 whitespace-pre-wrap">{activePostForDetail.caption}</span>
              </p>

              {/* Real comments preview */}
              {activePostForDetail.comments.length > 0 && (
                <div className="pt-2 space-y-1 text-[13px]">
                  {activePostForDetail.comments.slice(0, 2).map((c) => {
                    const isLiked = likedComments.has(c.id);
                    return (
                      <div key={c.id} className="flex items-center justify-between gap-2">
                        <p className="min-w-0 truncate">
                          <span className="font-bold text-white mr-2">{c.username}</span>
                          <span className="text-zinc-200">{c.text}</span>
                        </p>
                        <button
                          type="button"
                          onClick={() => toggleCommentLike(c.id)}
                          aria-label="Like comment"
                          className="shrink-0 cursor-pointer"
                        >
                          <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-[#FF3040] text-[#FF3040]' : 'text-zinc-500 hover:text-zinc-300'}`} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* View comments button */}
              <button 
                onClick={() => {
                  setCommentsPostId(activePostForDetail.id);
                  setShowCommentsModal(true);
                }}
                className="text-xs text-zinc-400 font-medium pt-1 block hover:text-zinc-300 cursor-pointer"
              >
                {getTotalCommentCount(activePostForDetail.comments) > 0
                  ? `View all ${getTotalCommentCount(activePostForDetail.comments)} ${getTotalCommentCount(activePostForDetail.comments) === 1 ? 'comment' : 'comments'}`
                  : 'Add a comment...'}
              </button>

              <p className="text-[11px] text-zinc-500 uppercase tracking-tight pt-1 font-medium">
                {activePostForDetail.time}
              </p>
            </div>
          </div>
        ) : (
          /* AUTHENTIC INSTAGRAM MOBILE PROFILE VIEW */
          <div className="flex flex-col bg-black">

            {/* Profile Identity Row: Avatar + Name/Stats */}
            <div className="px-4 pt-3 pb-1">
              <div className="flex items-center gap-5">

                {/* Profile Avatar with IG Story Ring */}
                <button
                  type="button"
                  className="relative cursor-pointer group shrink-0"
                  onClick={() => {
                    if (artist.instagramStories && artist.instagramStories.length > 0) {
                      setViewingStoryIndex(0);
                    } else {
                      setIsCreatingStory(true);
                    }
                  }}
                >
                  <div
                    className={`w-[86px] h-[86px] rounded-full p-[2.5px] ${
                      artist.instagramStories && artist.instagramStories.length > 0
                        ? 'bg-gradient-to-tr from-[#FCAF45] via-[#E1306C] to-[#833AB4]'
                        : 'bg-[#262626]'
                    }`}
                  >
                    <div className="w-full h-full rounded-full border-[3px] border-black overflow-hidden bg-[#121212]">
                      <img
                        src={instaProfilePic}
                        className="w-full h-full object-cover"
                        alt={artist.name}
                        referrerPolicy="no-referrer"
                      />
                    </div>
                  </div>
                  {(!artist.instagramStories || artist.instagramStories.length === 0) && (
                    <div className="absolute bottom-0.5 right-0.5 w-[24px] h-[24px] rounded-full bg-[#0095F6] border-[2.5px] border-black flex items-center justify-center text-white">
                      <Plus className="w-3.5 h-3.5 stroke-[3]" />
                    </div>
                  )}
                </button>

                {/* Right Stats Column matching real IG mobile */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between pr-2">
                    <div className="flex flex-col leading-[1.2]">
                      <span className="font-bold text-[17px] text-[#F5F5F5] tabular-nums tracking-[-0.01em]">
                        {formatNumber(allPosts.length)}
                      </span>
                      <span className="text-[13px] text-[#F5F5F5] font-normal">posts</span>
                    </div>

                    <div className="flex flex-col leading-[1.2]">
                      <span className="font-bold text-[17px] text-[#F5F5F5] tabular-nums tracking-[-0.01em]">
                        {formatNumber(artist.stats.instagramFollowers ?? artist.stats.followers ?? 0)}
                      </span>
                      <span className="text-[13px] text-[#F5F5F5] font-normal">followers</span>
                    </div>

                    <div className="flex flex-col leading-[1.2]">
                      <span className="font-bold text-[17px] text-[#F5F5F5] tabular-nums tracking-[-0.01em]">
                        0
                      </span>
                      <span className="text-[13px] text-[#F5F5F5] font-normal">following</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bio Block (empty by default until player writes their own) */}
              <div className="mt-3 space-y-0.5">
                <p className="font-semibold text-[14px] text-[#F5F5F5] leading-[1.3]">
                  {artist.name}
                </p>
                {instaBio.trim().length > 0 && (
                  <p className="text-[13.5px] text-[#F5F5F5] whitespace-pre-wrap leading-[1.38] font-normal pt-0.5">
                    {instaBio}
                  </p>
                )}
              </div>

              {/* Authentic IG Mobile Own-Profile Action Buttons Row */}
              <div className="mt-3.5 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setEditBio(instaBio);
                    setEditPic(instaProfilePic);
                    setIsEditingProfile(true);
                  }}
                  className="flex-1 h-[34px] bg-[#262626] hover:bg-[#363636] text-[#F5F5F5] rounded-[8px] font-semibold text-[13.5px] transition-colors flex items-center justify-center cursor-pointer active:opacity-80"
                >
                  Edit profile
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShareToast(true);
                    window.setTimeout(() => setShareToast(false), 1800);
                  }}
                  className="flex-1 h-[34px] bg-[#262626] hover:bg-[#363636] text-[#F5F5F5] rounded-[8px] font-semibold text-[13.5px] transition-colors flex items-center justify-center cursor-pointer active:opacity-80"
                >
                  {shareToast ? 'Link copied' : 'Share profile'}
                </button>

                <button
                  type="button"
                  onClick={() => setIsCreatingPost(true)}
                  className="w-[34px] h-[34px] bg-[#262626] hover:bg-[#363636] text-[#F5F5F5] rounded-[8px] flex items-center justify-center transition-colors shrink-0 cursor-pointer active:opacity-80"
                  title="New post"
                  aria-label="New post"
                >
                  <UserPlus className="w-[16px] h-[16px] stroke-[2]" />
                </button>
              </div>
            </div>

            <div className="mt-4" />

            {/* Authentic Instagram Mobile Profile Tabs: Grid | Reels | Tagged */}
            <div className="mt-2 flex items-center">
              <button
                type="button"
                onClick={() => setProfileTab('grid')}
                aria-label="Posts grid"
                className={`flex-1 h-[44px] flex items-center justify-center relative transition-colors cursor-pointer ${
                  profileTab === 'grid' ? 'text-white' : 'text-[#8E8E8E]'
                }`}
              >
                <svg viewBox="0 0 24 24" className="w-[23px] h-[23px]" fill="none" stroke="currentColor" strokeWidth="1.7">
                  <rect x="3" y="3" width="18" height="18" rx="1" />
                  <line x1="9" y1="3" x2="9" y2="21" />
                  <line x1="15" y1="3" x2="15" y2="21" />
                  <line x1="3" y1="9" x2="21" y2="9" />
                  <line x1="3" y1="15" x2="21" y2="15" />
                </svg>
                {profileTab === 'grid' && (
                  <div className="absolute bottom-0 w-14 h-[1.5px] bg-white" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setProfileTab('reels')}
                aria-label="Reels"
                className={`flex-1 h-[44px] flex items-center justify-center relative transition-colors cursor-pointer ${
                  profileTab === 'reels' ? 'text-white' : 'text-[#8E8E8E]'
                }`}
              >
                <svg viewBox="0 0 24 24" className="w-[23px] h-[23px]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round">
                  <rect x="3" y="3" width="18" height="18" rx="4.5" />
                  <line x1="3" y1="8.5" x2="21" y2="8.5" />
                  <line x1="9.2" y1="3" x2="6.8" y2="8.5" />
                  <line x1="15.8" y1="3" x2="13.4" y2="8.5" />
                  <polygon points="10.2 12 10.2 17.5 15.2 14.75" fill="currentColor" stroke="none" />
                </svg>
                {profileTab === 'reels' && (
                  <div className="absolute bottom-0 w-14 h-[1.5px] bg-white" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setProfileTab('tagged')}
                aria-label="Tagged"
                className={`flex-1 h-[44px] flex items-center justify-center relative transition-colors cursor-pointer ${
                  profileTab === 'tagged' ? 'text-white' : 'text-[#8E8E8E]'
                }`}
              >
                <svg viewBox="0 0 24 24" className="w-[23px] h-[23px]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 7h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z" />
                  <path d="M9.5 7 12 4l2.5 3" />
                  <circle cx="12" cy="12.5" r="2.5" />
                  <path d="M7.5 21a4.8 4.8 0 0 1 9 0" />
                </svg>
                {profileTab === 'tagged' && (
                  <div className="absolute bottom-0 w-14 h-[1.5px] bg-white" />
                )}
              </button>
            </div>

            {/* 3:4 Portrait Post Grid (Modern Real Instagram Mobile Grid) */}
            {profileTab === 'grid' && (
              allPosts.length === 0 ? (
                <div className="py-20 text-center space-y-2.5 px-6 border-t border-white/10">
                  <div className="w-16 h-16 rounded-full border-2 border-[#F5F5F5] flex items-center justify-center mx-auto text-[#F5F5F5]">
                    <Camera className="w-8 h-8 stroke-[1.5]" />
                  </div>
                  <p className="text-[20px] font-bold text-[#F5F5F5]">No Posts Yet</p>
                  <p className="text-[13px] text-[#A8A8A8] max-w-[260px] mx-auto">
                    When you share photos or reels, they will appear on your profile.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-[1.5px] bg-black pt-[1.5px]">
                  {allPosts.map((post, idx) => (
                    <div
                      key={post.id}
                      onClick={() => setSelectedPostId(post.id)}
                      className="relative aspect-[3/4] bg-[#121212] cursor-pointer overflow-hidden group select-none"
                    >
                      {isVideoMedia(post.image) ? (
                        <video
                          src={post.image}
                          className="w-full h-full object-cover"
                          muted
                          playsInline
                        />
                      ) : (
                        <img
                          src={post.image}
                          className="w-full h-full object-cover"
                          alt={post.caption || 'Post'}
                          referrerPolicy="no-referrer"
                        />
                      )}

                      {/* Top right indicator: Pin / Carousel / Reel */}
                      {idx === 0 ? (
                        <div className="absolute top-2 right-2 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
                          <Pin className="w-4 h-4 fill-white -rotate-45" />
                        </div>
                      ) : post.postType === 'Reel' ? (
                        <div className="absolute top-2 right-2 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
                          <Play className="w-4 h-4 fill-white" />
                        </div>
                      ) : idx % 2 === 1 ? (
                        <div className="absolute top-2 right-2 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
                          <Layers className="w-4 h-4 fill-white/90" />
                        </div>
                      ) : null}

                      {/* Reel view count on bottom-left */}
                      {post.postType === 'Reel' && post.views ? (
                        <div className="absolute bottom-1.5 left-1.5 flex items-center gap-1 text-white text-[11px] font-semibold drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] tabular-nums">
                          <Play className="w-3 h-3 fill-white" />
                          <span>{formatNumber(post.views)}</span>
                        </div>
                      ) : null}

                      {/* Hover Engagement Overlay */}
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3 text-white font-bold text-xs tabular-nums">
                        <div className="flex items-center gap-1">
                          <Heart className="w-4 h-4 fill-white" />
                          <span>{formatNumber(post.likes)}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <MessageCircle className="w-4 h-4 fill-white" />
                          <span>{formatNumber(getTotalCommentCount(post.comments))}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )
            )}

            {/* Reels Tab Display */}
            {profileTab === 'reels' && (
              allPosts.length === 0 ? (
                <div className="py-20 text-center space-y-2.5 px-6 border-t border-white/10">
                  <div className="w-16 h-16 rounded-full border-2 border-[#F5F5F5] flex items-center justify-center mx-auto text-[#F5F5F5]">
                    <Play className="w-7 h-7 ml-0.5 stroke-[1.5]" />
                  </div>
                  <p className="text-[20px] font-bold text-[#F5F5F5]">No Reels Yet</p>
                  <p className="text-[13px] text-[#A8A8A8] max-w-[260px] mx-auto">
                    Reels you create will appear here.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-[1.5px] bg-black pt-[1.5px]">
                  {allPosts.map((post, idx) => (
                    <div
                      key={post.id}
                      onClick={() => setSelectedPostId(post.id)}
                      className="relative aspect-[9/16] bg-[#121212] cursor-pointer overflow-hidden group select-none"
                    >
                      {isVideoMedia(post.image) ? (
                        <video
                          src={post.image}
                          className="w-full h-full object-cover"
                          muted
                          playsInline
                        />
                      ) : (
                        <img
                          src={post.image}
                          className="w-full h-full object-cover"
                          alt="Reel Thumbnail"
                          referrerPolicy="no-referrer"
                        />
                      )}

                      <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/65 to-transparent pointer-events-none" />
                      <div className="absolute bottom-2 left-2 flex items-center gap-1 text-white text-[12px] font-semibold drop-shadow tabular-nums">
                        <Play className="w-3 h-3 fill-white" />
                        <span>{formatNumber(post.views || (idx === 0 ? Math.max(1200, Math.floor((artist.stats.instagramFollowers || 1000) * 0.45)) : Math.max(500, Math.floor((artist.stats.instagramFollowers || 1000) * 0.25))))}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )
            )}

            {/* Tagged Tab */}
            {profileTab === 'tagged' && (
              <div className="py-20 text-center text-[#A8A8A8] space-y-2.5 border-t border-white/10 px-6">
                <div className="w-16 h-16 rounded-full border-2 border-[#F5F5F5] mx-auto flex items-center justify-center text-[#F5F5F5]">
                  <UserPlus className="w-7 h-7 stroke-[1.5]" />
                </div>
                <p className="text-[20px] font-bold text-[#F5F5F5]">Photos and videos of you</p>
                <p className="text-[13px] text-[#A8A8A8] max-w-[260px] mx-auto">
                  When people tag you in photos and videos, they&apos;ll appear here.
                </p>
              </div>
            )}

          </div>
        )}
      </main>

      {/* Authentic Instagram Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Instagram navigation"
        className="shrink-0 h-[50px] bg-black border-t border-white/10 flex items-center justify-around px-2 z-30"
      >
        <button
          type="button"
          onClick={onBack}
          aria-label="Home"
          className="flex-1 h-full flex items-center justify-center text-[#F5F5F5] active:opacity-60 transition-opacity cursor-pointer"
        >
          <Home className="w-[24px] h-[24px] stroke-[1.8]" />
        </button>

        <button
          type="button"
          onClick={() => {
            setSelectedPostId(null);
            setProfileTab('grid');
          }}
          aria-label="Explore"
          className="flex-1 h-full flex items-center justify-center text-[#F5F5F5] active:opacity-60 transition-opacity cursor-pointer"
        >
          <Search className="w-[24px] h-[24px] stroke-[1.8]" />
        </button>

        <button
          type="button"
          onClick={() => setIsCreatingPost(true)}
          aria-label="Create"
          className="flex-1 h-full flex items-center justify-center text-[#F5F5F5] active:opacity-60 transition-opacity cursor-pointer"
        >
          <SquarePlus className="w-[24px] h-[24px] stroke-[1.8]" />
        </button>

        <button
          type="button"
          onClick={() => {
            setSelectedPostId(null);
            setProfileTab('reels');
          }}
          aria-label="Reels"
          className={`flex-1 h-full flex items-center justify-center active:opacity-60 transition-opacity cursor-pointer ${
            profileTab === 'reels' && !selectedPostId ? 'text-white' : 'text-[#F5F5F5]'
          }`}
        >
          <svg viewBox="0 0 24 24" className="w-[24px] h-[24px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
            <rect x="3" y="3" width="18" height="18" rx="4.5" />
            <line x1="3" y1="8.5" x2="21" y2="8.5" />
            <line x1="9.2" y1="3" x2="6.8" y2="8.5" />
            <line x1="15.8" y1="3" x2="13.4" y2="8.5" />
            <polygon points="10.2 12 10.2 17.5 15.2 14.75" fill="currentColor" stroke="none" />
          </svg>
        </button>

        <button
          type="button"
          onClick={() => {
            setSelectedPostId(null);
            setProfileTab('grid');
          }}
          aria-label="Profile"
          className="flex-1 h-full flex items-center justify-center active:opacity-60 transition-opacity cursor-pointer"
        >
          <div className="w-[26px] h-[26px] rounded-full p-[1.5px] ring-[1.5px] ring-white">
            <img
              src={instaProfilePic}
              alt={artist.name}
              referrerPolicy="no-referrer"
              className="w-full h-full rounded-full object-cover"
            />
          </div>
        </button>
      </nav>

      {/* AUTHENTIC REALISTIC INSTAGRAM COMMENTS SHEET */}
      <AnimatePresence>
        {showCommentsModal && activePostForComments && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[150] bg-black/70 backdrop-blur-xs flex flex-col justify-end max-w-[430px] mx-auto"
            onClick={() => {
              setShowCommentsModal(false);
              setReplyingTo(null);
            }}
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 300 }}
              className="bg-[#1C1C1E] border-t border-white/10 rounded-t-[20px] max-h-[85vh] h-[640px] flex flex-col overflow-hidden text-white"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Drag Handle */}
              <div className="w-10 h-1 bg-zinc-500/70 rounded-full mx-auto mt-2.5 mb-2 shrink-0" />

              {/* Header */}
              <div className="px-4 pb-3 border-b border-white/[0.08] flex items-center justify-between shrink-0">
                <div className="w-6" />
                <h3 className="font-bold text-[15px] text-[#F5F5F5] tracking-[-0.01em]">
                  Comments
                </h3>
                <span className="text-[12px] text-[#A8A8A8] tabular-nums min-w-[24px] text-right">
                  {getTotalCommentCount(activePostForComments.comments)}
                </span>
              </div>

              {/* Scrollable Comments Feed */}
              <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4 no-scrollbar">
                {/* Post Caption Row (Authentic IG Comments top row) */}
                {activePostForComments.caption && (
                  <div className="flex items-start gap-3 pb-3.5 border-b border-white/[0.07]">
                    <div className="w-8 h-8 rounded-full overflow-hidden bg-zinc-800 shrink-0">
                      <img
                        src={activePostForComments.avatar || instaProfilePic}
                        className="w-full h-full object-cover"
                        alt={username}
                        referrerPolicy="no-referrer"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[13.5px] leading-[1.38] text-[#F5F5F5] break-words">
                        <span className="font-semibold mr-1.5 inline-flex items-center gap-1">
                          <span>{username}</span>
                          <VerifiedBadge size={12} />
                        </span>
                        <span className="whitespace-pre-wrap">{activePostForComments.caption}</span>
                      </p>
                      <span className="text-[12px] text-[#A8A8A8] mt-1 inline-block">
                        {activePostForComments.time}
                      </span>
                    </div>
                  </div>
                )}

                {(activePostForComments.comments || []).length === 0 ? (
                  <div className="py-16 text-center space-y-1.5">
                    <p className="text-[20px] font-bold text-[#F5F5F5]">No comments yet</p>
                    <p className="text-[13.5px] text-[#A8A8A8]">Start the conversation.</p>
                  </div>
                ) : (
                  activePostForComments.comments.map((comment) => {
                    const isLiked = likedComments.has(comment.id);
                    const likeTotal = (comment.likes || 0) + (isLiked ? 1 : 0);
                    const replies = comment.replies || [];
                    const isExpanded = expandedReplies.has(comment.id);
                    const isOwn = comment.isAuthor || comment.username === username;

                    return (
                      <div key={comment.id} className="space-y-2.5">
                        <div className="flex items-start gap-3">
                          <div className="w-8 h-8 rounded-full overflow-hidden bg-zinc-800 shrink-0 mt-0.5">
                            <img
                              src={comment.avatar || instaProfilePic}
                              className="w-full h-full object-cover"
                              alt={comment.username}
                              referrerPolicy="no-referrer"
                            />
                          </div>
                          <div className="flex-1 min-w-0 space-y-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-semibold text-[13px] text-[#F5F5F5]">
                                {comment.username}
                              </span>
                              {isOwn && <VerifiedBadge size={11} />}
                              <span className="text-[12px] text-[#A8A8A8]">{comment.time}</span>
                              {isOwn && (
                                <span className="text-[11px] font-medium text-[#A8A8A8]">· Author</span>
                              )}
                            </div>
                            <p className="text-[13.5px] text-[#F5F5F5] leading-[1.35] break-words">
                              {comment.text}
                            </p>
                            <div className="flex items-center gap-4 pt-0.5 text-[12px] text-[#A8A8A8] font-semibold">
                              {likeTotal > 0 && (
                                <span className="tabular-nums font-medium">
                                  {formatNumber(likeTotal)} {likeTotal === 1 ? 'like' : 'likes'}
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  setReplyingTo({ commentId: comment.id, username: comment.username })
                                }
                                className="hover:text-white cursor-pointer"
                              >
                                Reply
                              </button>
                              {isOwn && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteComment(comment.id)}
                                  className="text-zinc-500 hover:text-rose-400 cursor-pointer flex items-center gap-1"
                                  aria-label="Delete comment"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleCommentLike(comment.id)}
                            className="flex flex-col items-center gap-0.5 shrink-0 pt-1.5 cursor-pointer active:scale-125 transition-transform"
                            aria-label={isLiked ? 'Unlike comment' : 'Like comment'}
                          >
                            <Heart
                              className={`w-[15px] h-[15px] stroke-[1.9] ${
                                isLiked ? 'fill-[#FF3040] text-[#FF3040]' : 'text-[#A8A8A8] hover:text-white'
                              }`}
                            />
                            {likeTotal > 0 && (
                              <span className="text-[11px] text-[#A8A8A8] tabular-nums">
                                {formatNumber(likeTotal)}
                              </span>
                            )}
                          </button>
                        </div>

                        {/* Nested Replies Toggle & Thread */}
                        {replies.length > 0 && (
                          <div className="pl-11 space-y-2.5">
                            <button
                              type="button"
                              onClick={() => toggleExpandReplies(comment.id)}
                              className="flex items-center gap-2 text-[12px] font-semibold text-[#A8A8A8] hover:text-white cursor-pointer"
                            >
                              <span className="w-6 h-[1px] bg-[#A8A8A8]/50 inline-block" />
                              <span>
                                {isExpanded
                                  ? 'Hide replies'
                                  : `View ${replies.length} more ${replies.length === 1 ? 'reply' : 'replies'}`}
                              </span>
                            </button>

                            {isExpanded &&
                              replies.map((reply) => {
                                const rLiked = likedComments.has(reply.id);
                                const rLikeTotal = (reply.likes || 0) + (rLiked ? 1 : 0);
                                const rOwn = reply.isAuthor || reply.username === username;
                                return (
                                  <div key={reply.id} className="flex items-start gap-2.5">
                                    <div className="w-6 h-6 rounded-full overflow-hidden bg-zinc-800 shrink-0 mt-0.5">
                                      <img
                                        src={reply.avatar || instaProfilePic}
                                        className="w-full h-full object-cover"
                                        alt={reply.username}
                                        referrerPolicy="no-referrer"
                                      />
                                    </div>
                                    <div className="flex-1 min-w-0 space-y-0.5">
                                      <div className="flex items-center gap-1.5 flex-wrap">
                                        <span className="font-semibold text-[12.5px] text-[#F5F5F5]">
                                          {reply.username}
                                        </span>
                                        {rOwn && <VerifiedBadge size={10} />}
                                        <span className="text-[11.5px] text-[#A8A8A8]">{reply.time}</span>
                                      </div>
                                      <p className="text-[13px] text-[#F5F5F5] leading-[1.35] break-words">
                                        {reply.text}
                                      </p>
                                      <div className="flex items-center gap-3 pt-0.5 text-[11.5px] text-[#A8A8A8] font-semibold">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setReplyingTo({
                                              commentId: comment.id,
                                              username: reply.username,
                                            })
                                          }
                                          className="hover:text-white cursor-pointer"
                                        >
                                          Reply
                                        </button>
                                        {rOwn && (
                                          <button
                                            type="button"
                                            onClick={() => handleDeleteComment(reply.id, comment.id)}
                                            className="text-zinc-500 hover:text-rose-400 cursor-pointer"
                                            aria-label="Delete reply"
                                          >
                                            <Trash2 className="w-3 h-3" />
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => toggleCommentLike(reply.id)}
                                      className="flex flex-col items-center gap-0.5 shrink-0 pt-1 cursor-pointer active:scale-125 transition-transform"
                                      aria-label={rLiked ? 'Unlike reply' : 'Like reply'}
                                    >
                                      <Heart
                                        className={`w-[13px] h-[13px] stroke-[1.9] ${
                                          rLiked ? 'fill-[#FF3040] text-[#FF3040]' : 'text-[#A8A8A8]'
                                        }`}
                                      />
                                      {rLikeTotal > 0 && (
                                        <span className="text-[10.5px] text-[#A8A8A8] tabular-nums">
                                          {formatNumber(rLikeTotal)}
                                        </span>
                                      )}
                                    </button>
                                  </div>
                                );
                              })}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Replying-to Indicator */}
              {replyingTo && (
                <div className="px-4 py-2 bg-[#262626] border-t border-white/[0.08] flex items-center justify-between text-[12px] text-[#A8A8A8] shrink-0">
                  <span>
                    Replying to <strong className="text-white">@{replyingTo.username}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setReplyingTo(null)}
                    className="text-zinc-400 hover:text-white cursor-pointer"
                    aria-label="Cancel reply"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Quick Emoji Reactions Bar */}
              <div className="px-4 py-2 border-t border-white/[0.08] bg-[#1C1C1E] flex justify-between items-center text-[21px] shrink-0">
                {['❤️', '🙌', '🔥', '👏', '😢', '😍', '😮', '😂'].map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => handleAddComment(emoji)}
                    className="hover:scale-125 active:scale-95 transition-transform p-0.5 cursor-pointer"
                  >
                    {emoji}
                  </button>
                ))}
              </div>

              {/* Comment Input Composer */}
              <div className="px-3.5 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] bg-[#121212] border-t border-white/[0.08] flex items-center gap-2.5 shrink-0">
                <div className="w-8 h-8 rounded-full overflow-hidden bg-zinc-800 shrink-0">
                  <img src={instaProfilePic} className="w-full h-full object-cover" alt={username} referrerPolicy="no-referrer" />
                </div>
                <div className="flex-1 bg-transparent rounded-full px-3.5 py-2 flex items-center border border-white/20 focus-within:border-white/40 transition-colors">
                  <input
                    type="text"
                    value={commentInputText}
                    onChange={(e) => setCommentInputText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleAddComment();
                    }}
                    placeholder={
                      replyingTo
                        ? `Reply to @${replyingTo.username}...`
                        : `Add a comment for ${username}...`
                    }
                    className="bg-transparent text-[13.5px] text-white placeholder:text-[#A8A8A8] outline-none w-full mr-2"
                  />
                  <button
                    type="button"
                    onClick={() => handleAddComment()}
                    disabled={!commentInputText.trim()}
                    className="text-[#0095F6] font-semibold text-[13.5px] disabled:opacity-35 hover:text-blue-400 transition-colors shrink-0 cursor-pointer"
                  >
                    Post
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* CREATE POST MODAL */}
      <AnimatePresence>
        {isCreatingPost && (
          <motion.div 
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 220 }}
            className="fixed inset-0 z-[200] bg-black flex flex-col max-w-[430px] mx-auto"
          >
            <header className="flex items-center justify-between px-4 py-3 border-b border-white/10 shrink-0 bg-black">
              <button onClick={() => setIsCreatingPost(false)} className="text-white">
                <X className="w-6 h-6" />
              </button>
              <span className="font-black text-base text-white">New Post</span>
              <button 
                onClick={handleCreatePost}
                disabled={!newPostImage}
                className="font-bold text-[#0095F6] text-sm disabled:opacity-30"
              >
                Share
              </button>
            </header>

            <div className="flex-1 overflow-y-auto p-4 space-y-6">
              <div className="flex gap-4 items-start">
                <div className="w-24 h-24 bg-zinc-900 rounded-xl overflow-hidden shrink-0 border border-zinc-800 relative">
                  {newPostImage ? (
                    isVideoMedia(newPostImage) ? (
                      <video src={newPostImage} className="w-full h-full object-cover" autoPlay loop muted playsInline />
                    ) : (
                      <img src={newPostImage} className="w-full h-full object-cover" alt="Preview" />
                    )
                  ) : (
                    <label className="w-full h-full flex flex-col items-center justify-center cursor-pointer hover:bg-zinc-800 transition-colors">
                      <ImageIcon className="w-8 h-8 text-zinc-600" />
                      <span className="text-[10px] text-zinc-500 mt-1 font-bold">Select Media</span>
                      <input 
                        type="file" 
                        className="hidden" 
                        accept="image/*,video/*,video/mp4,video/webm"
                        onChange={(e) => handleFileUpload(e, setNewPostImage)}
                      />
                    </label>
                  )}
                  {newPostImage && (
                    <button 
                      onClick={() => setNewPostImage('')}
                      className="absolute top-1 right-1 bg-black/70 rounded-full p-1 text-white"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <textarea 
                  placeholder="Write a caption..."
                  value={newPostCaption}
                  onChange={(e) => setNewPostCaption(e.target.value)}
                  className="flex-1 bg-transparent border-none outline-none resize-none text-sm text-white placeholder:text-zinc-600 h-24 pt-1"
                />
              </div>

              {/* Post Type Selector */}
              <div className="space-y-2">
                <label className="text-xs font-black text-zinc-400 uppercase tracking-widest">
                  Post Format
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['Standard', 'Teaser', 'Reel'] as const).map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setNewPostType(type)}
                      className={`py-2.5 rounded-xl text-xs font-black transition-all ${
                        newPostType === type 
                          ? 'bg-[#0095F6] text-white shadow-md' 
                          : 'bg-zinc-900 text-zinc-400 hover:bg-zinc-800'
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>

              {/* Upload image button */}
              <label className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-3.5 flex items-center justify-between cursor-pointer hover:bg-zinc-800 transition-colors">
                <span className="text-sm text-zinc-300 font-medium">
                  {newPostImage ? (isVideoMedia(newPostImage) ? 'Video Attached' : 'Photo Attached') : 'Choose photo or video from device'}
                </span>
                <Camera className="w-5 h-5 text-zinc-400" />
                <input 
                  type="file" 
                  className="hidden" 
                  accept="image/*,video/*,video/mp4,video/webm"
                  onChange={(e) => handleFileUpload(e, setNewPostImage)}
                />
              </label>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* EDIT PROFILE MODAL */}
      <AnimatePresence>
        {isEditingProfile && (
          <motion.div 
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 220 }}
            className="fixed inset-0 z-[200] bg-black flex flex-col max-w-[430px] mx-auto"
          >
            <header className="flex items-center justify-between px-4 py-3 border-b border-white/10 shrink-0 bg-black">
              <button onClick={() => setIsEditingProfile(false)} className="text-white text-sm font-semibold">
                Cancel
              </button>
              <span className="font-black text-base text-white">Edit profile</span>
              <button onClick={handleSaveProfile} className="font-bold text-[#0095F6] text-sm">
                Done
              </button>
            </header>

            <div className="flex-1 overflow-y-auto p-5 space-y-6">
              <div className="flex flex-col items-center gap-3">
                <div className="w-24 h-24 rounded-full overflow-hidden bg-zinc-900 border border-zinc-800 relative">
                  <img src={editPic} className="w-full h-full object-cover" alt="Profile" />
                </div>
                <label className="text-sm font-bold text-[#0095F6] cursor-pointer hover:text-blue-400">
                  Change profile photo
                  <input 
                    type="file" 
                    className="hidden" 
                    accept="image/*"
                    onChange={(e) => handleFileUpload(e, setEditPic)}
                  />
                </label>
              </div>

              <div className="space-y-4 pt-2">
                <div className="border-b border-zinc-800 pb-2">
                  <label className="text-[11px] font-bold text-zinc-500 uppercase">Name</label>
                  <p className="text-sm font-semibold text-white mt-0.5">{artist.name}</p>
                </div>
                <div className="border-b border-zinc-800 pb-2">
                  <label className="text-[11px] font-bold text-zinc-500 uppercase">Username</label>
                  <p className="text-sm font-semibold text-white mt-0.5">{username}</p>
                </div>
                <div className="border-b border-zinc-800 pb-2">
                  <label className="text-[11px] font-bold text-zinc-500 uppercase">Bio</label>
                  <textarea 
                    value={editBio}
                    onChange={(e) => setEditBio(e.target.value)}
                    placeholder="Write a bio..."
                    className="w-full bg-transparent text-sm text-white placeholder:text-zinc-600 outline-none mt-1 resize-none h-20"
                  />
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* STORY VIEWER MODAL */}
      <AnimatePresence>
        {viewingStoryIndex !== null && artist.instagramStories && artist.instagramStories[viewingStoryIndex] && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="fixed inset-0 z-[250] bg-black flex flex-col max-w-[430px] mx-auto"
          >
            {/* Story progress bar */}
            <div className="absolute top-3 left-3 right-3 flex gap-1 z-20">
              {artist.instagramStories.map((_, idx) => (
                <div key={idx} className="h-0.5 flex-1 bg-white/30 rounded-full overflow-hidden">
                  <div className={`h-full bg-white ${idx <= viewingStoryIndex ? 'w-full' : 'w-0'}`} />
                </div>
              ))}
            </div>

            {/* Story Header */}
            <div className="absolute top-6 left-4 right-4 flex items-center justify-between z-20">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full overflow-hidden bg-zinc-800 border border-white/20">
                  <img src={instaProfilePic} className="w-full h-full object-cover" alt="story" />
                </div>
                <span className="font-bold text-xs text-white drop-shadow-md">{username}</span>
                <VerifiedBadge size={12} />
                <span className="text-xs text-white/70">12h</span>
              </div>
              <button onClick={() => setViewingStoryIndex(null)} className="text-white drop-shadow-md">
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* Story Image */}
            <div 
              className="w-full h-full relative cursor-pointer"
              onClick={() => setViewingStoryIndex(null)}
            >
              <img 
                src={artist.instagramStories[viewingStoryIndex].image} 
                className="w-full h-full object-cover" 
                alt="Story" 
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* UPLOAD STORY MODAL */}
      <AnimatePresence>
        {isCreatingStory && (
          <motion.div 
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 220 }}
            className="fixed inset-0 z-[200] bg-black flex flex-col max-w-[430px] mx-auto"
          >
            <header className="flex items-center justify-between px-4 py-3 border-b border-white/10 shrink-0 bg-black">
              <button onClick={() => setIsCreatingStory(false)} className="text-white">
                <X className="w-6 h-6" />
              </button>
              <span className="font-black text-base text-white">Add to story</span>
              <button 
                onClick={handleCreateStory}
                disabled={!newPostImage}
                className="font-bold text-[#0095F6] text-sm disabled:opacity-30"
              >
                Share
              </button>
            </header>

            <div className="flex-1 p-5 flex flex-col items-center justify-center">
              <div className="aspect-[9/16] w-full max-w-[300px] bg-zinc-900 rounded-2xl overflow-hidden border border-zinc-800 relative">
                {newPostImage ? (
                  <img src={newPostImage} className="w-full h-full object-cover" alt="Story preview" />
                ) : (
                  <label className="w-full h-full flex flex-col items-center justify-center cursor-pointer hover:bg-zinc-800 transition-colors">
                    <Camera className="w-10 h-10 text-zinc-600 mb-2" />
                    <span className="text-xs text-zinc-400 font-bold">Select Story Image</span>
                    <input 
                      type="file" 
                      className="hidden" 
                      accept="image/*"
                      onChange={(e) => handleFileUpload(e, setNewPostImage)}
                    />
                  </label>
                )}
                {newPostImage && (
                  <button 
                    onClick={() => setNewPostImage('')}
                    className="absolute top-2 right-2 bg-black/60 rounded-full p-1.5 text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
};

export default InstagramApp;
