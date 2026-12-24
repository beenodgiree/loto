# Loto Intelligence — iPhone app

Expo (SDK 58) app showing LOTO 7 official results, experimental predictions, the Reverse Prediction Lab and historical accuracy, in English and Japanese.

## Rules built into the app
- The app only **reads** data. It never creates, edits or re-scores a prediction. Results are added by the `loto7-sync` server function, which also locks two lines before each draw: the cloud learner's (`learner.ts`) and a random control. Other locked forecasts come from the Windows research system.
- Official results: solid mint balls + "OFFICIAL RESULT". Predictions: dashed amber balls + "EXPERIMENTAL · NOT A WINNING NUMBER". Reverse Lab exclusions: struck-through dashed balls + "SIMULATED".
- A downloaded update is refused if it changes a past result, removes or edits a locked line for the same upcoming draw, or is older than what the phone already has (`src/data/store.tsx`).
- Smart Lines (`app/smart.tsx`) are not predictions: they spread numbers across lines and prefer numbers fewer people pick. They are made on the phone (5, 10, 20 or 50 lines), can be saved for the next draw and checked against its result (`src/saved.ts`, kept only on the phone), never scored as forecasts, and always shown with their cost and average loss. Data: `scripts/build_smart_lines.py`.
- No ticket sales, payments or accounts. One Google AdMob banner per screen (labelled "AD"); Apple's tracking prompt decides personalised vs non-personalised ads. IDs in `src/ads/config.ts`.

- Loto Intelligence Pro (`app/pro.tsx`, `src/pro/`) is one optional purchase: no ads, ticket checks, a money record and a local draw-night reminder. Apple's own record decides who has it (`src/pro/iap.ts`). Predictions are never paid. Purchases and reminders need a real build, not Expo Go.

## Run it on your iPhone (free)
1. `npm install`
2. `npx expo start` on your computer, then scan the QR code with the **Expo Go** app (same Wi-Fi).

## Update the data inside the app
After the research system has verified a draw and rebuilt the website:

```
python scripts/build_snapshot.py <work>/loto7-intelligence/local-snapshots/<active slot>/data assets/data/snapshot.json
```

The script runs the same checks as the website build and refuses bad data.

## Weekly updates without a new app version (optional, free)
Upload `assets/data/snapshot.json` to any free static host (for example Cloudflare Pages or GitHub Pages) and put its address in `app.json` → `expo.extra.dataUrl`. The app checks it when it opens and from About → Check for updates. If the address is empty, the app shows the data it was built with.

## Build for TestFlight / App Store
Same method as the Alora/Kitti app: GitHub Actions builds on a Mac and uploads to App Store Connect.

1. Repository → Settings → Secrets and variables → Actions: add `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8`, `APPLE_TEAM_ID` (same values as the alora repository).
2. Actions → "iOS — upload to TestFlight" → Run workflow with **register only** ticked. This registers the bundle ID `com.aloracore.lotointelligence` at Apple.
3. App Store Connect → My Apps → + → New App: iOS, name "Loto Intelligence" (or another free name), primary language, bundle ID `com.aloracore.lotointelligence`, SKU e.g. `lotointelligence`.
4. Run the workflow again (version `1.0.0`, nothing ticked). The build appears in TestFlight 10–30 minutes later.

`eas.json` is kept in case you prefer Expo's build service later.
