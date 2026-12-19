# Timberland Monster Truck Explorer

An open-world 3D exploration and stunt-driving game built with **Three.js**, **WebGL**, **React**, and **TypeScript**. With no timers or fail states, players can freely explore **4 expansive maps** (including a giant rectangular 4-biome world), switch between a **Monster Truck** and a **Dune Buggy**, launch off stunt ramps with manual hydraulic jumping, smash props, splash through rivers, greet wildlife, and hunt for randomized Golden Stars.

![Timberland Monster Truck Explorer — Desktop Gameplay](docs/screenshot.png)

## Screenshots

### Helper Mode (3D Guide Arrow, Sky Beacons & Radar Guide)
![Helper Mode Active](docs/screenshot-helper.png)

### Interactive Full-Valley Big Map
![Full-Valley Big Map Modal](docs/screenshot-bigmap.png)

### Mobile Landscape Touch Controls
![Mobile Landscape Controls](docs/screenshot-mobile.png)

## What Has Been Built

### 4 Playable Maps
Switch maps live from the bottom dock at any time (`Forest` | `Canyon` | `City` | `All 4`):

1. **Timberland Valley (`Forest` — Circular, `1240m` diameter)**
   - Expanded alpine pine valley with rolling meadows, winding dirt trails, *Crystal Creek*, *Lookout Peak* ranger cabin, mossy boulders, birch groves, 5 arched wooden bridges, and 16 stunt ramps.
2. **Red Rock Canyon (`Canyon` — Circular, `1240m` diameter)**
   - Sun-baked desert mesas, sweeping rally loops, saguaro cacti, oasis date palms, turquoise oasis lagoons, the drive-through *Sunstone Arch*, sandstone boulders, bridges, and stunt ramps.
3. **Metro Skyline (`City` — Circular, `1240m` diameter)**
   - Grid of paved avenues, skyscrapers with procedural window textures that light up at **Starlight**, streetlamps, *Metro Park* with wildlife, the rotating *Skyline Spire* landmark, harbor river with steel bridges, and urban stunt ramps.
4. **Grand Frontier (`All 4` — Rectangular, `1920m × 1440m`)**
   - A much larger **rectangular** world combining all 4 biomes connected by cross-map highways, a rectangular beltway, and the *Grand Canal* (with 5 steel bridges and 18 stunt ramps):
     - **NW — Timberland Woods**: Pine & birch forests, *Wood Pond*, and the *Lookout Cabin* ridge.
     - **NE — Red Rock Desert**: Saguaro cacti, *Desert Oasis* with date palms, and the drive-through *Sunstone Arch*.
     - **SW — Metro City**: City grid district, glowing skyscrapers, streetlamps, and the *Skyline Spire*.
     - **SE — Frost Glacier (Ice)**: Crystalline ice spires, snow-frosted pines, glacial lagoon, and the glowing *Aurora Citadel*.
   - Features **16 randomized stars** (4 per biome quadrant), biome-blended dust plumes, and a **rectangular** Big Map and Mini-Map Radar layout.

### 2 Drivable Vehicles
Switch between vehicles live from the dock:
- **Monster Truck**: Oversized treaded tires, high suspension clearance, heavy bouncy landings, and deep engine rumble.
- **Dune Buggy**: Lightweight open-cage frame, wider agile handling, snappier acceleration, and nimble airtime.

### Jumping & Height-Aware 3D Physics
- **Manual Hydraulic Jump (`Shift` / `J` / Jump Button)**: Dedicated hop control with **coyote time** and **jump buffering** for responsive timing on flat ground and ramps.
- **Speed-Coupled Ramp Launches**: Launches scale naturally with forward speed (no artificial high-bounce spikes at slow speeds).
- **Solid Height-Aware Collisions**:
  - Exact rotated center + 4-wheel OBB collision checks for ramp side/back walls and bridge approaches.
  - Low steps and ramp lips are cleanly climbable; tall walls and undersides block the vehicle realistically.
  - **Bridge Under-Clearance & Ceiling Bonks**: Driving under a bridge checks actual vertical clearance and gently bonks/stops the roof if it doesn't fit instead of snapping onto the bridge deck.
  - Wide-tire 3-point footprint height sampling keeps wheels resting cleanly on ramp edges and bridges.
  - Circular or rectangular world boundary clamping matching each map's exact shape.

### Navigation, Customization, World Life & Audio
- **Customizable Paint & Time of Day**: 5 paint colors (*Trail Red*, *Timber Orange*, *Pine Green*, *Alpine Blue*, *Sunburst Gold*) and 3 lighting presets (*Morning*, *Sunset*, *Starlight*).
- **Smashable Props & Wildlife**: Crates, hay bales, and traffic cones fly spinning when hit and respawn; deer, foxes, and pond ducks react when you drive near or honk.
- **Mini-Map Radar & Interactive Big Map (`M`)**: Rotating truck-centered radar and clickable full-map modal showing true circular or rectangular boundaries, biomes, roads, rivers, bridges, ramps, landmarks, and missing stars.
- **Helper Mode (`G`)**: Floating 3D golden arrow above your vehicle, sky beacons on remaining stars, and dashed route lines with nearest-star distance on both maps.
- **Camera, HUD & Touch Controls**: 360° mouse orbit, scroll zoom, **Chase** / **Wide** / **Hood** views, live SVG tachometer + `km/h` readout, and mobile landscape touch pad (steer, honk, jump, turbo, brake, gas).
- **100% Procedural Web Audio**: Synthesized engine rumble, jump hydraulic pop, two-tone horn, splashes, smashes, animal chirps, landing thuds, star chimes, and fireworks with one-tap mute.

## Controls

| Action | Input |
| --- | --- |
| Drive / Reverse | `W` / `S` or `Arrow Up` / `Arrow Down` |
| Steer Left / Right | `A` / `D` or `Arrow Left` / `Arrow Right` |
| Jump | `Shift` or `J` (or click/tap **Jump**) |
| Turbo Boost | Hold `Space` |
| Monster Horn | `H` |
| Look Around (360°) | Click and drag mouse |
| Zoom In / Out | Mouse scroll wheel |
| Center Camera | Double-click canvas or click **Center View** |
| Open / Close Big Map | `M` (or click the Mini-Map Radar) / `Esc` |
| Toggle Helper Mode | `G` (or click **Helper**) |
| Random Reset (Vehicle & Stars) | `R` |

## Future Roadmap: Multiplayer

A future multiplayer design document is ready for when we revisit online play:
- See **[`docs/multiplayer-plan.md`](docs/multiplayer-plan.md)** for the proposed casual "drive together" room-relay architecture, WebSocket message protocol, phased rollout plan, and hosting options.

## Tech Stack

- **3D Engine**: Three.js (`WebGLRenderer`, `RoomEnvironment` PBR lighting, `InstancedMesh`, procedural `CanvasTexture` maps)
- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Vite
- **Audio**: Web Audio API procedural synthesizer (zero external audio or image dependencies)

## Project Structure

```text
docs/
├── multiplayer-plan.md         # Future casual multiplayer room-relay architecture & roadmap
└── screenshot*.png             # Gameplay, Helper Mode, Big Map, and mobile screenshots
src/
├── App.tsx                     # Canvas mount, keyboard bindings (WASD, Shift/J, H, M, G, R), state wiring
├── components/
│   ├── BigMapModal.tsx         # Circular & rectangular interactive full-map modal with landmarks & Helper guide
│   ├── HudOverlay.tsx          # Tachometer gauge, Helper toggle, touch pad, map/vehicle/color/sky dock
│   └── MiniMapRadar.tsx        # Clickable rotating radar supporting both circular & rectangular worlds
└── game/
    ├── audio.ts                # Procedural Web Audio synth (engine, jump, horn, splash, smash, fireworks)
    ├── buggy.ts                # Multi-part 3D Dune Buggy rig and paint material controller
    ├── engine.ts               # Three.js renderer, height-aware 4-wheel physics, ramp/bridge collisions, sky & particles
    ├── terrain.ts              # 4-map analytical heightfields (Timberland, Canyon, City, Grand Frontier), rivers, bridges, ramps
    ├── textures.ts             # Procedural canvas textures (tread, wood, bark, terrain, city windows, water ripples)
    ├── truck.ts                # Multi-part 3D Monster Truck rig and paint material controller
    ├── types.ts                # Shared TypeScript interfaces, map & vehicle options, color presets
    └── worldProps.ts           # Instanced 4-biome scenery, landmarks, obstacles, smashables, animals, stars & beacons
```

## Running Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in Google Chrome.
