import { useCallback, useEffect, useRef, useState } from 'react';
import { HudOverlay } from './components/HudOverlay';
import { OfflineIndicator } from './components/OfflineIndicator';
import { MonsterTruckGameEngine } from './game/engine';
import {
  DEFAULT_MULTIPLAYER_URL,
  sanitizeNickname,
  sanitizeRoomCode,
  sanitizeWsUrl,
} from './game/network';
import {
  DEFAULT_GRAPHICS_SETTINGS,
  type CameraMode,
  type EmoteId,
  type GraphicsSettings,
  type HudSnapshot,
  type InputState,
  type MapId,
  type MultiplayerStatus,
  type MusicTrackId,
  type PhotoFilter,
  type RoofTopperId,
  type TimeOfDay,
  type TruckColorId,
  type VehicleType,
} from './game/types';
import type { HeadlightMode } from './game/vehicleRealism';
import { isWeatherMode, type WeatherMode } from './game/weatherLogic';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<MonsterTruckGameEngine | null>(null);

  const [mapId, setMapId] = useState<MapId>('timberland');
  const [vehicleType, setVehicleType] = useState<VehicleType>('truck');
  const [truckColor, setTruckColor] = useState<TruckColorId>('crimson');
  const [roofTopper, setRoofTopper] = useState<RoofTopperId>(() => {
    if (typeof window === 'undefined') return 'none';
    const raw = window.localStorage.getItem('timberland:roofTopper');
    if (raw === 'crown' || raw === 'flag' || raw === 'siren' || raw === 'none') return raw;
    return 'none';
  });
  const [headlightMode, setHeadlightMode] = useState<HeadlightMode>(() => {
    if (typeof window === 'undefined') return 'auto';
    const raw = window.localStorage.getItem('timberland:headlightMode');
    if (raw === 'auto' || raw === 'on' || raw === 'off') return raw;
    return 'auto';
  });
  const headlightModeRef = useRef<HeadlightMode>(headlightMode);
  headlightModeRef.current = headlightMode;
  const [weatherMode, setWeatherMode] = useState<WeatherMode>(() => {
    if (typeof window === 'undefined') return 'auto';
    const raw = window.localStorage.getItem('timberland:weatherMode');
    return isWeatherMode(raw) ? raw : 'auto';
  });
  const weatherModeRef = useRef<WeatherMode>(weatherMode);
  weatherModeRef.current = weatherMode;
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('morning');
  const [cameraMode, setCameraMode] = useState<CameraMode>('chase');
  const [muted, setMuted] = useState(false);
  const [musicTrack, setMusicTrack] = useState<MusicTrackId>('meadow');
  const [musicVolume, setMusicVolume] = useState<number>(() => {
    if (typeof window === 'undefined') return 0.8;
    const raw = window.localStorage.getItem('timberland:musicVolume');
    if (raw === null || raw.trim() === '') return 0.8;
    const saved = Number(raw);
    return Number.isFinite(saved) && saved >= 0 && saved <= 1 ? saved : 0.8;
  });
  const [sfxVolume, setSfxVolume] = useState<number>(() => {
    if (typeof window === 'undefined') return 0.8;
    const raw = window.localStorage.getItem('timberland:sfxVolume');
    if (raw === null || raw.trim() === '') return 0.8;
    const saved = Number(raw);
    return Number.isFinite(saved) && saved >= 0 && saved <= 1 ? saved : 0.8;
  });
  const [companionsEnabled, setCompanionsEnabled] = useState(true);
  const [bigMapOpen, setBigMapOpen] = useState(false);
  const [mpOpen, setMpOpen] = useState(false);
  const [mpStatus, setMpStatus] = useState<MultiplayerStatus>('offline');
  const [mpMessage, setMpMessage] = useState<string | undefined>(undefined);
  const [mpServerUrl, setMpServerUrl] = useState<string>(() => {
    if (typeof window === 'undefined') return DEFAULT_MULTIPLAYER_URL;
    const qWs = new URLSearchParams(window.location.search).get('ws');
    if (qWs) {
      const valid = sanitizeWsUrl(qWs);
      if (valid) return valid;
    }
    try {
      window.localStorage.removeItem('timberland:mpUrl');
    } catch {
      // Ignore storage errors
    }
    const envUrl = sanitizeWsUrl(import.meta.env.VITE_MULTIPLAYER_URL || '');
    return envUrl || DEFAULT_MULTIPLAYER_URL;
  });
  const [mpRoomCode, setMpRoomCode] = useState<string>(() => {
    if (typeof window === 'undefined') return 'family';
    const qRoom = new URLSearchParams(window.location.search).get('room');
    if (qRoom) return sanitizeRoomCode(qRoom);
    return window.localStorage.getItem('timberland:mpRoom') || 'family';
  });
  const [mpNickname, setMpNickname] = useState<string>(() => {
    if (typeof window === 'undefined') return 'Explorer';
    return window.localStorage.getItem('timberland:mpName') || 'Explorer';
  });
  const [photoFilter, setPhotoFilter] = useState<PhotoFilter>('none');
  const [graphicsSettings, setGraphicsSettings] = useState<GraphicsSettings>(() => {
    if (typeof window === 'undefined') return { ...DEFAULT_GRAPHICS_SETTINGS };
    try {
      const raw = window.localStorage.getItem('timberland:graphicsSettings');
      if (!raw) return { ...DEFAULT_GRAPHICS_SETTINGS };
      const parsed = JSON.parse(raw) as Partial<GraphicsSettings>;
      const merged: GraphicsSettings = { ...DEFAULT_GRAPHICS_SETTINGS };
      (Object.keys(DEFAULT_GRAPHICS_SETTINGS) as (keyof GraphicsSettings)[]).forEach((key) => {
        if (typeof parsed[key] === 'boolean') merged[key] = parsed[key];
      });
      return merged;
    } catch {
      return { ...DEFAULT_GRAPHICS_SETTINGS };
    }
  });
  const [webglError, setWebglError] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const [hud, setHud] = useState<HudSnapshot>({
    speedKmh: 0,
    rpm: 850,
    gear: 1,
    starsCollected: 0,
    totalStars: 12,
    zoneName: 'Base Clearing',
    inWater: false,
    airborne: false,
    webglLost: false,
    truckX: 0,
    truckZ: 8,
    truckYaw: 0,
    uncollectedStars: [],
    npcMarkers: [],
    remotePlayers: [],
    celebrating: false,
    helperMode: false,
    photoMode: false,
    mapId: 'timberland',
    vehicleType: 'truck',
    boostPadActive: false,
    records: {
      bestAirTime: 0,
      bestJumpDist: 0,
      totalStarsLifetime: 0,
    },
    fps: 0,
    dirtLevel: 0,
    dirtLabel: 'Mud',
    dirtCssHex: '#7c5a3c',
    headlightsOn: false,
    weatherMode: 'auto',
    activeWeather: 'rain',
  });

  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    let engine: MonsterTruckGameEngine;
    try {
      setWebglError(false);
      engine = new MonsterTruckGameEngine(mountEl, (snapshot) => {
        setHud(snapshot);
      });
    } catch {
      setWebglError(true);
      return;
    }
    engineRef.current = engine;
    engine.setMusicVolume(musicVolume);
    engine.setSfxVolume(sfxVolume);
    engine.setCompanionsEnabled(companionsEnabled);
    engine.setRoofTopper(roofTopper);
    engine.setHeadlightMode(headlightModeRef.current);
    engine.setWeatherMode(weatherModeRef.current);
    engine.setGraphicsSettings(graphicsSettings);
    engine.audio.setMusicTrack(musicTrack);
    engine.audio.setMuted(muted);
    engine.setMultiplayerCallback((status, message) => {
      setMpStatus(status);
      setMpMessage(message);
    });

    const params = new URLSearchParams(window.location.search);
    const hasInviteParams = Boolean(params.get('ws') || params.get('room'));
    let autoEnabled = true;
    try {
      autoEnabled = window.localStorage.getItem('timberland:mpAuto') !== 'off';
    } catch {
      autoEnabled = true;
    }
    if (mpServerUrl && (autoEnabled || hasInviteParams)) {
      const cleanUrl = sanitizeWsUrl(mpServerUrl);
      if (cleanUrl) {
        engine.connectMultiplayer(
          cleanUrl,
          sanitizeRoomCode(mpRoomCode),
          sanitizeNickname(mpNickname)
        );
      }
    }

    const handleKey = (down: boolean) => (e: KeyboardEvent) => {
      const code = e.code;
      if (
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'Space'
      ) {
        e.preventDefault();
      }
      if (code === 'KeyW' || code === 'ArrowUp') engine.setInputKey('forward', down);
      if (code === 'KeyS' || code === 'ArrowDown') engine.setInputKey('backward', down);
      if (code === 'KeyA' || code === 'ArrowLeft') engine.setInputKey('left', down);
      if (code === 'KeyD' || code === 'ArrowRight') engine.setInputKey('right', down);
      if (code === 'Space') engine.setInputKey('boost', down);
      if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyJ') {
        engine.setInputKey('jump', down);
      }

      if (down && !e.repeat) {
        if (code === 'KeyH') engine.honk();
        if (code === 'KeyR') engine.resetTruck();
        if (code === 'KeyG') engine.toggleHelperMode();
        if (code === 'KeyL') {
          const nextMode = engine.cycleHeadlightMode();
          setHeadlightMode(nextMode);
          try {
            window.localStorage.setItem('timberland:headlightMode', nextMode);
          } catch {
            // Ignore storage errors
          }
        }
        if (code === 'KeyP') {
          setBigMapOpen(false);
          engine.togglePhotoMode();
        }
        if (code === 'KeyM') setBigMapOpen((prev) => !prev);
        if (code === 'Escape') {
          setBigMapOpen(false);
          engine.setPhotoMode(false);
        }
      }
    };

    const onKeyDown = handleKey(true);
    const onKeyUp = handleKey(false);
    const onBlur = () => {
      engine.setInputKey('forward', false);
      engine.setInputKey('backward', false);
      engine.setInputKey('left', false);
      engine.setInputKey('right', false);
      engine.setInputKey('boost', false);
      engine.setInputKey('jump', false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      engine.dispose();
      engineRef.current = null;
    };
  }, [retryKey]);

  const handleSelectMap = useCallback((nextMap: MapId) => {
    setMapId(nextMap);
    engineRef.current?.setMap(nextMap);
  }, []);

  const handleSelectVehicle = useCallback((nextVehicle: VehicleType) => {
    setVehicleType(nextVehicle);
    engineRef.current?.setVehicleType(nextVehicle);
  }, []);

  const handleSelectColor = useCallback((color: TruckColorId) => {
    setTruckColor(color);
    engineRef.current?.setTruckColor(color);
  }, []);

  const handleSelectTopper = useCallback((topper: RoofTopperId) => {
    setRoofTopper(topper);
    engineRef.current?.setRoofTopper(topper);
    try {
      window.localStorage.setItem('timberland:roofTopper', topper);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleSelectHeadlightMode = useCallback((mode: HeadlightMode) => {
    setHeadlightMode(mode);
    engineRef.current?.setHeadlightMode(mode);
    try {
      window.localStorage.setItem('timberland:headlightMode', mode);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleWashVehicle = useCallback(() => {
    engineRef.current?.washVehicle();
  }, []);

  const handleSelectWeatherMode = useCallback((mode: WeatherMode) => {
    setWeatherMode(mode);
    engineRef.current?.setWeatherMode(mode);
    try {
      window.localStorage.setItem('timberland:weatherMode', mode);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleEmote = useCallback((emote: EmoteId) => {
    engineRef.current?.triggerEmote(emote);
  }, []);

  const handleSelectTime = useCallback((time: TimeOfDay) => {
    setTimeOfDay(time);
    engineRef.current?.setTimeOfDay(time);
  }, []);

  const handleSelectCamera = useCallback((mode: CameraMode) => {
    setCameraMode(mode);
    engineRef.current?.setCameraMode(mode);
  }, []);

  const handleRecenterCamera = useCallback(() => {
    engineRef.current?.recenterCamera();
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      engineRef.current?.audio.setMuted(next);
      return next;
    });
  }, []);

  const handleSelectMusic = useCallback((track: MusicTrackId) => {
    setMusicTrack(track);
    engineRef.current?.setMusicTrack(track);
  }, []);

  const handleChangeMusicVolume = useCallback((volume: number) => {
    const clamped = Math.max(0, Math.min(1, volume));
    setMusicVolume(clamped);
    engineRef.current?.setMusicVolume(clamped);
    try {
      window.localStorage.setItem('timberland:musicVolume', String(clamped));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleChangeSfxVolume = useCallback((volume: number) => {
    const clamped = Math.max(0, Math.min(1, volume));
    setSfxVolume(clamped);
    engineRef.current?.setSfxVolume(clamped);
    try {
      window.localStorage.setItem('timberland:sfxVolume', String(clamped));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleToggleCompanions = useCallback(() => {
    setCompanionsEnabled((prev) => {
      const next = !prev;
      engineRef.current?.setCompanionsEnabled(next);
      return next;
    });
  }, []);

  const handleChangeGraphicsSettings = useCallback((next: GraphicsSettings) => {
    setGraphicsSettings(next);
    engineRef.current?.setGraphicsSettings(next);
    try {
      window.localStorage.setItem('timberland:graphicsSettings', JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleConnectMp = useCallback((serverUrl: string, room: string, name: string) => {
    const cleanUrl = sanitizeWsUrl(serverUrl);
    if (!cleanUrl) return;
    const cleanRoom = sanitizeRoomCode(room);
    const cleanName = sanitizeNickname(name);
    setMpServerUrl(cleanUrl);
    setMpRoomCode(cleanRoom);
    setMpNickname(cleanName);
    try {
      window.localStorage.removeItem('timberland:mpUrl');
      window.localStorage.setItem('timberland:mpRoom', cleanRoom);
      window.localStorage.setItem('timberland:mpName', cleanName);
      window.localStorage.setItem('timberland:mpAuto', 'on');
    } catch {
      // Ignore storage errors
    }
    engineRef.current?.connectMultiplayer(cleanUrl, cleanRoom, cleanName);
  }, []);

  const handleDisconnectMp = useCallback(() => {
    try {
      window.localStorage.setItem('timberland:mpAuto', 'off');
    } catch {
      // Ignore storage errors
    }
    engineRef.current?.disconnectMultiplayer();
  }, []);

  const handleTeleportToPlayer = useCallback((playerId: string) => {
    engineRef.current?.teleportToRemotePlayer(playerId);
  }, []);

  const handleToggleHelper = useCallback(() => {
    engineRef.current?.toggleHelperMode();
  }, []);

  const handleTogglePhotoMode = useCallback(() => {
    setBigMapOpen(false);
    engineRef.current?.togglePhotoMode();
  }, []);

  const handleSelectPhotoFilter = useCallback((filter: PhotoFilter) => {
    setPhotoFilter(filter);
    engineRef.current?.setPhotoFilter(filter);
  }, []);

  const handleCapturePhoto = useCallback(() => {
    engineRef.current?.capturePhoto(photoFilter);
  }, [photoFilter]);

  const handleHonk = useCallback(() => {
    engineRef.current?.honk();
  }, []);

  const handleJump = useCallback(() => {
    engineRef.current?.triggerJump();
  }, []);

  const handleReset = useCallback(() => {
    engineRef.current?.resetTruck();
  }, []);

  const handleDismissCelebration = useCallback(() => {
    engineRef.current?.dismissCelebration();
  }, []);

  const handleVirtualInput = useCallback((key: keyof InputState, down: boolean) => {
    engineRef.current?.setInputKey(key, down);
  }, []);

  return (
    <main className="relative h-[100dvh] w-screen overflow-hidden bg-[#0d1712]">
      <OfflineIndicator />
      {/* Dedicated isolated WebGL canvas container */}
      <div
        ref={canvasMountRef}
        className="h-full w-full"
        onPointerDown={() => engineRef.current?.audio.unlock()}
      />

      {(hud.webglLost || webglError) && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center p-6 text-center"
          style={{ backgroundColor: 'rgba(13, 23, 18, 0.94)' }}
        >
          <div className="max-w-md rounded-2xl border border-white/15 bg-[#16241d] p-6 shadow-2xl">
            <h2 className="font-display text-xl font-bold text-white">
              {webglError ? '3D Graphics Unavailable' : 'Restoring 3D World'}
            </h2>
            <p className="mt-2 text-sm text-stone-300">
              {webglError
                ? 'Your browser could not start WebGL 3D graphics in this view. Try opening the app in a regular Chrome tab with hardware acceleration enabled, or click Retry below.'
                : 'Your browser temporarily paused WebGL graphics. Refresh the page if the 3D world does not resume automatically.'}
            </p>
            {webglError && (
              <button
                type="button"
                onClick={() => setRetryKey((k) => k + 1)}
                className="mt-4 rounded-xl bg-amber-400 px-4 py-2 text-sm font-bold text-stone-950 transition-colors hover:bg-amber-300"
              >
                Retry 3D
              </button>
            )}
          </div>
        </div>
      )}

      <HudOverlay
        hud={hud}
        mapId={mapId}
        vehicleType={vehicleType}
        truckColor={truckColor}
        roofTopper={roofTopper}
        headlightMode={headlightMode}
        weatherMode={weatherMode}
        timeOfDay={timeOfDay}
        cameraMode={cameraMode}
        muted={muted}
        musicTrack={musicTrack}
        musicVolume={musicVolume}
        sfxVolume={sfxVolume}
        companionsEnabled={companionsEnabled}
        bigMapOpen={bigMapOpen}
        photoFilter={photoFilter}
        graphicsSettings={graphicsSettings}
        mpOpen={mpOpen}
        mpStatus={mpStatus}
        mpMessage={mpMessage}
        mpServerUrl={mpServerUrl}
        mpRoomCode={mpRoomCode}
        mpNickname={mpNickname}
        onSetMpOpen={setMpOpen}
        onConnectMp={handleConnectMp}
        onDisconnectMp={handleDisconnectMp}
        onTeleportToPlayer={handleTeleportToPlayer}
        onSelectMap={handleSelectMap}
        onSelectVehicle={handleSelectVehicle}
        onSelectColor={handleSelectColor}
        onSelectTopper={handleSelectTopper}
        onSelectHeadlightMode={handleSelectHeadlightMode}
        onSelectWeatherMode={handleSelectWeatherMode}
        onWashVehicle={handleWashVehicle}
        onEmote={handleEmote}
        onSelectTimeOfDay={handleSelectTime}
        onSelectCamera={handleSelectCamera}
        onRecenterCamera={handleRecenterCamera}
        onToggleMute={handleToggleMute}
        onSelectMusic={handleSelectMusic}
        onChangeMusicVolume={handleChangeMusicVolume}
        onChangeSfxVolume={handleChangeSfxVolume}
        onToggleCompanions={handleToggleCompanions}
        onToggleHelper={handleToggleHelper}
        onTogglePhotoMode={handleTogglePhotoMode}
        onSelectPhotoFilter={handleSelectPhotoFilter}
        onCapturePhoto={handleCapturePhoto}
        onSetBigMapOpen={setBigMapOpen}
        onChangeGraphicsSettings={handleChangeGraphicsSettings}
        onHonk={handleHonk}
        onJump={handleJump}
        onReset={handleReset}
        onDismissCelebration={handleDismissCelebration}
        onVirtualInput={handleVirtualInput}
      />
    </main>
  );
}
