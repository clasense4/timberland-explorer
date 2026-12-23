import type {
  EmoteId,
  MapId,
  MultiplayerStatus,
  RemotePlayerSnapshot,
  RoofTopperId,
  TruckColorId,
  VehicleType,
} from './types';

export interface LocalPlayerState {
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
}

export interface MultiplayerCallbacks {
  onStatus: (status: MultiplayerStatus, message?: string) => void;
  onWelcome: (payload: {
    playerId: string;
    room: string;
    mapId: MapId;
    collectedStars: number[];
    players: RemotePlayerSnapshot[];
  }) => void;
  onPlayerJoined: (player: RemotePlayerSnapshot) => void;
  onPlayerLeft: (playerId: string) => void;
  onPlayerState: (state: {
    playerId: string;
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
  }) => void;
  onPlayerCustomize: (payload: {
    playerId: string;
    name: string;
    vehicleType: VehicleType;
    colorId: TruckColorId;
    topperId?: RoofTopperId;
  }) => void;
  onPlayerHorn: (playerId: string) => void;
  onPlayerEmote?: (playerId: string, emote: EmoteId) => void;
  onMapChange: (mapId: MapId, byPlayerId: string) => void;
  onStarCollect: (starIndex: number, byPlayerId: string) => void;
}

export interface JoinConfig {
  serverUrl: string;
  room: string;
  name: string;
  mapId: MapId;
  vehicleType: VehicleType;
  colorId: TruckColorId;
  topperId?: RoofTopperId;
}

export const DEFAULT_MULTIPLAYER_URL = 'wss://timberland-multiplayer.clasense4.workers.dev/ws';

export function sanitizeWsUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    // Allow shorthand https:// / http:// pasted from wrangler deploy output
    const normalized = trimmed
      .replace(/^https:\/\//i, 'wss://')
      .replace(/^http:\/\//i, 'ws://');
    const url = new URL(normalized);
    if (url.protocol !== 'ws:' && url.protocol !== 'wss:') return null;
    if (!url.pathname || url.pathname === '/') {
      url.pathname = '/ws';
    }
    return url.toString();
  } catch {
    return null;
  }
}

export function sanitizeRoomCode(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 24);
  return cleaned || 'family';
}

export function sanitizeNickname(raw: string): string {
  const cleaned = raw
    .replace(/[\u0000-\u001f\u007f<>]/g, '')
    .trim()
    .slice(0, 16);
  return cleaned || 'Explorer';
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private config: JoinConfig | null = null;
  private callbacks: MultiplayerCallbacks;
  private manualClose = false;
  private reconnectTimer: number | null = null;
  private reconnectAttempt = 0;
  private pingTimer: number | null = null;
  private lastSendMs = 0;
  private lastMotionSig = '';
  public localPlayerId: string | null = null;
  public status: MultiplayerStatus = 'offline';

  constructor(callbacks: MultiplayerCallbacks) {
    this.callbacks = callbacks;
  }

  public connect(config: JoinConfig): boolean {
    const baseWs = sanitizeWsUrl(config.serverUrl);
    if (!baseWs) {
      this.status = 'error';
      this.callbacks.onStatus('error', 'Enter a valid wss:// Cloudflare Worker URL.');
      return false;
    }

    this.disconnect();
    this.manualClose = false;
    this.reconnectAttempt = 0;
    this.config = {
      ...config,
      serverUrl: baseWs,
      room: sanitizeRoomCode(config.room),
      name: sanitizeNickname(config.name),
    };

    this.openSocket(false);
    return true;
  }

  private openSocket(isReconnect: boolean): void {
    if (!this.config) return;

    const target = new URL(this.config.serverUrl);
    target.searchParams.set('room', this.config.room);

    this.status = isReconnect ? 'reconnecting' : 'connecting';
    this.callbacks.onStatus(this.status);

    let ws: WebSocket;
    try {
      ws = new WebSocket(target.toString());
    } catch {
      this.status = 'error';
      this.callbacks.onStatus('error', 'Could not open WebSocket connection.');
      return;
    }
    this.ws = ws;

    ws.onopen = () => {
      if (this.ws !== ws || !this.config) return;
      this.reconnectAttempt = 0;
      this.sendJson({
        type: 'join',
        name: this.config.name,
        mapId: this.config.mapId,
        vehicleType: this.config.vehicleType,
        colorId: this.config.colorId,
        topperId: this.config.topperId ?? 'none',
      });
      this.startPingLoop();
    };

    ws.onmessage = (event) => {
      if (this.ws !== ws || typeof event.data !== 'string') return;
      this.handleMessage(event.data);
    };

    ws.onerror = () => {
      if (this.ws !== ws) return;
      if (this.status === 'connecting') {
        this.callbacks.onStatus('error', 'Could not reach the multiplayer server.');
      }
    };

    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.ws = null;
      this.stopPingLoop();
      if (this.manualClose || !this.config) {
        this.status = 'offline';
        this.localPlayerId = null;
        this.callbacks.onStatus('offline');
        return;
      }
      if (!this.localPlayerId && this.reconnectAttempt >= 3) {
        this.status = 'error';
        this.callbacks.onStatus(
          'error',
          'Could not connect to the online server. Check your internet connection or try opening https://timberlandexplorer.serverless.id/.'
        );
        return;
      }
      this.scheduleReconnect();
    };
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer !== null) window.clearTimeout(this.reconnectTimer);
    this.status = 'reconnecting';
    this.callbacks.onStatus('reconnecting', 'Reconnecting...');
    const delayMs = Math.min(8000, 900 * Math.pow(1.6, this.reconnectAttempt));
    this.reconnectAttempt += 1;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      if (!this.manualClose && this.config) {
        this.openSocket(true);
      }
    }, delayMs);
  }

  private startPingLoop(): void {
    this.stopPingLoop();
    this.pingTimer = window.setInterval(() => {
      this.sendJson({ type: 'ping' });
    }, 20000);
  }

  private stopPingLoop(): void {
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private handleMessage(raw: string): void {
    let msg: Record<string, unknown>;
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (!parsed || typeof parsed !== 'object') return;
      msg = parsed as Record<string, unknown>;
    } catch {
      return;
    }

    const type = msg.type;
    if (type === 'welcome' && typeof msg.playerId === 'string') {
      this.localPlayerId = msg.playerId;
      this.status = 'connected';
      this.callbacks.onStatus('connected');
      this.callbacks.onWelcome({
        playerId: msg.playerId,
        room: typeof msg.room === 'string' ? msg.room : 'family',
        mapId: msg.mapId as MapId,
        collectedStars: Array.isArray(msg.collectedStars)
          ? (msg.collectedStars as number[])
          : [],
        players: Array.isArray(msg.players)
          ? (msg.players as RemotePlayerSnapshot[])
          : [],
      });
    } else if (type === 'player:joined' && msg.player && typeof msg.player === 'object') {
      this.callbacks.onPlayerJoined(msg.player as RemotePlayerSnapshot);
    } else if (type === 'player:left' && typeof msg.playerId === 'string') {
      this.callbacks.onPlayerLeft(msg.playerId);
    } else if (type === 'player:state' && typeof msg.playerId === 'string') {
      this.callbacks.onPlayerState({
        playerId: msg.playerId,
        x: Number(msg.x) || 0,
        y: Number(msg.y) || 0,
        z: Number(msg.z) || 0,
        yaw: Number(msg.yaw) || 0,
        pitch: Number(msg.pitch) || 0,
        roll: Number(msg.roll) || 0,
        speed: Number(msg.speed) || 0,
        steer: Number(msg.steer) || 0,
        airborne: Boolean(msg.airborne),
        inWater: Boolean(msg.inWater),
      });
    } else if (type === 'player:customize' && typeof msg.playerId === 'string') {
      this.callbacks.onPlayerCustomize({
        playerId: msg.playerId,
        name: sanitizeNickname(String(msg.name ?? 'Explorer')),
        vehicleType: msg.vehicleType as VehicleType,
        colorId: msg.colorId as TruckColorId,
        topperId: typeof msg.topperId === 'string' ? (msg.topperId as RoofTopperId) : undefined,
      });
    } else if (type === 'player:horn' && typeof msg.playerId === 'string') {
      this.callbacks.onPlayerHorn(msg.playerId);
    } else if (type === 'player:emote' && typeof msg.playerId === 'string' && typeof msg.emote === 'string') {
      const e = msg.emote;
      if (e === 'wave' || e === 'laugh' || e === 'heart' || e === 'star') {
        this.callbacks.onPlayerEmote?.(msg.playerId, e);
      }
    } else if (type === 'map:change' && typeof msg.mapId === 'string') {
      this.callbacks.onMapChange(msg.mapId as MapId, String(msg.byPlayerId ?? ''));
    } else if (type === 'star:collect' && typeof msg.starIndex === 'number') {
      this.callbacks.onStarCollect(msg.starIndex, String(msg.byPlayerId ?? ''));
    } else if (type === 'room:error' && typeof msg.message === 'string') {
      this.callbacks.onStatus('error', msg.message);
    }
  }

  private sendJson(payload: Record<string, unknown>): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    try {
      this.ws.send(JSON.stringify(payload));
    } catch {
      // Ignore send failures during close race
    }
  }

  public sendState(state: LocalPlayerState): void {
    if (this.status !== 'connected') return;
    const now = performance.now();
    const sig = `${state.x.toFixed(1)},${state.y.toFixed(1)},${state.z.toFixed(1)},${state.yaw.toFixed(2)},${state.airborne ? 1 : 0}`;
    const moved = sig !== this.lastMotionSig;
    const minInterval = moved ? 62 : 500;
    if (now - this.lastSendMs < minInterval) return;

    this.lastSendMs = now;
    this.lastMotionSig = sig;
    this.sendJson({
      type: 'state',
      x: Number(state.x.toFixed(3)),
      y: Number(state.y.toFixed(3)),
      z: Number(state.z.toFixed(3)),
      yaw: Number(state.yaw.toFixed(3)),
      pitch: Number(state.pitch.toFixed(3)),
      roll: Number(state.roll.toFixed(3)),
      speed: Number(state.speed.toFixed(2)),
      steer: Number(state.steer.toFixed(3)),
      airborne: state.airborne,
      inWater: state.inWater,
    });
  }

  public sendCustomize(
    vehicleType: VehicleType,
    colorId: TruckColorId,
    name?: string,
    topperId?: RoofTopperId
  ): void {
    if (this.config) {
      this.config.vehicleType = vehicleType;
      this.config.colorId = colorId;
      if (name !== undefined) this.config.name = sanitizeNickname(name);
      if (topperId !== undefined) this.config.topperId = topperId;
    }
    if (this.status !== 'connected') return;
    this.sendJson({
      type: 'customize',
      vehicleType,
      colorId,
      name: this.config?.name,
      topperId: this.config?.topperId ?? 'none',
    });
  }

  public sendHorn(): void {
    if (this.status !== 'connected') return;
    this.sendJson({ type: 'horn' });
  }

  public sendEmote(emote: EmoteId): void {
    if (this.status !== 'connected') return;
    this.sendJson({ type: 'emote', emote });
  }

  public sendMap(mapId: MapId): void {
    if (this.config) {
      this.config.mapId = mapId;
    }
    if (this.status !== 'connected') return;
    this.sendJson({ type: 'map', mapId });
  }

  public sendStarCollect(starIndex: number): void {
    if (this.status !== 'connected') return;
    this.sendJson({ type: 'star', starIndex });
  }

  public disconnect(): void {
    this.manualClose = true;
    this.config = null;
    this.localPlayerId = null;
    this.stopPingLoop();
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      const old = this.ws;
      this.ws = null;
      try {
        old.close();
      } catch {
        // Ignore close errors
      }
    }
    if (this.status !== 'offline') {
      this.status = 'offline';
      this.callbacks.onStatus('offline');
    }
  }
}
