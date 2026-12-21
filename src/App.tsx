import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  CalendarCheck2,
  Camera,
  ChevronDown,
  ChevronUp,
  CloudFog,
  CloudRain,
  CloudSun,
  Columns2,
  Compass,
  Download,
  Info,
  Map as MapIcon,
  Minus,
  Moon,
  Navigation,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Sun,
  Sunset,
  Trees,
} from 'lucide-react';
import {
  CAMERA_PRESETS,
  getBlockById,
  HOSPITAL_PROFILE_2026,
  type GateId,
} from './data/hospitalData';
import {
  getWeatherEffectLabel,
  mapWeatherCodeTo3DEffect,
  type Weather3DEffect,
} from './data/partnersData';
import { REAL_OSM_POIS, type RealOsmPoi } from './data/realOsmContext';
import { GUIDED_3D_TOUR_STOPS } from './data/youtubeVideos';
import {
  fetchLiveHoaBinhAqi,
  fetchLiveHoaBinhEnvironment,
  fetchLiveOsmNearbyPois,
  reverseGeocodeRealAddress,
  type LiveWeatherInfo,
  type ThirdPartyServiceStatus,
  type TravelMode,
} from './services/realWorldData';
import {
  buildCombinedEntranceRoute,
  fetchOsrmStreetPolyline,
  getOriginById,
  type CombinedEntranceRoute,
} from './utils/campusRouting';
import {
  HospitalScene3D,
  type CameraSyncInfo,
  type HospitalScene3DHandle,
  type LightingMode3D,
} from './scene/HospitalScene3D';
import { RealMapView } from './components/RealMapView';
import { EntranceRoutePanel } from './components/EntranceRoutePanel';
import { BuildingInspector } from './components/BuildingInspector';
import { DepartmentSearchModal } from './components/DepartmentSearchModal';
import {
  HospitalInfoModal,
  type HospitalInfoTab,
} from './components/HospitalInfoModal';
import { GuidedTourBar } from './components/GuidedTourBar';
import {
  DigitalHealthModal,
  type DigitalHealthTab,
} from './components/DigitalHealthModal';
import { AIStudioModal, type AIStudioTab } from './components/AIStudioModal';

type ViewMode = '3d' | 'map' | 'split';
type WeatherOverride = 'auto' | Weather3DEffect;

interface CustomOrigin {
  lat: number;
  lng: number;
  label: string;
}

export default function App() {
  const sceneRef = useRef<HospitalScene3DHandle | null>(null);

  const [viewMode, setViewMode] = useState<ViewMode>('3d');
  const [activePreset, setActivePreset] = useState<string>('overview');
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);

  // Dual Theme (Light / Dark Glassmorphism HUD) + 3D Atmosphere
  const [darkMode, setDarkMode] = useState(false);
  const [showGreenery, setShowGreenery] = useState(true);
  const [lightingMode, setLightingMode] = useState<LightingMode3D>('day');
  const [weatherOverride, setWeatherOverride] = useState<WeatherOverride>('auto');
  const [cameraBearingDeg, setCameraBearingDeg] = useState(0);
  const [syncedMapCenter, setSyncedMapCenter] = useState<{ lat: number; lng: number } | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false,
  );

  // Clean, streamlined panels & modals (Zero YouTube clutter)
  const [routePanelOpen, setRoutePanelOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
  );
  const [searchOpen, setSearchOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [infoInitialTab, setInfoInitialTab] = useState<HospitalInfoTab>('overview');
  const [digitalHealthOpen, setDigitalHealthOpen] = useState(false);
  const [digitalHealthTab, setDigitalHealthTab] = useState<DigitalHealthTab>('booking');
  const [digitalHealthBlockId, setDigitalHealthBlockId] = useState<string | null>(null);
  const [aiStudioOpen, setAiStudioOpen] = useState(false);
  const [aiStudioTab, setAiStudioTab] = useState<AIStudioTab>('cinema');
  const [tourActive, setTourActive] = useState(false);
  const [tourStep, setTourStep] = useState(0);

  // Live free third-party integrations state (Open-Meteo, Overpass OSM, OSRM, Nominatim)
  const [weather, setWeather] = useState<LiveWeatherInfo | null>(null);
  const [osmPois, setOsmPois] = useState<RealOsmPoi[]>(REAL_OSM_POIS);
  const [serviceStatus, setServiceStatus] = useState<ThirdPartyServiceStatus>({
    osmOverpass: 'baked',
    osrmRouting: 'ready',
    openMeteo: 'loading',
    esriSatellite: 'fallback',
    nominatim: 'ready',
  });

  // Entrance route state
  const [originId, setOriginId] = useState<string>('cau_huu_nghi');
  const [customOrigin, setCustomOrigin] = useState<CustomOrigin | null>(null);
  const [travelMode, setTravelMode] = useState<TravelMode>('driving');
  const [gateSelection, setGateSelection] = useState<GateId | 'auto'>('auto');
  const [destinationBlockId, setDestinationBlockId] = useState<string>('B8');
  const [osrmCoords, setOsrmCoords] = useState<[number, number][] | null>(null);
  const [loadingOsrm, setLoadingOsrm] = useState(false);
  const [pickingOrigin, setPickingOrigin] = useState(false);
  const [driveAlongRoute, setDriveAlongRoute] = useState(false);
  const [refreshingOsm, setRefreshingOsm] = useState(false);

  // Apply Tailwind v4 `.dark` class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  // Derived 3D weather effect (auto-synced to Open-Meteo live weather code, or manual override)
  const effectiveWeather3D: Weather3DEffect = useMemo(() => {
    if (weatherOverride !== 'auto') return weatherOverride;
    return mapWeatherCodeTo3DEffect(weather?.weatherCode);
  }, [weatherOverride, weather?.weatherCode]);

  // Auto-connect free Open-Meteo live weather/elevation + AQI on boot
  useEffect(() => {
    let cancelled = false;

    fetchLiveHoaBinhEnvironment().then((env) => {
      if (cancelled) return;
      if (env) {
        setWeather((prev) => ({
          ...env,
          usAqi: prev?.usAqi ?? env.usAqi,
          pm25: prev?.pm25 ?? env.pm25,
          uvIndex: prev?.uvIndex ?? env.uvIndex,
        }));
        setServiceStatus((s) => ({ ...s, openMeteo: 'live' }));
      } else {
        setServiceStatus((s) => ({ ...s, openMeteo: 'fallback' }));
      }
    });

    fetchLiveHoaBinhAqi().then((aqi) => {
      if (cancelled || !aqi) return;
      setWeather((prev) => (prev ? { ...prev, ...aqi } : prev));
    });

    return () => {
      cancelled = true;
    };
  }, []);

  // Keyboard shortcuts: '/' or Ctrl/Cmd+K for department search, Escape to exit tour
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
        return;
      }
      if (
        !isInput &&
        e.key === '/' &&
        !searchOpen &&
        !infoOpen &&
        !digitalHealthOpen &&
        !aiStudioOpen
      ) {
        e.preventDefault();
        setSearchOpen(true);
        return;
      }
      if (
        e.key === 'Escape' &&
        tourActive &&
        !searchOpen &&
        !infoOpen &&
        !digitalHealthOpen &&
        !aiStudioOpen
      ) {
        setTourActive(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [searchOpen, infoOpen, digitalHealthOpen, aiStudioOpen, tourActive]);

  const handleRefreshOsmPois = () => {
    if (refreshingOsm) return;
    setRefreshingOsm(true);
    fetchLiveOsmNearbyPois().then(({ pois, live }) => {
      setOsmPois(pois);
      if (live) {
        setServiceStatus((s) => ({ ...s, osmOverpass: 'live' }));
      }
      setRefreshingOsm(false);
    });
  };

  const selectedOriginSpec = useMemo(() => {
    if (originId === 'custom' && customOrigin) {
      return {
        id: 'custom',
        name: customOrigin.label,
        lat: customOrigin.lat,
        lng: customOrigin.lng,
      };
    }
    const preset = getOriginById(originId);
    return {
      id: preset.id,
      name: preset.name,
      lat: preset.lat,
      lng: preset.lng,
      entrySide: preset.entrySide,
      streetWaypoints: preset.streetWaypoints,
    };
  }, [originId, customOrigin]);

  const activeRoute: CombinedEntranceRoute = useMemo(() => {
    return buildCombinedEntranceRoute({
      origin: selectedOriginSpec,
      destinationBlockId,
      gateSelection,
      osrmExternalLatLngs: osrmCoords ?? undefined,
      travelMode,
    });
  }, [selectedOriginSpec, destinationBlockId, gateSelection, osrmCoords, travelMode]);

  useEffect(() => {
    let cancelled = false;
    setLoadingOsrm(true);
    setOsrmCoords(null);

    const targetGate = activeRoute.gateId;
    fetchOsrmStreetPolyline(
      { lat: selectedOriginSpec.lat, lng: selectedOriginSpec.lng },
      targetGate,
      travelMode,
    ).then((coords) => {
      if (cancelled) return;
      setOsrmCoords(coords);
      setLoadingOsrm(false);
      setServiceStatus((s) => ({
        ...s,
        osrmRouting: coords ? 'live' : 'fallback',
      }));
    });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedOriginSpec.lat, selectedOriginSpec.lng, activeRoute.gateId, travelMode]);

  const selectedBlock = useMemo(
    () => getBlockById(selectedBlockId) ?? null,
    [selectedBlockId],
  );

  const handleSelectBlock = (blockId: string | null) => {
    setSelectedBlockId(blockId);
    if (blockId) {
      setTourActive(false);
      setDriveAlongRoute(false);
      sceneRef.current?.focusBlock(blockId);
    }
  };

  const handleFocusBlockFromModal = (blockId: string, cameraPreset?: string) => {
    if (viewMode === 'map') {
      setViewMode('3d');
    }
    setTourActive(false);
    setDriveAlongRoute(false);
    setSelectedBlockId(blockId);
    requestAnimationFrame(() => {
      if (cameraPreset && !blockId) {
        sceneRef.current?.flyToPreset(cameraPreset);
        setActivePreset(cameraPreset);
      } else {
        sceneRef.current?.focusBlock(blockId);
      }
    });
  };

  const handleRouteToBlock = (blockId: string) => {
    setDestinationBlockId(blockId);
    setSelectedBlockId(blockId);
    setRoutePanelOpen(true);
    setTourActive(false);
    setDriveAlongRoute(false);
    if (viewMode === '3d') {
      sceneRef.current?.flyToPreset('overview');
      setActivePreset('overview');
    }
  };

  const handleSelectPreset = (presetId: string) => {
    setDriveAlongRoute(false);
    setTourActive(false);
    setActivePreset(presetId);
    sceneRef.current?.flyToPreset(presetId);
  };

  const applyTourStop = (index: number) => {
    const stop = GUIDED_3D_TOUR_STOPS[index] ?? GUIDED_3D_TOUR_STOPS[0];
    setTourStep(index);
    setDriveAlongRoute(false);
    if (viewMode === 'map') {
      setViewMode('3d');
    }
    if (stop.blockId) {
      setSelectedBlockId(stop.blockId);
      requestAnimationFrame(() => {
        sceneRef.current?.focusBlock(stop.blockId!);
      });
    } else if (stop.cameraPreset) {
      setSelectedBlockId(null);
      setActivePreset(stop.cameraPreset);
      requestAnimationFrame(() => {
        sceneRef.current?.flyToPreset(stop.cameraPreset!);
      });
    }
  };

  const handleToggleTour = () => {
    if (tourActive) {
      setTourActive(false);
    } else {
      setTourActive(true);
      applyTourStop(0);
    }
  };

  const handleOpenInfoModal = (tab: HospitalInfoTab = 'overview') => {
    setInfoInitialTab(tab);
    setInfoOpen(true);
  };

  const handleOpenDigitalHealth = (tab: DigitalHealthTab = 'booking', blockId?: string | null) => {
    setDigitalHealthTab(tab);
    setDigitalHealthBlockId(blockId ?? selectedBlockId ?? 'A2');
    setDigitalHealthOpen(true);
  };

  const handleOpenAiStudio = (tab: AIStudioTab = 'cinema', blockId?: string | null) => {
    if (blockId) setSelectedBlockId(blockId);
    setAiStudioTab(tab);
    setAiStudioOpen(true);
  };

  const handlePickOriginLatLng = (lat: number, lng: number) => {
    setCustomOrigin({
      lat,
      lng,
      label: `Vị trí đã chấm (${lat.toFixed(5)}, ${lng.toFixed(5)})`,
    });
    setOriginId('custom');
    setPickingOrigin(false);
    setDriveAlongRoute(false);

    reverseGeocodeRealAddress(lat, lng).then((resolved) => {
      if (resolved) {
        setCustomOrigin((prev) =>
          prev && prev.lat === lat && prev.lng === lng
            ? { ...prev, label: resolved }
            : prev,
        );
      }
    });
  };

  const handleSelectCustomAddress = (lat: number, lng: number, label: string) => {
    setCustomOrigin({ lat, lng, label });
    setOriginId('custom');
    setPickingOrigin(false);
    setDriveAlongRoute(false);
  };

  const handleCycleLighting = () => {
    setLightingMode((m) => {
      const next: LightingMode3D = m === 'day' ? 'golden' : m === 'golden' ? 'night' : 'day';
      if (next === 'night') setDarkMode(true);
      else if (next === 'day') setDarkMode(false);
      return next;
    });
  };

  const handleCycleWeather = () => {
    setWeatherOverride((cur) => {
      if (cur === 'auto') return 'mist';
      if (cur === 'mist') return 'rain';
      if (cur === 'rain') return 'clear';
      return 'auto';
    });
  };

  const handleCameraChange = useCallback(
    (info: CameraSyncInfo) => {
      setCameraBearingDeg(Math.round(info.bearingDeg));
      if (viewMode === 'split') {
        setSyncedMapCenter({ lat: info.lat, lng: info.lng });
      }
    },
    [viewMode],
  );

  const handleMapCenterChange = useCallback(
    (lat: number, lng: number) => {
      if (viewMode === 'split') {
        sceneRef.current?.syncToLatLng(lat, lng);
      }
    },
    [viewMode],
  );

  const handleCaptureImage = () => {
    const dataUrl = sceneRef.current?.captureScreenshot();
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = 'benh-vien-da-khoa-hoa-binh-3d.png';
    link.click();
  };

  return (
    <div
      className="relative h-screen w-screen overflow-hidden bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 select-none"
      data-view-mode={viewMode}
      data-active-gate={activeRoute.gateId}
      data-destination-block={activeRoute.destinationBlockId}
      data-travel-mode={travelMode}
      data-lighting-mode={lightingMode}
      data-theme-mode={darkMode ? 'dark' : 'light'}
    >
      {/* ================================================================
          MAIN VIEWPORT AREA (3D Open-Roof Digital Twin | Real GIS Map | Synced Split)
         ================================================================ */}
      <main className="relative z-0 isolate h-full w-full flex">
        <div
          className={`relative h-full transition-none ${
            viewMode === '3d'
              ? 'w-full'
              : viewMode === 'split'
                ? 'w-1/2 border-r border-slate-300 dark:border-slate-700'
                : 'hidden'
          }`}
        >
          <HospitalScene3D
            ref={sceneRef}
            selectedBlockId={selectedBlockId}
            onSelectBlock={handleSelectBlock}
            activeRoute={activeRoute}
            showGreenery={showGreenery}
            lightingMode={lightingMode}
            weatherEffect={effectiveWeather3D}
            driveAlongRoute={driveAlongRoute}
            onDriveFinished={() => setDriveAlongRoute(false)}
            onCameraChange={handleCameraChange}
          />
        </div>

        {(viewMode === 'map' || viewMode === 'split') && (
          <div
            className={`relative h-full ${
              viewMode === 'split' ? 'w-1/2' : 'w-full'
            }`}
          >
            <RealMapView
              selectedBlockId={selectedBlockId}
              onSelectBlock={(id) => {
                setSelectedBlockId(id);
                setDestinationBlockId(id);
                if (viewMode === 'split') {
                  sceneRef.current?.focusBlock(id);
                }
              }}
              activeRoute={activeRoute}
              activeGate={activeRoute.gateId}
              onSelectGate={(g) => setGateSelection(g)}
              pickingOrigin={pickingOrigin}
              onPickOriginLatLng={handlePickOriginLatLng}
              osmPois={osmPois}
              compact={viewMode === 'split'}
              syncedCenter={viewMode === 'split' ? syncedMapCenter : null}
              onMapCenterChange={handleMapCenterChange}
            />
          </div>
        )}
      </main>

      {/* ================================================================
          CLEAN FLOATING GLASSMORPHISM TOP HUD (UNCLUTTERED)
         ================================================================ */}
      <header className="pointer-events-none fixed top-3 left-3 right-3 sm:top-3.5 sm:left-4 sm:right-4 z-[900] flex items-start justify-between gap-2">
        {/* Zone 1: Brand + Live Weather & Hospital Profile Trigger */}
        <div className="pointer-events-auto flex min-w-0 items-center gap-2.5 rounded-2xl border border-white/60 dark:border-slate-700/80 bg-white/90 dark:bg-slate-900/88 backdrop-blur-xl px-2.5 py-2 sm:px-3.5 shadow-lg">
          <button
            type="button"
            onClick={() => handleOpenInfoModal('overview')}
            className="min-w-0 shrink text-left group"
            title="Xem hồ sơ 12/2026, mạng lưới đối tác tuyến Trung ương & lịch sử bệnh viện"
          >
            <h1 className="text-xs sm:text-sm font-bold tracking-tight text-slate-900 dark:text-white truncate group-hover:text-sky-700 dark:group-hover:text-sky-400 transition-colors">
              <span className="sm:hidden">BVĐK HB</span>
              <span className="hidden sm:inline">{HOSPITAL_PROFILE_2026.officialName}</span>
            </h1>
            <p className="hidden sm:block mt-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
              33 khối mở mái 3D · 45 khoa · Đối tác & Hồ sơ 2026
            </p>
          </button>

          <div className="hidden md:block h-7 w-px shrink-0 bg-slate-200 dark:bg-slate-700" />

          <button
            type="button"
            onClick={() => handleOpenInfoModal('overview')}
            title="Thời tiết & AQI Open-Meteo trực tiếp (đồng bộ bầu trời 3D)"
            className="hidden md:flex shrink-0 items-center gap-1.5 rounded-xl bg-slate-100/90 dark:bg-slate-800/90 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-slate-700 transition-colors whitespace-nowrap tabular-nums"
          >
            {weather ? (
              <>
                <CloudSun className="h-3.5 w-3.5 text-sky-700 dark:text-sky-400" />
                <span>{weather.temperatureC}°C</span>
                {weather.usAqi != null && (
                  <span className="text-slate-400 dark:text-slate-500">· AQI {weather.usAqi}</span>
                )}
              </>
            ) : (
              <>
                <Info className="h-3.5 w-3.5 text-sky-700 dark:text-sky-400" />
                <span>Hồ sơ 2026</span>
              </>
            )}
          </button>
        </div>

        {/* Zone 2: Airy, Focused Action Cluster (No YouTube clutter) */}
        <div className="pointer-events-auto flex shrink-0 items-center justify-end gap-1.5">
          {/* Compact mobile 3D <-> Map toggle */}
          <button
            type="button"
            onClick={() => {
              setViewMode((v) => (v === 'map' ? '3d' : 'map'));
              setDriveAlongRoute(false);
            }}
            aria-label={viewMode === 'map' ? 'Chuyển sang mô hình 3D' : 'Chuyển sang bản đồ thực tế'}
            className="flex md:hidden items-center gap-1 rounded-2xl border border-white/60 dark:border-slate-700/80 bg-white/90 dark:bg-slate-900/88 backdrop-blur-xl px-2.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 shadow-lg whitespace-nowrap"
          >
            {viewMode === 'map' ? (
              <>
                <Box className="h-3.5 w-3.5" />
                <span>3D</span>
              </>
            ) : (
              <>
                <MapIcon className="h-3.5 w-3.5" />
                <span>Bản đồ</span>
              </>
            )}
          </button>

          <nav
            aria-label="Chế độ hiển thị"
            className="hidden md:flex items-center gap-0.5 rounded-2xl border border-white/60 dark:border-slate-700/80 bg-white/90 dark:bg-slate-900/88 backdrop-blur-xl p-1 shadow-lg"
          >
            <button
              type="button"
              onClick={() => setViewMode('3d')}
              className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                viewMode === '3d'
                  ? 'bg-slate-900 dark:bg-sky-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Box className="h-3.5 w-3.5" />
              Mô hình 3D
            </button>
            <button
              type="button"
              onClick={() => {
                setViewMode('map');
                setDriveAlongRoute(false);
                setTourActive(false);
              }}
              className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                viewMode === 'map'
                  ? 'bg-slate-900 dark:bg-sky-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" />
              Bản đồ
            </button>
            <button
              type="button"
              onClick={() => setViewMode('split')}
              className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                viewMode === 'split'
                  ? 'bg-slate-900 dark:bg-sky-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Columns2 className="h-3.5 w-3.5" />
              Song song
            </button>
          </nav>

          {/* AI Studio & Live 3D Drone Video Recorder */}
          <button
            type="button"
            aria-label="AI Studio và Quay Video 3D"
            onClick={() => handleOpenAiStudio('cinema')}
            className="flex items-center gap-1.5 rounded-2xl border border-white/60 dark:border-slate-700/80 bg-white/90 dark:bg-slate-900/88 backdrop-blur-xl px-2.5 sm:px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 shadow-lg whitespace-nowrap transition-colors hover:bg-white dark:hover:bg-slate-800"
          >
            <Sparkles className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
            <span className="hidden sm:inline">AI & Quay 3D</span>
            <span className="sm:hidden">AI 3D</span>
          </button>

          {/* Digital Health / Appointment Booking */}
          <button
            type="button"
            aria-label="Đặt lịch khám và Y tế số"
            onClick={() => handleOpenDigitalHealth('booking')}
            className="hidden sm:flex items-center gap-1.5 rounded-2xl border border-white/60 dark:border-slate-700/80 bg-white/90 dark:bg-slate-900/88 backdrop-blur-xl px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 shadow-lg whitespace-nowrap transition-colors hover:bg-white dark:hover:bg-slate-800"
          >
            <CalendarCheck2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Đặt lịch</span>
          </button>

          {/* Entrance Route Panel Toggle (Primary Accent CTA) */}
          <button
            type="button"
            aria-label="Đường vào bệnh viện"
            onClick={() => setRoutePanelOpen((v) => !v)}
            className={`flex items-center gap-1.5 rounded-2xl border px-2.5 sm:px-3 py-2 text-xs font-semibold whitespace-nowrap shadow-lg backdrop-blur-xl transition-colors ${
              routePanelOpen
                ? 'border-sky-600 bg-sky-700 text-white'
                : 'border-white/60 dark:border-slate-700/80 bg-white/90 dark:bg-slate-900/88 text-slate-800 dark:text-slate-100 hover:bg-white dark:hover:bg-slate-800'
            }`}
          >
            <Navigation className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Đường vào</span>
          </button>

          {/* Department Search */}
          <button
            type="button"
            aria-label="Tra cứu khoa phòng"
            title="Tra cứu khoa phòng (phím /)"
            onClick={() => setSearchOpen(true)}
            className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-2xl border border-white/60 dark:border-slate-700/80 bg-white/90 dark:bg-slate-900/88 backdrop-blur-xl text-slate-700 dark:text-slate-200 shadow-lg transition-colors hover:bg-white dark:hover:bg-slate-800"
          >
            <Search className="h-4 w-4" />
          </button>

          {/* Light / Dark Glassmorphism Theme Toggle */}
          <button
            type="button"
            aria-label={darkMode ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang giao diện Tối'}
            title={darkMode ? 'Chế độ Sáng (Light Mode)' : 'Chế độ Tối (Dark Mode)'}
            onClick={() => setDarkMode((d) => !d)}
            className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-2xl border border-white/60 dark:border-slate-700/80 bg-white/90 dark:bg-slate-900/88 backdrop-blur-xl text-slate-700 dark:text-amber-300 shadow-lg transition-colors hover:bg-white dark:hover:bg-slate-800"
          >
            {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* ================================================================
          COMPACT VISUAL 3D NAVIGATION & ATMOSPHERE TOOL CLUSTER (LEFT RAIL)
         ================================================================ */}
      {viewMode !== 'map' && (
        <aside
          aria-label="Công cụ điều hướng 3D trực quan"
          className="fixed top-20 left-3.5 sm:left-4 z-[830] hidden sm:flex flex-col items-center gap-1.5 rounded-2xl border border-white/60 dark:border-slate-700/80 bg-white/88 dark:bg-slate-900/86 backdrop-blur-xl p-1.5 shadow-lg"
        >
          {/* Interactive Compass */}
          <button
            type="button"
            onClick={() => sceneRef.current?.resetNorth()}
            title="La bàn 3D — Nhấn để quay thẳng hướng Bắc"
            aria-label="La bàn 3D quay về hướng Bắc"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <div
              className="relative flex h-6 w-6 items-center justify-center transition-transform duration-150"
              style={{ transform: `rotate(${-cameraBearingDeg}deg)` }}
            >
              <span className="absolute -top-0.5 h-2.5 w-1 rounded-t-full bg-red-600" />
              <span className="absolute -bottom-0.5 h-2.5 w-1 rounded-b-full bg-slate-400 dark:bg-slate-500" />
              <span className="h-1.5 w-1.5 rounded-full bg-slate-900 dark:bg-white" />
            </div>
          </button>

          <div className="h-px w-6 bg-slate-200 dark:bg-slate-700" />

          <button
            type="button"
            onClick={() => sceneRef.current?.zoomIn()}
            title="Phóng to 3D"
            aria-label="Phóng to mô hình 3D"
            className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => sceneRef.current?.zoomOut()}
            title="Thu nhỏ 3D"
            aria-label="Thu nhỏ mô hình 3D"
            className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <Minus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => handleSelectPreset('overview')}
            title="Đặt lại góc nhìn Toàn cảnh"
            aria-label="Đặt lại góc nhìn Toàn cảnh"
            className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>

          <div className="h-px w-6 bg-slate-200 dark:bg-slate-700" />

          {/* Guided 3D Tour Toggle */}
          <button
            type="button"
            onClick={handleToggleTour}
            title="Tham quan khuôn viên 3D theo từng điểm dừng"
            aria-label="Tham quan khuôn viên 3D"
            className={`flex h-8 w-8 items-center justify-center rounded-xl transition-colors ${
              tourActive
                ? 'bg-slate-900 dark:bg-sky-600 text-white'
                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Compass className="h-4 w-4" />
          </button>

          {/* Weather 3D atmosphere cycle */}
          <button
            type="button"
            onClick={handleCycleWeather}
            title={`Thời tiết 3D (${weatherOverride === 'auto' ? 'Tự động Open-Meteo' : 'Mô phỏng'}): ${getWeatherEffectLabel(effectiveWeather3D)} — Nhấn để chuyển`}
            aria-label="Chuyển hiệu ứng thời tiết 3D"
            className={`flex h-8 w-8 items-center justify-center rounded-xl transition-colors ${
              effectiveWeather3D === 'rain' || effectiveWeather3D === 'mist'
                ? 'bg-sky-100 dark:bg-sky-900/70 text-sky-700 dark:text-sky-300'
                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {effectiveWeather3D === 'rain' ? (
              <CloudRain className="h-4 w-4" />
            ) : effectiveWeather3D === 'mist' ? (
              <CloudFog className="h-4 w-4" />
            ) : (
              <CloudSun className="h-4 w-4" />
            )}
          </button>
        </aside>
      )}

      {/* ================================================================
          CLEAN COLLAPSIBLE 3D BOTTOM CONTROL DOCK (NO ROOF / SATELLITE TOGGLES)
         ================================================================ */}
      {viewMode !== 'map' && (
        <div
          className={`fixed bottom-3.5 z-[850] flex flex-col items-center transition-transform duration-200 ${
            viewMode === 'split'
              ? 'left-1/4 -translate-x-1/2 max-w-[48vw]'
              : 'left-1/2 -translate-x-1/2 max-w-[calc(100vw-24px)]'
          }`}
        >
          <button
            type="button"
            onClick={() => setDockCollapsed((v) => !v)}
            className="mb-1.5 flex items-center gap-1 rounded-full border border-white/60 dark:border-slate-700/80 bg-white/90 dark:bg-slate-900/88 backdrop-blur-md px-3 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 shadow-xs hover:text-slate-900 dark:hover:text-white"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                Hiện điều khiển 3D
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                Ẩn điều khiển
              </>
            )}
          </button>

          {!dockCollapsed && (
            <div
              className={`hb-scroll flex max-w-full items-center gap-0.5 overflow-x-auto rounded-2xl border border-white/60 dark:border-slate-700/80 bg-white/90 dark:bg-slate-900/88 backdrop-blur-xl p-1 shadow-xl ${
                viewMode === '3d' ? 'flex-nowrap md:justify-center' : 'flex-wrap justify-center'
              }`}
            >
              <span className="hidden sm:flex h-7 w-7 shrink-0 items-center justify-center text-slate-400">
                <Camera className="h-3.5 w-3.5" />
              </span>

              {CAMERA_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset.id)}
                  className={`rounded-xl px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                    activePreset === preset.id && !driveAlongRoute && !tourActive
                      ? 'bg-slate-900 dark:bg-sky-600 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {preset.label}
                </button>
              ))}

              <div className="mx-1 h-4 w-px shrink-0 bg-slate-200 dark:bg-slate-700" />

              <button
                type="button"
                onClick={() => setShowGreenery((v) => !v)}
                className={`flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                  showGreenery
                    ? 'bg-slate-900 dark:bg-sky-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Trees className="h-3.5 w-3.5" />
                Cây xanh
              </button>

              <button
                type="button"
                onClick={handleCycleLighting}
                className="flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap transition-colors hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {lightingMode === 'night' ? (
                  <Moon className="h-3.5 w-3.5 text-sky-400" />
                ) : lightingMode === 'golden' ? (
                  <Sunset className="h-3.5 w-3.5 text-orange-500" />
                ) : (
                  <Sun className="h-3.5 w-3.5 text-amber-500" />
                )}
                {lightingMode === 'day'
                  ? 'Ban ngày'
                  : lightingMode === 'golden'
                    ? 'Hoàng hôn'
                    : 'Ban đêm'}
              </button>

              <button
                type="button"
                onClick={handleCaptureImage}
                className="flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap transition-colors hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Download className="h-3.5 w-3.5" />
                Lưu ảnh
              </button>
            </div>
          )}
        </div>
      )}

      {/* ================================================================
          ENTRANCE ROUTE PANEL (NOMINATIM + OSRM -> GLOWING 3D ROUTE)
         ================================================================ */}
      <EntranceRoutePanel
        open={routePanelOpen}
        onClose={() => setRoutePanelOpen(false)}
        originId={originId}
        onSelectOrigin={(id) => {
          setOriginId(id);
          setPickingOrigin(false);
          setDriveAlongRoute(false);
        }}
        onSelectCustomAddress={handleSelectCustomAddress}
        travelMode={travelMode}
        onSelectTravelMode={(m) => setTravelMode(m)}
        gateSelection={gateSelection}
        onSelectGate={(g) => {
          setGateSelection(g);
          setDriveAlongRoute(false);
        }}
        destinationBlockId={destinationBlockId}
        onSelectDestination={(id) => {
          setDestinationBlockId(id);
          setSelectedBlockId(id);
          setDriveAlongRoute(false);
        }}
        route={activeRoute}
        loadingOsrm={loadingOsrm}
        pickingOrigin={pickingOrigin}
        onTogglePickOrigin={() => setPickingOrigin((v) => !v)}
        driveAlongRoute={driveAlongRoute}
        onToggleDrive={() => {
          if (viewMode === 'map') {
            setViewMode('split');
          }
          setTourActive(false);
          setDriveAlongRoute((v) => !v);
        }}
        canPickOnMap={viewMode === 'map' || viewMode === 'split'}
        onOpenMapForPick={() => {
          setViewMode('split');
          setPickingOrigin(true);
        }}
      />

      {/* ================================================================
          GUIDED 3D TOUR STORY BAR
         ================================================================ */}
      <GuidedTourBar
        active={tourActive}
        stepIndex={tourStep}
        onStepChange={applyTourStop}
        onOpenAiVoice={(blockId) => handleOpenAiStudio('voice', blockId)}
        onClose={() => setTourActive(false)}
      />

      {/* ================================================================
          SMART BUILDING SIDE DRAWER (OPEN-ROOF DIRECTORY, BOOKING, AI VOICE, HOTLINE)
         ================================================================ */}
      {!tourActive && (
        <BuildingInspector
          block={selectedBlock}
          onClose={() => setSelectedBlockId(null)}
          onRouteToBlock={handleRouteToBlock}
          onOpenBooking={(blockId) => handleOpenDigitalHealth('booking', blockId)}
          onOpenAiVoice={(blockId) => handleOpenAiStudio('voice', blockId)}
        />
      )}

      {/* ================================================================
          DEPARTMENT & BLOCK SEARCH MODAL
         ================================================================ */}
      <DepartmentSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onSelectBlock={handleSelectBlock}
        onRouteToBlock={handleRouteToBlock}
      />

      {/* ================================================================
          GOOGLE AI STUDIO & LIVE 3D DRONE VIDEO RECORDER MODAL
         ================================================================ */}
      <AIStudioModal
        open={aiStudioOpen}
        initialTab={aiStudioTab}
        onClose={() => setAiStudioOpen(false)}
        sceneRef={sceneRef}
        selectedBlockId={selectedBlockId}
        lightingMode={lightingMode}
        activeRoute={activeRoute}
        onFocusBlock={(blockId) => handleFocusBlockFromModal(blockId)}
        onRouteToBlock={handleRouteToBlock}
      />

      {/* ================================================================
          5TH-PARTY DIGITAL HEALTH & PATIENT BOOKING MODAL
         ================================================================ */}
      <DigitalHealthModal
        open={digitalHealthOpen}
        initialTab={digitalHealthTab}
        initialBlockId={digitalHealthBlockId}
        onClose={() => setDigitalHealthOpen(false)}
        onRouteToBlock={handleRouteToBlock}
      />

      {/* ================================================================
          HOSPITAL 12/2026 PROFILE, CENTRAL PARTNERS & FREE APIs MODAL
         ================================================================ */}
      <HospitalInfoModal
        open={infoOpen}
        initialTab={infoInitialTab}
        onClose={() => setInfoOpen(false)}
        weather={weather}
        serviceStatus={serviceStatus}
        osmPoiCount={osmPois.length}
        onRefreshOsm={handleRefreshOsmPois}
        refreshingOsm={refreshingOsm}
        onFocusBlock={(blockId) => handleFocusBlockFromModal(blockId)}
        onOpenDigitalHealth={(tab) => handleOpenDigitalHealth(tab)}
      />
    </div>
  );
}
