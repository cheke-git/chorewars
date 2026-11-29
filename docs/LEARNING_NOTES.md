# Chore Troopers — Learning & Catch-Up Queue

Personal study checklist for React Native, Expo, and Web concepts used in this codebase. Pick any topic anytime for a quick 5-minute walkthrough using our real Chore Troopers files as examples!

## Pending Topics to Catch Up On

- [ ] **PWAs (Progressive Web Apps) & "Add to Home Screen"**
  - How `public/manifest.json` (`display: "standalone"`, icons, `theme_color`) and iOS/Android `<meta>` tags turn a normal Vercel website into an installable, full-screen home-screen app without an App Store review—and why it stays 100% isolated from native Android/iOS builds.
  - Files: `public/manifest.json`, `src/app/+html.tsx`

- [ ] **Expo Router SSR (`web.output: "server"`), `+html.tsx`, and `useServerDocumentContext()`**
  - What happened with the "giant loading circle" bug: how server-side rendering (SSR) sends initial HTML first, then hydrates JavaScript in the browser—and why Expo SDK 58 requires `headNodes` (CSS) and `bodyNodes` (JS bundles) from `useServerDocumentContext()`.
  - Files: `src/app/+html.tsx`, `api/index.js`, `vercel.json`

- [ ] **Expo Router File-Based Routing & AuthGuard Pattern**
  - How `src/app/_layout.tsx`, `src/app/(tabs)/_layout.tsx`, and route groups work vs. classic React Navigation—and how a single `AuthGuard` prevents redirect loops on login/logout.
  - Files: `src/app/_layout.tsx`, `src/app/(tabs)/_layout.tsx`

- [ ] **React Native Safe Areas & Android Edge-to-Edge**
  - Why `useSafeAreaInsets()` is needed for notches, gesture bars (Pixel 10), floating toasts, and full-screen modals.
  - Files: `src/app/(tabs)/_layout.tsx`, `src/components/ToastBanner/ToastBanner.tsx`, `src/components/EvolutionModal/EvolutionModal.tsx`

- [ ] **Expo Router API Routes + Vercel Serverless Adapter**
  - How one Expo repo ships both the mobile/web UI and the backend REST API (`src/app/api/*+api.ts`) backed by Neon Postgres + Drizzle ORM.
  - Files: `src/app/api/`, `src/db/schema.ts`, `api/index.js`

- [ ] **Universal Video Playback (`expo-video`) & Browser Autoplay Rules**
  - Why `expo-video` behaves differently on native vs. web (`useVideoPlayer` setup vs. `<VideoView>` mount lifecycle, `playsInline`, and mobile browser autoplay policies).
  - Files: `src/components/EvolutionModal/EvolutionModal.tsx`, `src/constants/evolutionVideos.ts`
