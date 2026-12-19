# Multiplayer Mode Plan (Future Enhancement)

This document outlines a practical plan for adding real-time multiplayer to **Timberland Monster Truck Explorer** when ready to revisit the feature.

## Recommended Scope: Casual "Drive Together" Mode

Because each client already runs smooth local vehicle physics and renders reusable multi-part 3D rigs (`createMonsterTruck` and `createDuneBuggy`), the highest-value and lowest-risk approach is **client-authoritative room-based multiplayer** (no server-side rigid-body physics or anti-cheat simulation required).

### What Players Can Do Together
- Create a private room (short shareable room code, e.g., `PINE42`) or join an existing room.
- Pick a display nickname shown above their vehicle.
- Drive around the same map together in real time (seeing other players' monster trucks/buggies, wheel spin, steering angle, pitch/roll, jumps, splashes, and paint colors).
- Hear nearby players honk their horns.
- Share the room's map selection and choose between **Shared Stars** (first player to grab a star collects it for the room) or **Personal Stars** (each player collects their own set).

### Explicitly Out of Scope for Phase 1
- Server-authoritative vehicle physics / anti-cheat.
- Realistic truck-to-truck crash physics (optional gentle bounce-apart can be added later in Phase 3).
- Synchronizing flying smashable debris (crates, hay bales, cones stay local per client to save bandwidth).

---

## Architecture Overview

1. **Lightweight Node.js Backend (`server.ts`)**
   - Express server hosting the built Vite app (or mounting Vite middleware in dev).
   - WebSocket server (`ws` package) managing rooms in memory.
   - Room lifecycle: create room, join room, leave/disconnect cleanup, idle room expiration.
   - Relays compact JSON (or binary) snapshots at **15–20 Hz** per player.

2. **Client Networking Module (`src/game/network.ts`)**
   - Connects via WebSocket to the current origin (`ws://` / `wss://`).
   - Sends local player state at ~15 Hz while moving (less often when stationary).
   - Receives room snapshots, player joins/leaves, map changes, horn events, and star pickups.
   - Handles reconnection notices gracefully and falls back to solo play if disconnected.

3. **Remote Vehicle Rigs (`src/game/engine.ts`)**
   - Stores a `Map<string, RemotePlayerRig>` reusing `createMonsterTruck` / `createDuneBuggy`.
   - Smoothly **interpolates** position, yaw, pitch, roll, steer angle, and wheel travel between incoming snapshots so other players glide cleanly without jitter.
   - Adds a lightweight floating canvas sprite name tag above each remote vehicle.
   - Skips camera binding and physics forces on remote rigs.

4. **Compact Lobby UI (`src/components/MultiplayerModal.tsx`)**
   - Accessible from a single **Multiplayer** button in the top bar.
   - Nickname input, **Create Room** / **Join Code** controls, current room code copy button, player count badge, and **Leave Room** action.

---

## Suggested Message Protocol

**Client → Server**
- `room:create` `{ name, mapId, vehicleType, color }`
- `room:join` `{ code, name, vehicleType, color }`
- `player:state` `{ x, y, z, yaw, pitch, roll, speed, steer, airborne, inWater }`
- `player:customize` `{ vehicleType, color }`
- `player:horn` `{}`
- `map:change` `{ mapId }`
- `star:collect` `{ starId }`

**Server → Client**
- `room:joined` `{ code, playerId, mapId, stars, players[] }`
- `room:error` `{ message }`
- `player:joined` `{ player }`
- `player:left` `{ playerId }`
- `player:state` `{ playerId, ...state }`
- `player:customize` `{ playerId, vehicleType, color }`
- `player:horn` `{ playerId }`
- `map:change` `{ mapId, stars }`
- `star:collect` `{ starId, byPlayerId }`

---

## Implementation Phases

1. **Phase 1 — Server & Room Relay**: Add `server.ts` with Express + `ws`, update `package.json` scripts (`"dev": "tsx server.ts"`, `"start": "node server.ts"`), and test room create/join/leave.
2. **Phase 2 — Remote Vehicles & Name Tags**: Build `src/game/network.ts`, spawn interpolated remote trucks/buggies in `engine.ts`, and wire up `MultiplayerModal.tsx`.
3. **Phase 3 — Shared Events & Polish**: Sync honk sounds, map switching, shared star pickups, optional subtle truck-to-truck bump-apart, and radar dots for friends on the Mini-Map & Big Map.

## Notes for Hosting & Performance
- Keep room cap modest (e.g., **8–12 players** per room) for smooth rendering and low bandwidth.
- Send only active state diffs when possible; 20 Hz × 8 players is tiny (~10–25 KB/s per client).
- Check reverse-proxy WebSocket upgrade headers when deploying to cloud platforms.
