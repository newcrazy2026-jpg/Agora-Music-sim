import { CareerStats, Tweet } from '../../types';

function hashTweetId(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}

export function getEffectiveArtistReach(stats?: Partial<CareerStats> | null): number {
  const followers = Math.max(0, stats?.followers || 0);
  const twitterFollowers = Math.max(0, stats?.twitterFollowers || 0);
  const monthlyListeners = Math.max(0, stats?.monthlyListeners || 0);
  return Math.max(50, followers, twitterFollowers * 1.15, monthlyListeners * 0.25);
}

/**
 * Scales non-player tweet engagement realistically to the artist's fame/reach
 * and strictly guarantees likes <= views for EVERY tweet (player or non-player).
 */
export function normalizeTweetEngagement(tweet: Tweet, stats?: Partial<CareerStats> | null): Tweet {
  const seed = hashTweetId(`${tweet.id || ''}:${tweet.authorHandle || ''}:${tweet.content?.slice(0, 24) || ''}`);
  const jitter = 0.62 + seed * 0.72; // deterministic 0.62..1.34
  const viewsPerLike = Math.round(14 + seed * 20); // deterministic 14x..34x

  const rawLikes = Math.max(0, Math.floor(Number.isFinite(tweet.likes) ? tweet.likes : 0));
  const rawViews = Math.max(0, Math.floor(Number.isFinite(tweet.views) ? tweet.views : 0));
  const rawRetweets = Math.max(0, Math.floor(Number.isFinite(tweet.retweets) ? tweet.retweets : 0));
  const rawReplies = Math.max(0, Math.floor(Number.isFinite(tweet.replies) ? tweet.replies : 0));

  // Player tweets keep their organic hit/flop behavior, only enforcing likes <= views
  if (tweet.isPlayerTweet) {
    const safeViews = rawViews < rawLikes ? Math.max(rawLikes, Math.round(rawLikes * Math.min(18, 6 + seed * 10))) : rawViews;
    if (safeViews === tweet.views && rawLikes === tweet.likes) return tweet;
    return {
      ...tweet,
      likes: rawLikes,
      views: safeViews,
      retweets: rawRetweets,
      replies: rawReplies,
    };
  }

  // Third-party accounts posting about the artist scale strictly by player reach/fame
  const reach = getEffectiveArtistReach(stats);
  const fameLikesCap = Math.max(8, Math.round(2.6 * Math.pow(reach, 0.62) * jitter));
  const fameViewsCap = Math.max(fameLikesCap * viewsPerLike, Math.round(fameLikesCap * 32));

  let likes = rawLikes;
  let retweets = rawRetweets;
  let replies = rawReplies;

  if (likes > fameLikesCap) {
    const ratio = fameLikesCap / Math.max(1, likes);
    likes = fameLikesCap;
    retweets = Math.floor(retweets * ratio);
    replies = Math.floor(replies * ratio);
  }

  // Never allow retweets/replies to look inflated relative to capped likes
  const maxRetweets = Math.max(1, Math.floor(likes * 0.28));
  const maxReplies = Math.max(0, Math.floor(likes * 0.14));
  if (retweets > maxRetweets) retweets = maxRetweets;
  if (replies > maxReplies) replies = maxReplies;

  // Views capped by fame AND strictly >= likes (with realistic X view-to-like ratio)
  let views = Math.min(rawViews, fameViewsCap);
  const minViews = likes > 0 ? Math.max(likes, Math.round(likes * Math.min(viewsPerLike, 26))) : 0;
  if (views < minViews) {
    views = minViews;
  }
  if (views < likes) {
    views = likes;
  }

  if (
    likes === tweet.likes &&
    views === tweet.views &&
    retweets === tweet.retweets &&
    replies === tweet.replies
  ) {
    return tweet;
  }

  return {
    ...tweet,
    likes,
    views,
    retweets,
    replies,
  };
}
