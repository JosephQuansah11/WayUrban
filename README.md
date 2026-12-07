# WayFlow Urban Mobility

Open-source, installable Progressive Web App (PWA) for desktop and mobile combining Waze-style live traffic & hazard alerts, Belgian multi-modal transit comparison (**Bus, Tram, Train & City Bike**), real-time vehicle number tracing, last-stop voice announcements, and a 360° whole-trip video preview.

## Features

- **Live Traffic & Hazard Reporting**: Report accidents, jams, road closures, bike hazards, and bus lane obstructions synced across connected clients via Server-Sent Events (SSE).
- **Belgian Transit Arrival Hours & Fastest/Easiest Ranking**: Compare arrival hours across STIB/De Lijn/TEC **Bus**, **Tram**, **SNCB/NMBS Train**, and **City Bike** with automatic Fastest & Easiest recommendations.
- **Color-Coded Transit Legs, Live Vehicle Tracing & Last Stop Voice Alerts**: Distinct polylines per vehicle line, live route progress tracing, and visual + Web Speech API announcements for your final stop.
- **360° Whole-Trip Street View Video**: Scrubbable 360° trip player covering walking, cycling, and surface tram/bus corridors with playback speed (`1x` / `2x` / `4x`) and tunnel auto-skip.
- **Installable Cross-Platform PWA**: Works in desktop browsers and installs natively on Windows, macOS, Linux, Android, and iOS Safari.

## Project Structure

- `server.ts`, `server/`: Modular Express + Vite HTTP/SSE backend (`types.ts`, `seed.ts`, `store.ts`, `routes.ts`).
- `src/constants/`: Centralized presets, transit mode specs, and hazard palettes.
- `src/utils/`: Pure `formatters.ts`, `geo.ts`, and `transit.ts` helpers.
- `src/services/`: Google Maps Routes calculation and Web Speech API wrappers.
- `src/hooks/`: Custom hooks (`useMobilityStream`, `useGeolocation`, `useDarkTheme`, `useLiveVehicleClock`, `usePWAInstall`, `useOnlineStatus`).
- `src/components/`: Reusable UI primitives (`ui/`), app shell (`layout/`, `pwa/`), and domain tabs (`navigation/`, `alerts/`, `bus/`, `streetview/`).

## Quick Start (`npm`)

Tested with **Node.js >= 20** (including **v26.13.0**) and **npm >= 10** (including **v12.2.3**).

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env
# Add your Google Maps API key to .env as VITE_GOOGLE_MAPS_API_KEY="YOUR_KEY"

# 3. Start development server on http://localhost:3000
npm run dev

# 4. Type-check and build for production
npm run lint
npm run build
npm start
```

## Installing on Desktop & Mobile

1. Open the app over HTTPS (or `http://localhost:3000`).
2. Click **Install App** in the top header (or browser address bar install icon) on Chrome/Edge/Android.
3. On **iOS Safari**, tap **Install** in the header or Safari's **Share → Add to Home Screen**.

## License

Released under the [MIT License](./LICENSE).
