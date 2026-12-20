# Timberland Monster Truck Explorer

An open-world 3D exploration, stunt-driving, and online multiplayer game built with **Three.js**, **WebGL**, **React**, **TypeScript**, and **Cloudflare Workers**. With no timers or fail states, players can roam solo or drive together online across **5 expansive maps**, swap between **4 unique vehicles**, launch off stunt ramps with manual hydraulic jumping, smash props, listen to biome soundscapes and procedural music, snap photos in Photo Mode, and install the game as a fullscreen **PWA** on phones and tablets.

**Live Game:** [`https://timberlandexplorer.serverless.id/`](https://timberlandexplorer.serverless.id/)

![Timberland Monster Truck Explorer — Desktop Gameplay](docs/screenshot.png)

## Screenshots

### All 5 Playable Maps

#### Timberland Valley (`Forest`)
![Timberland Valley Gameplay](docs/screenshot.png)

#### Red Rock Canyon (`Canyon`) — Dune Buggy
![Red Rock Canyon with Dune Buggy](docs/screenshot-canyon.png)

#### Metro Skyline (`City`) — Rally GT & Skyline Spire
![Metro Skyline Central Plaza](docs/screenshot-city-sunset.png)

#### Metro Skyline at Starlight (`City` Night Mode)
![Metro Skyline Starlight Night Mode](docs/screenshot-city-starlight.png)

#### Frostbite Glacier (`Ice`) — Rock Crawler
![Frostbite Glacier Standalone Ice Map](docs/screenshot-ice.png)

#### Grand Frontier (`All` — 4-Biome Rectangular World)
![Grand Frontier 4-Biome World with AI Traffic & Companions](docs/screenshot-grand.png)

### Online Multiplayer (Cloudflare Worker)
![Drive Together Online Modal](docs/screenshot-online.png)

### Maps, Navigation & Helper Mode

#### Helper Mode (`G`) — 3D Guide Arrow & Sky Beacons
![Helper Mode Active with Guide Arrow and Sky Beacon](docs/screenshot-helper.png)

#### Interactive Big Map (`M`) — Timberland Valley (Circular)
![Timberland Valley Interactive Big Map](docs/screenshot-bigmap.png)

#### Interactive Big Map (`M`) — Grand Frontier (4-Biome Rectangular)
![Grand Frontier Rectangular 4-Biome Big Map](docs/screenshot-bigmap-grand.png)

### Vehicles, Camera, Audio & Photo Mode

#### Garage — 4 Vehicles & 5 Paint Colors
![Garage Tab with 4 Vehicles and Paint Swatches](docs/screenshot-garage.png)

#### Camera Views (`Chase` / `Wide` / `Hood`) & Photo Mode Shortcut
![Camera Controls Tab](docs/screenshot-camera.png)

#### Audio Settings — Music & SFX Volume Sliders + 3 Tracks
![Audio Settings Popover](docs/screenshot-audio.png)

#### Freeze-Frame Photo Mode (`P`) — Sunset & Warm Filter
![Freeze-Frame Photo Mode with Warm Filter](docs/screenshot-photomode.png)

### Mobile Touch Controls & Fullscreen PWA

#### Mobile Portrait — Compact Top Bar, `⋮` More Menu & Touch Drive Pad
![Mobile Portrait Layout with More Menu and Touch Pedals](docs/screenshot-mobile-menu.png)

#### Mobile Landscape — Wide-Open Touch Driving
![Mobile Landscape Touch Controls](docs/screenshot-mobile.png)

## Features

### 5 Playable Maps
Switch maps live from the **World** tab at any time (`Forest` | `Canyon` | `City` | `Ice` | `All`):

1. **Timberland Valley (`Forest` — Circular, `1240m` diameter)**
   - Alpine pine valley with rolling meadows, winding dirt trails, *Crystal Creek*, *Lookout Peak* ranger cabin, mossy boulders, birch groves, 5 arched wooden bridges, and stunt ramps.
2. **Red Rock Canyon (`Canyon` — Circular, `1240m` diameter)**
   - Sun-baked desert mesas, sweeping rally loops, saguaro cacti, oasis date palms, turquoise lagoons, the drive-through *Sunstone Arch*, sandstone boulders, bridges, and ramps.
3. **Metro Skyline (`City` — Circular, `1240m` diameter)**
   - Grid of paved avenues, skyscrapers with procedural window textures that illuminate at **Starlight**, streetlamps, *Metro Park* with wildlife, the rotating *Skyline Spire*, harbor river with steel bridges, and urban ramps.
4. **Frostbite Glacier (`Ice` — Circular, `1240m` diameter)**
   - Standalone glacial tundra featuring crystalline ice spires, snow-frosted pines, frozen waterways, solid ice-obstacle collisions, steel/ice bridges, and the glowing *Aurora Citadel*.
5. **Grand Frontier (`All` — Rectangular, `1920m × 1440m`)**
   - A massive 4-biome world connected by cross-map highways, a rectangular beltway, and the *Grand Canal* (with **16 randomized stars**, 4 per quadrant):
     - **NW — Timberland Woods** (*Wood Pond* & *Lookout Cabin*)
     - **NE — Red Rock Desert** (*Desert Oasis* & *Sunstone Arch*)
     - **SW — Metro City** (skyscrapers, streetlamps & *Skyline Spire*)
     - **SE — Frost Glacier** (ice spires & *Aurora Citadel*)

### 4 Drivable Vehicles & Customization
Swap vehicles and paint colors live in the **Garage** tab:

| Vehicle | Role | Feel |
| --- | --- | --- |
| **Monster Truck** | Heavy all-rounder | Oversized treaded tires, tall suspension, bouncy landings |
| **Dune Buggy** | Agile sand rail | Lightweight open-cage frame, fast launches, nimble airtime |
| **Rock Crawler** | High-torque climber | Steep-slope grip, roof-rack expedition rig, solid stance |
| **Rally GT** | Turbo road rocket | Low-slung widebody, fastest top speed, sharp cornering |

- **5 Paint Colors**: *Trail Red*, *Timber Orange*, *Pine Green*, *Alpine Blue*, and *Sunburst Gold*.
- **3 Time-of-Day Presets**: *Morning*, *Sunset*, and *Starlight* (auto-activates vehicle headlights and glowing city windows).

### Online Multiplayer (Cloudflare Worker + Durable Objects)
Drive together in the same world across phones, tablets, and desktop browsers — hosted on **Cloudflare's free tier** using SQLite-backed Durable Objects:
- Tap **Online** (top bar on desktop, or inside **⋮** on mobile) to enter your nickname, room code (default `family`), and Cloudflare Worker URL.
- **One-Tap Invite Link**: Shares `?room=...&ws=...` so family and friends join the exact same world automatically.
- **Real-Time Sync**: Smoothly interpolated remote vehicles with spinning/steering wheels, floating name tags, horn hops & beeps, live vehicle/color swaps, shared map switches, and synced star pickups.
- **Map Markers**: Connected players appear as fuchsia diamond markers on both the mini-map radar and Big Map (with name labels).
- **Hardened Relay**: Origin-locked (`ALLOWED_ORIGINS` set to `https://timberlandexplorer.serverless.id`), room/nickname/URL sanitization, allowlisted map/vehicle/color values, bounded coordinates, 2 KB max payload, 40 msgs/sec rate limit, and a 12-player cap per room.
- Setup and deploy steps live in **[`cloudflare/README.md`](cloudflare/README.md)**.

### AI Traffic, Roaming Companions & World Life
- **Ambient Traffic & Friends**: Friendly roaming vehicles and lane traffic cruise every map, react to your horn, and show up on the radar and Big Map.
- **Companions Toggle**: Enable or disable roaming AI companions anytime from the **Drive** tab (`Companions On / Off`).
- **Smashable Props & Wildlife**: Crates, hay bales, and traffic cones scatter and spin on impact before respawning; deer, foxes, and pond ducks react when you approach or honk.

### Live Biome Soundscapes, Procedural Music & Audio Settings
100% synthesized with the **Web Audio API** — zero external audio files:
- **3 Original Music Tracks**: *Sunny Cruise* (`Sunny`), *Sunset Groove* (`Groove`), and *Aurora Synth* (`Synth`), plus `Off`.
- **Independent Volume Controls**: Separate **Music Volume** and **SFX Volume** sliders (default `80%`, saved to `localStorage`) inside the top-right Audio Settings popover.
- **One-Click Mute**: Dedicated mute/unmute icon button always visible in the top bar.
- **Dynamic Biome Ambience & SFX**: Forest birds, desert wind, city hum, arctic shimmer, engine rumble, automatic 4-speed gear shifts, hydraulic jump pop, two-tone horn, water splashes, prop smashes, landing thuds, star chimes, and celebration fireworks.

### Freeze-Frame Photo Mode (`P`)
- Pauses the action and hides the driving HUD so you can orbit, zoom, and frame the perfect shot.
- Includes **4 live color filters**: `Normal`, `Warm`, `Cool`, and `Noir`, plus **Center** camera and one-click **Snap** PNG download.

### Navigation & Helper Mode (`G`)
- **Mini-Map Radar**: Rotating truck-centered radar supporting both circular and rectangular worlds, showing roads, rivers, bridges, ramps, stars, AI companions/traffic, and online players.
- **Interactive Big Map (`M`)**: Full-screen map modal with zone labels, legend, remaining star count, and nearest-star distance.
- **Helper Mode (`G`)**: Adds a floating 3D golden arrow above your vehicle, glowing sky beacons on remaining stars, and dashed guide lines on both maps.

### Height-Aware 3D Physics
- **Manual Hydraulic Jump (`Shift` / `J` / Jump button)**: Includes coyote time and jump buffering for crisp timing.
- **Speed-Coupled Ramp Launches**: Airtime scales smoothly with speed.
- **Solid Collisions & Clearances**: OBB collision checks for ramps and bridges across every map (including standalone Ice), realistic bridge under-clearance checks, 3-point wheel footprint height sampling, and exact circular/rectangular boundary clamping.

### Mobile-First UI & Installable Fullscreen PWA
- **Responsive HUD**: Clean portrait and landscape phone layouts with a compact top bar, `⋮` More menu, scrollable dock, and enlarged touch Drive Pad (`←`/`→`, Honk, Jump, Turbo, Brake, Pedal).
- **Offline-Ready PWA**: Fullscreen `manifest.webmanifest`, Workbox service worker caching, maskable/iOS app icons (`public/`), offline status banner, and in-app install prompt.
- **WebGL Safety**: Graceful error fallback screen and WebGL context-loss recovery with retry support.

## Controls

| Action | Input |
| --- | --- |
| Drive / Reverse | `W` / `S` or `Arrow Up` / `Arrow Down` |
| Steer Left / Right | `A` / `D` or `Arrow Left` / `Arrow Right` |
| Jump | `Shift` or `J` (or **Jump** button) |
| Turbo Boost | Hold `Space` (or **Turbo** button) |
| Monster Horn | `H` (or **Honk** button) |
| Look Around (360°) | Click and drag mouse (or touch drag) |
| Zoom In / Out | Mouse scroll wheel |
| Center Camera | Double-click canvas or click **Center** |
| Freeze-Frame Photo Mode | `P` (or click **Photo**) |
| Open / Close Big Map | `M` (or click the Mini-Map Radar) / `Esc` |
| Toggle Helper Mode | `G` (or click **Helper**) |
| Random Reset (Vehicle & Stars) | `R` |

## Tech Stack

- **3D Engine**: Three.js (`WebGLRenderer`, `RoomEnvironment` PBR lighting, `InstancedMesh`, procedural `CanvasTexture` maps)
- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Vite, `vite-plugin-pwa`
- **Multiplayer**: Cloudflare Workers + SQLite-backed Durable Objects (WebSocket Hibernation API)
- **Audio**: 100% procedural Web Audio API synthesizer & biome soundscape engine

## Project Structure

```text
cloudflare/
├── README.md                   # Step-by-step Cloudflare Worker deployment guide
├── package.json                # Standalone Worker package (wrangler, workers-types)
├── tsconfig.json               # Worker TypeScript configuration
├── wrangler.toml               # Durable Object & ALLOWED_ORIGINS configuration
└── src/
    └── worker.ts               # Hibernation-ready GameRoom WebSocket relay
docs/
├── multiplayer-plan.md         # Original multiplayer design notes
└── screenshot*.png             # Gameplay, maps, vehicles, online, audio, photo & mobile screenshots
public/
├── apple-touch-icon.png        # iOS home screen icon (180×180)
├── icon.svg                    # Vector favicon
├── pwa-192x192.png             # Android/PWA icon (192×192)
├── pwa-512x512.png             # Android/PWA icon (512×512)
└── pwa-maskable-512x512.png    # Full-bleed maskable PWA icon
src/
├── App.tsx                     # Canvas mount, keyboard bindings, PWA/multiplayer/audio state wiring
├── components/
│   ├── BigMapModal.tsx         # Circular & rectangular interactive map with AI & online markers
│   ├── HudOverlay.tsx          # Responsive top bar, audio popover, More menu, touch pad, tabbed dock
│   ├── MiniMapRadar.tsx        # Clickable rotating radar for circular & rectangular worlds
│   ├── MultiplayerModal.tsx    # Online room connect, player list & copyable invite link
│   ├── OfflineIndicator.tsx    # Offline connectivity banner
│   └── PWAInstallButton.tsx    # In-app install prompt button
├── hooks/
│   └── usePWAInstall.ts        # beforeinstallprompt & standalone detection hook
└── game/
    ├── audio.ts                # Procedural music (3 tracks), SFX, independent gain buses & biome ambience
    ├── buggy.ts                # Dune Buggy 3D rig
    ├── crawler.ts              # Rock Crawler 3D rig
    ├── engine.ts               # Three.js engine, physics, collisions, sky, photo mode & remote player sync
    ├── network.ts              # WebSocket multiplayer client, reconnect backoff & input sanitization
    ├── npcVehicles.ts          # AI traffic & toggleable roaming companion rigs
    ├── rally.ts                # Rally GT 3D rig
    ├── terrain.ts              # 5-map heightfields (Forest, Canyon, City, Ice, Grand Frontier)
    ├── textures.ts             # Procedural canvas textures
    ├── truck.ts                # Monster Truck 3D rig
    ├── types.ts                # Shared interfaces, map/vehicle/music options & color presets
    └── worldProps.ts           # Instanced biome scenery, landmarks, obstacles, smashables, wildlife & stars
```

## Running Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser. To prefill your deployed multiplayer server automatically, copy `.env.example` to `.env` and set `VITE_MULTIPLAYER_URL=wss://<your-worker>.workers.dev/ws`.

For deploying the Cloudflare Worker multiplayer server, follow **[`cloudflare/README.md`](cloudflare/README.md)**.
