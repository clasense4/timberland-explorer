import { useCallback, useEffect, useRef, useState } from 'react';
import { HudOverlay } from './components/HudOverlay';
import { MonsterTruckGameEngine } from './game/engine';
import type {
  CameraMode,
  HudSnapshot,
  InputState,
  MapId,
  PhotoFilter,
  TimeOfDay,
  TruckColorId,
  VehicleType,
} from './game/types';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<MonsterTruckGameEngine | null>(null);

  const [mapId, setMapId] = useState<MapId>('timberland');
  const [vehicleType, setVehicleType] = useState<VehicleType>('truck');
  const [truckColor, setTruckColor] = useState<TruckColorId>('crimson');
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('morning');
  const [cameraMode, setCameraMode] = useState<CameraMode>('chase');
  const [muted, setMuted] = useState(false);
  const [bigMapOpen, setBigMapOpen] = useState(false);
  const [photoFilter, setPhotoFilter] = useState<PhotoFilter>('none');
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
    celebrating: false,
    helperMode: false,
    photoMode: false,
    mapId: 'timberland',
    vehicleType: 'truck',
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
    <main className="relative h-screen w-screen overflow-hidden bg-[#0d1712]">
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
        timeOfDay={timeOfDay}
        cameraMode={cameraMode}
        muted={muted}
        bigMapOpen={bigMapOpen}
        photoFilter={photoFilter}
        onSelectMap={handleSelectMap}
        onSelectVehicle={handleSelectVehicle}
        onSelectColor={handleSelectColor}
        onSelectTimeOfDay={handleSelectTime}
        onSelectCamera={handleSelectCamera}
        onRecenterCamera={handleRecenterCamera}
        onToggleMute={handleToggleMute}
        onToggleHelper={handleToggleHelper}
        onTogglePhotoMode={handleTogglePhotoMode}
        onSelectPhotoFilter={handleSelectPhotoFilter}
        onCapturePhoto={handleCapturePhoto}
        onSetBigMapOpen={setBigMapOpen}
        onHonk={handleHonk}
        onJump={handleJump}
        onReset={handleReset}
        onDismissCelebration={handleDismissCelebration}
        onVirtualInput={handleVirtualInput}
      />
    </main>
  );
}
