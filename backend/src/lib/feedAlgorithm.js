/**
 * Bloc — TikTok-style algorithmic feed
 *
 * Scores each candidate post using multiple signals so the feed learns
 * from the viewer's habits rather than showing everything chronologically.
 *
 * Signals:
 *   - author_affinity   : how much the viewer engages with this author
 *   - freshness         : newer posts get a boost (exponential decay)
 *   - engagement_velocity: likes/comments per hour since posting
 *   - content_similarity: tags/mentions matching the viewer's past engagement
 *
 * Diversity rule: never more than 2 consecutive posts from the same author.
 */

import { supabase } from '../config/supabase.js';

/**
 * Weights — tune these to change how the feed feels.
 * author_affinity is the "learns your habits" part.
 */
const WEIGHTS = {
  authorAffinity: 0.35,
  freshness: 0.25,
  engagementVelocity: 0.25,
  contentSimilarity: 0.15,
};

/**
 * Freshness half-life: a post loses half its freshness score every 12 hours.
 */
const FRESHNESS_HALF_LIFE_HOURS = 12;

/**
 * Engagement velocity window: count interactions in the first 24 hours.
 */
const VELOCITY_WINDOW_HOURS = 24;

/**
 * Max consecutive posts from the same author before applying a diversity penalty.
 */
const MAX_CONSECUTIVE_SAME_AUTHOR = 2;

/**
 * Fetch everything needed to score the feed for one viewer.
 * Returns posts, reposts, viewer's interaction history, and follow graph.
 */
async function fetchFeedData(viewerId) {
  const [
    { data: postsData },
    { data: repostsData },
    { data: viewerLikes },
    { data: viewerComments },
    { data: viewerReposts },
    { data: viewerFollows },
    { data: viewerViews },
    { data: profilesData },
  ] = await Promise.all([
    supabase
      .from('posts')
      .select(`
        *,
        profiles!user_id(username, avatar_url, display_name),
        likes(count),
        comments(count),
        reposts(count),
        post_tags(tagged_user_id),
        caption_mentions(mentioned_user_id)
      `)
      .order('created_at', { ascending: false })
      .limit(200),
    supabase
      .from('reposts')
      .select(`
        id, created_at,
        profiles!user_id(id, username, avatar_url, display_name),
        posts!original_post_id(
          *,
          profiles!user_id(username, avatar_url, display_name),
          likes(count),
          comments(count),
          reposts(count),
          post_tags(tagged_user_id),
          caption_mentions(mentioned_user_id)
        )
      `)
      .order('created_at', { ascending: false })
      .limit(200),
    supabase.from('likes').select('post_id, created_at').eq('user_id', viewerId),
    supabase.from('comments').select('post_id, created_at').eq('user_id', viewerId),
    supabase.from('reposts').select('original_post_id, created_at').eq('user_id', viewerId),
    supabase.from('follows').select('following_id').eq('follower_id', viewerId),
    supabase.from('post_views').select('post_id, watched_seconds, duration_seconds, completed').eq('viewer_id', viewerId),
    supabase.from('profiles').select('id, username, display_name'),
  ]);

  return {
    posts: postsData || [],
    reposts: repostsData || [],
    viewerLikes: viewerLikes || [],
    viewerComments: viewerComments || [],
    viewerReposts: viewerReposts || [],
    viewerFollows: viewerFollows || [],
    viewerViews: viewerViews || [],
    profiles: profilesData || [],
  };
}

/**
 * Build a map of author_id -> affinity score for the viewer.
 * Affinity is based on: likes, comments, reposts, follows, and video completion.
 */
function computeAuthorAffinity(viewerId, data) {
  const affinity = new Map();

  const add = (authorId, points) => {
    if (!authorId) return;
    affinity.set(authorId, (affinity.get(authorId) || 0) + points);
  };

  // Liking a post by an author = strong signal
  for (const like of data.viewerLikes) {
    const post = data.posts.find((p) => p.id === like.post_id);
    if (post) add(post.user_id, 10);
  }

  // Commenting = very strong signal
  for (const comment of data.viewerComments) {
    const post = data.posts.find((p) => p.id === comment.post_id);
    if (post) add(post.user_id, 20);
  }

  // Reposting = strongest signal
  for (const repost of data.viewerReposts) {
    const post = data.posts.find((p) => p.id === repost.original_post_id);
    if (post) add(post.user_id, 30);
  }

  // Following = very strong signal
  for (const follow of data.viewerFollows) {
    add(follow.following_id, 25);
  }

  // Watching a video to completion = strong signal
  for (const view of data.viewerViews) {
    if (view.completed) {
      const post = data.posts.find((p) => p.id === view.post_id);
      if (post) add(post.user_id, 15);
    } else if (view.watched_seconds > 0 && view.duration_seconds > 0) {
      const ratio = view.watched_seconds / view.duration_seconds;
      if (ratio > 0.5) {
        const post = data.posts.find((p) => p.id === view.post_id);
        if (post) add(post.user_id, 5);
      }
    }
  }

  return affinity;
}

/**
 * Build a set of tagged/mentioned user IDs the viewer engages with,
 * for content similarity scoring.
 */
function computeViewerInterests(data) {
  const interestedUsers = new Set();

  for (const like of data.viewerLikes) {
    const post = data.posts.find((p) => p.id === like.post_id);
    if (post?.post_tags) {
      for (const tag of post.post_tags) {
        if (tag.tagged_user_id) interestedUsers.add(tag.tagged_user_id);
      }
    }
    if (post?.caption_mentions) {
      for (const m of post.caption_mentions) {
        if (m.mentioned_user_id) interestedUsers.add(m.mentioned_user_id);
      }
    }
  }

  return interestedUsers;
}

/**
 * Freshness score: 1.0 for brand new, decaying exponentially with age.
 * Half-life is FRESHNESS_HALF_LIFE_HOURS.
 */
function freshnessScore(createdAt) {
  const ageHours = (Date.now() - new Date(createdAt).getTime()) / (1000 * 60 * 60);
  return Math.pow(0.5, ageHours / FRESHNESS_HALF_LIFE_HOURS);
}

/**
 * Engagement velocity: total interactions per hour since posting,
 * capped at the velocity window.
 */
function engagementVelocity(post, now = Date.now()) {
  const ageHours = (now - new Date(post.created_at).getTime()) / (1000 * 60 * 60);
  if (ageHours <= 0) return 0;
  const windowHours = Math.min(ageHours, VELOCITY_WINDOW_HOURS);
  const likes = post.likes?.[0]?.count ?? 0;
  const comments = post.comments?.[0]?.count ?? 0;
  const reposts = post.reposts?.[0]?.count ?? 0;
  return (likes + comments * 2 + reposts * 3) / windowHours;
}

/**
 * Content similarity: does this post tag or mention users the viewer likes?
 */
function contentSimilarity(post, viewerInterests) {
  let score = 0;
  if (post.post_tags) {
    for (const tag of post.post_tags) {
      if (tag.tagged_user_id && viewerInterests.has(tag.tagged_user_id)) score += 0.5;
    }
  }
  if (post.caption_mentions) {
    for (const m of post.caption_mentions) {
      if (m.mentioned_user_id && viewerInterests.has(m.mentioned_user_id)) score += 0.5;
    }
  }
  return Math.min(score, 1.0);
}

/**
 * Normalize an array of scores to 0–1 range.
 */
function normalize(scores) {
  if (scores.length === 0) return [];
  const min = Math.min(...scores);
  const max = Math.max(...scores);
  const range = max - min;
  if (range === 0) return scores.map(() => 0.5);
  return scores.map((s) => (s - min) / range);
}

/**
 * Score all candidate posts and return them sorted by algorithmic score,
 * with a diversity cap on consecutive posts from the same author.
 */
export async function scoreForYouFeed(viewerId, limit = 50) {
  const data = await fetchFeedData(viewerId);
  const now = Date.now();

  const authorAffinity = computeAuthorAffinity(viewerId, data);
  const viewerInterests = computeViewerInterests(data);

  const viewerLikeIds = new Set(data.viewerLikes.map((l) => l.post_id));
  const viewerRepostIds = new Set(data.viewerReposts.map((r) => r.original_post_id));

  const candidateEntries = [];

  // Original posts
  for (const post of data.posts) {
    const authorId = post.user_id;
    const affinityRaw = authorAffinity.get(authorId) || 0;
    const affinity = Math.min(affinityRaw / 50, 1.0); // cap at 50 points = 1.0

    const fresh = freshnessScore(post.created_at);
    const velocity = engagementVelocity(post, now);
    const velocityNorm = Math.min(velocity / 10, 1.0); // 10 interactions/hour = max
    const similarity = contentSimilarity(post, viewerInterests);

    const score =
      affinity * WEIGHTS.authorAffinity +
      fresh * WEIGHTS.freshness +
      velocityNorm * WEIGHTS.engagementVelocity +
      similarity * WEIGHTS.contentSimilarity;

    candidateEntries.push({
      feed_key: `post:${post.id}`,
      sort_at: post.created_at,
      is_repost: false,
      score,
      authorId,
      ...buildPostEntry(post, viewerLikeIds, viewerRepostIds),
    });
  }

  // Reposts
  for (const repost of data.reposts) {
    if (!repost.posts) continue;
    const post = repost.posts;
    const authorId = post.user_id;
    const affinityRaw = authorAffinity.get(authorId) || 0;
    const affinity = Math.min(affinityRaw / 50, 1.0);

    const fresh = freshnessScore(post.created_at);
    const velocity = engagementVelocity(post, now);
    const velocityNorm = Math.min(velocity / 10, 1.0);
    const similarity = contentSimilarity(post, viewerInterests);

    const score =
      affinity * WEIGHTS.authorAffinity +
      fresh * WEIGHTS.freshness +
      velocityNorm * WEIGHTS.engagementVelocity +
      similarity * WEIGHTS.contentSimilarity;

    candidateEntries.push({
      feed_key: `repost:${repost.id}`,
      sort_at: repost.created_at,
      is_repost: true,
      reposted_by: repost.profiles,
      score,
      authorId,
      ...buildPostEntry(post, viewerLikeIds, viewerRepostIds),
    });
  }

  // Sort by score descending
  candidateEntries.sort((a, b) => b.score - a.score);

  // Apply diversity: no more than MAX_CONSECUTIVE_SAME_AUTHOR in a row
  const diversified = [];
  let consecutiveCount = 0;
  let lastAuthorId = null;

  for (const entry of candidateEntries) {
    if (entry.authorId === lastAuthorId) {
      consecutiveCount++;
      if (consecutiveCount > MAX_CONSECUTIVE_SAME_AUTHOR) continue;
    } else {
      consecutiveCount = 0;
      lastAuthorId = entry.authorId;
    }
    diversified.push(entry);
    if (diversified.length >= limit) break;
  }

  return diversified;
}

/**
 * Flatten tags/mentions and attach engagement flags.
 */
function buildPostEntry(post, likedPostIds, repostedPostIds) {
  return {
    like_count: post.likes?.[0]?.count ?? 0,
    comment_count: post.comments?.[0]?.count ?? 0,
    repost_count: post.reposts?.[0]?.count ?? 0,
    liked_by_viewer: likedPostIds.has(post.id),
    reposted_by_viewer: repostedPostIds.has(post.id),
    tagged_users: (post.post_tags || [])
      .map((t) => t.profiles || t.tagged_user_id)
      .filter(Boolean),
    mentioned_users: (post.caption_mentions || [])
      .map((m) => m.profiles || m.mentioned_user_id)
      .filter(Boolean),
  };
}
