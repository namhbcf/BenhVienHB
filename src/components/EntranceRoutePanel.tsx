import { useState } from 'react';
import {
  Bike,
  Car,
  Compass,
  Crosshair,
  Footprints,
  Navigation,
  Play,
  Search,
  Square,
  X,
} from 'lucide-react';
import {
  APPROACH_ORIGINS,
  HOSPITAL_BLOCKS,
  HOSPITAL_GATES,
  HOSPITAL_PROFILE_2026,
  type GateId,
} from '../data/hospitalData';
import {
  searchRealAddressHoaBinh,
  type NominatimSearchResult,
  type TravelMode,
} from '../services/realWorldData';
import type { CombinedEntranceRoute } from '../utils/campusRouting';
import { CAMPUS_GEO_ORIGIN } from '../utils/geoProjection';

interface EntranceRoutePanelProps {
  open: boolean;
  onClose: () => void;
  originId: string;
  onSelectOrigin: (id: string) => void;
  onSelectCustomAddress: (lat: number, lng: number, label: string) => void;
  travelMode: TravelMode;
  onSelectTravelMode: (mode: TravelMode) => void;
  gateSelection: GateId | 'auto';
  onSelectGate: (gate: GateId | 'auto') => void;
  destinationBlockId: string;
  onSelectDestination: (blockId: string) => void;
  route: CombinedEntranceRoute | null;
  loadingOsrm: boolean;
  pickingOrigin: boolean;
  onTogglePickOrigin: () => void;
  driveAlongRoute: boolean;
  onToggleDrive: () => void;
  canPickOnMap: boolean;
  onOpenMapForPick: () => void;
}

const QUICK_DESTINATIONS = ['B3', 'B8', 'B6', 'B7', 'A2', 'B4', 'A1', 'ĐT'];

export function EntranceRoutePanel({
  open,
  onClose,
  originId,
  onSelectOrigin,
  onSelectCustomAddress,
  travelMode,
  onSelectTravelMode,
  gateSelection,
  onSelectGate,
  destinationBlockId,
  onSelectDestination,
  route,
  loadingOsrm,
  pickingOrigin,
  onTogglePickOrigin,
  driveAlongRoute,
  onToggleDrive,
  canPickOnMap,
  onOpenMapForPick,
}: EntranceRoutePanelProps) {
  const [addressQuery, setAddressQuery] = useState('');
  const [searchingAddr, setSearchingAddr] = useState(false);
  const [addrResults, setAddrResults] = useState<NominatimSearchResult[]>([]);
  const [addrEmpty, setAddrEmpty] = useState(false);

  if (!open) return null;

  const formatDist = (m: number) =>
    m >= 1000 ? `${(m / 1000).toFixed(1).replace('.', ',')} km` : `${m} m`;

  const handleAddressSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = addressQuery.trim();
    if (q.length < 2) return;
    setSearchingAddr(true);
    setAddrEmpty(false);
    const results = await searchRealAddressHoaBinh(q);
    setAddrResults(results);
    setAddrEmpty(results.length === 0);
    setSearchingAddr(false);
  };

  return (
    <aside
      aria-label="Bảng dẫn đường vào từ bản đồ"
      className="fixed top-20 right-4 z-[850] flex max-h-[calc(100vh-148px)] w-[356px] max-w-[calc(100vw-32px)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white/95 shadow-xl"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Navigation className="h-4 w-4 text-sky-700 shrink-0" />
            <h2 className="text-sm font-bold text-slate-900 truncate">
              Dẫn đường vào chuẩn từ Bản đồ
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            OSRM + Nominatim thực tế bắn thẳng vào cổng & sảnh 3D
          </p>
        </div>
        <button
          type="button"
          aria-label="Đóng bảng dẫn đường"
          onClick={onClose}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Scrollable body */}
      <div className="hb-scroll flex-1 overflow-y-auto px-4 py-3 space-y-3.5">
        {/* 1. Starting approach direction + real Nominatim address search */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-700">
              1. Điểm xuất phát thực tế
            </span>
            <button
              type="button"
              onClick={canPickOnMap ? onTogglePickOrigin : onOpenMapForPick}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                pickingOrigin
                  ? 'bg-sky-700 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Crosshair className="h-3.5 w-3.5" />
              {pickingOrigin ? 'Đang chấm...' : 'Chấm trên bản đồ'}
            </button>
          </div>

          {/* Free OpenStreetMap Nominatim real address search */}
          <form onSubmit={handleAddressSearch} className="mb-2 flex items-center gap-1.5">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={addressQuery}
                onChange={(e) => {
                  setAddressQuery(e.target.value);
                  if (!e.target.value.trim()) {
                    setAddrResults([]);
                    setAddrEmpty(false);
                  }
                }}
                placeholder="Tìm địa chỉ (VD: Bến xe, Chợ Phương Lâm...)"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:bg-white focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={searchingAddr}
              className="rounded-xl bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {searchingAddr ? '...' : 'Tìm'}
            </button>
          </form>

          {addrResults.length > 0 && (
            <div className="mb-2 rounded-xl border border-sky-200 bg-sky-50/70 p-1.5 space-y-1">
              {addrResults.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectCustomAddress(item.lat, item.lng, item.shortName);
                    setAddressQuery(item.shortName);
                    setAddrResults([]);
                  }}
                  className="block w-full rounded-lg px-2 py-1.5 text-left text-xs hover:bg-white transition-colors"
                >
                  <div className="font-semibold text-slate-900 truncate">{item.shortName}</div>
                  <div className="text-[11px] text-slate-500 truncate">{item.displayName}</div>
                </button>
              ))}
            </div>
          )}
          {addrEmpty && (
            <p className="mb-2 text-[11px] text-amber-700">
              Không tìm thấy địa chỉ này trên OSM — thử tên đường gần TP. Hòa Bình hoặc nhấn "Chấm trên bản đồ".
            </p>
          )}

          <div className="grid grid-cols-2 gap-1.5">
            {APPROACH_ORIGINS.slice(0, 4).map((o) => {
              const active = originId === o.id;
              return (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => onSelectOrigin(o.id)}
                  className={`rounded-xl border px-2.5 py-2 text-left transition-colors ${
                    active
                      ? 'border-sky-700 bg-sky-50 text-sky-950'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-semibold leading-tight truncate">
                    {o.shortName}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500 truncate">
                    {o.id === 'cau_huu_nghi'
                      ? 'Hướng Hà Nội · QL6'
                      : o.id === 'cau_hoa_binh'
                        ? 'Trung tâm · Cù Chính Lan'
                        : o.id === 'tran_hung_dao'
                          ? 'Hông Đông Bắc · BV YHCT'
                          : 'Hông Tây Nam · TC Y tế'}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 1b. Travel Mode (Live OSRM Driving / Bike / Foot) */}
        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              { id: 'driving', label: 'Ô tô', Icon: Car },
              { id: 'bike', label: 'Xe máy', Icon: Bike },
              { id: 'foot', label: 'Đi bộ', Icon: Footprints },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTravelMode(id)}
              className={`flex items-center justify-center gap-1.5 rounded-xl border py-1.5 text-xs font-semibold transition-colors ${
                travelMode === id
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>

        {/* 2. Entrance Gate selection */}
        <div>
          <span className="block text-xs font-semibold text-slate-700 mb-1.5">
            2. Cổng vào (Mặt tiền Đường Cù Chính Lan)
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => onSelectGate('auto')}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                gateSelection === 'auto'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Tự động chuẩn làn
            </button>
            <button
              type="button"
              onClick={() => onSelectGate('gate1')}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                gateSelection === 'gate1'
                  ? 'bg-red-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Cổng 1 · Ô tô/Cấp cứu
            </button>
            <button
              type="button"
              onClick={() => onSelectGate('gate2')}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                gateSelection === 'gate2'
                  ? 'bg-sky-700 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Cổng 2 · Xe máy KH
            </button>
            <button
              type="button"
              onClick={() => onSelectGate('gate_rear')}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                gateSelection === 'gate_rear'
                  ? 'bg-slate-800 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Cổng sau · Vành đai
            </button>
          </div>
        </div>

        {/* 3. Destination block inside hospital */}
        <div>
          <label
            htmlFor="route-dest-select"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            3. Khối nhà đích trong khuôn viên (33 khối)
          </label>
          <select
            id="route-dest-select"
            value={destinationBlockId}
            onChange={(e) => onSelectDestination(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-sky-600 focus:outline-none"
          >
            {HOSPITAL_BLOCKS.map((b) => (
              <option key={b.id} value={b.id}>
                {b.code} — {b.name} ({b.floors} tầng)
              </option>
            ))}
          </select>

          <div className="mt-2 flex flex-wrap gap-1.5">
            {QUICK_DESTINATIONS.map((id) => {
              const active = destinationBlockId === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectDestination(id)}
                  className={`rounded-lg px-2.5 py-1 font-mono text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-red-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {id}
                </button>
              );
            })}
          </div>
        </div>

        {/* 4. Route Summary & 3D Drive-in Simulation */}
        {route && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <div className="text-base font-bold text-slate-900 tabular-nums">
                  {route.estimatedMinutes} phút{' '}
                  <span className="text-xs font-semibold text-slate-500">
                    ({formatDist(route.totalDistanceMeters)})
                  </span>
                </div>
                <div className="text-[11px] text-slate-600">
                  Vào qua{' '}
                  <span className="font-semibold text-slate-900">
                    {HOSPITAL_GATES[route.gateId].shortName}
                  </span>{' '}
                  · Nội viện {formatDist(route.internalDistanceMeters)}
                </div>
              </div>
              {loadingOsrm ? (
                <span className="text-[11px] font-medium text-sky-700">
                  Đồng bộ OSRM...
                </span>
              ) : route.usedLiveOsrm ? (
                <span className="text-[11px] font-semibold text-emerald-700">
                  OSRM thực tế
                </span>
              ) : null}
            </div>

            <button
              type="button"
              onClick={onToggleDrive}
              className={`flex w-full items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-bold transition-colors ${
                driveAlongRoute
                  ? 'bg-red-600 text-white hover:bg-red-700'
                  : 'bg-sky-700 text-white hover:bg-sky-800'
              }`}
            >
              {driveAlongRoute ? (
                <>
                  <Square className="h-3.5 w-3.5 fill-current" />
                  Dừng mô phỏng lái xe vào 3D
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" />
                  Mô phỏng lái xe từ đường vào cổng 3D
                </>
              )}
            </button>

            {/* Step-by-step entrance directions */}
            <ol className="space-y-2 pt-1 border-t border-slate-200">
              {route.steps.map((step, idx) => (
                <li key={idx} className="flex items-start gap-2 text-xs">
                  <span
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md font-mono text-[10px] font-bold text-white ${
                      step.phase === 'external'
                        ? 'bg-sky-700'
                        : step.phase === 'gate'
                          ? 'bg-red-600'
                          : 'bg-slate-700'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-slate-800 leading-snug">{step.instruction}</div>
                    {step.distanceMeters > 0 && (
                      <div className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
                        {formatDist(step.distanceMeters)}
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ol>

            {/* Color legend */}
            <div className="flex items-center gap-4 pt-1.5 border-t border-slate-200 text-[11px] text-slate-600">
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2 w-4 rounded-sm bg-sky-600" />
                Đường phố ngoài
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2 w-4 rounded-sm bg-red-600" />
                Lối vào cổng & nội viện
              </span>
            </div>
          </div>
        )}

        {/* Quick Reference to real GPS coordinates */}
        <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
          <span className="flex items-center gap-1 font-mono">
            <Compass className="h-3.5 w-3.5 text-slate-400" />
            {CAMPUS_GEO_ORIGIN.lat.toFixed(5)}°N, {CAMPUS_GEO_ORIGIN.lng.toFixed(5)}°E
          </span>
          <div className="flex items-center gap-2.5">
            <a
              href={`https://www.openstreetmap.org/way/${HOSPITAL_PROFILE_2026.osmWayId}`}
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-slate-600 hover:underline"
            >
              OSM
            </a>
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${CAMPUS_GEO_ORIGIN.lat},${CAMPUS_GEO_ORIGIN.lng}`}
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-sky-700 hover:underline"
            >
              Google Maps
            </a>
          </div>
        </div>
      </div>
    </aside>
  );
}
