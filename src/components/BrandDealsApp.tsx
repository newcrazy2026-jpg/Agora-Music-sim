import React, { useState } from 'react';
import { ArtistProfile, BrandDeal, AgentTier, AgentType, LegalTier, AnalystTier, OfficeTier } from '../../types';
import { Icons } from '../../constants';
import { motion, AnimatePresence } from 'framer-motion';

interface BrandDealsAppProps {
  artist: ArtistProfile;
  onUpdateArtist: (artist: ArtistProfile) => void;
  onBack: () => void;
}

export const BrandDealsApp: React.FC<BrandDealsAppProps> = ({ artist, onUpdateArtist, onBack }) => {
  const [activeTab, setActiveTab] = useState<'offers' | 'active' | 'completed' | 'staff' | 'loyalty'>('offers');
  const [selectedDeal, setSelectedDeal] = useState<BrandDeal | null>(null);
  const [negotiationResult, setNegotiationResult] = useState<{type: 'success' | 'failure', message: string} | null>(null);
  const [isNegotiating, setIsNegotiating] = useState(false);
  const [isUltimatum, setIsUltimatum] = useState(false);
  const [isBundling, setIsBundling] = useState(false);
  const [bundledDeal, setBundledDeal] = useState<BrandDeal | null>(null);
  const [counterTerms, setCounterTerms] = useState({
    upfront: 0,
    perPost: 0,
    posts: 0
  });

  const brandDeals = artist.brandDeals || [];
  const offers = brandDeals.filter(d => d.status === 'Offered');
  const activeDeals = brandDeals.filter(d => d.status === 'Active');
  const completedDeals = brandDeals.filter(d => d.status === 'Completed' || d.status === 'Rejected');

  const formatMoney = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0
    }).format(amount);
  };

  const calculateWalkAwayRisk = () => {
    if (!selectedDeal || !selectedDeal.originalTerms) return 0;
    const { upfrontPayout, payoutPerPost, postsRequired } = selectedDeal.originalTerms;
    
    const upfrontIncrease = (counterTerms.upfront - upfrontPayout) / upfrontPayout;
    const perPostIncrease = (counterTerms.perPost - payoutPerPost) / payoutPerPost;
    const postsDecrease = (postsRequired - counterTerms.posts) / postsRequired;
    
    // Risk factors: Upfront is heavy, perPost is medium, posts is medium
    let risk = (upfrontIncrease * 1.5) + (perPostIncrease * 1.0) + (postsDecrease * 0.8);
    
    // Agent tier reduces risk
    const agentTier = artist.agentTier || 'Novice';
    const agentType = artist.agentType || 'Standard';
    const legalTier = artist.legalTier || 'None';
    
    const riskMitigation = agentTier === 'Elite' ? 0.4 : agentTier === 'Professional' ? 0.2 : 0;
    const legalMitigation = legalTier === 'Powerhouse' ? 0.3 : legalTier === 'Freelance' ? 0.1 : 0;
    
    risk = risk * (1 - riskMitigation - legalMitigation);
    
    // Agent Specializations
    if (agentType === 'Shark') {
      risk *= 1.3; // 30% higher risk for the Shark
    }
    
    const riskValue = Math.min(Math.max(risk * 100, 0), 100);
    
    // Insider Info Perk: Professional+ see exact risk
    if (agentTier === 'Novice') {
      if (riskValue < 20) return "Very Low";
      if (riskValue < 40) return "Low";
      if (riskValue < 60) return "Moderate";
      if (riskValue < 80) return "High";
      return "Extreme";
    }
    
    return riskValue;
  };

  const handleSignDeal = () => {
    if (!selectedDeal) return;

    // Legal Counsel Perk: Clawback Protection
    if (!artist.legalTier || artist.legalTier === 'None') {
      if (Math.random() < 0.05) { // 5% chance of a bad contract
         setNegotiationResult({
           type: 'failure',
           message: "CLAWBACK DETECTED: Your lack of legal counsel led to a predatory clause. You've been fined $10,000 for 'unauthorized brand association'."
         });
         onUpdateArtist({
           ...artist,
           stats: { ...artist.stats, money: Math.max(0, artist.stats.money - 10000) }
         });
         return;
      }
    }

    const updatedDeals = brandDeals.map(deal => {
      if (deal.id === selectedDeal.id) {
        return { ...deal, status: 'Active' as const };
      }
      return deal;
    });

    const newTweet = {
      id: `brand-deal-signed-${Date.now()}`,
      authorHandle: 'PopBase',
      authorName: 'Pop Base',
      authorAvatar: "https://pbs.twimg.com/profile_images/1946594761130786816/_7KMjnaA_400x400.jpg",
      content: `It's official! ${artist.name} has signed a massive new deal with ${selectedDeal.brandName}. 💰✨`,
      timestamp: 'Just now',
      likes: Math.floor(artist.stats.followers * 0.03),
      retweets: Math.floor(artist.stats.followers * 0.008),
      replies: Math.floor(artist.stats.followers * 0.003),
      views: Math.floor(artist.stats.followers * 0.15),
      isVerified: true,
      media: selectedDeal.imageUrl || 'https://png.pngtree.com/png-vector/20220730/ourmid/pngtree-flat-vector-icon-for-apps-and-websites-depicting-a-business-contract-agreement-through-a-handshake-vector-png-image_47197996.jpg',
      headerMedia: artist.profilePic
    };

    onUpdateArtist({
      ...artist,
      stats: {
        ...artist.stats,
        money: artist.stats.money + selectedDeal.upfrontPayout
      },
      brandDeals: updatedDeals,
      tweets: [newTweet, ...(artist.tweets || [])]
    });

    setSelectedDeal(null);
    setNegotiationResult(null);
    setIsNegotiating(false);
    setActiveTab('active');
  };

  const handleRejectDeal = () => {
    if (!selectedDeal) return;

    const updatedDeals = brandDeals.map(deal => {
      if (deal.id === selectedDeal.id) {
        return { ...deal, status: 'Rejected' as const };
      }
      return deal;
    });

    onUpdateArtist({
      ...artist,
      brandDeals: updatedDeals
    });

    setSelectedDeal(null);
    setNegotiationResult(null);
    setIsNegotiating(false);
  };

  const finalizeNegotiation = () => {
    if (!selectedDeal) return;
    
    const riskResult = calculateWalkAwayRisk();
    const risk = typeof riskResult === 'number' ? riskResult : 
                riskResult === "Very Low" ? 10 : 
                riskResult === "Low" ? 30 : 
                riskResult === "Moderate" ? 50 : 
                riskResult === "High" ? 75 : 95;

    const moralePenalty = (100 - (artist.staffMorale || 100)) / 2;
    let isSuccess = Math.random() * 100 > (risk + moralePenalty);

    // Decrease morale on negotiation
    const moraleLoss = 5 + Math.floor(Math.random() * 10);
    const newMorale = Math.max((artist.staffMorale || 100) - moraleLoss, 0);

    // The Ultimatum Perk: 50/50 chance regardless of risk, but doubles payout
    if (isUltimatum) {
      isSuccess = Math.random() > 0.5;
    }

    if (isSuccess) {
      const hasIntimidatorsBonus = (artist.agentType === 'Shark' && artist.legalTier === 'Powerhouse');
      const chemistryMult = hasIntimidatorsBonus ? 1.1 : 1.0;
      const multiplier = (isUltimatum ? 2 : 1) * chemistryMult;
      
      const updatedDeals = brandDeals.map(d => {
        if (d.id === selectedDeal.id || (isBundling && bundledDeal && d.id === bundledDeal.id)) {
          return { 
            ...d, 
            upfrontPayout: counterTerms.upfront * multiplier, 
            payoutPerPost: counterTerms.perPost * multiplier,
            postsRequired: counterTerms.posts,
            negotiated: true 
          };
        }
        return d;
      });
      onUpdateArtist({ ...artist, brandDeals: updatedDeals, staffMorale: newMorale });
      
      setSelectedDeal({ 
        ...selectedDeal, 
        upfrontPayout: counterTerms.upfront * multiplier, 
        payoutPerPost: counterTerms.perPost * multiplier,
        postsRequired: counterTerms.posts,
        negotiated: true 
      });
      
      setNegotiationResult({ 
        type: 'success', 
        message: isUltimatum 
          ? `ULTIMATUM ACCEPTED! The brand was intimidated by your agent and doubled the terms!` 
          : isBundling 
            ? `BUNDLE DEAL SECURED! Both brands have agreed to the updated terms.`
            : `The brand accepted your counter-offer! Terms have been updated.` 
      });
      setIsNegotiating(false);
      setIsUltimatum(false);
      setIsBundling(false);
    } else {
      const updatedDeals = brandDeals.map(d => {
        if (d.id === selectedDeal.id || (isBundling && bundledDeal && d.id === bundledDeal.id)) {
          return { ...d, status: 'Rejected' as const };
        }
        return d;
      });
      onUpdateArtist({ ...artist, brandDeals: updatedDeals });
      setNegotiationResult({ 
        type: 'failure', 
        message: isUltimatum 
          ? `THE ULTIMATUM FAILED. The brand took offense and walked away from the table immediately.`
          : `The brand felt your demands were unreasonable and has walked away from the deal.` 
      });
      setIsNegotiating(false);
      setIsUltimatum(false);
      setIsBundling(false);
    }
  };

  const startNegotiation = () => {
    if (!selectedDeal) return;
    setCounterTerms({
      upfront: selectedDeal.upfrontPayout,
      perPost: selectedDeal.payoutPerPost || 0,
      posts: selectedDeal.postsRequired || 0
    });
    setIsNegotiating(true);
  };

  const handleUpgradeAgent = (type?: AgentType) => {
    const currentTier = artist.agentTier || 'Novice';
    let cost = 0;
    let newTier: AgentTier = 'Novice';
    let newType: AgentType = artist.agentType || 'Standard';

    if (currentTier === 'Novice') {
      cost = 100000;
      newTier = 'Professional';
    } else if (currentTier === 'Professional') {
      cost = 1000000;
      newTier = 'Elite';
      newType = type || 'Standard';
    } else if (currentTier === 'Elite' && type) {
      cost = 500000;
      newTier = 'Elite';
      newType = type;
    } else {
      return;
    }

    if (artist.stats.money >= cost) {
      onUpdateArtist({
        ...artist,
        agentTier: newTier,
        agentType: newType,
        stats: { ...artist.stats, money: artist.stats.money - cost }
      });
    }
  };

  const handleUpgradeLegal = (tier: LegalTier) => {
    let cost = tier === 'Freelance' ? 50000 : 500000;
    if (artist.stats.money >= cost) {
      onUpdateArtist({
        ...artist,
        legalTier: tier,
        stats: { ...artist.stats, money: artist.stats.money - cost }
      });
    }
  };

  const handleUpgradeAnalyst = (tier: AnalystTier) => {
    let cost = tier === 'Junior' ? 75000 : 750000;
    if (artist.stats.money >= cost) {
      onUpdateArtist({
        ...artist,
        analystTier: tier,
        stats: { ...artist.stats, money: artist.stats.money - cost }
      });
    }
  };

  const handleUpgradeOffice = () => {
    const current = artist.officeTier || 'Home Office';
    let cost = current === 'Home Office' ? 250000 : 2500000;
    let next: OfficeTier = current === 'Home Office' ? 'Boutique Agency' : 'Global Firm';
    
    if (artist.stats.money >= cost) {
      onUpdateArtist({
        ...artist,
        officeTier: next,
        stats: { ...artist.stats, money: artist.stats.money - cost }
      });
    }
  };

  const getDealIcon = (type: BrandDeal['type']) => {
    switch (type) {
      case 'Virtual Concert': return <Icons.Gamepad2 className="w-6 h-6 text-purple-400" />;
      case 'Luxury Ambassador': return <Icons.Gem className="w-6 h-6 text-amber-400" />;
      case 'Commercial Campaign': return <Icons.Tv className="w-6 h-6 text-blue-400" />;
      case 'Social Media Sponsor': return <Icons.Smartphone className="w-6 h-6 text-pink-400" />;
      case 'Fashion Collab': return <Icons.Package className="w-6 h-6 text-orange-400" />;
    }
  };

  return (
    <div className="h-full w-full bg-[#050507] text-zinc-100 flex flex-col font-sans overflow-hidden select-none relative">
      <div className="flex-1 w-full max-w-[430px] mx-auto bg-black border-x border-white/10 shadow-2xl flex flex-col overflow-hidden relative">
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-3.5 border-b border-white/10 bg-black shrink-0 z-10 relative gap-2">
        <div className="absolute inset-0 bg-gradient-to-r from-blue-500/10 to-purple-500/10 pointer-events-none" />
        <div className="flex items-center gap-2.5 relative z-10 min-w-0">
          <button onClick={onBack} className="p-2 hover:bg-white/10 rounded-full transition-colors shrink-0">
            <Icons.ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="text-lg font-bold tracking-tight bg-gradient-to-r from-white to-zinc-400 bg-clip-text text-transparent truncate">Talent Agency</h1>
            <p className="text-[11px] text-zinc-400 font-medium truncate">Manage brand partnerships</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 bg-white/5 border border-white/10 px-3 py-1.5 rounded-full relative z-10 shadow-lg backdrop-blur-md shrink-0">
          <Icons.DollarSign className="w-3.5 h-3.5 text-green-400" />
          <span className="font-bold text-xs text-green-50">{formatMoney(artist.stats.money)}</span>
        </div>
      </header>

      {/* Tabs */}
      <div className="flex px-3 pt-2.5 gap-5 border-b border-white/10 shrink-0 overflow-x-auto custom-scroll bg-black/50 backdrop-blur-sm relative z-10">
        {(['offers', 'active', 'completed', 'staff', 'loyalty'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`pb-3 text-xs font-bold capitalize transition-colors relative whitespace-nowrap ${
              activeTab === tab ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'
            }`}
          >
            {tab}
            {tab === 'offers' && offers.length > 0 && (
              <span className="ml-1.5 bg-blue-500 text-white text-[9px] px-1.5 py-0.5 rounded-full shadow-[0_0_10px_rgba(59,130,246,0.5)]">
                {offers.length}
              </span>
            )}
            {activeTab === tab && (
              <motion.div 
                layoutId="agencyTabIndicator"
                className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-blue-500 to-purple-500"
              />
            )}
          </button>
        ))}
      </div>

      {/* Content */}
      <main className="flex-1 overflow-y-auto p-4 bg-gradient-to-b from-black to-zinc-950 relative">
        <div className="flex flex-col gap-4 relative z-10 pb-10">
          
          {/* Brand Value Stats */}
          <div className="grid grid-cols-2 gap-2.5 mb-2">
            <div className="bg-white/5 border border-white/10 rounded-2xl p-3 flex flex-col items-center justify-center text-center backdrop-blur-sm">
              <Icons.DollarSign className="w-5 h-5 text-green-400 mb-1" />
              <div className="text-lg font-bold text-white">{formatMoney(artist.brandDeals?.filter(d => d.status === 'Completed').reduce((sum, d) => sum + d.upfrontPayout, 0) || 0)}</div>
              <div className="text-[9px] text-zinc-400 uppercase tracking-widest mt-0.5">Total Earned</div>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-2xl p-3 flex flex-col items-center justify-center text-center backdrop-blur-sm">
              <Icons.Briefcase className="w-5 h-5 text-blue-400 mb-1" />
              <div className="text-lg font-bold text-white">{artist.brandDeals?.filter(d => d.status === 'Completed').length || 0}</div>
              <div className="text-[9px] text-zinc-400 uppercase tracking-widest mt-0.5">Deals Completed</div>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-2xl p-3 flex flex-col items-center justify-center text-center backdrop-blur-sm">
              <Icons.Star className="w-5 h-5 text-yellow-400 mb-1" />
              <div className="text-lg font-bold text-white">{Object.keys(artist.brandRelationships || {}).length}</div>
              <div className="text-[9px] text-zinc-400 uppercase tracking-widest mt-0.5">Brand Partners</div>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-2xl p-3 flex flex-col items-center justify-center text-center backdrop-blur-sm">
              <Icons.TrendingUp className="w-5 h-5 text-purple-400 mb-1" />
              <div className="text-lg font-bold text-white">
                {artist.agentTier === 'Elite' ? 'High' : artist.agentTier === 'Professional' ? 'Medium' : 'Low'}
              </div>
              <div className="text-[9px] text-zinc-400 uppercase tracking-widest mt-0.5">Market Appeal</div>
            </div>
          </div>

          {activeTab === 'offers' && (
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-4"
            >
              {offers.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-14 px-4 text-center bg-white/5 border border-white/10 rounded-3xl backdrop-blur-sm">
                  <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mb-4 shadow-inner relative">
                    <Icons.Inbox className="w-8 h-8 text-zinc-600" />
                    <div className="absolute inset-0 bg-blue-500/5 blur-2xl rounded-full" />
                  </div>
                  <h3 className="text-lg font-black text-white italic tracking-tight uppercase">No Pending Offers</h3>
                  <p className="text-xs text-zinc-500 max-w-xs mt-2 leading-relaxed font-medium">
                    Keep growing your fanbase and releasing hit songs to attract brand deals.
                  </p>
                </div>
              ) : (
                offers.map((deal, idx) => (
                  <motion.div 
                    key={deal.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: idx * 0.1 }}
                    className="bg-gradient-to-br from-zinc-900 to-black border border-white/10 rounded-2xl p-4 flex flex-col gap-3.5 hover:border-white/20 transition-all group shadow-2xl relative overflow-hidden"
                  >
                    <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/5 blur-3xl rounded-full -mr-16 -mt-16 group-hover:bg-blue-500/10 transition-colors" />
                    
                    <div className="flex items-center gap-3.5 relative z-10">
                      <div className="w-16 h-16 rounded-xl bg-black/50 overflow-hidden shrink-0 flex items-center justify-center border border-white/10 shadow-xl relative">
                        {deal.imageUrl ? (
                          <img src={deal.imageUrl} alt={deal.brandName} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                        ) : (
                          getDealIcon(deal.type)
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <h3 className="font-black text-lg text-white tracking-tight italic uppercase truncate">{deal.brandName}</h3>
                        <div className="inline-block mt-1 px-2.5 py-0.5 bg-blue-500/10 border border-blue-500/20 rounded-full">
                          <span className="text-[9px] font-black text-blue-400 uppercase tracking-widest">
                            {deal.type}
                          </span>
                        </div>
                      </div>
                    </div>

                    <p className="text-xs text-zinc-400 line-clamp-2 leading-relaxed font-medium relative z-10">{deal.description}</p>
                      
                    <div className="grid grid-cols-3 gap-2 relative z-10">
                      <div className="flex items-center gap-1.5 bg-white/5 px-2.5 py-2 rounded-xl border border-white/5">
                        <Icons.DollarSign className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <div className="flex flex-col min-w-0">
                          <span className="text-[8px] font-black text-zinc-500 uppercase tracking-wider">Upfront</span>
                          <span className="text-xs font-black text-white truncate">{formatMoney(deal.upfrontPayout)}</span>
                        </div>
                      </div>
                      {deal.payoutPerPost ? (
                        <div className="flex items-center gap-1.5 bg-white/5 px-2.5 py-2 rounded-xl border border-white/5">
                          <Icons.Smartphone className="w-3.5 h-3.5 text-pink-400 shrink-0" />
                          <div className="flex flex-col min-w-0">
                            <span className="text-[8px] font-black text-zinc-500 uppercase tracking-wider">Per Post</span>
                            <span className="text-xs font-black text-white truncate">{formatMoney(deal.payoutPerPost)}</span>
                          </div>
                        </div>
                      ) : <div />}
                      <div className="flex items-center gap-1.5 bg-white/5 px-2.5 py-2 rounded-xl border border-white/5">
                        <Icons.Clock className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                        <div className="flex flex-col min-w-0">
                          <span className="text-[8px] font-black text-zinc-500 uppercase tracking-wider">Term</span>
                          <span className="text-xs font-black text-white truncate">{deal.durationDays}d</span>
                        </div>
                      </div>
                    </div>

                    <button 
                      onClick={() => setSelectedDeal(deal)}
                      className="w-full bg-white text-black px-6 py-3 rounded-xl font-black text-xs uppercase tracking-widest hover:bg-zinc-200 transition-all shadow-xl relative z-10"
                    >
                      Review Offer
                    </button>
                  </motion.div>
                ))
              )}
            </motion.div>
          )}

          {activeTab === 'active' && (
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-4"
            >
              {activeDeals.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-14 px-4 text-center bg-white/5 border border-white/10 rounded-3xl backdrop-blur-sm">
                  <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mb-4 shadow-inner relative">
                    <Icons.Briefcase className="w-8 h-8 text-zinc-600" />
                    <div className="absolute inset-0 bg-purple-500/5 blur-2xl rounded-full" />
                  </div>
                  <h3 className="text-lg font-black text-white italic tracking-tight uppercase">No Active Deals</h3>
                  <p className="text-xs text-zinc-500 max-w-xs mt-2 leading-relaxed font-medium">
                    You don't have any active sponsorships right now. Check your offers!
                  </p>
                </div>
              ) : (
                activeDeals.map((deal, idx) => (
                  <motion.div 
                    key={deal.id}
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: idx * 0.1 }}
                    className="bg-gradient-to-br from-zinc-900 to-black border border-white/10 rounded-2xl p-4 pl-5 flex flex-col gap-4 relative overflow-hidden shadow-2xl group"
                  >
                    <div className="absolute top-0 left-0 w-1.5 h-full bg-gradient-to-b from-blue-500 via-purple-500 to-pink-500" />
                    <div className="absolute top-0 right-0 w-40 h-40 bg-purple-500/5 blur-[80px] rounded-full -mr-20 -mt-20" />
                    
                    <div className="flex items-start justify-between gap-2 relative z-10">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-14 h-14 rounded-xl bg-black/50 overflow-hidden shrink-0 flex items-center justify-center border border-white/10 shadow-xl">
                          {deal.imageUrl ? (
                            <img src={deal.imageUrl} alt={deal.brandName} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                          ) : (
                            getDealIcon(deal.type)
                          )}
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-black text-lg text-white tracking-tight italic uppercase truncate">{deal.brandName}</h3>
                          <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                            <span className="text-[9px] font-black text-zinc-500 uppercase tracking-wider">{deal.type}</span>
                            <span className="w-1 h-1 bg-zinc-700 rounded-full" />
                            <span className="text-[9px] font-black text-emerald-400 uppercase tracking-wider">Active</span>
                          </div>
                        </div>
                      </div>
                      <div className="text-right bg-black/60 px-3 py-2 rounded-xl border border-white/10 shrink-0">
                        <div className="text-sm font-black text-blue-400 italic tracking-tight">{deal.daysLeft} <span className="text-[9px] uppercase text-zinc-500 not-italic">Days</span></div>
                        <div className="text-[9px] font-black text-zinc-500 uppercase mt-0.5">{deal.durationDays}d term</div>
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-1 gap-3 relative z-10">
                      <div className="bg-white/5 rounded-2xl p-3.5 border border-white/5">
                        <h4 className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em] mb-2.5 flex items-center gap-1.5">
                          <Icons.Award className="w-3 h-3" /> Contract Perks
                        </h4>
                        <ul className="space-y-2">
                          {deal.perks.map((perk, i) => (
                            <li key={i} className="text-xs flex items-start gap-2">
                              <Icons.CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                              <span className="text-zinc-300 font-medium leading-relaxed">{perk}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="bg-white/5 rounded-2xl p-3.5 border border-white/5">
                        <div className="flex justify-between items-center mb-2.5">
                          <h4 className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.15em] flex items-center gap-1.5">
                            <Icons.Smartphone className="w-3 h-3" /> Campaign Progress
                          </h4>
                          <span className="text-xs font-black text-white italic">{deal.postsCompleted || 0} / {deal.postsRequired} <span className="text-[9px] uppercase text-zinc-500 not-italic">Posts</span></span>
                        </div>
                        
                        <div className="h-2.5 bg-black/50 rounded-full overflow-hidden mb-3 border border-white/5 p-0.5">
                          <motion.div 
                            initial={{ width: 0 }}
                            animate={{ width: `${((deal.postsCompleted || 0) / deal.postsRequired) * 100}%` }}
                            className="h-full bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500 rounded-full shadow-[0_0_20px_rgba(168,85,247,0.4)]" 
                          />
                        </div>
                        
                        {deal.engagementTarget && (
                          <div className="p-3 bg-blue-500/10 border border-blue-500/20 rounded-xl relative overflow-hidden">
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-[9px] font-black uppercase tracking-widest text-blue-400 italic">Performance Bonus</span>
                              <span className="text-xs font-black text-emerald-400">{formatMoney(deal.performanceBonus || 0)}</span>
                            </div>
                            <div className="text-[11px] text-zinc-400 font-medium">
                              Target: <span className="text-white font-bold">{deal.engagementTarget.toLocaleString()}</span> likes per post.
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col gap-3 pt-3 border-t border-white/5 relative z-10">
                      <div className="flex items-center justify-between">
                        <div className="flex flex-col">
                          <span className="text-[8px] font-black text-zinc-600 uppercase tracking-widest">Base Payout</span>
                          <span className="text-base font-black text-white italic">{formatMoney(deal.upfrontPayout)}</span>
                        </div>
                        <div className="flex flex-col text-right">
                          <span className="text-[8px] font-black text-zinc-600 uppercase tracking-widest">Per Post</span>
                          <span className="text-base font-black text-white italic">{formatMoney(deal.payoutPerPost || 0)}</span>
                        </div>
                      </div>
                      
                      <div className="px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-[10px] font-black text-zinc-400 uppercase tracking-wider flex items-center justify-center gap-2">
                        <Icons.Instagram className="w-3 h-3" /> Post from Instagram Tab
                      </div>
                    </div>
                  </motion.div>
                ))
              )}
            </motion.div>
          )}

          {activeTab === 'completed' && (
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-3"
            >
              {completedDeals.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-14 px-4 text-center bg-white/5 border border-white/10 rounded-3xl backdrop-blur-xl">
                  <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mb-4 shadow-inner border border-white/5">
                    <Icons.History className="w-8 h-8 text-zinc-600" />
                  </div>
                  <h3 className="text-lg font-black text-white tracking-tight uppercase italic">No Deal History</h3>
                  <p className="text-zinc-500 text-xs mt-1.5 max-w-xs mx-auto">Your completed sponsorships and past partnerships will appear here.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2.5">
                  {completedDeals.map((deal, index) => (
                    <motion.div 
                      key={deal.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.05 }}
                      className="group bg-zinc-900/40 border border-white/5 rounded-2xl p-3.5 flex items-center justify-between gap-2.5 hover:bg-zinc-900/60 hover:border-white/10 transition-all"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-12 h-12 rounded-xl bg-black/50 overflow-hidden shrink-0 flex items-center justify-center grayscale group-hover:grayscale-0 transition-all border border-white/5">
                          {deal.imageUrl ? (
                            <img src={deal.imageUrl} alt={deal.brandName} className="w-full h-full object-cover opacity-60 group-hover:opacity-100 transition-opacity" />
                          ) : (
                            <div className="text-zinc-600 group-hover:text-zinc-400 transition-colors">
                              {getDealIcon(deal.type)}
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-black text-sm text-white tracking-tight group-hover:text-blue-400 transition-colors truncate">{deal.brandName}</h3>
                          <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                            <span className="text-[9px] text-zinc-500 font-black uppercase tracking-wider">{deal.type}</span>
                            <span className="w-1 h-1 bg-zinc-700 rounded-full" />
                            <span className="text-[9px] text-zinc-400 font-bold">{deal.durationDays}d</span>
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className={`text-[9px] font-black uppercase tracking-wider mb-0.5 ${deal.status === 'Completed' ? 'text-emerald-400' : 'text-rose-500'}`}>
                          {deal.status}
                        </div>
                        <div className="text-sm font-black text-white tabular-nums tracking-tighter">
                          {formatMoney(deal.upfrontPayout)}
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </motion.div>
          )}
          {activeTab === 'staff' && (
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col gap-5"
            >
              {/* Office & Morale Header */}
              <div className="grid grid-cols-1 gap-4">
                <motion.div 
                  className="bg-gradient-to-br from-zinc-900 via-zinc-900 to-black border border-white/10 rounded-3xl p-5 shadow-2xl relative overflow-hidden group"
                >
                  <div className="absolute top-0 right-0 w-36 h-36 bg-blue-500/10 blur-[60px] rounded-full -mr-16 -mt-16" />
                  <div className="flex items-center gap-4 relative z-10">
                    <div className="w-14 h-14 bg-blue-500/10 rounded-2xl flex items-center justify-center border border-blue-500/20 shadow-xl shrink-0">
                      <Icons.Briefcase className="w-7 h-7 text-blue-400" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-2xl font-black text-white tracking-tighter uppercase italic leading-none">The Agency</h2>
                      <div className="flex items-center gap-2 mt-2 flex-wrap">
                        <span className="px-2.5 py-0.5 bg-blue-500/20 text-blue-400 text-[9px] font-black uppercase tracking-wider rounded-full border border-blue-500/30">
                          {artist.officeTier || 'Home Office'}
                        </span>
                        <span className="text-zinc-500 text-[10px] font-black uppercase tracking-wider">
                          {artist.officeTier === 'Global Firm' ? '5' : artist.officeTier === 'Boutique Agency' ? '3' : '1'} Slots
                        </span>
                      </div>
                    </div>
                  </div>
                  
                  {artist.officeTier !== 'Global Firm' && (
                    <button 
                      onClick={handleUpgradeOffice}
                      disabled={artist.stats.money < (artist.officeTier === 'Boutique Agency' ? 2500000 : 250000)}
                      className="mt-5 w-full py-3.5 bg-white text-black rounded-xl font-black text-xs uppercase tracking-wider hover:bg-blue-400 hover:text-white transition-all disabled:opacity-20 shadow-xl"
                    >
                      Upgrade Office ({formatMoney(artist.officeTier === 'Boutique Agency' ? 2500000 : 250000)})
                    </button>
                  )}
                </motion.div>

                <motion.div 
                  className="bg-gradient-to-br from-zinc-900 via-zinc-900 to-black border border-white/10 rounded-3xl p-5 shadow-2xl relative overflow-hidden group"
                >
                  <div className="absolute top-0 right-0 w-36 h-36 bg-emerald-500/10 blur-[60px] rounded-full -mr-16 -mt-16" />
                  <div className="flex items-center justify-between mb-4 relative z-10 gap-2">
                    <div>
                      <h3 className="text-lg font-black text-white tracking-tight uppercase italic">Staff Morale</h3>
                      <p className="text-zinc-500 text-[11px] font-bold mt-0.5">High morale ensures better negotiation results.</p>
                    </div>
                    <div className="text-3xl font-black text-emerald-400 italic tracking-tighter shrink-0">
                      {artist.staffMorale || 100}<span className="text-lg opacity-50">%</span>
                    </div>
                  </div>
                  <div className="h-3.5 bg-black/60 rounded-full overflow-hidden border border-white/5 p-0.5 relative z-10 shadow-inner">
                    <motion.div 
                      initial={{ width: 0 }}
                      animate={{ width: `${artist.staffMorale || 100}%` }}
                      className={`h-full rounded-full bg-gradient-to-r ${
                        (artist.staffMorale || 100) > 70 ? 'from-emerald-500 to-green-400' :
                        (artist.staffMorale || 100) > 30 ? 'from-amber-500 to-orange-400' :
                        'from-red-600 to-rose-500'
                      } shadow-[0_0_20px_rgba(16,185,129,0.4)]`}
                    />
                  </div>
                  <div className="mt-3 flex justify-between text-[9px] font-black uppercase tracking-wider text-zinc-600">
                    <span>Critical Burnout</span>
                    <span>Peak Efficiency</span>
                  </div>
                </motion.div>
              </div>

              {/* Chemistry Bonuses */}
              {(artist.agentType === 'Shark' && artist.legalTier === 'Powerhouse') && (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="bg-gradient-to-r from-amber-500/10 to-transparent border border-amber-500/30 rounded-2xl p-4 flex items-center gap-3.5 shadow-[0_0_50px_rgba(245,158,11,0.1)] relative overflow-hidden"
                >
                  <div className="absolute inset-0 bg-amber-500/5 animate-pulse" />
                  <div className="w-12 h-12 bg-amber-500/20 rounded-xl flex items-center justify-center border border-amber-500/40 shadow-xl relative z-10 shrink-0">
                    <Icons.Zap className="w-6 h-6 text-amber-400 fill-amber-400/20" />
                  </div>
                  <div className="relative z-10">
                    <h4 className="text-amber-400 font-black uppercase tracking-tight text-sm italic">War Room: The Intimidators</h4>
                    <p className="text-amber-200/70 text-xs font-medium mt-0.5">Shark Agent + Powerhouse Lawyer grants <span className="text-amber-300 font-black">+10% Payouts</span>.</p>
                  </div>
                </motion.div>
              )}

              {/* Staff Roles Grid */}
              <div className="grid grid-cols-1 gap-5">
                {/* Agent Section */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2.5 px-1">
                    <div className="w-8 h-8 rounded-full bg-blue-500/10 flex items-center justify-center border border-blue-500/20">
                      <Icons.Users className="w-4 h-4 text-blue-400" />
                    </div>
                    <h3 className="text-[11px] font-black text-zinc-500 uppercase tracking-[0.2em]">Primary Agent</h3>
                  </div>
                  
                  {artist.agentTier === 'Elite' ? (
                    <div className="flex flex-col gap-3">
                      {[
                        { type: 'Shark', icon: Icons.Zap, color: 'red', label: 'The Shark', desc: 'Aggressive Negotiator', perks: ['+20% Payouts', 'Unlocks Ultimatum', 'Higher Risk'] },
                        { type: 'PR Maven', icon: Icons.Star, color: 'pink', label: 'PR Maven', desc: 'Relationship Expert', perks: ['2x Loyalty Growth', 'Reduced Sell-Out', 'Standard Pay'] },
                        { type: 'Scout', icon: Icons.Map, color: 'emerald', label: 'The Scout', desc: 'Trend Hunter', perks: ['3x Luxury Deals', 'Exclusive Collabs', 'Lower Base Pay'] }
                      ].map(spec => (
                        <motion.button
                          key={spec.type}
                          whileTap={{ scale: 0.98 }}
                          onClick={() => handleUpgradeAgent(spec.type as AgentType)}
                          className={`p-4 rounded-2xl border text-left transition-all relative overflow-hidden group ${
                            artist.agentType === spec.type 
                              ? `bg-${spec.color}-500/10 border-${spec.color}-500/50 shadow-xl` 
                              : 'bg-zinc-900/40 border-white/5 hover:border-white/20'
                          }`}
                        >
                          <div className="flex items-center gap-3 mb-3">
                            <div className={`w-10 h-10 rounded-xl flex items-center justify-center bg-${spec.color}-500/20 border border-${spec.color}-500/30`}>
                              <spec.icon className={`w-5 h-5 text-${spec.color}-400`} />
                            </div>
                            <div className="min-w-0 pr-14">
                              <h4 className="font-black text-white text-base uppercase tracking-tight italic">{spec.label}</h4>
                              <p className="text-[9px] text-zinc-500 font-black uppercase tracking-wider">{spec.desc}</p>
                            </div>
                          </div>
                          <ul className="space-y-1.5">
                            {spec.perks.map((p, i) => (
                              <li key={i} className="flex items-center gap-2 text-xs text-zinc-400 font-bold">
                                <Icons.Check className={`w-3.5 h-3.5 text-${spec.color}-400`} /> {p}
                              </li>
                            ))}
                          </ul>
                          {artist.agentType === spec.type && (
                            <div className={`absolute top-4 right-4 px-2.5 py-0.5 bg-${spec.color}-500/20 text-${spec.color}-400 text-[9px] font-black uppercase tracking-wider rounded-full border border-${spec.color}-500/30`}>
                              Active
                            </div>
                          )}
                        </motion.button>
                      ))}
                    </div>
                  ) : (
                    <div className="bg-zinc-900/40 border border-white/5 rounded-3xl p-5 text-center backdrop-blur-xl">
                      <div className="w-14 h-14 bg-white/5 rounded-full flex items-center justify-center mx-auto mb-3 border border-white/5">
                        <Icons.Lock className="w-7 h-7 text-zinc-700" />
                      </div>
                      <h4 className="text-base font-black text-white uppercase italic tracking-tight mb-1.5">Elite Tier Required</h4>
                      <p className="text-zinc-500 text-xs mb-4 max-w-[240px] mx-auto">Upgrade your agent to Elite to unlock specialized tactics.</p>
                      <button 
                        onClick={() => handleUpgradeAgent()}
                        disabled={artist.stats.money < (artist.agentTier === 'Professional' ? 1000000 : 100000)}
                        className="w-full py-3 bg-white text-black rounded-xl font-black text-xs uppercase tracking-wider hover:bg-blue-400 hover:text-white transition-all disabled:opacity-20 shadow-xl"
                      >
                        {artist.agentTier === 'Professional' ? 'Upgrade to Elite ($1M)' : 'Upgrade to Professional ($100k)'}
                      </button>
                    </div>
                  )}
                </div>

                {/* Legal Counsel Section */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2.5 px-1">
                    <div className="w-8 h-8 rounded-full bg-purple-500/10 flex items-center justify-center border border-purple-500/20">
                      <Icons.Award className="w-4 h-4 text-purple-400" />
                    </div>
                    <h3 className="text-[11px] font-black text-zinc-500 uppercase tracking-[0.2em]">Legal Counsel</h3>
                  </div>
                  
                  {(artist.officeTier === 'Boutique Agency' || artist.officeTier === 'Global Firm') ? (
                    <div className="flex flex-col gap-3">
                      {[
                        { tier: 'Freelance', label: 'Freelance Legal Aid', cost: 50000, perks: ['-10% Walk Away Risk', 'Basic Protection'] },
                        { tier: 'Powerhouse', label: 'Park Avenue Powerhouse', cost: 500000, perks: ['-30% Walk Away Risk', 'Clawback Immunity', 'Unlocks Chemistry'] }
                      ].map(legal => (
                        <motion.button
                          key={legal.tier}
                          whileTap={{ scale: 0.98 }}
                          onClick={() => handleUpgradeLegal(legal.tier as LegalTier)}
                          disabled={artist.legalTier === legal.tier || (legal.tier === 'Powerhouse' && artist.legalTier !== 'Freelance')}
                          className={`p-4 rounded-2xl border text-left transition-all relative overflow-hidden group ${
                            artist.legalTier === legal.tier 
                              ? 'bg-purple-500/10 border-purple-500/50 shadow-xl' 
                              : 'bg-zinc-900/40 border-white/5 hover:border-white/20'
                          }`}
                        >
                          <h4 className="font-black text-white text-base uppercase tracking-tight italic mb-3">{legal.label}</h4>
                          <ul className="space-y-1.5 mb-4">
                            {legal.perks.map((p, i) => (
                              <li key={i} className="flex items-center gap-2 text-xs text-zinc-400 font-bold">
                                <Icons.Check className="w-3.5 h-3.5 text-purple-400" /> {p}
                              </li>
                            ))}
                          </ul>
                          {artist.legalTier === legal.tier ? (
                            <div className="w-full py-2.5 bg-purple-500/20 text-purple-400 text-[10px] font-black uppercase tracking-wider rounded-xl border border-purple-500/30 text-center">
                              Hired
                            </div>
                          ) : (
                            <div className="w-full py-2.5 bg-white/5 text-white text-[10px] font-black uppercase tracking-wider rounded-xl border border-white/10 text-center group-hover:bg-purple-500 group-hover:border-purple-400 transition-all">
                              Hire ({formatMoney(legal.cost)})
                            </div>
                          )}
                        </motion.button>
                      ))}
                    </div>
                  ) : (
                    <div className="bg-zinc-900/40 border border-white/5 rounded-3xl p-5 text-center backdrop-blur-xl">
                      <div className="w-14 h-14 bg-white/5 rounded-full flex items-center justify-center mx-auto mb-3 border border-white/5">
                        <Icons.Lock className="w-7 h-7 text-zinc-700" />
                      </div>
                      <h4 className="text-base font-black text-white uppercase italic tracking-tight mb-1.5">Boutique Required</h4>
                      <p className="text-zinc-500 text-xs max-w-[240px] mx-auto">Upgrade your office to Boutique Agency to hire legal counsel.</p>
                    </div>
                  )}
                </div>

                {/* Data Analyst Section */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2.5 px-1">
                    <div className="w-8 h-8 rounded-full bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20">
                      <Icons.Activity className="w-4 h-4 text-emerald-400" />
                    </div>
                    <h3 className="text-[11px] font-black text-zinc-500 uppercase tracking-[0.2em]">Data Analyst</h3>
                  </div>
                  
                  {artist.officeTier === 'Global Firm' ? (
                    <div className="flex flex-col gap-3">
                      {[
                        { tier: 'Junior', label: 'Junior ROI Analyst', cost: 75000, perks: ['Success Probabilities', 'Basic ROI Reports'] },
                        { tier: 'Senior', label: 'Senior Market Strategist', cost: 750000, perks: ['Exact Success %', 'Predict Trending Brands', 'Max ROI Optimization'] }
                      ].map(analyst => (
                        <motion.button
                          key={analyst.tier}
                          whileTap={{ scale: 0.98 }}
                          onClick={() => handleUpgradeAnalyst(analyst.tier as AnalystTier)}
                          disabled={artist.analystTier === analyst.tier || (analyst.tier === 'Senior' && artist.analystTier !== 'Junior')}
                          className={`p-4 rounded-2xl border text-left transition-all relative overflow-hidden group ${
                            artist.analystTier === analyst.tier 
                              ? 'bg-emerald-500/10 border-emerald-500/50 shadow-xl' 
                              : 'bg-zinc-900/40 border-white/5 hover:border-white/20'
                          }`}
                        >
                          <h4 className="font-black text-white text-base uppercase tracking-tight italic mb-3">{analyst.label}</h4>
                          <ul className="space-y-1.5 mb-4">
                            {analyst.perks.map((p, i) => (
                              <li key={i} className="flex items-center gap-2 text-xs text-zinc-400 font-bold">
                                <Icons.Check className="w-3.5 h-3.5 text-emerald-400" /> {p}
                              </li>
                            ))}
                          </ul>
                          {artist.analystTier === analyst.tier ? (
                            <div className="w-full py-2.5 bg-emerald-500/20 text-emerald-400 text-[10px] font-black uppercase tracking-wider rounded-xl border border-emerald-500/30 text-center">
                              Hired
                            </div>
                          ) : (
                            <div className="w-full py-2.5 bg-white/5 text-white text-[10px] font-black uppercase tracking-wider rounded-xl border border-white/10 text-center group-hover:bg-emerald-500 group-hover:border-emerald-400 transition-all">
                              Hire ({formatMoney(analyst.cost)})
                            </div>
                          )}
                        </motion.button>
                      ))}
                      
                      {artist.trendingBrandGenre && (
                        <motion.div 
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl shadow-xl relative overflow-hidden"
                        >
                          <div className="text-[10px] font-black uppercase tracking-widest text-emerald-400 mb-1 flex items-center gap-1.5">
                            <Icons.TrendingUp size={12} /> Market Prediction
                          </div>
                          <div className="text-xs text-white font-bold italic leading-relaxed">
                            "{artist.trendingBrandGenre}" brands are currently trending. Expect higher engagement from these deals.
                          </div>
                        </motion.div>
                      )}
                    </div>
                  ) : (
                    <div className="bg-zinc-900/40 border border-white/5 rounded-3xl p-5 text-center backdrop-blur-xl">
                      <div className="w-14 h-14 bg-white/5 rounded-full flex items-center justify-center mx-auto mb-3 border border-white/5">
                        <Icons.Lock className="w-7 h-7 text-zinc-700" />
                      </div>
                      <h4 className="text-base font-black text-white uppercase italic tracking-tight mb-1.5">Global Firm Required</h4>
                      <p className="text-zinc-500 text-xs max-w-[240px] mx-auto">Upgrade your office to Global Firm to hire data analysts.</p>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'loyalty' && (
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col gap-4"
            >
              <div className="bg-gradient-to-br from-zinc-900 via-zinc-900 to-black border border-white/10 rounded-3xl p-4 backdrop-blur-3xl shadow-2xl relative overflow-hidden">
                <div className="flex items-center gap-3.5 mb-5 relative z-10">
                  <div className="w-12 h-12 bg-gradient-to-br from-pink-500 to-rose-600 rounded-2xl flex items-center justify-center shadow-xl shadow-pink-500/20 border border-pink-400/30 shrink-0">
                    <Icons.Star className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h2 className="text-xl font-black text-white tracking-tighter uppercase italic leading-none">Brand Loyalty</h2>
                    <p className="text-zinc-400 text-[11px] mt-1 font-medium">Build long-term relationships for passive income and perks.</p>
                  </div>
                </div>

                {(!artist.brandRelationships || Object.keys(artist.brandRelationships).length === 0) ? (
                  <div className="text-center py-12 px-4 bg-white/5 rounded-2xl border border-white/5 relative z-10 backdrop-blur-sm">
                    <div className="w-14 h-14 bg-white/5 rounded-full flex items-center justify-center mx-auto mb-3 border border-white/5 shadow-inner">
                      <Icons.Heart className="w-7 h-7 text-zinc-700" />
                    </div>
                    <h3 className="text-base font-black text-white uppercase italic tracking-tight mb-1">No Partnerships Yet</h3>
                    <p className="text-zinc-500 text-xs max-w-xs mx-auto">Complete brand deals to start building your professional network.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 relative z-10">
                    {Object.values(artist.brandRelationships).map((rel, index) => (
                      <motion.div 
                        key={rel.brandName}
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: index * 0.1 }}
                        className="bg-zinc-900/60 border border-white/10 rounded-2xl p-4 hover:bg-zinc-900/80 hover:border-pink-500/30 transition-all group shadow-xl"
                      >
                        <div className="flex justify-between items-start gap-2 mb-4">
                          <div className="min-w-0">
                            <h3 className="font-black text-lg text-white group-hover:text-pink-400 transition-colors tracking-tight italic uppercase truncate">{rel.brandName}</h3>
                            <div className="flex items-center gap-1.5 mt-1">
                              <Icons.CheckCircle2 className="w-3 h-3 text-emerald-400" />
                              <span className="text-[10px] text-zinc-400 uppercase tracking-wider font-black">{rel.completedDeals} Deals</span>
                            </div>
                          </div>
                          <div className={`text-[9px] uppercase tracking-wider font-black px-2.5 py-1 rounded-lg border shrink-0 ${
                            rel.level === 3 ? 'bg-amber-500/20 text-amber-400 border-amber-500/40' : 
                            rel.level === 2 ? 'bg-purple-500/20 text-purple-400 border-purple-500/40' : 
                            'bg-white/5 text-zinc-400 border-white/10'
                          }`}>
                            {rel.level === 3 ? 'Global Ambassador' : rel.level === 2 ? 'Ambassador' : 'Partner'}
                          </div>
                        </div>
                        
                        <div className="space-y-3.5">
                          <div>
                            <div className="flex justify-between text-[10px] text-zinc-500 font-black uppercase tracking-wider mb-1.5">
                              <span>Relationship Strength</span>
                              <span className="text-white">{rel.loyalty}%</span>
                            </div>
                            <div className="h-2.5 bg-black/60 rounded-full overflow-hidden border border-white/5 p-0.5 shadow-inner">
                              <motion.div 
                                initial={{ width: 0 }}
                                animate={{ width: `${rel.loyalty}%` }}
                                className="h-full rounded-full bg-gradient-to-r from-pink-500 to-rose-500 shadow-[0_0_20px_rgba(236,72,153,0.5)]"
                              />
                            </div>
                          </div>

                          <div className="bg-black/40 rounded-xl p-3.5 border border-white/5 backdrop-blur-md">
                            <h4 className="text-[9px] font-black text-zinc-500 uppercase tracking-[0.2em] mb-2.5 flex items-center gap-1.5">
                              <Icons.Award size={11} /> Unlocked Perks
                            </h4>
                            <div className="space-y-2">
                              {rel.passiveIncome && rel.passiveIncome > 0 && (
                                <div className="flex items-center gap-2 text-xs text-emerald-400 font-black italic">
                                  <div className="w-5 h-5 rounded-md bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20">
                                    <Icons.DollarSign className="w-3 h-3" />
                                  </div>
                                  <span>{formatMoney(rel.passiveIncome)} Daily Passive</span>
                                </div>
                              )}
                              {rel.level >= 3 && (
                                <div className="flex items-center gap-2 text-xs text-amber-400 font-black italic">
                                  <div className="w-5 h-5 rounded-md bg-amber-500/10 flex items-center justify-center border border-amber-500/20">
                                    <Icons.Zap className="w-3 h-3" />
                                  </div>
                                  <span>Global Billboard Campaign</span>
                                </div>
                              )}
                              {rel.level === 1 && (
                                <div className="flex items-center gap-2 text-xs text-zinc-500 font-bold italic">
                                  <Icons.Lock size={12} className="opacity-50" />
                                  <span>Complete more deals to unlock perks</span>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </div>
      </main>

      {/* Contract Modal */}
      <AnimatePresence>
        {selectedDeal && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3"
          >
            <motion.div 
              initial={{ y: 50, scale: 0.95 }}
              animate={{ y: 0, scale: 1 }}
              exit={{ y: 20, scale: 0.95 }}
              className="bg-[#f4f1ea] text-zinc-900 w-full max-w-[406px] max-h-full overflow-y-auto rounded-lg shadow-2xl relative"
            >
              {/* Contract Texture/Styling */}
              <div className="absolute inset-0 opacity-[0.03] pointer-events-none" style={{ backgroundImage: 'url("https://www.transparenttextures.com/patterns/paper-fibers.png")' }} />
              
              <div className="p-5 font-serif relative">
                <button 
                  onClick={() => {
                    setSelectedDeal(null);
                    setNegotiationResult(null);
                  }}
                  className="absolute top-3 right-3 p-1.5 text-zinc-400 hover:text-zinc-900 transition-colors"
                >
                  <Icons.X className="w-5 h-5" />
                </button>

                <div className="text-center mb-5 border-b-2 border-zinc-900 pb-4">
                  <h2 className="text-xl font-bold tracking-widest uppercase mb-1">Sponsorship Agreement</h2>
                  <p className="text-xs text-zinc-600 uppercase tracking-wider">Between {selectedDeal.brandName} and {artist.name}</p>
                </div>

                <div className="space-y-4 text-xs leading-relaxed">
                  <p>
                    This Sponsorship Agreement (the "Agreement") is entered into on this day, by and between <strong>{selectedDeal.brandName}</strong> (hereinafter referred to as the "Sponsor"), and <strong>{artist.name}</strong> (hereinafter referred to as the "Artist").
                  </p>

                  <div>
                    <h3 className="font-bold text-sm mb-1 uppercase tracking-wider">1. Engagement</h3>
                    <p>
                      The Sponsor engages the Artist for the purpose of a <strong>{selectedDeal.type}</strong>. The Artist agrees to fulfill all promotional duties as outlined in this Agreement.
                      <br/><br/>
                      <em>Description:</em> {selectedDeal.description}
                    </p>
                  </div>

                  <div>
                    <h3 className="font-bold text-sm mb-1 uppercase tracking-wider">2. Compensation</h3>
                    <p>
                      In consideration for the services rendered, the Sponsor agrees to pay the Artist a one-time upfront fee of <strong>{formatMoney(selectedDeal.upfrontPayout)}</strong>.
                      {selectedDeal.payoutPerPost && (
                        <> Additionally, the Artist will receive <strong>{formatMoney(selectedDeal.payoutPerPost)}</strong> per sponsored social media post.</>
                      )}
                    </p>
                  </div>

                  <div>
                    <h3 className="font-bold text-sm mb-1 uppercase tracking-wider">3. Term & Deliverables</h3>
                    <p>
                      This Agreement shall remain in effect for a period of <strong>{selectedDeal.durationDays} days</strong> from the date of signing.
                      {selectedDeal.postsRequired && (
                        <> During this term, the Artist is required to complete <strong>{selectedDeal.postsRequired} sponsored posts</strong> on their social media channels.</>
                      )}
                    </p>
                    <p className="mt-3 mb-1 font-bold">Active Perks:</p>
                    <ul className="list-disc pl-5 mt-1 space-y-1">
                      {selectedDeal.perks.map((perk, i) => (
                        <li key={i}>{perk}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-5 mt-5 border-t border-zinc-300 flex flex-col gap-4">
                    <div>
                      <div className="border-b border-zinc-900 pb-1 mb-1">
                        <span className="font-script text-2xl text-zinc-800 opacity-80">{selectedDeal.brandName} Rep</span>
                      </div>
                      <p className="text-[10px] uppercase tracking-widest text-zinc-500">Sponsor Signature</p>
                    </div>
                    <div>
                      <div className="border-b border-zinc-900 pb-1 mb-1 h-8 flex items-end">
                        {/* Empty space for player signature */}
                      </div>
                      <p className="text-[10px] uppercase tracking-widest text-zinc-500">Artist Signature ({artist.name})</p>
                    </div>
                  </div>
                </div>

                <div className="mt-12 flex flex-col gap-6 font-sans">
                  {negotiationResult && (
                    <motion.div 
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={`p-5 rounded-2xl text-sm font-bold text-center shadow-lg ${
                        negotiationResult.type === 'success' ? 'bg-green-500/10 text-green-700 border border-green-500/20' : 'bg-red-500/10 text-red-700 border border-red-500/20'
                      }`}
                    >
                      {negotiationResult.message}
                    </motion.div>
                  )}

                  {isNegotiating && selectedDeal.originalTerms && (
                    <div className="bg-white/50 p-6 rounded-2xl border border-zinc-200 space-y-6">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex flex-col">
                          <h4 className="font-black text-xs uppercase tracking-widest text-zinc-500">Negotiation Panel</h4>
                          {artist.analystTier && (
                            <div className="flex items-center gap-2 mt-1 px-2 py-0.5 bg-emerald-500/10 border border-emerald-500/20 rounded text-emerald-600">
                              <Icons.Activity className="w-3 h-3" />
                              <span className="text-[8px] font-black uppercase tracking-widest">
                                Success: {Math.max(0, 100 - (
                                  (typeof calculateWalkAwayRisk() === 'number' ? (calculateWalkAwayRisk() as number) : 
                                    calculateWalkAwayRisk() === "Very Low" ? 10 : 
                                    calculateWalkAwayRisk() === "Low" ? 30 : 
                                    calculateWalkAwayRisk() === "Moderate" ? 50 : 
                                    calculateWalkAwayRisk() === "High" ? 75 : 95
                                  ) + (100 - (artist.staffMorale || 100)) / 2
                                )).toFixed(artist.analystTier === 'Senior' ? 1 : 0)}%
                              </span>
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-bold text-zinc-400 uppercase">Walk Away Risk:</span>
                          <div className="w-24 h-2 bg-zinc-200 rounded-full overflow-hidden">
                            <motion.div 
                              className={`h-full ${
                                (typeof calculateWalkAwayRisk() === 'number' ? (calculateWalkAwayRisk() as number) : 
                                 calculateWalkAwayRisk() === "Extreme" ? 90 : 
                                 calculateWalkAwayRisk() === "High" ? 75 : 
                                 calculateWalkAwayRisk() === "Moderate" ? 50 : 25) > 70 ? 'bg-red-500' : 
                                (typeof calculateWalkAwayRisk() === 'number' ? (calculateWalkAwayRisk() as number) : 50) > 40 ? 'bg-amber-500' : 'bg-green-500'
                              }`}
                              animate={{ width: `${
                                typeof calculateWalkAwayRisk() === 'number' ? calculateWalkAwayRisk() : 
                                calculateWalkAwayRisk() === "Extreme" ? 95 : 
                                calculateWalkAwayRisk() === "High" ? 75 : 
                                calculateWalkAwayRisk() === "Moderate" ? 50 : 25
                              }%` }}
                            />
                          </div>
                          <span className={`text-xs font-black ${
                            (typeof calculateWalkAwayRisk() === 'number' ? (calculateWalkAwayRisk() as number) : 50) > 70 ? 'text-red-600' : 'text-zinc-600'
                          }`}>
                            {typeof calculateWalkAwayRisk() === 'number' ? `${Math.floor(calculateWalkAwayRisk() as number)}%` : calculateWalkAwayRisk()}
                          </span>
                        </div>
                      </div>

                      <div className="space-y-4">
                        {artist.agentTier === 'Elite' && selectedDeal.parentCompany && offers.some(o => o.id !== selectedDeal.id && o.parentCompany === selectedDeal.parentCompany) && (
                          <button
                            onClick={() => {
                              const otherOffer = offers.find(o => o.id !== selectedDeal.id && o.parentCompany === selectedDeal.parentCompany);
                              if (otherOffer) {
                                setIsBundling(!isBundling);
                                setBundledDeal(isBundling ? null : otherOffer);
                              }
                            }}
                            className={`w-full py-3 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-2 ${
                              isBundling ? 'bg-purple-500 text-white border-purple-400' : 'bg-purple-500/10 text-purple-700 border-purple-500/20 hover:bg-purple-500/20'
                            }`}
                          >
                            <Icons.Package size={14} />
                            {isBundling ? `Bundled with ${bundledDeal?.brandName}` : `Bundle with ${offers.find(o => o.id !== selectedDeal.id && o.parentCompany === selectedDeal.parentCompany)?.brandName}`}
                          </button>
                        )}

                        {artist.agentTier === 'Elite' && (
                          <button
                            onClick={() => setIsUltimatum(!isUltimatum)}
                            className={`w-full py-3 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-2 ${
                              isUltimatum ? 'bg-red-600 text-white border-red-500 shadow-lg shadow-red-500/20' : 'bg-red-500/10 text-red-700 border-red-500/20 hover:bg-red-500/20'
                            }`}
                          >
                            <Icons.Zap size={14} />
                            {isUltimatum ? 'ULTIMATUM ACTIVE (2x Payout, 50% Risk)' : 'Issue Ultimatum (2x Payout, 50% Risk)'}
                          </button>
                        )}

                        <div>
                          <div className="flex justify-between text-xs font-bold mb-2">
                            <span>Upfront Payout</span>
                            <span className="text-blue-600">{formatMoney(counterTerms.upfront)}</span>
                          </div>
                          <input 
                            type="range" 
                            min={selectedDeal.originalTerms.upfrontPayout} 
                            max={selectedDeal.originalTerms.upfrontPayout * 3} 
                            step={1000}
                            value={counterTerms.upfront}
                            onChange={(e) => setCounterTerms({...counterTerms, upfront: parseInt(e.target.value)})}
                            className="w-full h-2 bg-zinc-200 rounded-lg appearance-none cursor-pointer accent-blue-500"
                          />
                        </div>

                        <div>
                          <div className="flex justify-between text-xs font-bold mb-2">
                            <span>Payout Per Post</span>
                            <span className="text-pink-600">{formatMoney(counterTerms.perPost)}</span>
                          </div>
                          <input 
                            type="range" 
                            min={selectedDeal.originalTerms.payoutPerPost} 
                            max={selectedDeal.originalTerms.payoutPerPost * 3} 
                            step={100}
                            value={counterTerms.perPost}
                            onChange={(e) => setCounterTerms({...counterTerms, perPost: parseInt(e.target.value)})}
                            className="w-full h-2 bg-zinc-200 rounded-lg appearance-none cursor-pointer accent-pink-500"
                          />
                        </div>

                        <div>
                          <div className="flex justify-between text-xs font-bold mb-2">
                            <span>Posts Required</span>
                            <span className="text-purple-600">{counterTerms.posts} Posts</span>
                          </div>
                          <input 
                            type="range" 
                            min={1} 
                            max={Math.max(12, selectedDeal.originalTerms.postsRequired * 2)} 
                            step={1}
                            value={counterTerms.posts}
                            onChange={(e) => setCounterTerms({...counterTerms, posts: parseInt(e.target.value)})}
                            className="w-full h-2 bg-zinc-200 rounded-lg appearance-none cursor-pointer accent-purple-500"
                          />
                        </div>
                      </div>

                      <button 
                        onClick={finalizeNegotiation}
                        className="w-full py-4 bg-blue-600 text-white rounded-xl font-black text-sm hover:bg-blue-700 transition-all shadow-lg shadow-blue-500/20"
                      >
                        Send Counter-Offer
                      </button>
                    </div>
                  )}
                  
                  <div className="flex flex-wrap gap-2 justify-end">
                    {negotiationResult?.type === 'failure' ? (
                      <button 
                        onClick={() => {
                          setSelectedDeal(null);
                          setNegotiationResult(null);
                        }}
                        className="w-full py-3 rounded-xl font-black text-xs bg-zinc-900 text-white hover:bg-black transition-all shadow-xl"
                      >
                        Close
                      </button>
                    ) : (
                      <>
                        {!isNegotiating && (
                          <button 
                            onClick={handleRejectDeal}
                            className="px-4 py-3 rounded-xl font-bold text-xs text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/70 transition-all"
                          >
                            Decline
                          </button>
                        )}
                        {!selectedDeal.negotiated && !isNegotiating && (
                          <button 
                            onClick={startNegotiation}
                            className="px-5 py-3 rounded-xl font-black text-xs bg-blue-500 text-white hover:bg-blue-600 transition-all shadow-lg shadow-blue-500/20"
                          >
                            Negotiate
                          </button>
                        )}
                        {!isNegotiating && (
                          <button 
                            onClick={handleSignDeal}
                            className="flex-1 px-5 py-3 rounded-xl font-black text-xs bg-zinc-900 text-white hover:bg-black transition-all shadow-xl"
                          >
                            Sign Contract
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      </div>
    </div>
  );
};
