# Bloc — Mobile Store Deployment Guide

This guide covers getting Bloc from source to the Google Play Store and Apple App Store.

## Prerequisites

- **Expo CLI**: `npm install -g @expo/cli` or use `npx expo`
- **EAS CLI**: `npm install -g eas-cli` or use `npx eas`
- **Apple Developer account** ($99/year) — required for iOS App Store
- **Google Play Console account** ($25 one-time) — required for Android Play Store
- **Supabase project** — already set up (see README backend setup)
- **Deployed backend** — the API must be reachable from real devices (see below)

## 1. App Assets (icon + splash screen)

The `assets/` directory contains SVG source files:

| File | Purpose |
|---|---|
| `assets/icon.svg` | App icon source |
| `assets/splash.svg` | Splash screen source |
| `assets/adaptive-icon.svg` | Android adaptive icon foreground |

**Convert to PNG** before building. Required sizes:

| Asset | Size | Format |
|---|---|---|
| App icon | 1024×1024 | PNG |
| Adaptive icon foreground | 1024×1024 | PNG |
| Splash screen | 2048×2048 | PNG |

You can export these from any SVG editor (Figma, Illustrator, Inkscape, or online converters). Save them as `.png` in `assets/` — `app.json` references `icon.png`, `splash.png`, and `adaptive-icon.png`.

## 2. Backend API URL (critical)

The mobile `.env` contains:

```
EXPO_PUBLIC_API_URL=http://172.31.3.207:4000
```

**This is a local IP address and will NOT work on real devices or in store builds.**

Before building for stores:

1. Deploy the backend to Railway or Render (per README).
2. Get the public HTTPS URL (e.g. `https://bloc-api.railway.app`).
3. Update `mobile/.env`:

```
EXPO_PUBLIC_API_URL=https://your-deployed-backend.com
```

## 3. Install EAS CLI and log in

```bash
cd mobile
npm install -g eas-cli
npx eas login
```

## 4. Configure EAS (eas.json — already created)

`eas.json` defines three build profiles:

- `development` — development client for testing
- `preview` — internal distribution builds
- `production` — release builds for stores (`.aab` for Android, Release for iOS)

The iOS submit profile references `laren001@icloud.com` — update this to your Apple ID.

## 5. Build for Android (Play Store)

```bash
cd mobile
npx eas build --platform android --profile production
```

This produces an `.aab` file. Upload it to the Google Play Console.

**Android signing**: EAS handles code signing automatically. The first build will generate an upload keystore — save the credentials EAS gives you.

## 6. Build for iOS (App Store)

```bash
cd mobile
npx eas build --platform ios --profile production
```

This produces an `.ipa` file. Upload it to App Store Connect via Xcode or Transporter.

**iOS signing**: You need an Apple Developer account. EAS can manage certificates and provisioning profiles for you, or you can provide your own.

## 7. Submit to the stores

### Google Play Store

1. Create your app in the [Play Console](https://play.google.com/console).
2. Upload the `.aab` from your EAS build.
3. Complete store listing: title, description, screenshots, category, contact details.
4. Add a **Privacy Policy URL** (required by Google).
5. Submit for review.

### Apple App Store

1. Create your app in [App Store Connect](https://appstoreconnect.apple.com).
2. Upload the `.ipa` from your EAS build (via Xcode or Transporter).
3. Complete store listing: name, subtitle, description, keywords, screenshots.
4. Add a **Privacy Policy URL** (required by Apple).
5. Submit for review.

## 8. Store listing assets you'll need

| Asset | Android | iOS | Notes |
|---|---|---|---|
| App icon | ✅ | ✅ | 1024×1024 PNG |
| Screenshots (phone) | ✅ | ✅ | Multiple device sizes |
| Feature graphic | ✅ | ❌ | 1024×500 PNG (Play Store) |
| App name | Bloc | Bloc | |
| Short description | ✅ | ❌ | ≤80 chars |
| Full description | ✅ | ✅ | |
| Privacy policy URL | ✅ | ✅ | Required |
| Support URL | ❌ | ✅ | Required |

## 9. Version bumps

Before each store release, bump the version:

- `app.json` → `version` (e.g. `1.0.0` → `1.0.1`) — shown to users
- `app.json` → `ios.buildNumber` (e.g. `1` → `2`) — iOS build number
- `app.json` → `android.versionCode` (e.g. `1` → `2`) — Android version code

Then rebuild:

```bash
npx eas build --platform all --profile production
```

## 10. What's already configured

- ✅ App name: Bloc
- ✅ Bundle ID (iOS): `com.bloc.app`
- ✅ Package name (Android): `com.bloc.app`
- ✅ Deep-link scheme: `bloc://reset-password`
- ✅ Config plugins: expo-image-picker, expo-av, expo-clipboard, expo-status-bar, expo-font
- ✅ Permissions: camera, photo library, microphone, storage, internet
- ✅ Orientation: portrait only
- ✅ Theme: automatic (light/dark/system)
- ✅ Safe areas: handled via `react-native-safe-area-context`

## 11. Still needed before submission

- [ ] Export SVG assets to PNG at required sizes
- [ ] Deploy backend to a public URL and update `EXPO_PUBLIC_API_URL`
- [ ] Create Apple Developer and Google Play Console accounts
- [ ] Create privacy policy page and host it
- [ ] Create store screenshots and feature graphic
- [ ] Test builds on real devices (not just emulators/simulators)
- [ ] Configure EAS submit profile with your Apple ID / service account key

## Quick reference commands

```bash
# Login to EAS
npx eas login

# Development build (for testing on device)
npx eas build --platform all --profile development

# Production build (for store submission)
npx eas build --platform android --profile production
npx eas build --platform ios --profile production

# Submit to stores (after building)
npx eas submit --platform all --profile production

# Check build status
npx eas build:list
```
