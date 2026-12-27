import { DurableObject } from 'cloudflare:workers';

export interface Env {
  GAME_ROOMS: DurableObjectNamespace<GameRoom>;
  ALLOWED_ORIGINS?: string;
}

type MapId = 'timberland' | 'canyon' | 'city' | 'ice' | 'village' | 'grand';
type VehicleType = 'truck' | 'buggy' | 'crawler' | 'rally';
type TruckColorId = 'crimson' | 'tangerine' | 'emerald' | 'cobalt' | 'sunburst';
type RoofTopperId = 'none' | 'crown' | 'flag' | 'siren';
type EmoteId = 'wave' | 'laugh' | 'heart' | 'star';

interface PlayerRecord {
  id: string;
  name: string;
  mapId: MapId;
  vehicleType: VehicleType;
  colorId: TruckColorId;
  topperId: RoofTopperId;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  speed: number;
  steer: number;
  airborne: boolean;
  inWater: boolean;
  lastMsgMs: number;
  msgCount: number;
}

const VALID_MAPS = new Set<MapId>(['timberland', 'canyon', 'city', 'ice', 'village', 'grand']);
const VALID_VEHICLES = new Set<VehicleType>(['truck', 'buggy', 'crawler', 'rally']);
const VALID_COLORS = new Set<TruckColorId>([
  'crimson',
  'tangerine',
  'emerald',
  'cobalt',
  'sunburst',
]);
const VALID_TOPPERS = new Set<RoofTopperId>(['none', 'crown', 'flag', 'siren']);
const VALID_EMOTES = new Set<EmoteId>(['wave', 'laugh', 'heart', 'star']);

const MAX_PLAYERS_PER_ROOM = 12;
const MAX_PAYLOAD_BYTES = 2048;
const MAX_MSGS_PER_SEC = 40;
const WORLD_BOUND = 2000;

function sanitizeRoomId(raw: string | null): string {
  const cleaned = (raw ?? 'family')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 24);
  return cleaned || 'family';
}

function sanitizeName(raw: unknown): string {
  if (typeof raw !== 'string') return 'Explorer';
  const cleaned = raw
    .replace(/[\u0000-\u001f\u007f<>]/g, '')
    .trim()
    .slice(0, 16);
  return cleaned || 'Explorer';
}

function clampFinite(raw: unknown, min: number, max: number, fallback = 0): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.max(min, Math.min(max, raw));
}

function isOriginAllowed(origin: string | null, allowlistRaw?: string): boolean {
  if (!allowlistRaw || !allowlistRaw.trim()) return true;
  if (!origin) return false;
  const allowed = allowlistRaw
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, '').toLowerCase())
    .filter(Boolean);
  if (allowed.length === 0) return true;
  return allowed.includes(origin.replace(/\/+$/, '').toLowerCase());
}

export class GameRoom extends DurableObject<Env> {
  private roomId = 'family';
  private roomMapId: MapId = 'timberland';
  private collectedStars: number[] = [];
  private players = new Map<string, PlayerRecord>();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // Restore active connections after Durable Object hibernation wake-up
    for (const ws of this.ctx.getWebSockets()) {
      const attached = ws.deserializeAttachment() as { player?: PlayerRecord; roomId?: string } | null;
      if (attached?.player) {
        this.players.set(attached.player.id, attached.player);
        if (attached.roomId) this.roomId = attached.roomId;
      }
    }
  }

  async fetch(request: Request): Promise<Response> {
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return new Response('Expected WebSocket upgrade', { status: 426 });
    }

    const url = new URL(request.url);
    this.roomId = sanitizeRoomId(url.searchParams.get('room'));

    if (this.players.size >= MAX_PLAYERS_PER_ROOM) {
      return new Response('Room is full (max 12 players)', { status: 429 });
    }

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);

    const playerId = crypto.randomUUID().slice(0, 12);
    const placeholder: PlayerRecord = {
      id: playerId,
      name: 'Explorer',
      mapId: this.roomMapId,
      vehicleType: 'truck',
      colorId: 'crimson',
      topperId: 'none',
      x: 0,
      y: 1.5,
      z: 8,
      yaw: 0,
      pitch: 0,
      roll: 0,
      speed: 0,
      steer: 0,
      airborne: false,
      inWater: false,
      lastMsgMs: Date.now(),
      msgCount: 0,
    };

    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ player: placeholder, roomId: this.roomId });
    this.players.set(playerId, placeholder);

    return new Response(null, { status: 101, webSocket: client });
  }

  private send(ws: WebSocket, payload: unknown): void {
    try {
      ws.send(JSON.stringify(payload));
    } catch {
      // Ignore closed socket send errors
    }
  }

  private broadcast(payload: unknown, excludePlayerId?: string): void {
    const raw = JSON.stringify(payload);
    for (const ws of this.ctx.getWebSockets()) {
      const att = ws.deserializeAttachment() as { player?: PlayerRecord } | null;
      if (excludePlayerId && att?.player?.id === excludePlayerId) continue;
      try {
        ws.send(raw);
      } catch {
        // Ignore stale socket errors
      }
    }
  }

  private toPublicPlayer(p: PlayerRecord) {
    return {
      id: p.id,
      name: p.name,
      mapId: p.mapId,
      vehicleType: p.vehicleType,
      colorId: p.colorId,
      topperId: p.topperId ?? 'none',
      x: p.x,
      y: p.y,
      z: p.z,
      yaw: p.yaw,
      pitch: p.pitch,
      roll: p.roll,
      speed: p.speed,
      steer: p.steer,
      airborne: p.airborne,
      inWater: p.inWater,
    };
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    if (typeof message !== 'string') return;
    if (message.length > MAX_PAYLOAD_BYTES) {
      this.send(ws, { type: 'room:error', message: 'Payload too large' });
      return;
    }

    const att = ws.deserializeAttachment() as { player?: PlayerRecord; roomId?: string } | null;
    const playerId = att?.player?.id;
    if (!playerId) return;

    let player = this.players.get(playerId);
    if (!player && att?.player) {
      player = att.player;
      this.players.set(playerId, player);
    }
    if (!player) return;

    // Simple per-connection rate limit
    const now = Date.now();
    if (now - player.lastMsgMs > 1000) {
      player.lastMsgMs = now;
      player.msgCount = 0;
    }
    player.msgCount += 1;
    if (player.msgCount > MAX_MSGS_PER_SEC) {
      return;
    }

    let data: Record<string, unknown>;
    try {
      const parsed = JSON.parse(message) as unknown;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return;
      data = parsed as Record<string, unknown>;
    } catch {
      return;
    }

    const type = data.type;

    if (type === 'ping') {
      this.send(ws, { type: 'pong', t: now });
      return;
    }

    if (type === 'join') {
      player.name = sanitizeName(data.name);
      if (VALID_VEHICLES.has(data.vehicleType as VehicleType)) {
        player.vehicleType = data.vehicleType as VehicleType;
      }
      if (VALID_COLORS.has(data.colorId as TruckColorId)) {
        player.colorId = data.colorId as TruckColorId;
      }
      if (VALID_TOPPERS.has(data.topperId as RoofTopperId)) {
        player.topperId = data.topperId as RoofTopperId;
      }
      if (VALID_MAPS.has(data.mapId as MapId)) {
        // First active player sets the initial room map
        if (this.players.size <= 1) {
          this.roomMapId = data.mapId as MapId;
          this.collectedStars = [];
        }
        player.mapId = this.roomMapId;
      }

      ws.serializeAttachment({ player, roomId: this.roomId });

      const others: ReturnType<GameRoom['toPublicPlayer']>[] = [];
      for (const [id, p] of this.players.entries()) {
        if (id !== player.id) others.push(this.toPublicPlayer(p));
      }

      this.send(ws, {
        type: 'welcome',
        playerId: player.id,
        room: this.roomId,
        mapId: this.roomMapId,
        collectedStars: this.collectedStars,
        players: others,
      });

      this.broadcast(
        { type: 'player:joined', player: this.toPublicPlayer(player) },
        player.id
      );
      return;
    }

    if (type === 'state') {
      player.x = clampFinite(data.x, -WORLD_BOUND, WORLD_BOUND, player.x);
      player.y = clampFinite(data.y, -50, 400, player.y);
      player.z = clampFinite(data.z, -WORLD_BOUND, WORLD_BOUND, player.z);
      player.yaw = clampFinite(data.yaw, -Math.PI * 8, Math.PI * 8, player.yaw);
      player.pitch = clampFinite(data.pitch, -Math.PI, Math.PI, player.pitch);
      player.roll = clampFinite(data.roll, -Math.PI, Math.PI, player.roll);
      player.speed = clampFinite(data.speed, -120, 120, 0);
      player.steer = clampFinite(data.steer, -1.2, 1.2, 0);
      player.airborne = Boolean(data.airborne);
      player.inWater = Boolean(data.inWater);

      this.broadcast(
        {
          type: 'player:state',
          playerId: player.id,
          x: player.x,
          y: player.y,
          z: player.z,
          yaw: player.yaw,
          pitch: player.pitch,
          roll: player.roll,
          speed: player.speed,
          steer: player.steer,
          airborne: player.airborne,
          inWater: player.inWater,
        },
        player.id
      );
      return;
    }

    if (type === 'customize') {
      if (VALID_VEHICLES.has(data.vehicleType as VehicleType)) {
        player.vehicleType = data.vehicleType as VehicleType;
      }
      if (VALID_COLORS.has(data.colorId as TruckColorId)) {
        player.colorId = data.colorId as TruckColorId;
      }
      if (VALID_TOPPERS.has(data.topperId as RoofTopperId)) {
        player.topperId = data.topperId as RoofTopperId;
      }
      if (typeof data.name === 'string') {
        player.name = sanitizeName(data.name);
      }
      ws.serializeAttachment({ player, roomId: this.roomId });
      this.broadcast(
        {
          type: 'player:customize',
          playerId: player.id,
          name: player.name,
          vehicleType: player.vehicleType,
          colorId: player.colorId,
          topperId: player.topperId ?? 'none',
        },
        player.id
      );
      return;
    }

    if (type === 'horn') {
      this.broadcast({ type: 'player:horn', playerId: player.id }, player.id);
      return;
    }

    if (type === 'emote') {
      const emote = data.emote as EmoteId;
      if (!VALID_EMOTES.has(emote)) return;
      this.broadcast({ type: 'player:emote', playerId: player.id, emote }, player.id);
      return;
    }

    if (type === 'map') {
      const nextMap = data.mapId as MapId;
      if (!VALID_MAPS.has(nextMap)) return;
      this.roomMapId = nextMap;
      this.collectedStars = [];
      for (const p of this.players.values()) {
        p.mapId = nextMap;
      }
      this.broadcast({
        type: 'map:change',
        mapId: nextMap,
        byPlayerId: player.id,
      });
      return;
    }

    if (type === 'star') {
      const starIndex = Math.floor(clampFinite(data.starIndex, 0, 128, -1));
      if (starIndex < 0) return;
      if (!this.collectedStars.includes(starIndex)) {
        this.collectedStars.push(starIndex);
        this.broadcast({
          type: 'star:collect',
          starIndex,
          byPlayerId: player.id,
        });
      }
    }
  }

  private removeSocket(ws: WebSocket): void {
    const att = ws.deserializeAttachment() as { player?: PlayerRecord } | null;
    const playerId = att?.player?.id;
    if (!playerId) return;
    if (this.players.delete(playerId)) {
      this.broadcast({ type: 'player:left', playerId });
    }
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    this.removeSocket(ws);
    try {
      ws.close();
    } catch {
      // Already closed
    }
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    this.removeSocket(ws);
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin');
    const originOk = isOriginAllowed(origin, env.ALLOWED_ORIGINS);

    const corsHeaders: Record<string, string> = {
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    };
    if (origin && originOk) {
      corsHeaders['Access-Control-Allow-Origin'] = origin;
    } else if (!env.ALLOWED_ORIGINS?.trim()) {
      corsHeaders['Access-Control-Allow-Origin'] = '*';
    }

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (url.pathname === '/health' || url.pathname === '/') {
      return new Response(
        JSON.stringify({
          ok: true,
          service: 'timberland-multiplayer',
          usage: 'Connect WebSocket to /ws?room=family',
        }),
        {
          headers: { 'Content-Type': 'application/json', ...corsHeaders },
        }
      );
    }

    if (url.pathname === '/ws') {
      if (!isOriginAllowed(origin, env.ALLOWED_ORIGINS)) {
        return new Response('Origin not allowed', { status: 403 });
      }
      const roomId = sanitizeRoomId(url.searchParams.get('room'));
      const stub = env.GAME_ROOMS.get(env.GAME_ROOMS.idFromName(roomId));
      return stub.fetch(request);
    }

    return new Response('Not found', { status: 404, headers: corsHeaders });
  },
} satisfies ExportedHandler<Env>;
