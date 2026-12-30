import React, { useEffect, useRef, useState } from 'react';
import {
  Aperture,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Camera,
  Car,
  ChevronDown,
  ChevronUp,
  CloudSun,
  Compass,
  Droplets,
  Gamepad2,
  Globe2,
  Lightbulb,
  Megaphone,
  Monitor,
  MoreVertical,
  Music,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Waves,
  X,
  Zap,
} from 'lucide-react';
import {
  EMOTE_OPTIONS,
  MAP_OPTIONS,
  MUSIC_TRACKS,
  ROOF_TOPPERS,
  TRUCK_COLORS,
  VEHICLE_OPTIONS,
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
} from '../game/types';
import type { HeadlightMode } from '../game/vehicleRealism';
import { WEATHER_OPTIONS, type WeatherMode } from '../game/weatherLogic';
import { BigMapModal } from './BigMapModal';
import { MiniMapRadar } from './MiniMapRadar';
import { MultiplayerModal } from './MultiplayerModal';
import { PWAInstallButton } from './PWAInstallButton';

type DockTab = 'drive' | 'garage' | 'world' | 'camera' | 'graphics';

interface HudOverlayProps {
  hud: HudSnapshot;
  mapId: MapId;
  vehicleType: VehicleType;
  truckColor: TruckColorId;
  roofTopper: RoofTopperId;
  headlightMode: HeadlightMode;
  weatherMode: WeatherMode;
  timeOfDay: TimeOfDay;
  cameraMode: CameraMode;
  muted: boolean;
  musicTrack: MusicTrackId;
  musicVolume: number;
  sfxVolume: number;
  companionsEnabled: boolean;
  bigMapOpen: boolean;
  photoFilter: PhotoFilter;
  graphicsSettings: GraphicsSettings;
  mpOpen: boolean;
  mpStatus: MultiplayerStatus;
  mpMessage?: string;
  mpServerUrl: string;
  mpRoomCode: string;
  mpNickname: string;
  onSetMpOpen: (open: boolean) => void;
  onConnectMp: (serverUrl: string, room: string, name: string) => void;
  onDisconnectMp: () => void;
  onTeleportToPlayer: (playerId: string) => void;
  onSelectMap: (mapId: MapId) => void;
  onSelectVehicle: (vehicleType: VehicleType) => void;
  onSelectColor: (color: TruckColorId) => void;
  onSelectTopper: (topper: RoofTopperId) => void;
  onSelectHeadlightMode: (mode: HeadlightMode) => void;
  onSelectWeatherMode: (mode: WeatherMode) => void;
  onWashVehicle: () => void;
  onEmote: (emote: EmoteId) => void;
  onSelectTimeOfDay: (time: TimeOfDay) => void;
  onSelectCamera: (mode: CameraMode) => void;
  onRecenterCamera: () => void;
  onToggleMute: () => void;
  onSelectMusic: (track: MusicTrackId) => void;
  onChangeMusicVolume: (volume: number) => void;
  onChangeSfxVolume: (volume: number) => void;
  onToggleCompanions: () => void;
  onToggleHelper: () => void;
  onTogglePhotoMode: () => void;
  onSelectPhotoFilter: (filter: PhotoFilter) => void;
  onCapturePhoto: () => void;
  onSetBigMapOpen: (open: boolean) => void;
  onChangeGraphicsSettings: (next: GraphicsSettings) => void;
  onHonk: () => void;
  onJump: () => void;
  onReset: () => void;
  onDismissCelebration: () => void;
  onVirtualInput: (key: keyof InputState, down: boolean) => void;
}

const HUD_SURFACE = 'rgba(11, 18, 15, 0.88)';
const HUD_SURFACE_STRONG = 'rgba(11, 18, 15, 0.94)';

const GasPedalIcon: React.FC<{ className?: string }> = ({ className = 'h-6 w-6' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M8.5 3.5h7l1.8 15.5a1.5 1.5 0 0 1-1.5 1.7H8.2a1.5 1.5 0 0 1-1.5-1.7L8.5 3.5Z"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    <path
      d="M9.5 8h5M9.2 12h5.6M8.9 16h6.2"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  </svg>
);

const BrakePedalIcon: React.FC<{ className?: string }> = ({ className = 'h-6 w-6' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <rect
      x="4.5"
      y="6.5"
      width="15"
      height="11"
      rx="2.5"
      stroke="currentColor"
      strokeWidth="2"
    />
    <path
      d="M8.5 9.5v5M12 9.5v5M15.5 9.5v5"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  </svg>
);

const VehicleSilhouette: React.FC<{ type: VehicleType; color: string; className?: string }> = ({
  type,
  color,
  className = 'h-6 w-12',
}) => {
  switch (type) {
    case 'truck':
      return (
        <svg viewBox="0 0 64 32" fill="none" className={className} aria-hidden="true">
          <path d="M10 18h44v-4l-14-1-5-7H20l-4 7-6 1v4Z" fill={color} />
          <circle cx="18" cy="23" r="6.5" fill="#181c20" stroke="#cbd5e1" strokeWidth="1.5" />
          <circle cx="46" cy="23" r="6.5" fill="#181c20" stroke="#cbd5e1" strokeWidth="1.5" />
          <rect x="21" y="8.5" width="11" height="4.5" rx="0.8" fill="#0f172a" />
        </svg>
      );
    case 'buggy':
      return (
        <svg viewBox="0 0 64 32" fill="none" className={className} aria-hidden="true">
          <path d="M8 20l10-6h12l8 2h15l2 4H8Z" fill={color} />
          <path d="M22 14l5-7h11l6 8" stroke="#cbd5e1" strokeWidth="2" strokeLinecap="round" />
          <path d="M51 12v-7l6 2-6 2" fill={color} stroke="#cbd5e1" strokeWidth="1" />
          <circle cx="18" cy="23" r="5.2" fill="#181c20" stroke="#cbd5e1" strokeWidth="1.4" />
          <circle cx="46" cy="23" r="5.6" fill="#181c20" stroke="#cbd5e1" strokeWidth="1.4" />
        </svg>
      );
    case 'crawler':
      return (
        <svg viewBox="0 0 64 32" fill="none" className={className} aria-hidden="true">
          <rect x="11" y="9" width="38" height="10" rx="1.5" fill={color} />
          <path d="M11 14h11l2-5h23v10H11v-5Z" fill={color} />
          <rect x="24" y="6.5" width="21" height="2" rx="0.8" fill="#cbd5e1" />
          <rect x="49" y="12" width="4" height="7" rx="1" fill="#1e293b" stroke="#cbd5e1" strokeWidth="1" />
          <rect x="25" y="11" width="9" height="4" rx="0.6" fill="#0f172a" />
          <rect x="36" y="11" width="9" height="4" rx="0.6" fill="#0f172a" />
          <circle cx="19" cy="23" r="6" fill="#181c20" stroke="#cbd5e1" strokeWidth="1.5" />
          <circle cx="44" cy="23" r="6" fill="#181c20" stroke="#cbd5e1" strokeWidth="1.5" />
        </svg>
      );
    case 'rally':
      return (
        <svg viewBox="0 0 64 32" fill="none" className={className} aria-hidden="true">
          <path d="M6 21l3-5 12-1 9-5h12l8 5 7 1 1 5H6Z" fill={color} />
          <path d="M51 14l4-5h4v2h-4l-1 4" fill="#cbd5e1" />
          <path d="M25 14l6-3h9l5 3H25Z" fill="#0f172a" />
          <circle cx="18" cy="23" r="4.8" fill="#181c20" stroke="#facc15" strokeWidth="1.6" />
          <circle cx="46" cy="23" r="4.8" fill="#181c20" stroke="#facc15" strokeWidth="1.6" />
        </svg>
      );
  }
};

const TachometerGauge: React.FC<{ rpm: number; speedKmh: number; gear: number }> = ({
  rpm,
  speedKmh,
  gear,
}) => {
  const maxRpm = 7500;
  const clampedRpm = Math.min(maxRpm, Math.max(0, rpm));
  const ratio = clampedRpm / maxRpm;
  const needleAngle = -125 + ratio * 250;

  const rpmArcLength = 158;
  const activeStroke = ratio * rpmArcLength;
  const arcColor = ratio > 0.82 ? '#ef4444' : ratio > 0.62 ? '#f59e0b' : '#10b981';

  return (
    <div
      className="flex shrink-0 items-center gap-2"
      aria-label={`${speedKmh} km/h, gear ${gear}`}
    >
      <div className="relative h-[50px] w-[58px] shrink-0 lg:h-[64px] lg:w-[74px]">
        <svg viewBox="0 0 100 90" className="h-full w-full" aria-hidden="true">
          <path
            d="M 20.5 67.5 A 36 36 0 1 1 79.5 67.5"
            fill="none"
            stroke="rgba(255,255,255,0.12)"
            strokeWidth="7.5"
            strokeLinecap="round"
          />
          <path
            d="M 20.5 67.5 A 36 36 0 1 1 79.5 67.5"
            fill="none"
            stroke={arcColor}
            strokeWidth="7.5"
            strokeLinecap="round"
            strokeDasharray={`${activeStroke} ${rpmArcLength}`}
          />
          {[0, 1, 2, 3, 4, 5, 6, 7].map((tick) => {
            const tRatio = tick / 7;
            const deg = (-125 + tRatio * 250 - 90) * (Math.PI / 180);
            const x1 = 50 + Math.cos(deg) * 28;
            const y1 = 46 + Math.sin(deg) * 28;
            const x2 = 50 + Math.cos(deg) * 34;
            const y2 = 46 + Math.sin(deg) * 34;
            return (
              <line
                key={tick}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={tick >= 6 ? '#f87171' : 'rgba(255,255,255,0.5)'}
                strokeWidth="1.8"
              />
            );
          })}
          <g transform={`rotate(${needleAngle} 50 46)`}>
            <polygon points="48.5,48 50,15 51.5,48" fill="#fbbf24" />
            <circle cx="50" cy="46" r="4.2" fill="#f8fafc" />
          </g>
        </svg>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 text-center leading-none">
          <div className="font-mono-tabular text-xs font-bold text-white lg:text-sm">
            {speedKmh}
          </div>
          <div className="text-[8px] font-medium text-stone-400 lg:text-[9px]">km/h</div>
        </div>
      </div>

      <div className="hidden flex-col items-center justify-center border-l border-white/10 pl-2 lg:flex">
        <span className="font-mono-tabular text-sm font-bold leading-none text-amber-300">
          G{gear}
        </span>
        <span className="mt-0.5 text-[9px] font-medium text-stone-400">gear</span>
      </div>
    </div>
  );
};

export const HudOverlay: React.FC<HudOverlayProps> = ({
  hud,
  mapId,
  vehicleType,
  truckColor,
  roofTopper,
  headlightMode,
  weatherMode,
  timeOfDay,
  cameraMode,
  muted,
  musicTrack,
  musicVolume,
  sfxVolume,
  companionsEnabled,
  bigMapOpen,
  photoFilter,
  graphicsSettings,
  mpOpen,
  mpStatus,
  mpMessage,
  mpServerUrl,
  mpRoomCode,
  mpNickname,
  onSetMpOpen,
  onConnectMp,
  onDisconnectMp,
  onTeleportToPlayer,
  onSelectMap,
  onSelectVehicle,
  onSelectColor,
  onSelectTopper,
  onSelectHeadlightMode,
  onSelectWeatherMode,
  onWashVehicle,
  onEmote,
  onSelectTimeOfDay,
  onSelectCamera,
  onRecenterCamera,
  onToggleMute,
  onSelectMusic,
  onChangeMusicVolume,
  onChangeSfxVolume,
  onToggleCompanions,
  onToggleHelper,
  onTogglePhotoMode,
  onSelectPhotoFilter,
  onCapturePhoto,
  onSetBigMapOpen,
  onChangeGraphicsSettings,
  onHonk,
  onJump,
  onReset,
  onDismissCelebration,
  onVirtualInput,
}) => {
  const isMobileDefault =
    typeof window !== 'undefined' &&
    (window.innerWidth < 768 || window.matchMedia('(pointer: coarse)').matches);

  const [dockOpen, setDockOpen] = useState(!isMobileDefault);
  const [activeTab, setActiveTab] = useState<DockTab>('drive');
  const [touchPadOpen, setTouchPadOpen] = useState(isMobileDefault);
  const [flashActive, setFlashActive] = useState(false);
  const [audioMenuOpen, setAudioMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const audioMenuRef = useRef<HTMLDivElement | null>(null);
  const mobileMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!audioMenuOpen && !mobileMenuOpen) return;
    const handleOutside = (e: PointerEvent) => {
      const target = e.target as Node;
      if (audioMenuOpen && audioMenuRef.current && !audioMenuRef.current.contains(target)) {
        setAudioMenuOpen(false);
      }
      if (mobileMenuOpen && mobileMenuRef.current && !mobileMenuRef.current.contains(target)) {
        setMobileMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAudioMenuOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      window.removeEventListener('pointerdown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [audioMenuOpen, mobileMenuOpen]);

  const activeVehicle = VEHICLE_OPTIONS.find((v) => v.id === vehicleType) ?? VEHICLE_OPTIONS[0];
  const activePaint = TRUCK_COLORS.find((c) => c.id === truckColor) ?? TRUCK_COLORS[0];
  const activeMusic = MUSIC_TRACKS.find((t) => t.id === musicTrack) ?? MUSIC_TRACKS[0];
  const starProgress = hud.totalStars > 0 ? Math.min(1, hud.starsCollected / hud.totalStars) : 0;

  const photoFilterOptions: { id: PhotoFilter; label: string }[] = [
    { id: 'none', label: 'Normal' },
    { id: 'warm', label: 'Warm' },
    { id: 'cool', label: 'Cool' },
    { id: 'noir', label: 'Noir' },
  ];

  const handleSnap = () => {
    setFlashActive(true);
    onCapturePhoto();
    window.setTimeout(() => setFlashActive(false), 180);
  };

  const pedalHeldRef = useRef(false);
  const turboHeldRef = useRef(false);

  const timeOptions: { id: TimeOfDay; label: string }[] = [
    { id: 'morning', label: 'Morning' },
    { id: 'sunset', label: 'Sunset' },
    { id: 'starlight', label: 'Starlight' },
  ];

  const cameraOptions: { id: CameraMode; label: string }[] = [
    { id: 'chase', label: 'Chase' },
    { id: 'wide', label: 'Wide' },
    { id: 'hood', label: 'Hood' },
  ];

  const dockTabs: { id: DockTab; label: string; icon: React.ReactNode }[] = [
    { id: 'drive', label: 'Drive', icon: <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" /> },
    { id: 'garage', label: 'Garage', icon: <Car className="h-3.5 w-3.5 shrink-0" /> },
    { id: 'world', label: 'World', icon: <Globe2 className="h-3.5 w-3.5 shrink-0" /> },
    { id: 'camera', label: 'Camera', icon: <Camera className="h-3.5 w-3.5 shrink-0" /> },
    { id: 'graphics', label: 'Graphics', icon: <Monitor className="h-3.5 w-3.5 shrink-0" /> },
  ];

  const graphicsToggles: { key: keyof GraphicsSettings; label: string }[] = [
    { key: 'proceduralNoise', label: 'Procedural Noise' },
    { key: 'normalMapping', label: 'Normal Mapping' },
    { key: 'roughnessMap', label: 'Roughness Map' },
    { key: 'ambientOcclusion', label: 'Ambient Occlusion' },
    { key: 'softShadow', label: 'Soft Shadow' },
    { key: 'subsurfaceScattering', label: 'Subsurface Scattering' },
    { key: 'planarReflections', label: 'Planar Reflections' },
    { key: 'waterCaustics', label: 'Water Caustics' },
    { key: 'fresnelRimLight', label: 'Fresnel Rim Light' },
    { key: 'volumetricFog', label: 'Volumetric Fog' },
    { key: 'emissiveBloom', label: 'Emissive Bloom' },
    { key: 'filmicToneMapping', label: 'Filmic Tone Mapping' },
  ];

  const setAllEffects = (enabled: boolean) => {
    onChangeGraphicsSettings({
      proceduralNoise: enabled,
      normalMapping: enabled,
      roughnessMap: enabled,
      ambientOcclusion: enabled,
      softShadow: enabled,
      subsurfaceScattering: enabled,
      planarReflections: enabled,
      waterCaustics: enabled,
      fresnelRimLight: enabled,
      volumetricFog: enabled,
      emissiveBloom: enabled,
      filmicToneMapping: enabled,
      showFps: graphicsSettings.showFps,
    });
  };

  const syncForwardAndBoost = () => {
    onVirtualInput('forward', pedalHeldRef.current || turboHeldRef.current);
    onVirtualInput('boost', turboHeldRef.current);
  };

  const bindHold = (key: keyof InputState) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unsupported
      }
      if (key === 'forward') {
        pedalHeldRef.current = true;
        syncForwardAndBoost();
      } else if (key === 'boost') {
        turboHeldRef.current = true;
        syncForwardAndBoost();
      } else {
        onVirtualInput(key, true);
      }
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      if (key === 'forward') {
        pedalHeldRef.current = false;
        syncForwardAndBoost();
      } else if (key === 'boost') {
        turboHeldRef.current = false;
        syncForwardAndBoost();
      } else {
        onVirtualInput(key, false);
      }
    },
    onPointerCancel: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      if (key === 'forward') {
        pedalHeldRef.current = false;
        syncForwardAndBoost();
      } else if (key === 'boost') {
        turboHeldRef.current = false;
        syncForwardAndBoost();
      } else {
        onVirtualInput(key, false);
      }
    },
  });

  if (hud.photoMode) {
    return (
      <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-end p-3 sm:p-5">
        {flashActive && (
          <div className="pointer-events-none fixed inset-0 bg-white/80 transition-opacity duration-150" />
        )}
        <div className="flex justify-center">
          <div
            className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-white/15 px-3.5 py-2 shadow-2xl sm:gap-2"
            style={{ backgroundColor: HUD_SURFACE_STRONG }}
          >
            <span className="hidden items-center gap-1.5 pr-1 text-xs font-semibold text-amber-300 sm:flex whitespace-nowrap">
              <Aperture className="h-4 w-4 shrink-0" />
              <span>Photo Mode</span>
            </span>
            <div className="hidden h-5 w-px bg-white/15 sm:block" />
            <div className="flex items-center gap-1">
              {photoFilterOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSelectPhotoFilter(opt.id)}
                  className={`min-h-[34px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                    photoFilter === opt.id
                      ? 'bg-amber-400 text-stone-950'
                      : 'bg-white/10 text-stone-100 hover:bg-white/20'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <div className="h-5 w-px bg-white/15" />
            <button
              type="button"
              onClick={handleSnap}
              className="flex min-h-[34px] items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-bold text-stone-950 transition-colors hover:bg-emerald-400 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-white"
              aria-label="Save photo snapshot"
            >
              <Camera className="h-4 w-4 shrink-0" />
              <span>Snap</span>
            </button>
            <button
              type="button"
              onClick={onRecenterCamera}
              className="min-h-[34px] rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-stone-100 transition-colors hover:bg-white/20 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              Center
            </button>
            <button
              type="button"
              onClick={onTogglePhotoMode}
              className="flex min-h-[34px] items-center gap-1 rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-stone-100 transition-colors hover:bg-white/20 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
              aria-label="Exit Photo Mode"
            >
              <X className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Exit</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="hud-safe-area pointer-events-none fixed inset-0 z-10 flex flex-col justify-between">
      {/* Top Bar: Refined Instrument Cluster + Action Strip & Radar */}
      <div className="flex items-start justify-between gap-2 sm:gap-4">
        <div className="flex min-w-0 flex-col items-start gap-1.5">
          <div
            className="pointer-events-auto flex max-w-full min-w-0 items-center gap-2 rounded-xl border border-white/12 px-2.5 py-1.5 shadow-xl sm:gap-3.5 sm:px-4 sm:py-2"
            style={{ backgroundColor: HUD_SURFACE }}
          >
            <div className="min-w-0 flex-1 overflow-hidden">
              <h1 className="font-display truncate text-xs font-bold tracking-tight text-stone-50 sm:text-sm lg:text-base">
                {MAP_OPTIONS.find((m) => m.id === mapId)?.title ?? 'Timberland Explorer'}
              </h1>
              <div className="mt-0.5 flex min-w-0 items-center gap-1.5 overflow-hidden text-[10px] text-stone-300 sm:text-xs">
                <span className="min-w-0 truncate font-medium text-amber-300">
                  {hud.zoneName}
                </span>
                <span aria-hidden="true" className="shrink-0 text-stone-500">
                  ·
                </span>
                <span className="font-mono-tabular shrink-0 whitespace-nowrap text-stone-100">
                  {hud.starsCollected}/{hud.totalStars}
                  <span className="hidden lg:inline"> Stars</span>
                </span>
                <span aria-hidden="true" className="hidden shrink-0 text-stone-500 lg:inline">
                  ·
                </span>
                <span className="hidden shrink-0 whitespace-nowrap text-stone-300 lg:inline">
                  {activeVehicle.shortLabel}
                </span>
              </div>
              {/* Subtle collection progress bar */}
              <div className="mt-1.5 h-[2px] w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full w-full origin-left bg-amber-400 transition-transform duration-200"
                  style={{ transform: `scaleX(${starProgress})` }}
                />
              </div>
            </div>

            <div className="h-9 w-px shrink-0 bg-white/12" />

            <TachometerGauge rpm={hud.rpm} speedKmh={hud.speedKmh} gear={hud.gear} />
          </div>

          {(graphicsSettings.showFps || hud.inWater || hud.airborne || hud.boostPadActive || hud.recordToast) && (
            <div className="flex flex-wrap items-center gap-1.5">
              {graphicsSettings.showFps && (
                <div
                  className="flex items-center gap-1 rounded-lg border border-white/15 px-2 py-0.5 text-[11px] font-bold shadow-md"
                  style={{ backgroundColor: HUD_SURFACE }}
                  aria-label={`${hud.fps} frames per second`}
                >
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-stone-400">
                    FPS
                  </span>
                  <span
                    className={`font-mono-tabular ${
                      hud.fps >= 50
                        ? 'text-emerald-300'
                        : hud.fps >= 30
                          ? 'text-amber-300'
                          : 'text-rose-300'
                    }`}
                  >
                    {hud.fps > 0 ? hud.fps : '--'}
                  </span>
                </div>
              )}
              {hud.boostPadActive && (
                <div
                  className="flex items-center gap-1 rounded-lg border border-cyan-300/60 px-2.5 py-1 text-[11px] font-bold text-cyan-100 shadow-md"
                  style={{ backgroundColor: 'rgba(8, 102, 128, 0.9)' }}
                >
                  <Zap className="h-3.5 w-3.5 text-cyan-200" />
                  <span>Boost!</span>
                </div>
              )}
              {hud.inWater && (
                <div
                  className="flex items-center gap-1.5 rounded-lg border border-sky-300/35 px-2.5 py-1 text-[11px] font-semibold text-sky-200 shadow-md"
                  style={{ backgroundColor: 'rgba(12, 74, 110, 0.88)' }}
                >
                  <Waves className="h-3.5 w-3.5 text-sky-300" />
                  <span>Splash</span>
                </div>
              )}
              {hud.airborne && (
                <div
                  className="flex items-center gap-1 rounded-lg border border-amber-300/40 px-2.5 py-1 text-[11px] font-semibold text-amber-200 shadow-md"
                  style={{ backgroundColor: 'rgba(120, 53, 15, 0.86)' }}
                >
                  <ArrowUp className="h-3.5 w-3.5 text-amber-300" />
                  <span>Air</span>
                </div>
              )}
              {hud.recordToast && (
                <div
                  className="flex items-center gap-1.5 rounded-lg border border-amber-300/75 px-2.5 py-1 text-[11px] font-bold text-stone-950 shadow-lg"
                  style={{ backgroundColor: '#facc15' }}
                >
                  <Trophy className="h-3.5 w-3.5 shrink-0 text-stone-950" />
                  <span>{hud.recordToast}</span>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex shrink-0 flex-col items-end gap-2">
          <div className="pointer-events-auto flex shrink-0 items-center gap-1.5">
            {/* Desktop & Tablet inline action buttons */}
            <div className="hidden items-center gap-1.5 sm:flex">
              <button
                type="button"
                onClick={onToggleHelper}
                className={`flex h-10 min-w-[40px] items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 whitespace-nowrap shrink-0 sm:px-3 ${
                  hud.helperMode
                    ? 'border-amber-300 text-stone-950'
                    : 'border-white/12 text-stone-100 hover:bg-white/12'
                }`}
                style={{
                  backgroundColor: hud.helperMode ? '#facc15' : HUD_SURFACE,
                }}
                aria-pressed={hud.helperMode}
                title="Helper Mode: Star Beacons & Guide Arrow (G)"
                aria-label="Toggle Helper Mode to find stars"
              >
                <Compass
                  className={`h-4 w-4 shrink-0 ${
                    hud.helperMode ? 'text-stone-950' : 'text-amber-300'
                  }`}
                />
                <span className="hidden lg:inline">
                  {hud.helperMode ? 'Helper On' : 'Helper'}
                </span>
              </button>

              <button
                type="button"
                onClick={onTogglePhotoMode}
                className="flex h-10 min-w-[40px] items-center justify-center gap-1.5 rounded-xl border border-white/12 px-2.5 text-xs font-semibold text-stone-100 transition-colors hover:bg-white/12 focus-visible:outline-2 focus-visible:outline-amber-400 whitespace-nowrap shrink-0 sm:px-3"
                style={{ backgroundColor: HUD_SURFACE }}
                title="Freeze-frame Photo Mode (P)"
                aria-label="Enter Photo Mode"
              >
                <Aperture className="h-4 w-4 shrink-0 text-cyan-300" />
                <span className="hidden lg:inline">Photo</span>
              </button>

              <button
                type="button"
                onClick={onRecenterCamera}
                className="flex h-10 min-w-[40px] items-center justify-center gap-1.5 rounded-xl border border-white/12 px-2.5 text-xs font-semibold text-stone-100 transition-colors hover:bg-white/12 focus-visible:outline-2 focus-visible:outline-amber-400 whitespace-nowrap shrink-0 sm:px-3"
                style={{ backgroundColor: HUD_SURFACE }}
                title="Center camera behind vehicle"
                aria-label="Center camera behind vehicle"
              >
                <Camera className="h-4 w-4 shrink-0 text-stone-300" />
                <span className="hidden lg:inline">Center</span>
              </button>

              <button
                type="button"
                onClick={() => setTouchPadOpen((prev) => !prev)}
                className={`flex h-10 min-w-[40px] items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 whitespace-nowrap shrink-0 sm:px-3 ${
                  touchPadOpen
                    ? 'border-amber-300/60 text-stone-950'
                    : 'border-white/12 text-stone-100 hover:bg-white/12'
                }`}
                style={{
                  backgroundColor: touchPadOpen ? '#f59e0b' : HUD_SURFACE,
                }}
                aria-pressed={touchPadOpen}
                aria-label="Toggle on-screen drive pad"
              >
                <Gamepad2 className="h-4 w-4 shrink-0" />
                <span className="hidden lg:inline">Drive Pad</span>
              </button>

              <button
                type="button"
                onClick={() => onSetMpOpen(true)}
                className={`flex h-10 min-w-[40px] items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-fuchsia-400 whitespace-nowrap shrink-0 sm:px-3 ${
                  mpStatus === 'connected'
                    ? 'border-fuchsia-400/65 text-fuchsia-100'
                    : 'border-white/12 text-stone-100 hover:bg-white/12'
                }`}
                style={{
                  backgroundColor:
                    mpStatus === 'connected' ? 'rgba(74, 4, 78, 0.85)' : HUD_SURFACE,
                }}
                title="Drive together online via Cloudflare Worker"
                aria-label="Open online multiplayer menu"
              >
                <Users
                  className={`h-4 w-4 shrink-0 ${
                    mpStatus === 'connected' ? 'text-fuchsia-300' : 'text-fuchsia-300'
                  }`}
                />
                <span className="hidden lg:inline">
                  {mpStatus === 'connected' ? `${hud.remotePlayers.length + 1} Online` : 'Online'}
                </span>
              </button>

              <PWAInstallButton compact />
            </div>

            <div ref={audioMenuRef} className="relative flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setAudioMenuOpen((prev) => !prev);
                }}
                className={`flex h-10 min-w-[40px] items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 whitespace-nowrap shrink-0 sm:px-3 ${
                  audioMenuOpen
                    ? 'border-sky-400/70 text-white'
                    : musicTrack !== 'off' && !muted
                      ? 'border-white/12 text-stone-100 hover:bg-white/12'
                      : 'border-white/12 text-stone-400 hover:bg-white/12'
                }`}
                style={{ backgroundColor: audioMenuOpen ? 'rgba(15, 28, 23, 0.96)' : HUD_SURFACE }}
                title="Music & SFX audio settings"
                aria-expanded={audioMenuOpen}
                aria-haspopup="true"
                aria-label="Open audio settings"
              >
                <Music
                  className={`h-4 w-4 shrink-0 ${
                    musicTrack !== 'off' && !muted ? 'text-amber-300' : 'text-stone-400'
                  }`}
                />
                <span className="hidden lg:inline">{activeMusic.shortLabel}</span>
              </button>

              <button
                type="button"
                onClick={onToggleMute}
                className={`flex h-10 min-w-[40px] items-center justify-center rounded-xl border px-2.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 whitespace-nowrap shrink-0 ${
                  muted
                    ? 'border-rose-400/45 text-rose-200 hover:bg-white/12'
                    : 'border-white/12 text-stone-100 hover:bg-white/12'
                }`}
                style={{ backgroundColor: HUD_SURFACE }}
                aria-pressed={muted}
                aria-label={muted ? 'Unmute sound' : 'Mute sound'}
                title={muted ? 'Unmute sound' : 'Mute sound'}
              >
                {muted ? (
                  <VolumeX className="h-4 w-4 text-rose-300" />
                ) : (
                  <Volume2 className="h-4 w-4 text-emerald-300" />
                )}
              </button>

              {audioMenuOpen && (
                <div
                  className="absolute right-0 top-12 z-30 w-64 max-w-[calc(100vw-20px)] rounded-2xl border border-white/15 p-3.5 shadow-2xl"
                  style={{ backgroundColor: 'rgba(11, 18, 15, 0.96)' }}
                >
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-stone-100">Audio Settings</span>
                    <button
                      type="button"
                      onClick={onToggleMute}
                      className={`flex min-h-[28px] items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        muted
                          ? 'border-rose-400/50 bg-rose-500/20 text-rose-200 hover:bg-rose-500/30'
                          : 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                      }`}
                    >
                      {muted ? (
                        <>
                          <VolumeX className="h-3.5 w-3.5 shrink-0" />
                          <span>Unmute</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="h-3.5 w-3.5 shrink-0" />
                          <span>Mute</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <div className="mb-1 flex items-center justify-between text-[11px]">
                        <label htmlFor="music-volume-slider" className="font-semibold text-stone-200">
                          Music Volume
                        </label>
                        <span className="font-mono-tabular text-sky-300">
                          {Math.round(musicVolume * 100)}%
                        </span>
                      </div>
                      <input
                        id="music-volume-slider"
                        type="range"
                        min={0}
                        max={100}
                        value={Math.round(musicVolume * 100)}
                        onChange={(e) => onChangeMusicVolume(Number(e.target.value) / 100)}
                        className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-white/15 accent-sky-400"
                      />
                    </div>

                    <div>
                      <div className="mb-1 flex items-center justify-between text-[11px]">
                        <label htmlFor="sfx-volume-slider" className="font-semibold text-stone-200">
                          SFX Volume
                        </label>
                        <span className="font-mono-tabular text-emerald-300">
                          {Math.round(sfxVolume * 100)}%
                        </span>
                      </div>
                      <input
                        id="sfx-volume-slider"
                        type="range"
                        min={0}
                        max={100}
                        value={Math.round(sfxVolume * 100)}
                        onChange={(e) => onChangeSfxVolume(Number(e.target.value) / 100)}
                        className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-white/15 accent-emerald-400"
                      />
                    </div>

                    <div className="border-t border-white/10 pt-2.5">
                      <div className="mb-1.5 text-[11px] font-semibold text-stone-300">Track</div>
                      <div className="grid grid-cols-4 gap-1 rounded-lg bg-black/40 p-1">
                        {MUSIC_TRACKS.map((track) => {
                          const active = musicTrack === track.id;
                          return (
                            <button
                              key={track.id}
                              type="button"
                              onClick={() => onSelectMusic(track.id)}
                              title={track.label}
                              className={`min-h-[28px] rounded-md px-1 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                                active
                                  ? track.id === 'off'
                                    ? 'bg-stone-500 text-white'
                                    : 'bg-sky-400 text-stone-950'
                                  : 'text-stone-300 hover:text-white'
                              }`}
                            >
                              {track.shortLabel}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Mobile-only compact More actions menu */}
            <div ref={mobileMenuRef} className="relative flex shrink-0 sm:hidden">
              <button
                type="button"
                onClick={() => {
                  setAudioMenuOpen(false);
                  setMobileMenuOpen((prev) => !prev);
                }}
                className={`flex h-10 w-10 items-center justify-center rounded-xl border transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 ${
                  mobileMenuOpen
                    ? 'border-amber-300/70 text-amber-300'
                    : 'border-white/12 text-stone-100 hover:bg-white/12'
                }`}
                style={{ backgroundColor: mobileMenuOpen ? 'rgba(15, 28, 23, 0.96)' : HUD_SURFACE }}
                aria-expanded={mobileMenuOpen}
                aria-haspopup="true"
                aria-label="More actions"
              >
                <MoreVertical className="h-4 w-4" />
              </button>

              {mobileMenuOpen && (
                <div
                  className="absolute right-0 top-12 z-30 flex w-48 flex-col gap-1.5 rounded-2xl border border-white/15 p-2.5 shadow-2xl"
                  style={{ backgroundColor: 'rgba(11, 18, 15, 0.96)' }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onToggleHelper();
                      setMobileMenuOpen(false);
                    }}
                    className={`flex min-h-[38px] items-center gap-2 rounded-xl px-3 text-xs font-semibold transition-colors ${
                      hud.helperMode
                        ? 'bg-amber-400 text-stone-950'
                        : 'bg-white/8 text-stone-100 hover:bg-white/15'
                    }`}
                  >
                    <Compass className="h-4 w-4 shrink-0" />
                    <span>{hud.helperMode ? 'Helper On' : 'Helper Mode'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onTogglePhotoMode();
                      setMobileMenuOpen(false);
                    }}
                    className="flex min-h-[38px] items-center gap-2 rounded-xl bg-white/8 px-3 text-xs font-semibold text-stone-100 transition-colors hover:bg-white/15"
                  >
                    <Aperture className="h-4 w-4 shrink-0 text-cyan-300" />
                    <span>Photo Mode</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onRecenterCamera();
                      setMobileMenuOpen(false);
                    }}
                    className="flex min-h-[38px] items-center gap-2 rounded-xl bg-white/8 px-3 text-xs font-semibold text-stone-100 transition-colors hover:bg-white/15"
                  >
                    <Camera className="h-4 w-4 shrink-0 text-stone-300" />
                    <span>Center Camera</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTouchPadOpen((prev) => !prev);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex min-h-[38px] items-center gap-2 rounded-xl px-3 text-xs font-semibold transition-colors ${
                      touchPadOpen
                        ? 'bg-amber-500 text-stone-950'
                        : 'bg-white/8 text-stone-100 hover:bg-white/15'
                    }`}
                  >
                    <Gamepad2 className="h-4 w-4 shrink-0" />
                    <span>{touchPadOpen ? 'Hide Drive Pad' : 'Show Drive Pad'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onSetMpOpen(true);
                    }}
                    className={`flex min-h-[38px] items-center gap-2 rounded-xl px-3 text-xs font-semibold transition-colors ${
                      mpStatus === 'connected'
                        ? 'bg-fuchsia-500/25 text-fuchsia-200 border border-fuchsia-400/40'
                        : 'bg-white/8 text-stone-100 hover:bg-white/15'
                    }`}
                  >
                    <Users className="h-4 w-4 shrink-0 text-fuchsia-300" />
                    <span>
                      {mpStatus === 'connected'
                        ? `Online (${hud.remotePlayers.length + 1})`
                        : 'Play Online'}
                    </span>
                  </button>
                  <PWAInstallButton fullWidth />
                </div>
              )}
            </div>
          </div>

          <MiniMapRadar
            mapId={mapId}
            truckX={hud.truckX}
            truckZ={hud.truckZ}
            truckYaw={hud.truckYaw}
            uncollectedStars={hud.uncollectedStars}
            npcMarkers={hud.npcMarkers}
            remotePlayers={hud.remotePlayers}
            helperMode={hud.helperMode}
            onOpenBigMap={() => onSetBigMapOpen(true)}
          />
        </div>
      </div>

      {/* Fireworks All-Stars Celebration Banner */}
      {hud.celebrating && (
        <div className="pointer-events-none fixed inset-x-0 top-16 z-20 flex justify-center px-3 sm:top-20">
          <div
            className="pointer-events-auto flex max-w-md flex-col items-center gap-2 rounded-2xl border border-amber-300/60 px-5 py-3.5 text-center shadow-2xl"
            style={{ backgroundColor: HUD_SURFACE_STRONG }}
          >
            <div className="flex items-center gap-2 text-amber-300">
              <Trophy className="h-5 w-5 shrink-0" />
              <span className="font-display text-base font-bold tracking-tight text-white sm:text-lg">
                All {hud.totalStars} Stars Found
              </span>
              <Sparkles className="h-4 w-4 shrink-0" />
            </div>
            <p className="text-xs text-stone-300 sm:text-sm">
              Great driving. Ready for a fresh set of stars across the map?
            </p>
            <div className="mt-1 flex items-center gap-2">
              <button
                type="button"
                onClick={onReset}
                className="flex min-h-[38px] items-center gap-1.5 rounded-lg bg-amber-400 px-4 py-1.5 text-xs font-bold text-stone-950 transition-colors hover:bg-amber-300 sm:text-sm whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-4 w-4 shrink-0" />
                <span>Play Again</span>
              </button>
              <button
                type="button"
                onClick={onDismissCelebration}
                className="min-h-[38px] rounded-lg border border-white/15 bg-white/10 px-4 py-1.5 text-xs font-semibold text-stone-100 transition-colors hover:bg-white/20 sm:text-sm whitespace-nowrap shrink-0"
              >
                Keep Exploring
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Controls Container: Touch Drive Pad + Sleek Tabbed Collapsible Dock */}
      <div className="pointer-events-none flex flex-col gap-2">
        {touchPadOpen && (
          <div className="pointer-events-none flex items-end justify-between gap-2 px-0.5 pb-1 sm:gap-4 sm:px-1">
            <div className="pointer-events-auto flex items-center gap-2 sm:gap-3">
              <button
                type="button"
                {...bindHold('left')}
                className="flex h-[60px] w-[60px] touch-none select-none items-center justify-center rounded-2xl border border-white/18 text-white shadow-lg transition-transform active:scale-95 [@media(max-height:480px)]:h-12 [@media(max-height:480px)]:w-12 sm:h-16 sm:w-16"
                style={{ backgroundColor: HUD_SURFACE }}
                aria-label="Steer Left"
              >
                <ArrowLeft className="h-8 w-8 sm:h-7 sm:w-7" strokeWidth={2.5} />
              </button>
              <button
                type="button"
                {...bindHold('right')}
                className="flex h-[60px] w-[60px] touch-none select-none items-center justify-center rounded-2xl border border-white/18 text-white shadow-lg transition-transform active:scale-95 [@media(max-height:480px)]:h-12 [@media(max-height:480px)]:w-12 sm:h-16 sm:w-16"
                style={{ backgroundColor: HUD_SURFACE }}
                aria-label="Steer Right"
              >
                <ArrowRight className="h-8 w-8 sm:h-7 sm:w-7" strokeWidth={2.5} />
              </button>
            </div>

            <div className="pointer-events-auto grid grid-cols-3 gap-1.5 sm:gap-2">
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onHonk();
                }}
                className="flex h-[50px] w-[56px] touch-none select-none flex-col items-center justify-center gap-0.5 rounded-2xl border border-white/18 text-sky-200 shadow-lg transition-transform active:scale-95 [@media(max-height:480px)]:h-11 [@media(max-height:480px)]:w-13 sm:h-14 sm:w-16"
                style={{ backgroundColor: HUD_SURFACE }}
                aria-label="Honk Horn"
                title="Honk"
              >
                <Megaphone className="h-5 w-5" />
                <span className="text-[9px] font-semibold text-stone-300">Honk</span>
              </button>

              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onJump();
                }}
                className="flex h-[50px] w-[56px] touch-none select-none flex-col items-center justify-center gap-0.5 rounded-2xl border border-emerald-300/45 text-emerald-200 shadow-lg transition-transform active:scale-95 [@media(max-height:480px)]:h-11 [@media(max-height:480px)]:w-13 sm:h-14 sm:w-16"
                style={{ backgroundColor: 'rgba(6, 78, 59, 0.9)' }}
                aria-label="Jump"
                title="Jump"
              >
                <ArrowUp className="h-5 w-5" strokeWidth={2.5} />
                <span className="text-[9px] font-semibold text-emerald-200">Jump</span>
              </button>

              <button
                type="button"
                {...bindHold('boost')}
                className="flex h-[50px] w-[56px] touch-none select-none flex-col items-center justify-center gap-0.5 rounded-2xl border border-amber-300/45 text-amber-300 shadow-lg transition-transform active:scale-95 [@media(max-height:480px)]:h-11 [@media(max-height:480px)]:w-13 sm:h-14 sm:w-16"
                style={{ backgroundColor: 'rgba(120, 53, 15, 0.9)' }}
                aria-label="Turbo Boost"
                title="Turbo"
              >
                <Zap className="h-5 w-5" />
                <span className="text-[9px] font-semibold text-amber-200">Turbo</span>
              </button>

              <div className="hidden sm:block" />

              <button
                type="button"
                {...bindHold('backward')}
                className="col-start-2 flex h-[60px] w-[56px] touch-none select-none flex-col items-center justify-center gap-0.5 rounded-2xl border border-rose-400/35 text-rose-200 shadow-lg transition-transform active:scale-95 [@media(max-height:480px)]:h-12 [@media(max-height:480px)]:w-13 sm:h-16 sm:w-16"
                style={{ backgroundColor: 'rgba(42, 18, 22, 0.9)' }}
                aria-label="Brake or Reverse"
                title="Brake"
              >
                <BrakePedalIcon className="h-6 w-6" />
                <span className="text-[9px] font-semibold text-rose-200">Brake</span>
              </button>

              <button
                type="button"
                {...bindHold('forward')}
                className="flex h-[60px] w-[56px] touch-none select-none flex-col items-center justify-center gap-0.5 rounded-2xl border border-amber-300/50 text-stone-950 shadow-lg transition-transform active:scale-95 [@media(max-height:480px)]:h-12 [@media(max-height:480px)]:w-13 sm:h-16 sm:w-16"
                style={{ backgroundColor: '#f59e0b' }}
                aria-label="Drive Pedal"
                title="Pedal"
              >
                <GasPedalIcon className="h-6 w-6" />
                <span className="text-[9px] font-bold text-stone-950">Pedal</span>
              </button>
            </div>
          </div>
        )}

        {/* Unified Collapsible Tabbed Dock */}
        <div className="pointer-events-none flex flex-col items-center">
          <button
            type="button"
            onClick={() => setDockOpen((prev) => !prev)}
            className="pointer-events-auto flex items-center gap-1.5 rounded-t-lg border border-b-0 border-white/12 px-3.5 py-1 text-[11px] font-semibold text-stone-200 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-amber-400 whitespace-nowrap"
            style={{ backgroundColor: HUD_SURFACE }}
          >
            {dockOpen ? (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                <span>Hide Controls</span>
              </>
            ) : (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                <span>Show Controls</span>
              </>
            )}
          </button>

          {dockOpen && (
            <div
              className="pointer-events-auto max-h-[42dvh] w-full max-w-[1040px] overflow-y-auto rounded-2xl border border-white/12 p-2.5 shadow-2xl sm:max-h-none sm:p-3"
              style={{ backgroundColor: HUD_SURFACE_STRONG }}
            >
              {/* Primary Row: Dock Tabs + Focused Active Panel */}
              <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
                <div
                  className="flex max-w-full shrink-0 items-center gap-1 self-start overflow-x-auto rounded-lg bg-black/40 p-1 lg:self-auto"
                  role="tablist"
                  aria-label="Controls sections"
                >
                  {dockTabs.map((tab) => {
                    const active = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setActiveTab(tab.id)}
                        className={`flex min-h-[34px] items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                          active
                            ? 'bg-white/15 text-amber-300'
                            : 'text-stone-400 hover:text-stone-100'
                        }`}
                      >
                        {tab.icon}
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="hidden h-7 w-px shrink-0 bg-white/10 lg:block" />

                {/* Tab Panel Contents */}
                <div className="flex flex-1 flex-wrap items-center justify-between gap-2">
                  {activeTab === 'drive' && (
                    <div className="flex w-full flex-col gap-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setActiveTab('garage')}
                          className="flex min-h-[34px] items-center gap-2.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1 text-left transition-colors hover:bg-white/10 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
                          title="Open Garage to switch vehicle or paint"
                        >
                          <VehicleSilhouette
                            type={vehicleType}
                            color={activePaint.hex}
                            className="h-4 w-9 shrink-0"
                          />
                          <span className="text-xs font-semibold text-stone-100">
                            {activeVehicle.label}
                          </span>
                          <span aria-hidden="true" className="text-stone-500">
                            ·
                          </span>
                          <span className="text-xs text-stone-400">Change</span>
                        </button>

                        <div className="flex items-center gap-1 rounded-lg bg-black/40 p-0.5">
                          {EMOTE_OPTIONS.map((em) => (
                            <button
                              key={em.id}
                              type="button"
                              onClick={() => onEmote(em.id)}
                              title={`Send ${em.label}`}
                              aria-label={`Send ${em.label} emote`}
                              className="flex h-7 w-7 items-center justify-center rounded-md text-sm transition-transform hover:scale-110 hover:bg-white/15 active:scale-95"
                            >
                              <span aria-hidden="true">{em.emoji}</span>
                            </button>
                          ))}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-lg border border-amber-400/20 bg-black/35 px-2.5 py-1.5 text-[11px] text-stone-300">
                          <Trophy className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                          <span className="font-mono-tabular whitespace-nowrap">
                            Air <strong className="text-white">{hud.records.bestAirTime.toFixed(1)}s</strong>
                          </span>
                          <span aria-hidden="true" className="text-stone-600">
                            ·
                          </span>
                          <span className="font-mono-tabular whitespace-nowrap">
                            Jump <strong className="text-white">{hud.records.bestJumpDist}m</strong>
                          </span>
                          <span aria-hidden="true" className="text-stone-600">
                            ·
                          </span>
                          <span className="font-mono-tabular whitespace-nowrap">
                            Stars <strong className="text-amber-300">{hud.records.totalStarsLifetime}</strong>
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={onHonk}
                          className="flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/20 whitespace-nowrap shrink-0"
                        >
                          <Megaphone className="h-3.5 w-3.5 shrink-0 text-sky-300" />
                          <span>Honk (H)</span>
                        </button>
                        <button
                          type="button"
                          onClick={onJump}
                          className="flex min-h-[36px] items-center gap-1.5 rounded-lg border border-emerald-400/35 bg-emerald-600 px-2.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-emerald-500 whitespace-nowrap shrink-0"
                        >
                          <ArrowUp className="h-3.5 w-3.5 shrink-0" strokeWidth={2.5} />
                          <span>Jump (Shift)</span>
                        </button>
                        <button
                          type="button"
                          {...bindHold('boost')}
                          className="flex min-h-[36px] items-center gap-1.5 rounded-lg bg-amber-400 px-2.5 py-1.5 text-xs font-bold text-stone-950 transition-colors hover:bg-amber-300 whitespace-nowrap shrink-0"
                        >
                          <Zap className="h-3.5 w-3.5 shrink-0" />
                          <span>Turbo (Space)</span>
                        </button>
                        <button
                          type="button"
                          onClick={onToggleCompanions}
                          aria-pressed={companionsEnabled}
                          className={`flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-cyan-400 ${
                            companionsEnabled
                              ? 'border-cyan-400/45 bg-cyan-500/20 text-cyan-200 hover:bg-cyan-500/30'
                              : 'border-white/15 bg-white/8 text-stone-300 hover:bg-white/15'
                          }`}
                        >
                          <Users className="h-3.5 w-3.5 shrink-0" />
                          <span>{companionsEnabled ? 'Friends On' : 'Friends Off'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={onReset}
                          className="flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-stone-200 transition-colors hover:bg-white/20 whitespace-nowrap shrink-0"
                        >
                          <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                          <span>Reset (R)</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {activeTab === 'garage' && (
                    <div className="flex w-full flex-col gap-2 xl:flex-row xl:items-center xl:justify-between">
                      <div className="grid flex-1 grid-cols-2 gap-1.5 sm:grid-cols-4">
                        {VEHICLE_OPTIONS.map((v) => {
                          const active = vehicleType === v.id;
                          return (
                            <button
                              key={v.id}
                              type="button"
                              onClick={() => onSelectVehicle(v.id)}
                              className={`flex min-w-0 flex-col items-center gap-1 rounded-lg border px-2 py-1.5 text-center transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 ${
                                active
                                  ? 'border-amber-400 bg-amber-400/12 text-white'
                                  : 'border-white/10 bg-white/5 text-stone-200 hover:bg-white/10'
                              }`}
                            >
                              <VehicleSilhouette
                                type={v.id}
                                color={active ? activePaint.hex : '#94a3b8'}
                                className="h-4 w-9 shrink-0"
                              />
                              <span className="whitespace-nowrap text-[11px] font-bold leading-tight">
                                {v.shortLabel}
                              </span>
                              <div className="flex w-full items-center gap-1.5 text-[10px] text-stone-400">
                                <span className="w-7 shrink-0 text-left">Spd</span>
                                <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/10">
                                  <div
                                    className="h-full bg-amber-400"
                                    style={{ width: `${v.speedRating}%` }}
                                  />
                                </div>
                              </div>
                              <div className="flex w-full items-center gap-1.5 text-[10px] text-stone-400">
                                <span className="w-7 shrink-0 text-left">Clb</span>
                                <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/10">
                                  <div
                                    className="h-full bg-emerald-400"
                                    style={{ width: `${v.climbRating}%` }}
                                  />
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex shrink-0 flex-col items-center gap-1.5 xl:items-start xl:border-l xl:border-white/10 xl:pl-3">
                        <div className="flex items-center gap-1.5">
                          <span className="mr-0.5 w-11 text-xs font-semibold text-stone-400 whitespace-nowrap">
                            Paint
                          </span>
                          {TRUCK_COLORS.map((c) => {
                            const active = truckColor === c.id;
                            return (
                              <button
                                key={c.id}
                                type="button"
                                onClick={() => onSelectColor(c.id)}
                                title={c.label}
                                aria-label={`Select ${c.label}`}
                                className={`h-6 w-6 rounded-md border-2 transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-white ${
                                  active ? 'scale-110 border-white' : 'border-white/20'
                                }`}
                                style={{ backgroundColor: c.hex }}
                              />
                            );
                          })}
                          <button
                            type="button"
                            onClick={onWashVehicle}
                            disabled={hud.dirtLevel < 0.02}
                            aria-label={`Wash vehicle (${hud.dirtLabel} ${Math.round(hud.dirtLevel * 100)}%)`}
                            className={`ml-1.5 flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-400 ${
                              hud.dirtLevel >= 0.02
                                ? 'border-sky-400/50 bg-sky-500/15 text-sky-100 hover:bg-sky-500/25'
                                : 'cursor-default border-white/10 bg-white/5 text-stone-500'
                            }`}
                          >
                            <Droplets className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span>Wash</span>
                            <span className="text-[10px] tabular-nums opacity-80">
                              {Math.round(hud.dirtLevel * 100)}%
                            </span>
                          </button>
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="mr-1 w-11 text-xs font-semibold text-stone-400 whitespace-nowrap">
                            Topper
                          </span>
                          {ROOF_TOPPERS.map((t) => {
                            const active = roofTopper === t.id;
                            return (
                              <button
                                key={t.id}
                                type="button"
                                onClick={() => onSelectTopper(t.id)}
                                className={`rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                                  active
                                    ? 'border-amber-300 bg-amber-400 text-stone-950'
                                    : 'border-white/15 bg-white/8 text-stone-200 hover:bg-white/15'
                                }`}
                              >
                                {t.label}
                              </button>
                            );
                          })}
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="mr-1 w-11 text-xs font-semibold text-stone-400 whitespace-nowrap">
                            Lights
                          </span>
                          {(['auto', 'on', 'off'] as const).map((mode) => {
                            const active = headlightMode === mode;
                            const label = mode === 'auto' ? 'Auto' : mode === 'on' ? 'On' : 'Off';
                            return (
                              <button
                                key={mode}
                                type="button"
                                onClick={() => onSelectHeadlightMode(mode)}
                                aria-label={`Headlights ${label}`}
                                aria-pressed={active}
                                className={`rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-amber-400 ${
                                  active
                                    ? 'border-amber-300 bg-amber-400 text-stone-950'
                                    : 'border-white/15 bg-white/8 text-stone-200 hover:bg-white/15'
                                }`}
                              >
                                {label}
                              </button>
                            );
                          })}
                          <span className="ml-2 flex items-center gap-1 text-[11px] text-stone-400 whitespace-nowrap">
                            <Lightbulb
                              className={`h-3.5 w-3.5 shrink-0 ${
                                hud.headlightsOn ? 'text-amber-300' : 'text-stone-600'
                              }`}
                              aria-hidden="true"
                            />
                            <span
                              className="h-1.5 w-10 overflow-hidden rounded-full bg-white/10"
                              title={`${hud.dirtLabel} ${Math.round(hud.dirtLevel * 100)}%`}
                              aria-hidden="true"
                            >
                              <span
                                className="block h-full transition-all duration-300"
                                style={{
                                  width: `${Math.round(Math.min(1, hud.dirtLevel) * 100)}%`,
                                  backgroundColor: hud.dirtCssHex,
                                }}
                              />
                            </span>
                            <span className="text-[10px] text-stone-400">{hud.dirtLabel}</span>
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {activeTab === 'world' && (
                    <div className="flex w-full flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1 rounded-lg bg-black/40 p-1">
                        {MAP_OPTIONS.map((m) => {
                          const active = mapId === m.id;
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => onSelectMap(m.id)}
                              className={`min-h-[34px] rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                                active
                                  ? 'bg-emerald-500 text-stone-950'
                                  : 'text-stone-300 hover:text-white'
                              }`}
                            >
                              {m.shortLabel}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center gap-1 rounded-lg bg-black/40 p-1">
                        {timeOptions.map((opt) => {
                          const active = timeOfDay === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => onSelectTimeOfDay(opt.id)}
                              className={`min-h-[34px] rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                                active
                                  ? 'bg-amber-400 text-stone-950'
                                  : 'text-stone-300 hover:text-white'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex flex-wrap items-center gap-1 rounded-lg bg-black/40 p-1">
                        <span className="flex items-center pl-1.5 pr-0.5 text-stone-400" aria-hidden="true">
                          <CloudSun className="h-3.5 w-3.5 shrink-0" />
                        </span>
                        {WEATHER_OPTIONS.map((w) => {
                          const active = weatherMode === w.id;
                          return (
                            <button
                              key={w.id}
                              type="button"
                              onClick={() => onSelectWeatherMode(w.id)}
                              aria-label={`Weather ${w.label}`}
                              aria-pressed={active}
                              className={`min-h-[34px] rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                                active
                                  ? 'bg-cyan-400 text-stone-950'
                                  : 'text-stone-300 hover:text-white'
                              }`}
                            >
                              {w.label}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex flex-wrap items-center gap-1 rounded-lg bg-black/40 p-1">
                        <span className="flex items-center pl-1.5 pr-0.5 text-stone-400" aria-hidden="true">
                          <Music className="h-3.5 w-3.5 shrink-0" />
                        </span>
                        {MUSIC_TRACKS.map((track) => {
                          const active = musicTrack === track.id;
                          return (
                            <button
                              key={track.id}
                              type="button"
                              onClick={() => onSelectMusic(track.id)}
                              title={track.label}
                              className={`min-h-[34px] rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                                active
                                  ? track.id === 'off'
                                    ? 'bg-stone-500 text-white'
                                    : 'bg-sky-400 text-stone-950'
                                  : 'text-stone-300 hover:text-white'
                              }`}
                            >
                              {track.shortLabel}
                            </button>
                          );
                        })}
                      </div>
                      <div className="w-full sm:hidden">
                        <PWAInstallButton fullWidth />
                      </div>
                    </div>
                  )}

                  {activeTab === 'camera' && (
                    <div className="flex w-full flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1 rounded-lg bg-black/40 p-1">
                        {cameraOptions.map((opt) => {
                          const active = cameraMode === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => onSelectCamera(opt.id)}
                              className={`min-h-[34px] rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                                active
                                  ? 'bg-stone-100 text-stone-950'
                                  : 'text-stone-300 hover:text-white'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={onRecenterCamera}
                          className="min-h-[34px] rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-stone-100 transition-colors hover:bg-white/20 whitespace-nowrap shrink-0"
                        >
                          Center View
                        </button>
                        <button
                          type="button"
                          onClick={onTogglePhotoMode}
                          className="flex min-h-[34px] items-center gap-1.5 rounded-lg bg-cyan-400 px-3.5 py-1.5 text-xs font-bold text-stone-950 transition-colors hover:bg-cyan-300 whitespace-nowrap shrink-0"
                        >
                          <Aperture className="h-3.5 w-3.5 shrink-0" />
                          <span>Photo Mode (P)</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {activeTab === 'graphics' && (
                    <div className="flex w-full flex-col gap-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-semibold text-stone-300">
                          <Monitor className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                          <span>Graphics Settings</span>
                          <span className="font-mono-tabular text-[11px] text-emerald-300">
                            {hud.fps > 0 ? `${hud.fps} FPS` : '-- FPS'}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              onChangeGraphicsSettings({
                                ...graphicsSettings,
                                showFps: !graphicsSettings.showFps,
                              })
                            }
                            aria-pressed={graphicsSettings.showFps}
                            className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                              graphicsSettings.showFps
                                ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                                : 'border-white/15 bg-white/8 text-stone-300 hover:bg-white/15'
                            }`}
                          >
                            FPS Counter: {graphicsSettings.showFps ? 'On' : 'Off'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setAllEffects(true)}
                            className="rounded-md border border-amber-300/40 bg-amber-400/15 px-2.5 py-1 text-[11px] font-semibold text-amber-200 transition-colors hover:bg-amber-400/25 whitespace-nowrap"
                          >
                            All On
                          </button>
                          <button
                            type="button"
                            onClick={() => setAllEffects(false)}
                            className="rounded-md border border-white/15 bg-white/8 px-2.5 py-1 text-[11px] font-semibold text-stone-300 transition-colors hover:bg-white/15 whitespace-nowrap"
                          >
                            All Off
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-4">
                        {graphicsToggles.map((item) => {
                          const enabled = graphicsSettings[item.key];
                          return (
                            <button
                              key={item.key}
                              type="button"
                              aria-pressed={enabled}
                              onClick={() =>
                                onChangeGraphicsSettings({
                                  ...graphicsSettings,
                                  [item.key]: !enabled,
                                })
                              }
                              className={`flex min-h-[32px] items-center justify-between gap-2 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 ${
                                enabled
                                  ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-100 hover:bg-emerald-500/22'
                                  : 'border-white/12 bg-white/5 text-stone-400 hover:bg-white/10 hover:text-stone-200'
                              }`}
                            >
                              <span className="truncate text-left">{item.label}</span>
                              <span
                                className={`shrink-0 text-[10px] font-bold uppercase ${
                                  enabled ? 'text-emerald-300' : 'text-stone-500'
                                }`}
                              >
                                {enabled ? 'On' : 'Off'}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Quiet Single-Line Legend */}
              <div className="mt-2 hidden border-t border-white/10 pt-1.5 text-center text-[11px] text-stone-400 sm:block">
                Drive: WASD / Arrows · Look: Drag &amp; scroll · Jump: Shift / J · Turbo: Space · Honk: H · Photo: P · Map: M · Helper: G · Reset: R
              </div>
            </div>
          )}
        </div>
      </div>

      <BigMapModal
        open={bigMapOpen}
        mapId={mapId}
        vehicleType={vehicleType}
        truckX={hud.truckX}
        truckZ={hud.truckZ}
        truckYaw={hud.truckYaw}
        uncollectedStars={hud.uncollectedStars}
        npcMarkers={hud.npcMarkers}
        remotePlayers={hud.remotePlayers}
        totalStars={hud.totalStars}
        helperMode={hud.helperMode}
        onToggleHelper={onToggleHelper}
        onClose={() => onSetBigMapOpen(false)}
      />

      <MultiplayerModal
        open={mpOpen}
        status={mpStatus}
        statusMessage={mpMessage}
        serverUrl={mpServerUrl}
        roomCode={mpRoomCode}
        nickname={mpNickname}
        remotePlayers={hud.remotePlayers}
        onClose={() => onSetMpOpen(false)}
        onConnect={onConnectMp}
        onDisconnect={onDisconnectMp}
        onTeleportToPlayer={onTeleportToPlayer}
      />
    </div>
  );
};
