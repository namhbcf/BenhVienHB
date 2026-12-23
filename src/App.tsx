import { videoRoutes } from './data/videoRoutes';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarCheck2,
  Camera,
  Car,
  ChevronDown,
  ChevronUp,
  CloudSun,
  Compass,
  Download,
  HeartPulse,
  Info,
  ListOrdered,
  Minus,
  MoreHorizontal,
  Moon,
  Navigation,
  Plus,
  RotateCcw,
  Search,
  Sun,
  Sunset,
  Trees,
} from 'lucide-react';
import {
  CAMERA_PRESETS,
  CAMERA_GROUPS,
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
  HospitalScene,
} from './scene/HospitalScene';
import type {
  CameraSyncInfo,
  HospitalScene3DHandle,
  LightingMode3D,
} from './scene/HospitalScene3D';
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
import { EmergencyCard } from './components/EmergencyCard';
import { PatientJourneyPanel } from './components/PatientJourneyPanel';
import { ParkingGuideModal } from './components/ParkingGuideModal';
import { WebGLEnableModal } from './components/WebGLEnableModal';
import { isWebGLAvailable } from './utils/webgl';

interface CustomOrigin {
  lat: number;
  lng: number;
  label: string;
}

function SealMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} role="img" aria-label="Biểu trưng Bệnh viện Đa khoa Hòa Bình">
      <rect width="64" height="64" rx="6" fill="#0c4a43" />
      <rect x="1.5" y="1.5" width="61" height="61" rx="4.5" fill="none" stroke="#f1ede4" strokeOpacity="0.32" />
      <path d="M26.5 12h11v11.5H49v11H37.5V48h-11V34.5H15v-11h11.5z" fill="#f8f4ea" />
      <path d="M9 52.5c6.5-4.8 11.6-4.8 17.2-1.2 5.6 3.6 11.4 3.4 17.2-.6 4.2-2.9 7.6-3.2 11.6-1.6" fill="none" stroke="#d9b56a" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export default function App() {
  const sceneRef = useRef<HospitalScene3DHandle | null>(null);

  const [activePreset, setActivePreset] = useState<string>('overview');
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);

  // Dual Theme (Light / Dark Glassmorphism HUD) + 3D Atmosphere
  const [darkMode, setDarkMode] = useState(false);
  const [showGreenery, setShowGreenery] = useState(true);
  const [lightingMode, setLightingMode] = useState<LightingMode3D>('day');
  const [cameraBearingDeg, setCameraBearingDeg] = useState(0);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false,
  );

  // Clean, streamlined panels & modals (Zero YouTube clutter)
  const [routePanelOpen, setRoutePanelOpen] = useState(false);
  const [showLabels, setShowLabels] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [infoInitialTab, setInfoInitialTab] = useState<HospitalInfoTab>('overview');
  const [digitalHealthOpen, setDigitalHealthOpen] = useState(false);
  const [digitalHealthTab, setDigitalHealthTab] = useState<DigitalHealthTab>('booking');
  const [digitalHealthBlockId, setDigitalHealthBlockId] = useState<string | null>(null);
  const [patientJourneyOpen, setPatientJourneyOpen] = useState(false);
  const [emergencyOpen, setEmergencyOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [parkingOpen, setParkingOpen] = useState(false);
  // WebGL popup: opens automatically on load when the browser cannot create a
  // WebGL context, and again if an existing context is lost mid-session.
  const [webglBlocked, setWebglBlocked] = useState(false);
  const [webglContextLost, setWebglContextLost] = useState(false);
  const [webglRetryKey, setWebglRetryKey] = useState(0);
  // Visitor may dismiss the popup; the 3D area then shows a small "open 3D" card.
  const [webglPopupDismissed, setWebglPopupDismissed] = useState(false);
  const webglPopupOpen = webglBlocked && !webglPopupDismissed;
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

  // Any modal currently blocking the 3D/map surface (used by shortcuts)
  const anyModalOpen =
    searchOpen ||
    infoOpen ||
    digitalHealthOpen ||
    patientJourneyOpen ||
    emergencyOpen ||
    mobileMenuOpen ||
    parkingOpen ||
    webglPopupOpen;

  // Apply Tailwind v4 `.dark` class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  // On entering the site: probe WebGL. If it is unavailable, open the guide popup
  // automatically so the visitor can enable it — there is no 2D fallback.
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (!isWebGLAvailable()) {
      setWebglBlocked(true);
    }
  }, []);

  // Panels initialise their open state from window.innerWidth at mount. When the
  // viewport later shrinks (phone rotation, split window) floating panels would
  // otherwise cover the whole screen, so collapse them on the way into mobile.
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mobileQuery = window.matchMedia('(max-width: 767px)');
    const onChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        setDockCollapsed(true);
        setRoutePanelOpen(false);
      }
    };
    mobileQuery.addEventListener('change', onChange);
    return () => mobileQuery.removeEventListener('change', onChange);
  }, []);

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
        // Never open the search dialog on top of another blocking dialog.
        if (anyModalOpen) return;
        e.preventDefault();
        setSearchOpen(true);
        return;
      }
      if (
        !isInput &&
        e.key === '/' &&
        !anyModalOpen
      ) {
        e.preventDefault();
        setSearchOpen(true);
        return;
      }
      if (
        e.key === 'Escape' &&
        tourActive &&
        !anyModalOpen
      ) {
        setTourActive(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [anyModalOpen, tourActive]);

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
    sceneRef.current?.flyToPreset('overview');
    setActivePreset('overview');
  };

  const currentRoute = videoRoutes.find(route => route.views.some(view => view.id === activePreset));
  const currentStop = currentRoute?.views.findIndex(view => view.id === activePreset) ?? -1;
  const handleSelectPreset = (presetId: string) => {
    setDriveAlongRoute(false);
    setTourActive(false);
    setRoutePanelOpen(false);
    setSelectedBlockId(null);
    setActivePreset(presetId);
    sceneRef.current?.flyToPreset(presetId);
  };

  const applyTourStop = (index: number) => {
    const stop = GUIDED_3D_TOUR_STOPS[index] ?? GUIDED_3D_TOUR_STOPS[0];
    setTourStep(index);
    setDriveAlongRoute(false);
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

  const handlePickOriginLatLng = (lat: number, lng: number) => {
    // The 2D map is gone; picking a point on the map is no longer possible.
    // Keep the latitude/longitude entry usable through the address search only.
    setCustomOrigin({ lat, lng, label: `Vị trí đã chọn (${lat.toFixed(5)}, ${lng.toFixed(5)})` });
    setOriginId('custom');
    setPickingOrigin(false);
    setDriveAlongRoute(false);

    reverseGeocodeRealAddress(lat, lng).then((resolved) => {
      if (resolved) {
        setCustomOrigin((prev) =>
          prev && prev.lat === lat && prev.lng === lng ? { ...prev, label: resolved } : prev,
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

  const handleCameraChange = useCallback(
    (info: CameraSyncInfo) => {
      setCameraBearingDeg(Math.round(info.bearingDeg));
    },
    [],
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
      className="hb-text-ink relative h-screen w-screen select-none overflow-hidden"
      data-view-mode="3d"
      data-active-gate={activeRoute.gateId}
      data-destination-block={activeRoute.destinationBlockId}
      data-travel-mode={travelMode}
      data-lighting-mode={lightingMode}
      data-theme-mode={darkMode ? 'dark' : 'light'}
    >
      {/* ================================================================
          MAIN VIEWPORT — 100% OPEN-ROOF 3D DIGITAL TWIN
         ================================================================ */}
      <main className="relative z-0 isolate h-full w-full">
        <HospitalScene
          ref={sceneRef}
          selectedBlockId={selectedBlockId}
          onSelectBlock={handleSelectBlock}
          activeRoute={routePanelOpen || driveAlongRoute ? activeRoute : null}
          onSelectView={handleSelectPreset}
          showLabels={showLabels && !tourActive && !pickingOrigin && !driveAlongRoute}
          showGreenery={showGreenery}
          lightingMode={lightingMode}
          driveAlongRoute={driveAlongRoute}
          onDriveFinished={() => setDriveAlongRoute(false)}
          onCameraChange={handleCameraChange}
          pickingOrigin={pickingOrigin}
          onPickLatLng={handlePickOriginLatLng}
          webglRetryKey={webglRetryKey}
          onWebglStatusChange={(blocked) => {
            setWebglBlocked(blocked);
            if (!blocked) {
              setWebglContextLost(false);
              setWebglPopupDismissed(false);
            }
          }}
          onWebglContextLost={() => {
            setWebglContextLost(true);
            setWebglPopupDismissed(false);
            setWebglBlocked(true);
          }}
          onWebglContextRestored={() => {
            setWebglContextLost(false);
            setWebglPopupDismissed(false);
            setWebglBlocked(false);
          }}
        />
        {webglBlocked && webglPopupDismissed && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-[var(--hb-bg)] p-4">
            <div className="hb-sheet w-full max-w-sm p-6 text-center">
              <p className="hb-eyebrow">Mô hình kiến trúc 3D</p>
              <p className="hb-title mt-2 text-[22px] leading-snug">Cần bật WebGL để xem bản 3D</p>
              <p className="hb-soft mt-2 text-[13px] leading-relaxed">
                Trình duyệt này chưa bật WebGL. Bấm nút dưới đây để mở bản 3D đã bật sẵn — không cần
                cài đặt gì thêm.
              </p>
              <button
                type="button"
                onClick={() => setWebglPopupDismissed(false)}
                className="hb-btn hb-btn-primary mt-5 w-full py-3 text-[13px]"
              >
                Mở bản 3D ngay
              </button>
            </div>
          </div>
        )}
      </main>

      {/* ================================================================
          MASTHEAD — letterhead of the field guide (solid paper, hairline)
         ================================================================ */}
      <header className="hb-surface fixed inset-x-0 top-0 z-[900] border-b border-[var(--hb-line-strong)]">
        <div className="flex h-[60px] items-stretch justify-between gap-2 pl-3 pr-2 sm:pl-5 sm:pr-3">
          {/* Brand */}
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => handleOpenInfoModal('overview')}
              className="group flex min-w-0 items-center gap-2.5 text-left sm:gap-3"
              title="Xem hồ sơ 12/2026, mạng lưới đối tác tuyến Trung ương & lịch sử bệnh viện"
            >
              <SealMark className="h-8 w-8 shrink-0 sm:h-9 sm:w-9" />
              <span className="min-w-0">
                <span className="hb-eyebrow hidden xl:block">Hạng I · Tuyến tỉnh · Từ 1948</span>
                <h1 className="hb-title truncate text-[14.5px] leading-tight sm:text-[16px] lg:text-[17px]">
                  <span className="lg:hidden">BVĐK Hòa Bình</span>
                  <span className="hidden lg:inline">{HOSPITAL_PROFILE_2026.officialName}</span>
                </h1>
                <span className="hb-muted hidden truncate text-[10.5px] font-medium md:block">
                  Sổ tay chỉ dẫn 3D · 33 khối nhà · 45 khoa phòng
                </span>
              </span>
            </button>

            <span className="hidden h-8 w-px bg-[var(--hb-line)] xl:block" aria-hidden="true" />

            <button
              type="button"
              onClick={() => handleOpenInfoModal('overview')}
              title="Thời tiết & AQI Open-Meteo trực tiếp"
              className="hb-muted hidden shrink-0 items-center gap-1.5 whitespace-nowrap text-[11px] font-medium tabular-nums transition-colors hover:text-[var(--hb-ink)] xl:flex"
            >
              {weather ? (
                <>
                  <CloudSun className="hb-brand-text h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                  <span>{weather.temperatureC}°C</span>
                  {weather.usAqi != null && (
                    <>
                      <span className="opacity-40" aria-hidden="true">/</span>
                      <span>AQI {weather.usAqi}</span>
                    </>
                  )}
                </>
              ) : (
                <>
                  <Info className="hb-brand-text h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                  <span>Hồ sơ 2026</span>
                </>
              )}
            </button>
          </div>

          {/* Actions */}
          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              onClick={() => setEmergencyOpen(true)}
              aria-label="Hướng dẫn cấp cứu 24/7 và số điện thoại 115"
              title="Cấp cứu 24/7 · Nhà B4 · Gọi 115"
              className="hb-btn hb-btn-accent h-9 px-2.5 sm:px-3.5"
            >
              <HeartPulse className="h-4 w-4" strokeWidth={1.9} aria-hidden="true" />
              <span className="hidden sm:inline">Cấp cứu</span>
              <span className="font-mono text-[11px] sm:hidden">115</span>
            </button>

            <nav aria-label="Chức năng chính" className="hidden h-full items-stretch md:flex">
              <button
                type="button"
                onClick={() => {
                  setPatientJourneyOpen(true);
                  setTourActive(false);
                }}
                aria-label="Hướng dẫn quy trình khám bệnh theo từng bước"
                title="Quy trình khám bệnh: từ cổng vào tới nhận thuốc"
                className={`hb-navlink hidden lg:inline-flex ${patientJourneyOpen ? 'is-active' : ''}`}
              >
                <ListOrdered className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
                Quy trình khám
              </button>
              <button
                type="button"
                aria-label="Chuẩn bị đi khám"
                onClick={() => handleOpenDigitalHealth('booking')}
                className="hb-navlink"
              >
                <CalendarCheck2 className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
                Chuẩn bị đi khám
              </button>
              <button
                type="button"
                aria-label="Đường vào bệnh viện"
                aria-pressed={routePanelOpen}
                onClick={() => setRoutePanelOpen((v) => !v)}
                className={`hb-navlink ${routePanelOpen ? 'is-active' : ''}`}
              >
                <Navigation className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
                Đường vào
              </button>
              <button
                type="button"
                aria-label="Gửi xe và lối vào khuôn viên"
                onClick={() => {
                  setRoutePanelOpen(false);
                  setParkingOpen(true);
                }}
                className="hb-navlink hidden sm:inline-flex"
              >
                <Car className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
                Gửi xe
              </button>
              <button
                type="button"
                aria-label="Hồ sơ bệnh viện"
                onClick={() => handleOpenInfoModal('overview')}
                className="hb-navlink"
              >
                <Info className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
                Hồ sơ
              </button>
            </nav>

            <span className="mx-0.5 hidden h-6 w-px bg-[var(--hb-line)] md:block" aria-hidden="true" />

            {/* Mobile-only shortcuts */}
            <button
              type="button"
              aria-label="Chuẩn bị đi khám"
              onClick={() => handleOpenDigitalHealth('booking')}
              className="hb-iconbtn md:hidden"
            >
              <CalendarCheck2 className="h-[17px] w-[17px]" strokeWidth={1.6} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Mở menu chức năng khác"
              aria-expanded={mobileMenuOpen}
              aria-haspopup="menu"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className={`hb-iconbtn md:hidden ${mobileMenuOpen ? 'is-active' : ''}`}
            >
              <MoreHorizontal className="h-[18px] w-[18px]" strokeWidth={1.7} aria-hidden="true" />
            </button>

            <button
              type="button"
              aria-label="Tra cứu khoa phòng"
              title="Tra cứu khoa phòng (phím /)"
              onClick={() => setSearchOpen(true)}
              className="hb-iconbtn"
            >
              <Search className="h-[17px] w-[17px]" strokeWidth={1.7} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label={darkMode ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang giao diện Tối'}
              title={darkMode ? 'Chế độ Sáng' : 'Chế độ Tối'}
              onClick={() => setDarkMode((d) => !d)}
              className="hb-iconbtn hidden sm:inline-flex"
            >
              {darkMode ? (
                <Sun className="h-[17px] w-[17px]" strokeWidth={1.7} aria-hidden="true" />
              ) : (
                <Moon className="h-[17px] w-[17px]" strokeWidth={1.7} aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile overflow menu */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-[895] md:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            role="menu"
            aria-label="Mục lục chức năng"
            className="hb-sheet absolute right-3 top-[68px] w-[262px] p-1.5"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="hb-eyebrow px-2.5 pb-1 pt-2">Mục lục</p>
            {(
              [
                {
                  label: 'Quy trình khám bệnh',
                  Icon: ListOrdered,
                  run: () => {
                    setPatientJourneyOpen(true);
                    setTourActive(false);
                  },
                },
                {
                  label: 'Chuẩn bị đi khám',
                  Icon: CalendarCheck2,
                  run: () => handleOpenDigitalHealth('booking'),
                },
                {
                  label: 'Đường vào bệnh viện',
                  Icon: Navigation,
                  run: () => setRoutePanelOpen(true),
                },
                {
                  label: 'Gửi xe & lối vào',
                  Icon: Car,
                  run: () => setParkingOpen(true),
                },
                {
                  label: 'Hồ sơ bệnh viện 2026',
                  Icon: Info,
                  run: () => handleOpenInfoModal('overview'),
                },
              ] as const
            ).map(({ label, Icon, run }) => (
              <button
                key={label}
                type="button"
                role="menuitem"
                onClick={() => {
                  setMobileMenuOpen(false);
                  run();
                }}
                className="flex w-full items-center gap-2.5 rounded-[3px] px-2.5 py-2.5 text-left text-[13px] font-semibold text-[var(--hb-ink)] transition-colors hover:bg-[var(--hb-surface-2)]"
              >
                <Icon className="hb-brand-text h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                {label}
              </button>
            ))}
            <div className="my-1.5 h-px bg-[var(--hb-line)]" aria-hidden="true" />
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMobileMenuOpen(false);
                setDarkMode((d) => !d);
              }}
              className="flex w-full items-center gap-2.5 rounded-[3px] px-2.5 py-2.5 text-left text-[13px] font-semibold text-[var(--hb-ink)] transition-colors hover:bg-[var(--hb-surface-2)]"
            >
              {darkMode ? (
                <Sun className="hb-brand-text h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
              ) : (
                <Moon className="hb-brand-text h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
              )}
              {darkMode ? 'Giao diện Sáng' : 'Giao diện Tối'}
            </button>
          </div>
        </div>
      )}

      {/* ================================================================
          LEFT RAIL — drafting tools
         ================================================================ */}
      <aside
        aria-label="Công cụ điều hướng 3D trực quan"
        className="hb-sheet fixed left-3 top-[76px] z-[830] hidden flex-col items-center gap-0.5 p-1 sm:flex"
      >
        <button
          type="button"
          onClick={() => sceneRef.current?.resetNorth()}
          title="La bàn 3D — Nhấn để quay thẳng hướng Bắc"
          aria-label="La bàn 3D quay về hướng Bắc"
          className="hb-iconbtn h-9 w-9"
        >
          <span
            className="relative flex h-6 w-6 items-center justify-center transition-transform duration-150"
            style={{ transform: `rotate(${-cameraBearingDeg}deg)` }}
            aria-hidden="true"
          >
            <svg viewBox="0 0 24 24" className="h-6 w-6">
              <circle cx="12" cy="12" r="9.2" fill="none" stroke="var(--hb-line-strong)" strokeWidth="1" />
              <path d="M12 4.4l2.4 7.6h-4.8z" fill="var(--hb-accent)" />
              <path d="M12 19.6l-2.4-7.6h4.8z" fill="var(--hb-line-strong)" />
              <circle cx="12" cy="12" r="1.2" fill="var(--hb-ink)" />
            </svg>
          </span>
        </button>

        <span className="h-px w-5 bg-[var(--hb-line)]" aria-hidden="true" />

        <button
          type="button"
          onClick={() => sceneRef.current?.zoomIn()}
          title="Phóng to 3D"
          aria-label="Phóng to mô hình 3D"
          className="hb-iconbtn h-9 w-9"
        >
          <Plus className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => sceneRef.current?.zoomOut()}
          title="Thu nhỏ 3D"
          aria-label="Thu nhỏ mô hình 3D"
          className="hb-iconbtn h-9 w-9"
        >
          <Minus className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => handleSelectPreset('overview')}
          title="Đặt lại góc nhìn Toàn cảnh"
          aria-label="Đặt lại góc nhìn Toàn cảnh"
          className="hb-iconbtn h-9 w-9"
        >
          <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
        </button>

        <span className="h-px w-5 bg-[var(--hb-line)]" aria-hidden="true" />

        <button
          type="button"
          onClick={handleToggleTour}
          title="Tham quan khuôn viên 3D theo từng điểm dừng"
          aria-label="Tham quan khuôn viên 3D"
          aria-pressed={tourActive}
          className={`hb-iconbtn h-9 w-9 ${tourActive ? 'is-active' : ''}`}
        >
          <Compass className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
        </button>
      </aside>

      {/* ================================================================
          BOTTOM DOCK — plate of camera views & atmosphere controls
         ================================================================ */}
      <div className="fixed bottom-4 left-1/2 z-[850] flex w-[calc(100vw-20px)] lg:w-max max-w-[calc(100vw-20px)] -translate-x-1/2 flex-col items-center">
        <button
          type="button"
          onClick={() => setDockCollapsed((v) => !v)}
          className="hb-surface mb-1.5 inline-flex items-center gap-1 rounded-[3px] border border-[var(--hb-line-strong)] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--hb-muted)] transition-colors hover:text-[var(--hb-ink)]"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="h-3 w-3" strokeWidth={1.8} aria-hidden="true" />
              Hiện điều khiển
            </>
          ) : (
            <>
              <ChevronDown className="h-3 w-3" strokeWidth={1.8} aria-hidden="true" />
              Ẩn điều khiển
            </>
          )}
        </button>

        {!dockCollapsed && (
          <div className="hb-sheet flex w-full max-w-full flex-wrap items-stretch gap-1 overflow-hidden p-1 lg:flex-nowrap lg:gap-0">
            <span
              className="hb-muted hidden shrink-0 items-center px-2.5 sm:flex"
              aria-hidden="true"
            >
              <Camera className="h-3.5 w-3.5" strokeWidth={1.6} />
            </span>

            <select
              aria-label="Góc nhìn bệnh viện"
              value={activePreset}
              onChange={e => handleSelectPreset(e.target.value)}
              className="h-9 min-w-0 flex-1 rounded bg-[var(--hb-ink)] px-2 text-xs font-semibold text-[var(--hb-bg)] lg:flex-none lg:max-w-52"
            >
              {CAMERA_GROUPS.map(group => (
                <optgroup key={group.label} label={group.label}>
                  {group.views.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
                </optgroup>
              ))}
            </select>
            {currentRoute && [-1,1].map(step => {
              const next = currentRoute.views[currentStop + step];
              return <button key={step} disabled={!next} title={next?.label}
                aria-label={step < 0 ? 'Mốc trước' : 'Mốc tiếp theo'}
                className="h-9 w-9 shrink-0 rounded border disabled:opacity-30"
                onClick={() => handleSelectPreset(next.id)}>{step < 0 ? '←' : '→'}</button>;
            })}
            <div className="hb-scroll hidden min-w-0 flex-1 overflow-x-auto xl:flex">
            {CAMERA_PRESETS.filter(p => ['overview','plan','gate1','gate2'].includes(p.id)).map((preset) => {
              const active = activePreset === preset.id && !driveAlongRoute && !tourActive;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleSelectPreset(preset.id)}
                  className={`hb-chip hb-chip-plain h-8 shrink-0 px-2.5 text-[11px] ${active ? 'is-active' : ''}`}
                >
                  {preset.label}
                </button>
              );
            })}
            </div>
            <div className="flex basis-full flex-wrap items-center justify-center gap-0.5 lg:basis-auto lg:shrink-0 lg:flex-nowrap lg:pl-1">
            <span className="mx-1 my-1.5 hidden h-5 w-px shrink-0 bg-[var(--hb-line)] sm:block" aria-hidden="true" />
            <button type="button" aria-pressed={showLabels}
              onClick={() => setShowLabels(value => !value)}
              className={`hb-chip hb-chip-plain h-8 shrink-0 px-2.5 text-[11px] ${showLabels ? 'is-active' : ''}`}>
              Mã tòa
            </button>

            <button
              type="button"
              aria-pressed={showGreenery}
              onClick={() => setShowGreenery((v) => !v)}
              className={`hb-chip hb-chip-plain h-8 shrink-0 px-2.5 text-[11px] ${showGreenery ? 'is-active' : ''}`}
            >
              <Trees className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
              Cây xanh
            </button>

            <button
              type="button"
              onClick={handleCycleLighting}
              title="Chuyển ánh sáng: Ban ngày → Hoàng hôn → Ban đêm"
              className="hb-chip hb-chip-plain h-8 shrink-0 px-2.5 text-[11px]"
            >
              {lightingMode === 'night' ? (
                <Moon className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
              ) : lightingMode === 'golden' ? (
                <Sunset className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
              ) : (
                <Sun className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
              )}
              {lightingMode === 'day' ? 'Ban ngày' : lightingMode === 'golden' ? 'Hoàng hôn' : 'Ban đêm'}
            </button>

            <button
              type="button"
              onClick={handleCaptureImage}
              className="hb-chip hb-chip-plain h-8 shrink-0 px-2.5 text-[11px]"
            >
              <Download className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
              Lưu ảnh
            </button>
            </div>
          </div>
        )}
      </div>

      {/* Drawing-sheet caption (editorial plate) */}
      {!selectedBlock && !tourActive && (
        <div className="hb-surface pointer-events-none fixed bottom-[84px] left-4 z-[820] hidden max-w-[276px] border border-[var(--hb-line-strong)] px-3.5 py-2.5 lg:block">
          <p className="hb-eyebrow">{CAMERA_PRESETS.find(p => p.id === activePreset)?.label} · BVĐK Hòa Bình</p>
          <p className="hb-serif mt-1 text-[13.5px] italic leading-snug text-[var(--hb-ink)]">
            Bấm mã tòa để xem khoa và tầng
          </p>
          <p className="hb-muted mt-1.5 font-mono text-[9.5px] tracking-[0.08em]">
            MÔ PHỎNG · HƯỚNG NHÌN {String(cameraBearingDeg).padStart(3, '0')}°
          </p>
        </div>
      )}

      {/* ================================================================
          PANELS & MODALS (styled by their own components)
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
          setTourActive(false);
          setDriveAlongRoute((v) => !v);
        }}
      />

      <GuidedTourBar
        active={tourActive}
        stepIndex={tourStep}
        onStepChange={applyTourStop}
        onClose={() => setTourActive(false)}
      />

      {!tourActive && (
        <BuildingInspector
          block={selectedBlock}
          onClose={() => setSelectedBlockId(null)}
          onRouteToBlock={handleRouteToBlock}
          onOpenBooking={(blockId) => handleOpenDigitalHealth('booking', blockId)}
        />
      )}

      <DepartmentSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onSelectBlock={handleSelectBlock}
        onRouteToBlock={handleRouteToBlock}
      />

      <DigitalHealthModal
        open={digitalHealthOpen}
        initialTab={digitalHealthTab}
        initialBlockId={digitalHealthBlockId}
        onClose={() => setDigitalHealthOpen(false)}
        onRouteToBlock={handleRouteToBlock}
      />

      <PatientJourneyPanel
        open={patientJourneyOpen}
        onClose={() => setPatientJourneyOpen(false)}
        travelMode={travelMode}
        gateId={gateSelection}
        onSelectTravelMode={(mode) => setTravelMode(mode)}
        onSelectGate={(gate) => setGateSelection(gate)}
        onRouteToBlock={handleRouteToBlock}
        onOpenBooking={() => {
          setPatientJourneyOpen(false);
          handleOpenDigitalHealth('booking', 'A2');
        }}
      />

      <EmergencyCard
        open={emergencyOpen}
        onClose={() => setEmergencyOpen(false)}
        onRouteToBlock={handleRouteToBlock}
      />

      <ParkingGuideModal
        open={parkingOpen}
        onClose={() => setParkingOpen(false)}
        onRouteToBlock={handleRouteToBlock}
      />

      <WebGLEnableModal
        open={webglPopupOpen}
        contextLost={webglContextLost}
        onClose={() => setWebglPopupDismissed(true)}
        onRetry={() => {
          setWebglContextLost(false);
          setWebglRetryKey((k) => k + 1);
        }}
      />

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
