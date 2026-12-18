# Bloc

A visual-first social app for Nigerian campus and creative culture — photos, Stories, and DMs. Built lean for v1, launching at FUT Minna, open to anyone.

## Structure

```
bloc/
├── mobile/     → React Native (Expo) app
├── backend/    → Node.js + Express API
└── README.md
```

## Stack

- **Mobile**: React Native (Expo)
- **Backend**: Node.js + Express
- **Database + Auth + Realtime**: Supabase (Postgres)
- **Media storage**: Cloudinary
- **Push notifications**: Expo Notifications
- **Hosting**: Railway or Render

## Getting Started

### 1. Supabase setup (do this first — both mobile and backend depend on it)

1. Create a free project at [supabase.com](https://supabase.com)
2. Grab your Project URL and anon/public API key from Settings → API
3. Run the SQL in `backend/src/config/schema.sql` in the Supabase SQL editor to create the v1 tables
4. Enable Realtime on the `messages` table (Database → Replication)
5. In Authentication → Providers, confirm Email is enabled (it is by default) — this is what powers signup/login
6. In Authentication → Settings, you can disable "Confirm email" while testing locally so new accounts work immediately without checking inbox

### 2. Cloudinary setup

1. Create a free account at [cloudinary.com](https://cloudinary.com)
2. Grab your Cloud Name, API Key, and API Secret from the dashboard

### 3. Backend

```bash
cd backend
cp .env.example .env   # fill in your Supabase + Cloudinary keys
npm install
npm run dev
```

### 4. Mobile

```bash
cd mobile
cp .env.example .env   # fill in your Supabase URL + anon key, and backend API URL
npm install
npx expo start
```

Scan the QR code with Expo Go on your phone to run it live.

## Team

| Role | Owns | Name |
|---|---|---|
| Product / Brand | Scope, design, launch | Laren |
| Mobile (frontend) | React Native app | TBD |
| Backend | API, database, auth | TBD |

## V1 Scope (built so far)

- ✅ Theme system — light / dark / system-match, off-white default, burnt orange accent
- ✅ Auth — signup, login, session persistence, profile setup, branded brick-fall loading animation
- ✅ Posting — photo upload (Cloudinary) → feed (chronological)
- ✅ Likes + comments — real-time counts, optimistic like toggling
- ✅ Stories — 24hr expiry, multi-story per user, location/event tagging, chained viewer (auto-advances into next person's stories), pause-on-hold
- ✅ Profile — grid of posts, follower/following counts, follow/unfollow with optimistic UI
- ✅ Direct messages — inbox, chat screen, send/receive, and media attachments are built. Realtime subscriptions on the `messages` table keep the inbox and chat live (no need to leave and reopen). Read receipts mark conversations read on open and on new incoming messages.
- ✅ Explore/discover — Search screen finds people by username or display name, debounced, and navigates to profiles. Wired to the Search tab.
- ✅ Avatar upload during profile setup — photo picker uploads to Cloudinary and saves `avatar_url` to the profile via `POST /users/:id/avatar`.

See `Bloc_Roadmap.pdf` (shared earlier) for the full phase-by-phase plan.

## Pushing this to GitHub

This folder is already a git repo (`git init` + first commit done). To push it to your own GitHub:

1. Create a new empty repo on GitHub (don't initialize it with a README/.gitignore — this folder already has both)
2. In this folder, run:

```bash
git remote add origin https://github.com/<your-username>/<your-repo-name>.git
git branch -M main
git push -u origin main
```

3. If prompted for credentials, use a [Personal Access Token](https://github.com/settings/tokens) instead of your password (GitHub no longer accepts password auth over HTTPS)

Your `.env` files are already excluded via `.gitignore` — only `.env.example` gets pushed. Never commit real Supabase/Cloudinary keys.

## Mobile Store Deployment (Android + iOS)

v1 is complete and ready for store submission. See `mobile/MOBILE_DEPLOY.md` for the full guide.

**Quick summary:**

1. **App assets** — SVG sources are in `mobile/assets/`. Export them as PNGs (icon 1024×1024, splash 2048×2048, adaptive icon 1024×1024) before building.
2. **Backend URL** — `mobile/.env` currently points to a local IP (`172.31.3.207`). Deploy the backend to Railway/Render, then update `EXPO_PUBLIC_API_URL` to the public HTTPS URL before building for stores.
3. **Build** — `npx eas build --platform all --profile production` produces `.aab` (Android) and `.ipa` (iOS).
4. **Accounts needed** — Apple Developer ($99/yr) and Google Play Console ($25 one-time).
5. **Privacy policy** — Required by both stores; host it and link it in your store listings.
