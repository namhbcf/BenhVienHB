import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Camera,
  ChevronDown,
  ChevronUp,
  CloudSun,
  Columns2,
  Compass,
  Download,
  Eye,
  Info,
  Layers,
  Map as MapIcon,
  Moon,
  Navigation,
  Play,
  Satellite,
  Search,
  Sun,
  Trees,
} from 'lucide-react';
import {
  CAMERA_PRESETS,
  getBlockById,
  HOSPITAL_PROFILE_2026,
  type GateId,
} from './data/hospitalData';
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
  type HospitalScene3DHandle,
  type LightingMode3D,
} from './scene/HospitalScene3D';
import { RealMapView } from './components/RealMapView';
import { EntranceRoutePanel } from './components/EntranceRoutePanel';
import { BuildingInspector } from './components/BuildingInspector';
import { DepartmentSearchModal } from './components/DepartmentSearchModal';
import { HospitalInfoModal } from './components/HospitalInfoModal';
import { VideoShowcaseModal } from './components/VideoShowcaseModal';
import { GuidedTourBar } from './components/GuidedTourBar';

type ViewMode = '3d' | 'map' | 'split';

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

  // 3D display toggles
  const [showGreenery, setShowGreenery] = useState(true);
  const [showRoofCutaway, setShowRoofCutaway] = useState(false);
  const [showRoofLabels, setShowRoofLabels] = useState(true);
  const [showSatelliteGround, setShowSatelliteGround] = useState(true);
  const [lightingMode, setLightingMode] = useState<LightingMode3D>('day');
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false,
  );

  // Panels, modals & guided tour
  const [routePanelOpen, setRoutePanelOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
  );
  const [searchOpen, setSearchOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [videoModalOpen, setVideoModalOpen] = useState(false);
  const [activeVideoId, setActiveVideoId] = useState<string | null>(null);
  const [tourActive, setTourActive] = useState(false);
  const [tourStep, setTourStep] = useState(0);

  // Live free third-party integrations state (Open-Meteo, Overpass OSM, OSRM, Esri, Nominatim)
  const [weather, setWeather] = useState<LiveWeatherInfo | null>(null);
  const [osmPois, setOsmPois] = useState<RealOsmPoi[]>(REAL_OSM_POIS);
  const [serviceStatus, setServiceStatus] = useState<ThirdPartyServiceStatus>({
    osmOverpass: 'baked',
    osrmRouting: 'ready',
    openMeteo: 'loading',
    esriSatellite: 'loading',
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
      if (!isInput && e.key === '/' && !searchOpen && !infoOpen && !videoModalOpen) {
        e.preventDefault();
        setSearchOpen(true);
        return;
      }
      if (e.key === 'Escape' && tourActive && !searchOpen && !infoOpen && !videoModalOpen) {
        setTourActive(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [searchOpen, infoOpen, videoModalOpen, tourActive]);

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

  const handleOpenVideo = (videoId?: string) => {
    setActiveVideoId(videoId ?? null);
    setVideoModalOpen(true);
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
    setLightingMode((m) =>
      m === 'day' ? 'golden' : m === 'golden' ? 'night' : 'day',
    );
  };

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
      className="relative h-screen w-screen overflow-hidden bg-slate-100 text-slate-900 select-none"
      data-view-mode={viewMode}
      data-active-gate={activeRoute.gateId}
      data-destination-block={activeRoute.destinationBlockId}
      data-travel-mode={travelMode}
    >
      {/* ================================================================
          MAIN VIEWPORT AREA (3D | Real GIS Map | Synchronized Split)
         ================================================================ */}
      <main className="relative z-0 isolate h-full w-full flex">
        <div
          className={`relative h-full transition-none ${
            viewMode === '3d'
              ? 'w-full'
              : viewMode === 'split'
                ? 'w-1/2 border-r border-slate-300'
                : 'hidden'
          }`}
        >
          <HospitalScene3D
            ref={sceneRef}
            selectedBlockId={selectedBlockId}
            onSelectBlock={handleSelectBlock}
            activeRoute={activeRoute}
            showGreenery={showGreenery}
            showRoofCutaway={showRoofCutaway}
            showRoofLabels={showRoofLabels}
            showSatelliteGround={showSatelliteGround}
            lightingMode={lightingMode}
            driveAlongRoute={driveAlongRoute}
            onDriveFinished={() => setDriveAlongRoute(false)}
            onSatelliteStatus={(ok) =>
              setServiceStatus((s) => ({
                ...s,
                esriSatellite: ok ? 'live' : 'fallback',
              }))
            }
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
              }}
              activeRoute={activeRoute}
              activeGate={activeRoute.gateId}
              onSelectGate={(g) => setGateSelection(g)}
              pickingOrigin={pickingOrigin}
              onPickOriginLatLng={handlePickOriginLatLng}
              osmPois={osmPois}
              compact={viewMode === 'split'}
            />
          </div>
        )}
      </main>

      {/* ================================================================
          ELEVATED ARCHITECTURAL TOP BAR (CLEAN HIERARCHY, ZERO CLUTTER)
         ================================================================ */}
      <header className="pointer-events-none fixed top-3 left-3 right-3 sm:top-3.5 sm:left-4 sm:right-4 z-[900] flex items-start justify-between gap-2.5">
        {/* Zone 1: Brand + Live Environment Trigger */}
        <div className="pointer-events-auto flex min-w-0 items-center gap-2 rounded-2xl border border-slate-200/90 bg-white px-3 py-2 sm:px-3.5 shadow-sm">
          <button
            type="button"
            onClick={() => setInfoOpen(true)}
            className="min-w-0 text-left group"
            title="Xem hồ sơ thực tế 12/2026 & lịch sử 78 năm"
          >
            <h1 className="text-xs sm:text-sm font-bold tracking-tight text-slate-900 whitespace-nowrap group-hover:text-sky-800 transition-colors">
              <span className="sm:hidden">BVĐK Hòa Bình</span>
              <span className="hidden sm:inline">{HOSPITAL_PROFILE_2026.officialName}</span>
            </h1>
            <p className="hidden sm:block mt-0.5 text-[11px] font-medium text-slate-500 whitespace-nowrap">
              33 khối · 45 khoa · Đường Cù Chính Lan · 12/2026
            </p>
          </button>

          <div className="hidden md:block h-7 w-px bg-slate-200" />

          <button
            type="button"
            onClick={() => setInfoOpen(true)}
            title="Xem hồ sơ 12/2026, thời tiết Open-Meteo & lịch sử bệnh viện"
            className="hidden md:flex items-center gap-1.5 rounded-xl bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200 transition-colors whitespace-nowrap tabular-nums"
          >
            {weather ? (
              <>
                <CloudSun className="h-3.5 w-3.5 text-sky-700" />
                <span>{weather.temperatureC}°C</span>
                {weather.usAqi != null && (
                  <span className="text-slate-400">· AQI {weather.usAqi}</span>
                )}
              </>
            ) : (
              <>
                <Info className="h-3.5 w-3.5 text-sky-700" />
                <span>Hồ sơ 2026</span>
              </>
            )}
          </button>
        </div>

        {/* Zone 2 & 3: View Mode Switcher + Media, Tour, Routing, Search */}
        <div className="pointer-events-auto flex shrink-0 items-center justify-end gap-1.5 sm:gap-2">
          {/* Compact mobile 3D <-> Map toggle */}
          <button
            type="button"
            onClick={() => {
              setViewMode((v) => (v === 'map' ? '3d' : 'map'));
              setDriveAlongRoute(false);
            }}
            aria-label={viewMode === 'map' ? 'Chuyển sang mô hình 3D' : 'Chuyển sang bản đồ thực tế'}
            className="flex md:hidden items-center gap-1 rounded-2xl border border-slate-200/90 bg-white px-2.5 py-2 text-xs font-semibold text-slate-800 shadow-sm whitespace-nowrap"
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
            className="hidden md:flex items-center gap-0.5 rounded-2xl border border-slate-200/90 bg-white p-1 shadow-sm"
          >
            <button
              type="button"
              onClick={() => setViewMode('3d')}
              className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                viewMode === '3d'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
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
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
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
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Columns2 className="h-3.5 w-3.5" />
              Song song
            </button>
          </nav>

          {/* Official YouTube Videos Button */}
          <button
            type="button"
            aria-label="Video YouTube giới thiệu bệnh viện"
            onClick={() => handleOpenVideo()}
            className="flex items-center gap-1.5 rounded-2xl border border-slate-200/90 bg-white px-2.5 sm:px-3 py-2 text-xs font-semibold text-slate-800 shadow-sm whitespace-nowrap transition-colors hover:bg-slate-50"
          >
            <Play className="h-3.5 w-3.5 fill-red-600 text-red-600" />
            <span className="sm:hidden">Video</span>
            <span className="hidden sm:inline">Video YouTube</span>
          </button>

          {/* 3D Guided Tour Toggle */}
          <button
            type="button"
            onClick={handleToggleTour}
            className={`hidden sm:flex items-center gap-1.5 rounded-2xl border px-3 py-2 text-xs font-semibold whitespace-nowrap shadow-sm transition-colors ${
              tourActive
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-200/90 bg-white text-slate-800 hover:bg-slate-50'
            }`}
          >
            <Compass className="h-3.5 w-3.5" />
            <span>Tham quan 3D</span>
          </button>

          {/* Entrance Route Panel Toggle (Primary Accent CTA) */}
          <button
            type="button"
            aria-label="Đường vào bệnh viện"
            onClick={() => setRoutePanelOpen((v) => !v)}
            className={`flex items-center gap-1.5 rounded-2xl border px-2.5 sm:px-3 py-2 text-xs font-semibold whitespace-nowrap shadow-sm transition-colors ${
              routePanelOpen
                ? 'border-sky-700 bg-sky-700 text-white'
                : 'border-slate-200/90 bg-white text-slate-800 hover:bg-slate-50'
            }`}
          >
            <Navigation className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Đường vào</span>
          </button>

          {/* Department Search */}
          <button
            type="button"
            aria-label="Tra cứu khoa phòng"
            onClick={() => setSearchOpen(true)}
            className="flex items-center gap-1.5 rounded-2xl border border-slate-200/90 bg-white px-2.5 sm:px-3 py-2 text-xs font-semibold text-slate-800 shadow-sm whitespace-nowrap transition-colors hover:bg-slate-50"
          >
            <Search className="h-3.5 w-3.5 text-slate-500" />
            <span className="hidden xl:inline">Tra cứu khoa</span>
          </button>
        </div>
      </header>

      {/* ================================================================
          COLLAPSIBLE 3D BOTTOM CONTROL DOCK (UNIFIED ARCHITECTURAL PALETTE)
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
            className="mb-1.5 flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-semibold text-slate-600 shadow-xs hover:text-slate-900"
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
              className={`hb-scroll flex max-w-full items-center gap-0.5 overflow-x-auto rounded-2xl border border-slate-200/90 bg-white p-1 shadow-lg ${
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
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {preset.label}
                </button>
              ))}

              <div className="mx-1 h-4 w-px shrink-0 bg-slate-200" />

              <button
                type="button"
                onClick={() => setShowSatelliteGround((v) => !v)}
                className={`flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                  showSatelliteGround
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Satellite className="h-3.5 w-3.5" />
                Vệ tinh 3D
              </button>

              <button
                type="button"
                onClick={() => setShowRoofLabels((v) => !v)}
                className={`flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                  showRoofLabels
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                Mã mái
              </button>

              <button
                type="button"
                onClick={() => setShowGreenery((v) => !v)}
                className={`flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                  showGreenery
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Trees className="h-3.5 w-3.5" />
                Cây
              </button>

              <button
                type="button"
                onClick={() => setShowRoofCutaway((v) => !v)}
                className={`flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                  showRoofCutaway
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                Mở mái
              </button>

              <button
                type="button"
                onClick={handleCycleLighting}
                className="flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 whitespace-nowrap transition-colors hover:bg-slate-100"
              >
                {lightingMode === 'night' ? (
                  <Moon className="h-3.5 w-3.5 text-slate-700" />
                ) : (
                  <Sun className="h-3.5 w-3.5 text-amber-600" />
                )}
                {lightingMode === 'day'
                  ? 'Ban ngày'
                  : lightingMode === 'golden'
                    ? 'Chiều vàng'
                    : 'Ban đêm'}
              </button>

              <button
                type="button"
                onClick={handleCaptureImage}
                className="flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 whitespace-nowrap transition-colors hover:bg-slate-100"
              >
                <Download className="h-3.5 w-3.5" />
                Lưu ảnh
              </button>
            </div>
          )}
        </div>
      )}

      {/* ================================================================
          ENTRANCE ROUTE PANEL (NOMINATIM + OSRM -> 3D SYNCED APPROACH ROUTING)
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
          GUIDED 3D TOUR STORY BAR (YIELDED WHEN INSPECTING A BLOCK)
         ================================================================ */}
      <GuidedTourBar
        active={tourActive}
        stepIndex={tourStep}
        onStepChange={applyTourStop}
        onOpenVideo={(vid) => handleOpenVideo(vid)}
        onClose={() => setTourActive(false)}
      />

      {/* ================================================================
          SELECTED BUILDING FLOOR INSPECTOR + LINKED YOUTUBE VIDEOS
         ================================================================ */}
      {!tourActive && (
        <BuildingInspector
          block={selectedBlock}
          onClose={() => setSelectedBlockId(null)}
          onRouteToBlock={handleRouteToBlock}
          onOpenVideo={(vid) => handleOpenVideo(vid)}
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
          OFFICIAL YOUTUBE VIDEO SHOWCASE THEATER (@BenhVienDaKhoaTinhHB)
         ================================================================ */}
      <VideoShowcaseModal
        open={videoModalOpen}
        initialVideoId={activeVideoId}
        onClose={() => setVideoModalOpen(false)}
        onFocusBlock={handleFocusBlockFromModal}
        onRouteToBlock={handleRouteToBlock}
      />

      {/* ================================================================
          HOSPITAL 12/2026 PROFILE, HISTORY 1948-2026 & FREE 3RD-PARTY SOURCES
         ================================================================ */}
      <HospitalInfoModal
        open={infoOpen}
        onClose={() => setInfoOpen(false)}
        weather={weather}
        serviceStatus={serviceStatus}
        osmPoiCount={osmPois.length}
        onRefreshOsm={handleRefreshOsmPois}
        refreshingOsm={refreshingOsm}
        onOpenVideos={(vid) => handleOpenVideo(vid)}
        onFocusBlock={(blockId) => handleFocusBlockFromModal(blockId)}
      />
    </div>
  );
}
