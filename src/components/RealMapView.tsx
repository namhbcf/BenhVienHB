import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Crosshair,
  ExternalLink,
  Layers,
  Map as MapIcon,
  Minus,
  Mountain,
  Plus,
  Satellite,
} from 'lucide-react';
import {
  HOSPITAL_BLOCKS,
  HOSPITAL_GATES,
  NEARBY_PLACES,
  SKYBRIDGES,
  type GateId,
} from '../data/hospitalData';
import type { RealOsmPoi } from '../data/realOsmContext';
import type { CombinedEntranceRoute } from '../utils/campusRouting';
import {
  blockToLatLngPolygon,
  CAMPUS_GEO_ORIGIN,
  getCampusBoundaryLatLng,
  localToLatLng,
} from '../utils/geoProjection';

type BaseLayerMode = 'satellite' | 'street' | 'topo';

interface RealMapViewProps {
  selectedBlockId: string | null;
  onSelectBlock: (blockId: string) => void;
  activeRoute: CombinedEntranceRoute | null;
  activeGate: GateId;
  onSelectGate: (gateId: GateId) => void;
  pickingOrigin: boolean;
  onPickOriginLatLng: (lat: number, lng: number) => void;
  osmPois?: RealOsmPoi[];
  compact?: boolean;
  syncedCenter?: { lat: number; lng: number } | null;
  onMapCenterChange?: (lat: number, lng: number) => void;
}

export function RealMapView({
  selectedBlockId,
  onSelectBlock,
  activeRoute,
  activeGate,
  onSelectGate,
  pickingOrigin,
  onPickOriginLatLng,
  osmPois = [],
  compact = false,
  syncedCenter = null,
  onMapCenterChange,
}: RealMapViewProps) {
  const mapElRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const baseLayersRef = useRef<Record<BaseLayerMode, L.Layer> | null>(null);
  const blocksLayerRef = useRef<L.LayerGroup | null>(null);
  const gatesLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const osmPoisLayerRef = useRef<L.LayerGroup | null>(null);
  const isProgrammaticMoveRef = useRef(false);

  const [baseMode, setBaseMode] = useState<BaseLayerMode>('satellite');
  const [show33Blocks, setShow33Blocks] = useState(true);
  const [showOsmPois, setShowOsmPois] = useState(true);

  const onSelectBlockRef = useRef(onSelectBlock);
  onSelectBlockRef.current = onSelectBlock;
  const onSelectGateRef = useRef(onSelectGate);
  onSelectGateRef.current = onSelectGate;
  const pickingOriginRef = useRef(pickingOrigin);
  pickingOriginRef.current = pickingOrigin;
  const onPickOriginRef = useRef(onPickOriginLatLng);
  onPickOriginRef.current = onPickOriginLatLng;
  const onMapCenterChangeRef = useRef(onMapCenterChange);
  onMapCenterChangeRef.current = onMapCenterChange;

  // Mount Leaflet map once
  useEffect(() => {
    const el = mapElRef.current;
    if (!el) return;

    const map = L.map(el, {
      center: [CAMPUS_GEO_ORIGIN.lat, CAMPUS_GEO_ORIGIN.lng],
      zoom: compact ? 16 : 17,
      zoomControl: false,
      preferCanvas: true,
    });
    mapRef.current = map;

    const satelliteLayer = L.layerGroup([
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        {
          maxZoom: 19,
          attribution: 'Tiles © Esri — Esri, Maxar, Earthstar Geographics',
        },
      ),
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}',
        { maxZoom: 19, opacity: 0.85 },
      ),
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
        { maxZoom: 19, opacity: 0.9 },
      ),
    ]);

    const streetLayer = L.tileLayer(
      'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
      {
        maxZoom: 19,
        attribution: '© OpenStreetMap contributors',
      },
    );

    const topoLayer = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
      {
        maxZoom: 19,
        attribution: 'Tiles © Esri World Topo',
      },
    );

    baseLayersRef.current = {
      satellite: satelliteLayer,
      street: streetLayer,
      topo: topoLayer,
    };
    satelliteLayer.addTo(map);

    // Campus parcel outline
    L.polygon(getCampusBoundaryLatLng(), {
      color: '#0284c7',
      weight: 2.2,
      dashArray: '6 5',
      fillColor: '#0284c7',
      fillOpacity: 0.08,
      interactive: false,
    }).addTo(map);

    // Nearby Hòa Bình landmarks (subtle colored dots with tooltip)
    for (const poi of NEARBY_PLACES) {
      const color =
        poi.category === 'medical'
          ? '#dc2626'
          : poi.category === 'market'
            ? '#ea580c'
            : '#059669';
      L.circleMarker([poi.lat, poi.lng], {
        radius: 6,
        color: '#ffffff',
        weight: 2,
        fillColor: color,
        fillOpacity: 0.95,
      })
        .bindTooltip(
          `<strong>${poi.name}</strong><br/><span style="color:#475569">${poi.subtitle}</span>`,
          { className: 'hb-map-tooltip', direction: 'top' },
        )
        .addTo(map);
    }

    blocksLayerRef.current = L.layerGroup().addTo(map);
    gatesLayerRef.current = L.layerGroup().addTo(map);
    routeLayerRef.current = L.layerGroup().addTo(map);
    osmPoisLayerRef.current = L.layerGroup().addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      if (pickingOriginRef.current) {
        onPickOriginRef.current(e.latlng.lat, e.latlng.lng);
      }
    });

    map.on('dragend', () => {
      if (isProgrammaticMoveRef.current) return;
      const c = map.getCenter();
      onMapCenterChangeRef.current?.(c.lat, c.lng);
    });

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
    });
    resizeObserver.observe(el);

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync map viewport smoothly when 3D camera pans in Split View
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !syncedCenter) return;
    const cur = map.getCenter();
    const dLat = Math.abs(cur.lat - syncedCenter.lat);
    const dLng = Math.abs(cur.lng - syncedCenter.lng);
    if (dLat < 0.00018 && dLng < 0.00018) return;
    isProgrammaticMoveRef.current = true;
    map.panTo([syncedCenter.lat, syncedCenter.lng], { animate: true, duration: 0.35 });
    window.setTimeout(() => {
      isProgrammaticMoveRef.current = false;
    }, 400);
  }, [syncedCenter]);

  // Switch basemap cleanly
  useEffect(() => {
    const map = mapRef.current;
    const layers = baseLayersRef.current;
    if (!map || !layers) return;
    for (const [key, layer] of Object.entries(layers) as [BaseLayerMode, L.Layer][]) {
      if (key === baseMode) {
        if (!map.hasLayer(layer)) layer.addTo(map);
      } else if (map.hasLayer(layer)) {
        map.removeLayer(layer);
      }
    }
  }, [baseMode]);

  // Draw live OSM nearby POIs (Overpass API + baked OSM dataset)
  useEffect(() => {
    const group = osmPoisLayerRef.current;
    if (!group) return;
    group.clearLayers();
    if (!showOsmPois) return;

    for (const poi of osmPois) {
      const color =
        poi.category === 'pharmacy'
          ? '#16a34a'
          : poi.category === 'medical'
            ? '#dc2626'
            : poi.category === 'education'
              ? '#0284c7'
              : poi.category === 'fuel'
                ? '#d97706'
                : '#7c3aed';
      L.circleMarker([poi.lat, poi.lng], {
        radius: 5.5,
        color: '#ffffff',
        weight: 2,
        fillColor: color,
        fillOpacity: 0.92,
      })
        .bindTooltip(
          `<strong>${poi.name}</strong><br/><span style="color:#475569">${poi.subtitle}</span>`,
          { className: 'hb-map-tooltip', direction: 'top' },
        )
        .addTo(group);
    }
  }, [osmPois, showOsmPois]);

  // Draw 33 architectural blocks & 7 skybridges on the map
  useEffect(() => {
    const group = blocksLayerRef.current;
    if (!group) return;
    group.clearLayers();
    if (!show33Blocks) return;

    // Skybridges first
    for (const br of SKYBRIDGES) {
      const p1 = localToLatLng(br.from.x, br.from.z);
      const p2 = localToLatLng(br.to.x, br.to.z);
      L.polyline(
        [
          [p1.lat, p1.lng],
          [p2.lat, p2.lng],
        ],
        {
          color: '#e0f2fe',
          weight: 4,
          opacity: 0.9,
          interactive: false,
        },
      ).addTo(group);
    }

    for (const block of HOSPITAL_BLOCKS) {
      const isSelected = block.id === selectedBlockId;
      const fill = isSelected
        ? '#dc2626'
        : block.category === 'clinical'
          ? '#c2410c'
          : block.category === 'admin'
            ? '#0369a1'
            : block.category === 'service'
              ? '#475569'
              : '#6366f1';

      const poly = L.polygon(blockToLatLngPolygon(block), {
        color: isSelected ? '#fef2f2' : '#ffffff',
        weight: isSelected ? 2.5 : 1.2,
        fillColor: fill,
        fillOpacity: isSelected ? 0.88 : 0.72,
      })
        .bindTooltip(
          `<strong>${block.code} · ${block.name}</strong><br/><span style="color:#475569">${block.floors} tầng · ${block.shortTitle}</span>`,
          { className: 'hb-map-tooltip', sticky: true },
        )
        .on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          onSelectBlockRef.current(block.id);
        });
      poly.addTo(group);

      const center = localToLatLng(block.x, block.z);
      L.marker([center.lat, center.lng], {
        interactive: false,
        icon: L.divIcon({
          className: '',
          html: `<div class="hb-block-label ${isSelected ? 'hb-block-label-selected' : ''}">${block.code}</div>`,
          iconSize: [0, 0],
          iconAnchor: [14, 8],
        }),
      }).addTo(group);
    }
  }, [selectedBlockId, show33Blocks]);

  // Draw Gate 1, Gate 2, and Rear Gate pins on Đường Cù Chính Lan
  useEffect(() => {
    const group = gatesLayerRef.current;
    if (!group) return;
    group.clearLayers();

    for (const gate of Object.values(HOSPITAL_GATES)) {
      const pos = localToLatLng(gate.x, gate.z);
      const isActive = gate.id === activeGate;
      const pinClass = isActive
        ? 'hb-gate-pin hb-gate-pin-active'
        : gate.id === 'gate1'
          ? 'hb-gate-pin hb-gate-pin-main'
          : 'hb-gate-pin';

      L.marker([pos.lat, pos.lng], {
        icon: L.divIcon({
          className: '',
          html: `<button type="button" class="${pinClass}">${gate.code}</button>`,
          iconSize: [0, 0],
          iconAnchor: [34, 12],
        }),
      })
        .bindTooltip(
          `<strong>${gate.name}</strong><br/><span style="color:#475569">${gate.subtitle}</span>`,
          { className: 'hb-map-tooltip', direction: 'top' },
        )
        .on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          onSelectGateRef.current(gate.id);
        })
        .addTo(group);
    }
  }, [activeGate]);

  // Draw continuous Entrance Route (External Street -> Gate Turn-in -> Internal Hospital Road)
  useEffect(() => {
    const group = routeLayerRef.current;
    const map = mapRef.current;
    if (!group || !map) return;
    group.clearLayers();

    if (!activeRoute) return;

    // External street polyline in authentic Google Maps blue with dark cobalt casing
    if (activeRoute.externalLatLngs.length >= 2) {
      L.polyline(activeRoute.externalLatLngs, {
        color: '#1756b8',
        weight: 8,
        opacity: 0.92,
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(group);
      L.polyline(activeRoute.externalLatLngs, {
        color: '#4285f4',
        weight: 5,
        opacity: 1,
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(group);
    }

    // Gate turn-in + internal hospital road polyline in crisp Google Maps navigation blue
    if (activeRoute.internalLatLngs.length >= 2) {
      L.polyline(activeRoute.internalLatLngs, {
        color: '#ffffff',
        weight: 7.5,
        opacity: 0.95,
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(group);
      L.polyline(activeRoute.internalLatLngs, {
        color: '#1a73e8',
        weight: 4.5,
        opacity: 1,
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(group);
    }

    // Origin white-bordered Google blue dot
    L.circleMarker([activeRoute.originLatLng.lat, activeRoute.originLatLng.lng], {
      radius: 7,
      color: '#ffffff',
      weight: 3,
      fillColor: '#1a73e8',
      fillOpacity: 1,
    })
      .bindTooltip(`Xuất phát: <strong>${activeRoute.originName}</strong>`, {
        className: 'hb-map-tooltip',
      })
      .addTo(group);

    // Destination Google red marker inside campus
    const lastInternal =
      activeRoute.internalLatLngs[activeRoute.internalLatLngs.length - 1];
    if (lastInternal) {
      L.circleMarker(lastInternal, {
        radius: 8,
        color: '#ffffff',
        weight: 3,
        fillColor: '#ea4335',
        fillOpacity: 1,
      })
        .bindTooltip(`Đích đến: <strong>${activeRoute.destinationBlockName}</strong>`, {
          className: 'hb-map-tooltip',
        })
        .addTo(group);
    }

    // Fit bounds nicely to show both approach & campus entrance
    const allPoints = [
      ...activeRoute.externalLatLngs,
      ...activeRoute.internalLatLngs,
    ];
    if (allPoints.length >= 2) {
      const bounds = L.latLngBounds(allPoints);
      map.fitBounds(bounds, { padding: [56, 56], maxZoom: 17 });
    }
  }, [activeRoute]);

  const handleRecenter = () => {
    mapRef.current?.setView([CAMPUS_GEO_ORIGIN.lat, CAMPUS_GEO_ORIGIN.lng], 17, {
      animate: true,
    });
  };

  return (
    <div
      className="relative w-full h-full overflow-hidden bg-slate-200"
      data-testid="real-map-viewport"
    >
      <div
        ref={mapElRef}
        className={`w-full h-full ${pickingOrigin ? 'cursor-crosshair' : ''}`}
      />

      {pickingOrigin && (
        <div className="pointer-events-none absolute top-20 left-1/2 -translate-x-1/2 z-[500] rounded-xl bg-sky-700 px-4 py-2 text-xs font-semibold text-white shadow-lg">
          Nhấn vào bất kỳ vị trí đường phố nào trên bản đồ để bắn tuyến đường vào bệnh viện
        </div>
      )}

      {/* Bottom map toolbar (Glassmorphism Light/Dark) */}
      <div className="hb-scroll absolute bottom-4 left-1/2 -translate-x-1/2 z-[500] flex items-center gap-1 overflow-x-auto rounded-2xl border border-white/60 dark:border-slate-700/80 bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl p-1.5 shadow-xl max-w-[96%]">
        <button
          type="button"
          onClick={() => setBaseMode('satellite')}
          className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
            baseMode === 'satellite'
              ? 'bg-slate-900 dark:bg-sky-600 text-white'
              : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Satellite className="w-3.5 h-3.5" />
          Vệ tinh
        </button>
        <button
          type="button"
          onClick={() => setBaseMode('street')}
          className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
            baseMode === 'street'
              ? 'bg-slate-900 dark:bg-sky-600 text-white'
              : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <MapIcon className="w-3.5 h-3.5" />
          Đường phố
        </button>
        <button
          type="button"
          onClick={() => setBaseMode('topo')}
          className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
            baseMode === 'topo'
              ? 'bg-slate-900 dark:bg-sky-600 text-white'
              : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Mountain className="w-3.5 h-3.5" />
          Địa hình
        </button>

        <div className="h-5 w-px bg-slate-200 dark:bg-slate-700 mx-0.5 shrink-0" />

        <button
          type="button"
          onClick={() => setShow33Blocks((v) => !v)}
          className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
            show33Blocks
              ? 'bg-sky-700 text-white'
              : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          33 khối
        </button>

        {!compact && (
          <button
            type="button"
            onClick={() => setShowOsmPois((v) => !v)}
            className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
              showOsmPois
                ? 'bg-emerald-700 text-white'
                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            OSM quanh viện
          </button>
        )}

        <button
          type="button"
          onClick={handleRecenter}
          title="Về tâm Bệnh viện Đa khoa Hòa Bình"
          className="flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
        >
          <Crosshair className="w-3.5 h-3.5 text-sky-700 dark:text-sky-400" />
          {!compact && <span>Bệnh viện</span>}
        </button>

        {!compact && (
          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${CAMPUS_GEO_ORIGIN.lat},${CAMPUS_GEO_ORIGIN.lng}`}
            target="_blank"
            rel="noreferrer"
            title="Mở chỉ đường Google Maps tới Cổng 1 Đường Cù Chính Lan"
            className="flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-sky-700 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Google Maps
          </a>
        )}

        <div className="h-5 w-px bg-slate-200 dark:bg-slate-700 mx-0.5 shrink-0" />

        <button
          type="button"
          aria-label="Phóng to bản đồ"
          onClick={() => mapRef.current?.zoomIn()}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          aria-label="Thu nhỏ bản đồ"
          onClick={() => mapRef.current?.zoomOut()}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
