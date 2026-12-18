# Bloc — Project Documentation

**Project:** Bloc (social media mobile app)
**Stack:** React Native (Expo SDK 51) + Node.js/Express backend + Supabase (Postgres, Auth, Realtime) + Cloudinary
**Status:** v1 complete — algorithmic "For You" feed implemented, web + mobile compatible, store-configured
**Last updated:** 2026-12-18

---

## 1. High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                         MOBILE APP                          │
│              (Expo / React Native — iOS, Android, Web)      │
│  src/                                                       │
│    App.js            — Root navigator, tab bar, deep links  │
│    src/theme/        — Light/dark/system theme context      │
│    src/auth/         — Supabase auth context, session       │
│    src/screens/      — Feed, Search, Profile, DM, Chat…     │
│    src/components/   — LoadingBricks, Avatar, StoryViewer…  │
│    src/lib/          — authFetch (signed API calls), supabase│
│    src/navigation/   — AuthNavigator, stacks                │
└──────────────────┬──────────────────────────────────────────┘
                   │ HTTPS / JSON
                   ▼
┌─────────────────────────────────────────────────────────────┐
|                         BACKEND API                          |
|              (Node.js + Express — port 4000)                |
|  src/                                                       |
|    server.js          — Express app, CORS, auth middleware   |
|    src/config/        — Supabase client, Cloudinary, schema  |
|    src/middleware/    — requireAuth (verifies Supabase token)|
|    src/routes/        — posts, users, stories, messages…     |
|    src/lib/           — feedAlgorithm (TikTok-style scoring) |
└──────────────────┬──────────────────────────────────────────┘
                   │ Supabase client (Postgres + Realtime)
                   ▼
┌─────────────────────────────────────────────────────────────┐
|                         DATABASE                             |
|              (Supabase / PostgreSQL)                         |
|  Tables: profiles, posts, likes, comments, stories,          |
|          follows, messages, reposts, post_tags,              |
|          caption_mentions, comment_mentions, notifications,  |
|          post_views                                          |
└─────────────────────────────────────────────────────────────┘
                   │
                   ▼
            Cloudinary (media storage)
```

---

## 2. Folder & File Map

### Mobile app (`mobile/`)

| Path | Purpose |
|---|---|
| `App.js` | Root component. Wraps everything in `ThemeProvider` + `AuthProvider`. Renders `WebPhoneFrame` (phone frame on web) → `AppNavigator` (tabs or auth stack). Handles deep links (`bloc://reset-password`). |
| `app.json` | Expo config. App name/slug, version, icons, splash, bundle ID `com.bloc.app`, deep link scheme `bloc`, iOS/Android permissions, plugins (`expo-font`, `expo-image-picker`). |
| `eas.json` | EAS Build profiles for development / preview / production (Android + iOS). |
| `.env` / `.env.example` | Runtime env vars: `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_API_URL`. |
| `assets/icon.svg`, `assets/splash.svg`, `assets/adaptive-icon.svg` | Brand SVG sources (need PNG export for stores). |
| `MOBILE_DEPLOY.md` | Store deployment guide. |
| `src/theme/ThemeContext.js` | Light/dark/system theme state + color/token definitions. |
| `src/theme/tokens.js` | Typography scale + spacing scale. |
| `src/auth/AuthContext.js` | Supabase auth session provider. Exposes `user`, `session`, `loading`, `profile`. |
| `src/lib/supabase.js` | Supabase client instance. |
| `src/lib/authFetch.js` | Wrapper around `fetch` that attaches the Supabase Bearer token to every request. |
| `src/screens/FeedScreen.js` | Main feed. "For You" (algorithmic) / "Recent" (chronological) toggle. Tracks post view time via `FlatList.onViewableItemsChanged` and POSTs to `/posts/:id/view`. Handles likes, reposts, comments, video play. |
| `src/screens/HomeScreen.js` | Tab 1. Stories bar + Feed. Manages story viewer modal + create story modal. |
| `src/screens/SearchScreen.js` | Tab 2. Debounced user search (`/users/search?q=...`). Excludes viewer from results. |
| `src/screens/ProfileScreen.js` | User profile grid + follower/following counts + follow/unfollow. |
| `src/screens/SettingsScreen.js` | Account settings. |
| `src/screens/DMInboxScreen.js` | Conversation list with Supabase Realtime unread indicators. |
| `src/screens/ChatScreen.js` | 1:1 DM thread. Realtime message insertion via Supabase channel. Photo/video sending via ImagePicker. |
| `src/screens/NotificationsScreen.js` | Notification feed (likes, comments, mentions, reposts, follows). |
| `src/screens/ResetPasswordScreen.js` | Deep-link target for password reset flow. |
| `src/components/LoadingBricks.js` | Animated Bloc brick-mark loader (falling bricks loop). Web-safe (`useNativeDriver={Platform.OS !== 'web'}`). |
| `src/components/Avatar.js` | Circular user avatar with fallback initials. |
| `src/components/CreateStoryScreen.js` | Story creation (photo pick, location, event tag). POSTs to `/stories` via `authFetch`. |
| `src/components/StoriesBar.js` | Horizontal scroll of active story groups. |
| `src/components/StoryViewer.js` | Full-screen story viewer with 24h expiry, chained user stories, location/event tags. |
| `src/components/CommentSheet.js` | Modal comment sheet for a post. |
| `src/components/MentionText.js` | Caption text renderer that highlights `@mentions` as pressable links. |
| `src/components/TopBar.js` | App header bar. |
| `src/navigation/AuthNavigator.js` | Auth stack (signup, login, profile setup). |

### Backend (`backend/`)

| Path | Purpose |
|---|---|
| `src/server.js` | Express app entry. CORS, JSON body parsing, `requireAuth` middleware on all API routes, starts server on port 4000. |
| `src/config/supabase.js` | Supabase Admin client (service role). |
| `src/config/cloudinary.js` | Cloudinary upload client. |
| `src/config/schema.sql` | Full database schema (run once in Supabase SQL editor). |
| `src/middleware/auth.js` | `requireAuth` — verifies Supabase Bearer token, attaches `req.userId`. |
| `src/routes/posts.js` | Feed (chronological + algorithmic), post creation (Cloudinary upload), like/repost/comment, post view tracking. |
| `src/routes/users.js` | User search, profile, avatar upload, follow/unfollow. |
| `src/routes/stories.js` | Stories CRUD (authenticated). |
| `src/routes/messages.js` | DM conversation list + send message. |
| `src/routes/notification.js` / `notifications.js` | Notification list + mark-read. |
| `src/lib/feedAlgorithm.js` | TikTok-style scoring engine (author affinity, freshness, engagement velocity, content similarity, diversity cap). |

---

## 3. Database Schema

All tables extend Supabase `auth.users`. Row Level Security (RLS) is enabled on every table.

| Table | Columns | Purpose |
|---|---|---|
| `profiles` | `id`, `username`, `phone`, `display_name`, `avatar_url`, `bio`, `created_at` | User profiles (extends `auth.users`) |
| `posts` | `id`, `user_id`, `image_url`, `media_type`, `thumbnail_url`, `caption`, `location`, `created_at` | Feed posts (photo or video) |
| `likes` | `user_id`, `post_id`, `created_at` | Post likes |
| `comments` | `id`, `post_id`, `user_id`, `content`, `created_at` | Post comments |
| `reposts` | `id`, `user_id`, `original_post_id`, `created_at` | Reposts of other users' posts |
| `post_tags` | `post_id`, `tagged_user_id` | People tagged in a post photo |
| `caption_mentions` | `post_id`, `mentioned_user_id` | `@mentions` in post captions |
| `comment_mentions` | `comment_id`, `mentioned_user_id` | `@mentions` in comments |
| `stories` | `id`, `user_id`, `image_url`, `location`, `event_tag`, `created_at`, `expires_at` | 24-hour stories |
| `follows` | `follower_id`, `following_id`, `created_at` | Follow graph |
| `messages` | `id`, `sender_id`, `recipient_id`, `content`, `read`, `created_at` | Direct messages |
| `notifications` | `id`, `recipient_id`, `actor_id`, `type`, `post_id`, `comment_preview`, `read`, `created_at` | Activity notifications |
| `post_views` | `id`, `viewer_id`, `post_id`, `watched_seconds`, `duration_seconds`, `completed`, `created_at` | Watch-time tracking for algorithmic feed |

### Indexes
`idx_posts_user`, `idx_posts_created`, `idx_stories_expires`, `idx_stories_user`, `idx_messages_conversation`, `idx_reposts_user`, `idx_reposts_post`, `idx_notifications_recipient`, `idx_post_tags_post`, `idx_caption_mentions_post`, `idx_comment_mentions_comment`, `idx_post_views_viewer`, `idx_post_views_post`

---

## 4. How the Algorithm Works (TikTok-Style)

**File:** `backend/src/lib/feedAlgorithm.js`

When a user opens the feed with `?feed=for_you`, the backend:

1. **Fetches** the last 200 posts + 200 reposts, plus the viewer's interaction history (likes, comments, reposts, follows, post views) and profile list.

2. **Computes author affinity** — how much the viewer engages with each author:
   - Like = +10 points
   - Comment = +20 points
   - Repost = +30 points
   - Follow = +25 points
   - Video watched to completion = +15 points
   - Partial watch (>50%) = +5 points
   - Capped at 50 points = 1.0 normalized

3. **Scores each post** with four weighted signals:

```
score = (author_affinity × 0.35) + (freshness × 0.25) + (engagement_velocity × 0.25) + (content_similarity × 0.15)
```

| Signal | What it measures |
|---|---|
| Author affinity | Does the viewer engage with this author? (learns habits) |
| Freshness | Newer posts score higher (12-hour half-life decay) |
| Engagement velocity | Likes+comments+reposts per hour since posting (trending) |
| Content similarity | Post tags/mentions users the viewer already engages with |

4. **Applies diversity cap** — never more than 2 consecutive posts from the same author.

5. **Returns** the top 50 scored posts, newest within each score tier.

**Feed modes:**
- `GET /posts?feed=for_you` — Algorithmic (above)
- `GET /posts?feed=recent` — Reverse-chronological (original behavior)

**View tracking:** The mobile `FeedScreen` uses `FlatList.onViewableItemsChanged` to detect when a post enters/leaves the viewport, calculates watch time, and POSTs to `POST /posts/:id/view`. This data feeds back into author affinity (video completion) for future feeds.

---

## 5. Key API Endpoints

All routes require a valid Supabase Bearer token (verified by `requireAuth` middleware).

### Posts
| Method | Endpoint | Description |
|---|---|---|
| GET | `/posts?feed=for_you\|recent` | Feed (algorithmic or chronological) |
| POST | `/posts` | Create post (multipart: image/video + caption + location + tagged_user_ids) |
| POST | `/posts/:id/like` | Like a post |
| DELETE | `/posts/:id/like` | Unlike a post |
| POST | `/posts/:id/repost` | Repost a post |
| DELETE | `/posts/:id/repost` | Remove repost |
| POST | `/posts/:id/view` | Track post view (watched_seconds, duration_seconds, completed) |
| GET | `/posts/:id/comments` | Get comments for a post |
| POST | `/posts/:id/comments` | Add a comment |

### Users
| Method | Endpoint | Description |
|---|---|---|
| GET | `/users/search?q=...` | Search users by username/display name |
| GET | `/users/:id` | Get user profile + follow stats |
| GET | `/users/:id/posts` | Get a user's posts + reposts |
| POST | `/users/:id/avatar` | Upload avatar (Cloudinary) |
| POST | `/users/:id/follow` | Follow a user |
| DELETE | `/users/:id/follow` | Unfollow a user |

### Stories
| Method | Endpoint | Description |
|---|---|---|
| GET | `/stories` | List active (non-expired) stories |
| POST | `/stories` | Create a story |

### Messages
| Method | Endpoint | Description |
|---|---|---|
| GET | `/messages/:userId` | Conversation list for a user |
| GET | `/messages/:senderId/:recipientId` | Message thread between two users |
| POST | `/messages` | Send text or media message |

### Notifications
| Method | Endpoint | Description |
|---|---|---|
| GET | `/notifications/:userId` | Notification feed |
| PATCH | `/messages/read` | Mark messages as read |

---

## 6. Authentication Flow

1. Mobile app signs up/logs in via Supabase Auth (`src/auth/AuthContext.js`).
2. Supabase returns a session with an access token.
3. Every API call goes through `authFetch.js`, which attaches `Authorization: Bearer <token>`.
4. Backend `requireAuth` middleware verifies the token with `supabase.auth.getUser(token)` and sets `req.userId`.
5. The client is never trusted to specify its own user ID — `req.userId` is the source of truth.

---

## 7. Realtime (Supabase Realtime)

| Feature | Channel | Trigger |
|---|---|---|
| DM messages | `chat:{sorted_ids}` | New message inserted → appears instantly in `ChatScreen` |
| Tab unread dots | `tab-notifications:{userId}` / `tab-dm:{userId}` | New notification/message → red dot on tab |
| Feed | None (polling on focus) | Feed reloads when screen gains focus (`useFocusEffect`) |

---

## 8. Media Pipeline

1. User selects photo/video via Expo `ImagePicker`.
2. Mobile sends `multipart/form-data` to backend.
3. Backend (`multer.memoryStorage`) streams buffer to Cloudinary (`upload_stream`).
4. Cloudinary returns `secure_url` (+ `thumbnail_url` for videos).
5. Backend stores URL in Postgres (`posts`, `stories`, or `messages`).
6. Mobile renders from CDN URL via `<Image>` / `<Video>`.

---

## 9. Environment Variables

### Mobile (`.env`)
```
EXPO_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=<anon-key>
EXPO_PUBLIC_API_URL=https://<backend-url>   # must be public HTTPS for iPhone
```

### Backend (`.env`)
```
PORT=4000
SUPABASE_URL=https://<project>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<service-role-key>
CLOUDINARY_CLOUD_NAME=<name>
CLOUDINARY_API_KEY=<key>
CLOUDINARY_API_SECRET=<secret>
```

---

## 10. Store Readiness

- **Bundle ID:** `com.bloc.app` (iOS & Android)
- **Scheme:** `bloc` (deep links, e.g. `bloc://reset-password`)
- **Icons:** SVG sources in `mobile/assets/` → export to PNG (1024×1024 icon, 2048×2048 splash, 1024×1024 adaptive-icon)
- **EAS:** `eas.json` configured with dev/preview/production profiles
- **Permissions:** Camera, photo library, microphone, internet, network state (iOS `Info.plist` + Android manifest)
- **Still needed:** Apple Developer account ($99/yr), Google Play Console ($25), privacy policy page, backend deployed to public HTTPS URL

---

## 11. Deployment Checklist

1. **Database:** Run `backend/src/config/schema.sql` in Supabase SQL editor.
2. **Backend:** Deploy to Railway/Render/Fly.io. Set env vars. Ensure HTTPS.
3. **Mobile:** Update `mobile/.env` `EXPO_PUBLIC_API_URL` to the public backend URL.
4. **Assets:** Export SVGs → PNGs in `mobile/assets/`.
5. **iPhone test:** Install Expo Go, run `npx expo start`, scan QR (same Wi-Fi). Or EAS build for `.ipa`.
6. **Web:** `cd mobile && npx expo start --web` → `http://localhost:8081`. Or `npx expo export --platform web` for static hosting.
7. **Stores:** Submit `.aab` (Android) / `.ipa` (iOS) with privacy policy link.

---

## 12. Current Completion State

| Feature | Status |
|---|---|
| Auth (signup, login, session, profile setup) | ✅ |
| Feed (For You algorithmic + Recent chronological) | ✅ |
| Posts (photo/video → Cloudinary → feed) | ✅ |
| Likes / comments / reposts (optimistic UI) | ✅ |
| Stories (24h expiry, location/event tags, chained viewer) | ✅ |
| Search / discover (user search) | ✅ |
| Profile (grid, follow stats, follow/unfollow) | ✅ |
| Direct messages (realtime, media) | ✅ |
| Notifications (likes, comments, mentions, reposts, follows) | ✅ |
| Theme system (light/dark/system) | ✅ |
| Web support (Expo web) | ✅ |
| iOS/Android store config | ✅ |
| Algorithm learning (post views → affinity) | ✅ |
| Backend deployed to public URL | ⬜ (needs hosting) |
| Store submission | ⬜ (needs accounts + privacy policy) |
| Website | ⬜ (not started) |
