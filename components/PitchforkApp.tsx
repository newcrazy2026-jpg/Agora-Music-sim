import React, { useMemo, useState } from 'react';
import { ArtistProfile, ReleaseType } from '../types';
import { MONTHS } from '../constants';
import { ArrowLeft, Disc3, X } from 'lucide-react';

interface PitchforkAppProps {
  artist: ArtistProfile;
  onBack: () => void;
}

interface Review {
  songId: string;
  title: string;
  artist: string;
  score: string;
  numericScore: number;
  isBestNewMusic: boolean;
  isBestNewTrack: boolean;
  snippet: string;
  fullBody: string[];
  genre: string;
  date: string;
  year: number;
  coverArt: string | null;
  type: ReleaseType | 'Track';
  label: string;
  trackCount?: number;
  cohesionRating?: 'Cohesive & Lean' | 'Balanced' | 'Streaming Bloat' | 'Severe Bloat';
  lyricTierSummary: string;
  productionTierSummary: string;
  studioTierSummary: string;
  reviewerName: string;
}

const REVIEWERS = [
  'Maya Lindqvist',
  'Devon Morales',
  'Hannah Osei',
  'Caleb Park',
  'Tessa Alvarez',
  'Julian Brooks',
];

type FilterTab = 'all' | 'albums' | 'eps' | 'tracks';

const PitchforkApp: React.FC<PitchforkAppProps> = ({ artist, onBack }) => {
  const [filter, setFilter] = useState<FilterTab>('all');
  const [selectedReview, setSelectedReview] = useState<Review | null>(null);

  const reviews: Review[] = useMemo(() => {
    const nowVal = artist.currentYear * 10000 + artist.currentMonth * 100 + artist.currentDay;
    const releasedSongs = (artist.songs || []).filter(s => s.status === 'Released');
    const items: Review[] = [];
    const processedKeys = new Set<string>();
    const labelName = (typeof artist.recordLabel === 'string' && artist.recordLabel.trim()) ? artist.recordLabel.trim() : 'Independent';

    // 1. Albums & EPs (Player only)
    releasedSongs.forEach(song => {
      if (song.releaseType === ReleaseType.EP || song.releaseType === ReleaseType.ALBUM) {
        const relDate = song.releaseDate;
        const relVal = relDate ? relDate.year * 10000 + relDate.month * 100 + relDate.day : 0;
        if (nowVal < relVal) return;

        const key = `project-${song.projectTitle}-${relVal}`;
        if (processedKeys.has(key)) return;
        processedKeys.add(key);

        const projectSongs = releasedSongs.filter(
          s => s.projectTitle === song.projectTitle && s.releaseType === song.releaseType
        );
        const trackCount = projectSongs.length > 0 ? projectSongs.length : 10;

        let cohesionBonus = 0;
        let cohesionRating: Review['cohesionRating'] = 'Balanced';
        if (song.releaseType === ReleaseType.ALBUM) {
          if (trackCount >= 8 && trackCount <= 14) {
            cohesionBonus = 1.3;
            cohesionRating = 'Cohesive & Lean';
          } else if (trackCount >= 15 && trackCount <= 18) {
            cohesionBonus = 0.3;
            cohesionRating = 'Balanced';
          } else if (trackCount >= 19 && trackCount <= 24) {
            cohesionBonus = -1.4;
            cohesionRating = 'Streaming Bloat';
          } else if (trackCount >= 25) {
            cohesionBonus = -2.6;
            cohesionRating = 'Severe Bloat';
          } else {
            cohesionBonus = -0.4;
            cohesionRating = 'Balanced';
          }
        } else {
          if (trackCount >= 4 && trackCount <= 7) {
            cohesionBonus = 0.8;
            cohesionRating = 'Cohesive & Lean';
          } else if (trackCount >= 8) {
            cohesionBonus = -0.6;
            cohesionRating = 'Streaming Bloat';
          } else {
            cohesionBonus = 0.2;
            cohesionRating = 'Balanced';
          }
        }

        let lyricScoreSum = 0;
        let prodScoreSum = 0;
        let studioScoreSum = 0;
        projectSongs.forEach(ps => {
          if (ps.lyricDepth === 'Deep / Conceptual') lyricScoreSum += 1.5;
          else if (ps.lyricDepth === 'Standard Pop / Story') lyricScoreSum += 0.5;
          else if (ps.lyricDepth === 'Simple / Repetitive') lyricScoreSum -= 1.0;
          else lyricScoreSum += 0.3;

          if (ps.productionTier === 'Masterclass / Legendary Producer') prodScoreSum += 1.6;
          else if (ps.productionTier === 'Industry Pro / Polished') prodScoreSum += 0.6;
          else if (ps.productionTier === 'DIY / Rough Demo') prodScoreSum -= 1.0;
          else prodScoreSum += 0.3;

          if (ps.studioTier === 'Top Tier Studio ($5,000)') studioScoreSum += 0.5;
          else if (ps.studioTier === 'Indie Studio ($1,200)') studioScoreSum += 0.1;
          else if (ps.studioTier === 'Home Studio ($250)') studioScoreSum -= 0.4;
        });

        const denom = Math.max(1, projectSongs.length);
        const avgLyricMod = lyricScoreSum / denom;
        const avgProdMod = prodScoreSum / denom;
        const avgStudioMod = studioScoreSum / denom;

        const seedVal = (song.projectTitle || song.id).split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
        const seedVariance = ((seedVal % 15) - 7) / 10;

        const rawScore = 5.2 + seedVariance + cohesionBonus + avgLyricMod + avgProdMod + avgStudioMod;
        const finalScore = Math.min(10.0, Math.max(1.5, rawScore));
        const isBestNewMusic = finalScore >= 8.4;
        const title = song.projectTitle || song.title;

        let snippet = '';
        if (cohesionRating === 'Severe Bloat') {
          snippet = `An exhausting, ${trackCount}-track streaming marathon where strong ideas get buried beneath algorithm-chasing filler.`;
        } else if (cohesionRating === 'Streaming Bloat') {
          snippet = `Overstuffed at ${trackCount} tracks, diluting a promising artistic statement into an uneven playlist.`;
        } else if (finalScore >= 8.8) {
          snippet = `A sharply sequenced triumph pairing conceptual songwriting with immersive, career-defining production.`;
        } else if (finalScore >= 8.4) {
          snippet = `Lean, focused, and deeply assured—a record that makes every track earn its place in the sequence.`;
        } else if (finalScore >= 7.5) {
          snippet = `Polished and confident, delivering sharp hooks and genuine growth across a tightly built tracklist.`;
        } else if (finalScore >= 6.0) {
          snippet = `Bright moments and sleek engineering stand out, even when the album falls back on familiar formulas.`;
        } else if (finalScore >= 4.5) {
          snippet = `Uneven pacing and predictable lyricism keep the project from sustaining momentum from start to finish.`;
        } else {
          snippet = `A disjointed set of rough sketches still searching for a cohesive voice and sonic identity.`;
        }

        const lyricSummary = avgLyricMod > 0.8 ? 'Deep & Conceptual' : avgLyricMod < 0 ? 'Simple & Direct' : 'Story-Driven';
        const prodSummary = avgProdMod > 0.8 ? 'Masterclass' : avgProdMod < 0 ? 'Lo-Fi / Demo' : 'Industry Polished';
        const studioSummary = avgStudioMod > 0.2 ? 'Top-Tier Studio' : avgStudioMod < -0.1 ? 'Home Studio' : 'Independent Studio';
        const kindLabel = song.releaseType === ReleaseType.EP ? 'EP' : 'album';

        const fullBody = [
          `Across ${trackCount} tracks, ${artist.name} approaches ${title} with a clear sense of intent inside the ${song.genre.toLowerCase()} lane. ${snippet}`,
          cohesionRating === 'Cohesive & Lean'
            ? `Sequencing is one of the ${kindLabel}'s greatest assets. Rather than padding runtime for streaming totals, transitions feel deliberate and disciplined, allowing the strongest hooks and textures to breathe.`
            : cohesionRating === 'Balanced'
            ? `While the pacing occasionally meanders in the middle act, ${title} maintains enough tonal consistency to hold together as a complete listen.`
            : `Running at ${trackCount} tracks, the tracklist would benefit from ruthless editing. Tighter curation would have sharpened the record's central thesis considerably.`,
          `Lyrically, the project leans ${lyricSummary.toLowerCase()}, supported by ${prodSummary.toLowerCase()} arrangements tracked at a ${studioSummary.toLowerCase()} level. For fans following ${artist.name}'s evolution under ${labelName}, this release offers a telling snapshot of where the artistry is headed next.`,
        ];

        const dateStr = relDate ? `${MONTHS[relDate.month]} ${relDate.day}, ${relDate.year}` : '—';
        items.push({
          songId: song.id,
          title,
          artist: artist.name,
          score: finalScore.toFixed(1),
          numericScore: finalScore,
          isBestNewMusic,
          isBestNewTrack: false,
          snippet,
          fullBody,
          genre: song.genre.toUpperCase(),
          date: dateStr,
          year: relDate?.year || artist.currentYear,
          coverArt: song.coverArt || null,
          type: song.releaseType,
          label: labelName,
          trackCount,
          cohesionRating,
          lyricTierSummary: lyricSummary,
          productionTierSummary: prodSummary,
          studioTierSummary: studioSummary,
          reviewerName: REVIEWERS[seedVal % REVIEWERS.length],
        });
      }
    });

    // 2. Standalone Singles (Player only)
    releasedSongs.forEach(song => {
      if (!song.wasSingle) return;
      const relDate = song.originalReleaseDate || song.releaseDate;
      const relVal = relDate ? relDate.year * 10000 + relDate.month * 100 + relDate.day : 0;
      if (nowVal < relVal) return;

      const key = `single-${song.id}`;
      if (processedKeys.has(key)) return;
      processedKeys.add(key);

      let lyricMod = 0.3;
      if (song.lyricDepth === 'Deep / Conceptual') lyricMod = 1.6;
      else if (song.lyricDepth === 'Standard Pop / Story') lyricMod = 0.5;
      else if (song.lyricDepth === 'Simple / Repetitive') lyricMod = -1.1;

      let prodMod = 0.3;
      if (song.productionTier === 'Masterclass / Legendary Producer') prodMod = 1.7;
      else if (song.productionTier === 'Industry Pro / Polished') prodMod = 0.6;
      else if (song.productionTier === 'DIY / Rough Demo') prodMod = -1.1;

      let studioMod = 0;
      if (song.studioTier === 'Top Tier Studio ($5,000)') studioMod = 0.5;
      else if (song.studioTier === 'Indie Studio ($1,200)') studioMod = 0.1;
      else if (song.studioTier === 'Home Studio ($250)') studioMod = -0.4;

      const seedVal = song.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
      const seedVariance = ((seedVal % 15) - 7) / 10;

      const rawScore = 5.2 + seedVariance + lyricMod + prodMod + studioMod;
      const finalScore = Math.min(10.0, Math.max(1.5, rawScore));
      const isBestNewTrack = finalScore >= 8.4;

      let snippet = '';
      if (finalScore >= 8.8) {
        snippet = `A knockout single marrying surgical studio craft with razor-sharp, unforgettable songwriting.`;
      } else if (finalScore >= 8.4) {
        snippet = `Hypnotic, immediate, and built to last—easily deserving Best New Track honors.`;
      } else if (finalScore >= 7.2) {
        snippet = `Crisp, confident, and irresistibly melodic, anchored by poised vocal delivery.`;
      } else if (finalScore >= 5.5) {
        snippet = `A capable ${song.genre.toLowerCase()} cut that hits its marks without pushing past safe territory.`;
      } else {
        snippet = `Underdeveloped lyric phrasing and a flat mix leave the single struggling to stick.`;
      }

      const lyricSummary = song.lyricDepth || 'Standard';
      const prodSummary = song.productionTier || 'Standard';
      const studioSummary = song.studioTier || 'Studio Session';

      const fullBody = [
        `"${song.title}" finds ${artist.name} zeroing in on a concise, direct ${song.genre.toLowerCase()} statement. ${snippet}`,
        `Built around ${prodSummary.toLowerCase()} production and ${lyricSummary.toLowerCase()} writing, the track signals how comfortably ${artist.name} navigates commercial polish against personal expression.`,
      ];

      const dateStr = relDate ? `${MONTHS[relDate.month]} ${relDate.day}, ${relDate.year}` : '—';
      items.push({
        songId: song.id,
        title: song.title,
        artist: artist.name,
        score: finalScore.toFixed(1),
        numericScore: finalScore,
        isBestNewMusic: false,
        isBestNewTrack,
        snippet,
        fullBody,
        genre: song.genre.toUpperCase(),
        date: dateStr,
        year: relDate?.year || artist.currentYear,
        coverArt: song.originalCoverArt || song.coverArt || null,
        type: 'Track',
        label: labelName,
        lyricTierSummary: lyricSummary,
        productionTierSummary: prodSummary,
        studioTierSummary: studioSummary,
        reviewerName: REVIEWERS[seedVal % REVIEWERS.length],
      });
    });

    return items.sort((a, b) => b.numericScore - a.numericScore);
  }, [artist]);

  const filteredReviews = useMemo(() => {
    if (filter === 'albums') return reviews.filter(r => r.type === ReleaseType.ALBUM);
    if (filter === 'eps') return reviews.filter(r => r.type === ReleaseType.EP);
    if (filter === 'tracks') return reviews.filter(r => r.type === 'Track');
    return reviews;
  }, [reviews, filter]);

  const avgScore = useMemo(() => {
    if (reviews.length === 0) return null;
    const sum = reviews.reduce((acc, r) => acc + r.numericScore, 0);
    return (sum / reviews.length).toFixed(1);
  }, [reviews]);

  const bnmCount = useMemo(
    () => reviews.filter(r => r.isBestNewMusic || r.isBestNewTrack).length,
    [reviews]
  );

  const heroReview = filteredReviews[0] || null;
  const listReviews = filteredReviews.slice(1);

  return (
    <div className="h-full w-full bg-[#111111] flex flex-col overflow-hidden">
      <div className="flex-1 w-full max-w-[430px] mx-auto bg-white text-[#1a1a1a] flex flex-col overflow-y-auto shadow-2xl border-x border-black/10">
        {/* Authentic Pitchfork Masthead */}
        <header className="sticky top-0 z-40 bg-white border-b border-[#e5e5e5] shrink-0">
          <div className="px-4 h-[54px] flex items-center justify-between">
            <button
              type="button"
              onClick={onBack}
              className="flex items-center gap-1 text-[11px] font-sans font-bold uppercase tracking-[0.08em] text-[#555] hover:text-black transition cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>

            <div className="text-center leading-none">
              <span className="font-['Playfair_Display',Georgia,serif] text-[24px] font-black tracking-[-0.04em] text-black">
                Pitchfork
              </span>
            </div>

            <div className="w-12 flex justify-end">
              <span className="w-2 h-2 bg-[#fa2b2b]" aria-hidden="true" />
            </div>
          </div>

          {/* Crisp Category Navigation */}
          <nav className="flex items-center gap-5 px-4 border-t border-[#efefef] font-sans overflow-x-auto no-scrollbar">
            {([
              { id: 'all', label: 'Reviews' },
              { id: 'albums', label: 'Albums' },
              { id: 'eps', label: 'EPs' },
              { id: 'tracks', label: 'Tracks' },
            ] as { id: FilterTab; label: string }[]).map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`py-2.5 text-[11px] font-extrabold uppercase tracking-[0.1em] border-b-2 transition shrink-0 cursor-pointer ${
                    active
                      ? 'border-[#fa2b2b] text-black'
                      : 'border-transparent text-[#757575] hover:text-black'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </header>

        {/* Compact Artist Critical Summary Line */}
        {reviews.length > 0 && (
          <div className="px-4 py-2.5 bg-[#f7f7f7] border-b border-[#e5e5e5] flex items-center justify-between font-sans text-[10px] uppercase tracking-[0.08em] text-[#555]">
            <span className="font-bold text-black truncate">{artist.name}</span>
            <div className="flex items-center gap-3 shrink-0 tabular-nums">
              <span>{reviews.length} {reviews.length === 1 ? 'Review' : 'Reviews'}</span>
              <span>Avg <strong className="text-black">{avgScore}</strong></span>
              {bnmCount > 0 && (
                <span className="text-[#d91f1f] font-black">{bnmCount} BNM</span>
              )}
            </div>
          </div>
        )}

        {/* Main Editorial Feed */}
        <main className="flex-1 px-4 pt-5 pb-14">
          {heroReview ? (
            <>
              {/* Hero Lead Review */}
              <article
                onClick={() => setSelectedReview(heroReview)}
                className="pb-6 border-b border-[#e5e5e5] cursor-pointer group"
              >
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="font-sans">
                    <span className="text-[10px] font-black uppercase tracking-[0.12em] text-[#d91f1f]">
                      {heroReview.isBestNewMusic
                        ? 'Best New Music'
                        : heroReview.isBestNewTrack
                        ? 'Best New Track'
                        : heroReview.type === 'Track'
                        ? 'Track Review'
                        : `${heroReview.type} Review`}
                    </span>
                  </div>
                  <span className="font-sans text-[10px] font-semibold uppercase tracking-[0.06em] text-[#757575]">
                    {heroReview.date}
                  </span>
                </div>

                {/* Artwork + Score Circle */}
                <div className="relative aspect-square w-full bg-[#f0f0f0] overflow-hidden border border-black/10">
                  {heroReview.coverArt ? (
                    <img
                      src={heroReview.coverArt}
                      alt={heroReview.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-500"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[#bbb]">
                      <Disc3 className="w-16 h-16" />
                    </div>
                  )}

                  {(heroReview.isBestNewMusic || heroReview.isBestNewTrack) && (
                    <div className="absolute top-3 left-3 bg-[#fa2b2b] text-white px-2.5 py-1 font-sans text-[9px] font-black uppercase tracking-[0.14em]">
                      {heroReview.isBestNewMusic ? 'Best New Music' : 'Best New Track'}
                    </div>
                  )}
                </div>

                {/* Headline + Score Ring */}
                <div className="mt-4 flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <p className="font-sans text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#555]">
                      {heroReview.artist}
                    </p>
                    <h2 className="font-['Playfair_Display',Georgia,serif] text-[26px] font-bold leading-[1.12] text-black mt-0.5 italic">
                      {heroReview.title}
                    </h2>
                    <p className="font-sans text-[10px] font-semibold uppercase tracking-[0.06em] text-[#757575] mt-1.5">
                      {heroReview.genre}
                      {heroReview.trackCount ? ` · ${heroReview.trackCount} Tracks` : ''}
                      {` · ${heroReview.label}`}
                    </p>
                  </div>

                  {/* Iconic Pitchfork Score Ring */}
                  <div
                    className={`w-[68px] h-[68px] rounded-full border-[3.5px] flex flex-col items-center justify-center shrink-0 bg-white ${
                      heroReview.isBestNewMusic || heroReview.isBestNewTrack
                        ? 'border-[#fa2b2b] text-[#d91f1f]'
                        : 'border-black text-black'
                    }`}
                  >
                    <span className="font-sans text-[24px] font-black leading-none tracking-[-0.04em] tabular-nums">
                      {heroReview.score}
                    </span>
                  </div>
                </div>

                <p className="mt-3 font-serif text-[15px] leading-[1.55] text-[#2a2a2a]">
                  {heroReview.snippet}
                </p>

                <div className="mt-3 flex items-center justify-between font-sans text-[10px] uppercase tracking-[0.08em] text-[#757575]">
                  <span>By <strong className="text-black">{heroReview.reviewerName}</strong></span>
                  <span className="font-bold text-black group-hover:text-[#d91f1f] transition">
                    Read Review →
                  </span>
                </div>
              </article>

              {/* Additional Reviews List */}
              {listReviews.length > 0 && (
                <section className="pt-5">
                  <h3 className="font-sans text-[11px] font-black uppercase tracking-[0.14em] text-black pb-2 border-b-2 border-black mb-1">
                    More {filter === 'all' ? 'Reviews' : filter}
                  </h3>

                  <div className="divide-y divide-[#e5e5e5]">
                    {listReviews.map((review) => {
                      const isBNM = review.isBestNewMusic || review.isBestNewTrack;
                      return (
                        <article
                          key={`${review.songId}-${review.type}`}
                          onClick={() => setSelectedReview(review)}
                          className="py-4 flex items-start gap-3.5 cursor-pointer group"
                        >
                          <div className="w-[76px] h-[76px] bg-[#f0f0f0] shrink-0 overflow-hidden border border-black/10 relative">
                            {review.coverArt ? (
                              <img
                                src={review.coverArt}
                                alt={review.title}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-[#bbb]">
                                <Disc3 className="w-6 h-6" />
                              </div>
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            {isBNM && (
                              <p className="font-sans text-[9px] font-black uppercase tracking-[0.12em] text-[#d91f1f] mb-0.5">
                                {review.isBestNewMusic ? 'Best New Music' : 'Best New Track'}
                              </p>
                            )}
                            <p className="font-sans text-[10px] font-extrabold uppercase tracking-[0.06em] text-[#555] truncate">
                              {review.artist}
                            </p>
                            <h4 className="font-['Playfair_Display',Georgia,serif] text-[17px] font-bold italic text-black leading-snug group-hover:underline truncate">
                              {review.title}
                            </h4>
                            <p className="font-sans text-[10px] font-medium uppercase tracking-[0.05em] text-[#757575] mt-1">
                              {review.genre} · {review.type} · {review.date}
                            </p>
                          </div>

                          <div
                            className={`w-[44px] h-[44px] rounded-full border-[2.5px] flex items-center justify-center shrink-0 self-center ${
                              isBNM ? 'border-[#fa2b2b] text-[#d91f1f]' : 'border-black text-black'
                            }`}
                          >
                            <span className="font-sans text-[14px] font-black tabular-nums leading-none">
                              {review.score}
                            </span>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              )}
            </>
          ) : (
            <div className="py-24 text-center space-y-2">
              <p className="font-['Playfair_Display',Georgia,serif] text-[20px] font-bold text-black">
                No reviews published yet
              </p>
              <p className="font-sans text-[12px] text-[#757575] max-w-[260px] mx-auto leading-relaxed">
                Release a single, EP, or studio album to earn Pitchfork reviews and Best New Music honors.
              </p>
            </div>
          )}
        </main>

        {/* Minimal Authentic Footer */}
        <footer className="bg-[#111] text-white px-4 py-6 font-sans shrink-0">
          <div className="flex items-center justify-between border-b border-white/15 pb-3 mb-3">
            <span className="font-['Playfair_Display',Georgia,serif] text-[20px] font-black tracking-[-0.03em]">
              Pitchfork
            </span>
            <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-[#fa2b2b]">
              Critic Archive
            </span>
          </div>
          <p className="text-[10px] text-zinc-400 leading-relaxed">
            Exclusive critical coverage of {artist.name}&apos;s released catalog.
          </p>
        </footer>
      </div>

      {/* Full Review Reader Modal */}
      {selectedReview && (
        <div
          className="fixed inset-0 z-[100] bg-black/75 flex items-center justify-center p-0 sm:p-4 animate-in fade-in duration-150"
          onClick={() => setSelectedReview(null)}
        >
          <div
            className="w-full max-w-[430px] h-full sm:h-auto sm:max-h-[90vh] bg-white text-[#1a1a1a] flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Reader Top Bar */}
            <div className="shrink-0 h-13 px-4 border-b border-[#e5e5e5] flex items-center justify-between bg-white">
              <span className="font-sans text-[10px] font-black uppercase tracking-[0.12em] text-[#d91f1f]">
                {selectedReview.isBestNewMusic
                  ? 'Best New Music'
                  : selectedReview.isBestNewTrack
                  ? 'Best New Track'
                  : `${selectedReview.type} Review`}
              </span>
              <button
                type="button"
                onClick={() => setSelectedReview(null)}
                className="w-8 h-8 flex items-center justify-center text-black hover:bg-[#f2f2f2] transition cursor-pointer"
                aria-label="Close review"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Reader Content */}
            <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
              <div className="text-center space-y-1.5">
                <p className="font-sans text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#555]">
                  {selectedReview.artist}
                </p>
                <h2 className="font-['Playfair_Display',Georgia,serif] text-[28px] font-bold italic leading-tight text-black">
                  {selectedReview.title}
                </h2>
                <p className="font-sans text-[10px] font-semibold uppercase tracking-[0.08em] text-[#757575]">
                  {selectedReview.label} · {selectedReview.year} · {selectedReview.genre}
                </p>
              </div>

              <div className="flex flex-col items-center gap-4">
                <div className="w-[210px] h-[210px] bg-[#f0f0f0] border border-black/10 overflow-hidden shadow-md">
                  {selectedReview.coverArt ? (
                    <img
                      src={selectedReview.coverArt}
                      alt={selectedReview.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[#bbb]">
                      <Disc3 className="w-12 h-12" />
                    </div>
                  )}
                </div>

                <div
                  className={`w-[78px] h-[78px] rounded-full border-[4px] flex flex-col items-center justify-center ${
                    selectedReview.isBestNewMusic || selectedReview.isBestNewTrack
                      ? 'border-[#fa2b2b] text-[#d91f1f]'
                      : 'border-black text-black'
                  }`}
                >
                  <span className="font-sans text-[28px] font-black leading-none tracking-[-0.04em] tabular-nums">
                    {selectedReview.score}
                  </span>
                </div>
              </div>

              <div className="border-y border-[#e5e5e5] py-3 font-sans text-[10px] uppercase tracking-[0.08em] flex items-center justify-between text-[#555]">
                <span>By <strong className="text-black">{selectedReview.reviewerName}</strong></span>
                <span>{selectedReview.date}</span>
              </div>

              {/* Editorial Review Body */}
              <div className="space-y-3.5 font-serif text-[16px] leading-[1.68] text-[#1f1f1f]">
                {selectedReview.fullBody.map((para, idx) => (
                  <p key={idx}>{para}</p>
                ))}
              </div>

              {/* Compact Critic Breakdown */}
              <div className="border-t-2 border-black pt-3 font-sans">
                <h3 className="text-[10px] font-black uppercase tracking-[0.14em] text-black mb-2.5">
                  Review Notes
                </h3>
                <div className="divide-y divide-[#e5e5e5] text-[12px]">
                  {selectedReview.cohesionRating && (
                    <div className="py-2 flex items-center justify-between">
                      <span className="text-[#666]">Sequencing</span>
                      <span className="font-bold text-black">{selectedReview.cohesionRating}</span>
                    </div>
                  )}
                  <div className="py-2 flex items-center justify-between">
                    <span className="text-[#666]">Songwriting</span>
                    <span className="font-bold text-black">{selectedReview.lyricTierSummary}</span>
                  </div>
                  <div className="py-2 flex items-center justify-between">
                    <span className="text-[#666]">Production</span>
                    <span className="font-bold text-black">{selectedReview.productionTierSummary}</span>
                  </div>
                  <div className="py-2 flex items-center justify-between">
                    <span className="text-[#666]">Recording</span>
                    <span className="font-bold text-black">{selectedReview.studioTierSummary}</span>
                  </div>
                  {selectedReview.trackCount && (
                    <div className="py-2 flex items-center justify-between">
                      <span className="text-[#666]">Tracklist</span>
                      <span className="font-bold text-black tabular-nums">{selectedReview.trackCount} Tracks</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PitchforkApp;
