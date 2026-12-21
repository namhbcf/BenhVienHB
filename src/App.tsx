import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Camera,
  ChevronDown,
  ChevronUp,
  CloudSun,
  Columns2,
  Download,
  Eye,
  Info,
  Layers,
  Map as MapIcon,
  Moon,
  Navigation,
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
  const [dockCollapsed, setDockCollapsed] = useState(false);

  // Panels & modals
  const [routePanelOpen, setRoutePanelOpen] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);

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

  // Auto-connect free Open-Meteo live weather/elevation + AQI on boot (fast, zero noisy 502 errors)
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

  // Compute deterministic instant route first, then enrich with live OSRM road polyline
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
    // Trigger live OSRM fetch only when origin, gate, or travel mode changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedOriginSpec.lat, selectedOriginSpec.lng, activeRoute.gateId, travelMode]);

  const selectedBlock = useMemo(
    () => getBlockById(selectedBlockId) ?? null,
    [selectedBlockId],
  );

  const handleSelectBlock = (blockId: string | null) => {
    setSelectedBlockId(blockId);
    if (blockId) {
      setDriveAlongRoute(false);
      sceneRef.current?.focusBlock(blockId);
    }
  };

  const handleRouteToBlock = (blockId: string) => {
    setDestinationBlockId(blockId);
    setSelectedBlockId(blockId);
    setRoutePanelOpen(true);
    setDriveAlongRoute(false);
    if (viewMode === '3d') {
      sceneRef.current?.flyToPreset('overview');
      setActivePreset('overview');
    }
  };

  const handleSelectPreset = (presetId: string) => {
    setDriveAlongRoute(false);
    setActivePreset(presetId);
    sceneRef.current?.flyToPreset(presetId);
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

    // Free Nominatim reverse geocoding -> turns map click into real Hòa Bình street name!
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
          TOP-LEFT COMPACT TITLE CARD + LIVE WEATHER & 2026 HOSPITAL PROFILE
         ================================================================ */}
      <header className="pointer-events-none fixed top-3.5 left-4 right-4 z-[900] flex items-start justify-between gap-3">
        <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-slate-200 bg-white/95 px-4 py-2 shadow-md">
          <div>
            <h1 className="text-sm font-bold tracking-tight text-slate-900 whitespace-nowrap">
              {HOSPITAL_PROFILE_2026.officialName}
            </h1>
            <p className="mt-0.5 text-[11px] font-medium text-slate-500 whitespace-nowrap">
              33 khối · 45 khoa phòng · Đường Cù Chính Lan · 12/2026
            </p>
          </div>

          <div className="hidden sm:block h-7 w-px bg-slate-200" />

          <button
            type="button"
            onClick={() => setInfoOpen(true)}
            title="Xem hồ sơ thực tế 12/2026, thời tiết Open-Meteo & liên kết miễn phí"
            className="hidden sm:flex items-center gap-1.5 rounded-xl bg-slate-100 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-200 transition-colors whitespace-nowrap"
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

        {/* TOP-RIGHT MODE SWITCHER + ACTIONS */}
        <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-2">
          <nav
            aria-label="Chế độ hiển thị"
            className="flex items-center gap-1 rounded-2xl border border-slate-200 bg-white/95 p-1 shadow-md"
          >
            <button
              type="button"
              onClick={() => setViewMode('3d')}
              className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                viewMode === '3d'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-700 hover:bg-slate-100'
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
              }}
              className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                viewMode === 'map'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" />
              Bản đồ thực tế
            </button>
            <button
              type="button"
              onClick={() => setViewMode('split')}
              className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                viewMode === 'split'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Columns2 className="h-3.5 w-3.5" />
              Song song
            </button>
          </nav>

          <button
            type="button"
            onClick={() => setRoutePanelOpen((v) => !v)}
            className={`flex items-center gap-1.5 rounded-2xl border px-3.5 py-2 text-xs font-semibold whitespace-nowrap shadow-md transition-colors ${
              routePanelOpen
                ? 'border-sky-700 bg-sky-700 text-white'
                : 'border-slate-200 bg-white/95 text-slate-800 hover:bg-slate-50'
            }`}
          >
            <Navigation className="h-3.5 w-3.5" />
            Đường vào
          </button>

          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-white/95 px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-md whitespace-nowrap transition-colors hover:bg-slate-50"
          >
            <Search className="h-3.5 w-3.5 text-slate-500" />
            Tra cứu khoa phòng
          </button>
        </div>
      </header>

      {/* ================================================================
          COLLAPSIBLE 3D BOTTOM CONTROL DOCK (SINGLE-ROW CLEAN HUD)
         ================================================================ */}
      {viewMode !== 'map' && (
        <div
          className={`fixed bottom-4 z-[850] flex flex-col items-center transition-transform duration-200 ${
            viewMode === 'split'
              ? 'left-1/4 -translate-x-1/2 max-w-[48vw]'
              : 'left-1/2 -translate-x-1/2 max-w-[97vw]'
          }`}
        >
          <button
            type="button"
            onClick={() => setDockCollapsed((v) => !v)}
            className="mb-1.5 flex items-center gap-1 rounded-full border border-slate-200 bg-white/95 px-3 py-1 text-[11px] font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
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
              className={`flex items-center justify-center gap-0.5 rounded-2xl border border-slate-200 bg-white/95 p-1 shadow-lg ${
                viewMode === '3d' ? 'flex-wrap xl:flex-nowrap' : 'flex-wrap'
              }`}
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center text-slate-400">
                <Camera className="h-3.5 w-3.5" />
              </span>

              {CAMERA_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset.id)}
                  className={`rounded-xl px-2 py-1.5 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                    activePreset === preset.id && !driveAlongRoute
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {preset.label}
                </button>
              ))}

              <div className="mx-1 h-4 w-px shrink-0 bg-slate-200" />

              <button
                type="button"
                onClick={() => setShowSatelliteGround((v) => !v)}
                className={`flex items-center gap-1 rounded-xl px-2 py-1.5 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                  showSatelliteGround
                    ? 'bg-indigo-700 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Satellite className="h-3.5 w-3.5" />
                Vệ tinh 3D
              </button>

              <button
                type="button"
                onClick={() => setShowRoofLabels((v) => !v)}
                className={`flex items-center gap-1 rounded-xl px-2 py-1.5 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                  showRoofLabels
                    ? 'bg-sky-700 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                Mã mái
              </button>

              <button
                type="button"
                onClick={() => setShowGreenery((v) => !v)}
                className={`flex items-center gap-1 rounded-xl px-2 py-1.5 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                  showGreenery
                    ? 'bg-emerald-700 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Trees className="h-3.5 w-3.5" />
                Cây
              </button>

              <button
                type="button"
                onClick={() => setShowRoofCutaway((v) => !v)}
                className={`flex items-center gap-1 rounded-xl px-2 py-1.5 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                  showRoofCutaway
                    ? 'bg-amber-600 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                Mở mái
              </button>

              <button
                type="button"
                onClick={handleCycleLighting}
                className="flex items-center gap-1 rounded-xl px-2 py-1.5 text-[11px] font-semibold text-slate-700 whitespace-nowrap hover:bg-slate-100"
              >
                {lightingMode === 'night' ? (
                  <Moon className="h-3.5 w-3.5 text-indigo-600" />
                ) : (
                  <Sun className="h-3.5 w-3.5 text-amber-500" />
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
                className="flex items-center gap-1 rounded-xl px-2 py-1.5 text-[11px] font-semibold text-slate-700 whitespace-nowrap hover:bg-slate-100"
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
          setDriveAlongRoute((v) => !v);
        }}
        canPickOnMap={viewMode === 'map' || viewMode === 'split'}
        onOpenMapForPick={() => {
          setViewMode('split');
          setPickingOrigin(true);
        }}
      />

      {/* ================================================================
          SELECTED BUILDING FLOOR INSPECTOR
         ================================================================ */}
      <BuildingInspector
        block={selectedBlock}
        onClose={() => setSelectedBlockId(null)}
        onRouteToBlock={handleRouteToBlock}
      />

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
          HOSPITAL 12/2026 PROFILE & FREE 3RD-PARTY DATA SOURCES MODAL
         ================================================================ */}
      <HospitalInfoModal
        open={infoOpen}
        onClose={() => setInfoOpen(false)}
        weather={weather}
        serviceStatus={serviceStatus}
        osmPoiCount={osmPois.length}
        onRefreshOsm={handleRefreshOsmPois}
        refreshingOsm={refreshingOsm}
      />
    </div>
  );
}
