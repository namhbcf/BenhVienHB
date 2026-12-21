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

  const gateClass = (active: boolean, accent?: boolean) =>
    `hb-chip min-h-11 justify-start whitespace-normal px-2.5 py-2 text-left text-[11.5px] leading-snug sm:min-h-10 ${
      accent ? 'hb-chip-accent' : ''
    } ${active ? 'is-active' : ''}`;

  return (
    <aside
      aria-label="Bảng dẫn đường vào từ bản đồ"
      className="hb-sheet hb-rise fixed top-[72px] right-3.5 sm:right-4 z-[850] flex max-h-[calc(100vh-88px)] w-[356px] max-w-[calc(100vw-28px)] flex-col overflow-hidden"
    >
      {/* Masthead rule: pine + ochre, like the cover of a field guide */}
      <div className="flex h-[3px] shrink-0" aria-hidden="true">
        <span className="h-full w-[76%]" style={{ backgroundColor: 'var(--hb-brand)' }} />
        <span className="h-full flex-1" style={{ backgroundColor: 'var(--hb-gold)' }} />
      </div>

      {/* Header */}
      <div
        className="hb-panel-head flex items-start justify-between gap-3"
        style={{ backgroundColor: 'var(--hb-surface-2)' }}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Navigation
              className="h-4 w-4 shrink-0"
              aria-hidden="true"
              style={{ color: 'var(--hb-brand)' }}
            />
            <h2 className="hb-title truncate text-[19px] leading-tight">Dẫn đường vào viện</h2>
          </div>
          <p className="hb-eyebrow mt-2 text-[10px] leading-[1.55] tracking-[0.09em]">
            Tìm địa chỉ thực tế · Đường dẫn phát sáng trên mô hình 3D
          </p>
        </div>
        <button
          type="button"
          aria-label="Đóng bảng dẫn đường"
          onClick={onClose}
          className="hb-btn hb-btn-ghost h-11 w-11 shrink-0 p-0 hover:bg-[var(--hb-surface-3)] sm:h-8 sm:w-8"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Scrollable body */}
      <div className="hb-scroll hb-selectable flex-1 overflow-y-auto px-4 py-4 space-y-5">
        {/* 1. Starting approach direction + real Nominatim address search */}
        <section>
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-2">
            <h3 className="hb-title text-[13.5px] leading-tight">1. Điểm xuất phát thực tế</h3>
            <button
              type="button"
              aria-pressed={pickingOrigin}
              onClick={onTogglePickOrigin}
              className={`hb-chip hb-chip-accent ml-auto min-h-11 shrink-0 px-2.5 text-[11.5px] sm:min-h-8 ${
                pickingOrigin ? 'border-solid' : 'border-dashed'
              }`}
            >
              <Crosshair className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {pickingOrigin ? 'Đang chấm...' : 'Chấm trên mô hình 3D'}
            </button>
          </div>

          {/* Free OpenStreetMap Nominatim real address search */}
          <form onSubmit={handleAddressSearch} className="mb-2 flex items-stretch gap-1.5">
            <div className="relative min-w-0 flex-1">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2"
                aria-hidden="true"
                style={{ color: 'var(--hb-muted)' }}
              />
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
                className="hb-input h-11 pl-8 text-[12.5px] sm:h-10"
              />
            </div>
            <button
              type="submit"
              disabled={searchingAddr}
              className="hb-btn hb-btn-primary h-11 shrink-0 px-3.5 text-[12px] sm:h-10"
            >
              {searchingAddr ? '...' : 'Tìm'}
            </button>
          </form>

          {addrResults.length > 0 && (
            <div
              className="mb-2 overflow-hidden rounded-[4px] border"
              style={{ backgroundColor: 'var(--hb-surface)', borderColor: 'var(--hb-line-strong)' }}
            >
              {addrResults.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectCustomAddress(item.lat, item.lng, item.shortName);
                    setAddressQuery(item.shortName);
                    setAddrResults([]);
                  }}
                  className="block min-h-11 w-full border-b px-2.5 py-2 text-left text-xs transition-colors last:border-b-0 hover:bg-[var(--hb-surface-2)]"
                  style={{ borderColor: 'var(--hb-line)' }}
                >
                  <div
                    className="truncate text-[12.5px] font-semibold"
                    style={{ color: 'var(--hb-ink)' }}
                  >
                    {item.shortName}
                  </div>
                  <div className="hb-muted mt-0.5 truncate text-[11px]">{item.displayName}</div>
                </button>
              ))}
            </div>
          )}
          {addrEmpty && (
            <p className="hb-notice hb-notice-gold mb-2 px-2.5 py-2 text-[11.5px] leading-snug">
              Không tìm thấy địa chỉ này trên OSM — thử tên đường gần TP. Hòa Bình hoặc nhấn &ldquo;Chấm trên bản đồ&rdquo;.
            </p>
          )}

          <div className="grid grid-cols-2 gap-1.5">
            {APPROACH_ORIGINS.slice(0, 4).map((o) => {
              const active = originId === o.id;
              return (
                <button
                  key={o.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelectOrigin(o.id)}
                  className={`min-h-11 rounded-[4px] border px-2.5 py-2 text-left transition-colors hover:border-[color:var(--hb-line-strong)] hover:bg-[var(--hb-surface-2)] ${
                    active
                      ? 'border-[color:var(--hb-brand)] bg-[var(--hb-brand-soft)] hover:border-[color:var(--hb-brand)] hover:bg-[var(--hb-brand-soft)]'
                      : 'border-[color:var(--hb-line)] bg-[var(--hb-surface)]'
                  }`}
                >
                  <div
                    className={`truncate text-[12px] font-semibold leading-tight ${
                      active
                        ? 'text-[color:var(--hb-brand)]'
                        : 'text-[color:var(--hb-ink)]'
                    }`}
                  >
                    {o.shortName}
                  </div>
                  <div
                    className={`mt-0.5 text-[11px] leading-snug ${
                      active ? 'text-[color:var(--hb-brand)]' : 'hb-muted'
                    }`}
                  >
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

          {/* 1b. Travel Mode (Live OSRM Driving / Bike / Foot) */}
          <div className="mt-2 grid grid-cols-3 gap-1.5">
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
                aria-pressed={travelMode === id}
                onClick={() => onSelectTravelMode(id)}
                className={`hb-chip min-h-11 justify-center gap-1.5 px-2 text-[12px] sm:min-h-10 ${
                  travelMode === id ? 'is-active' : ''
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>
        </section>

        {/* 2. Entrance Gate selection */}
        <section>
          <h3 className="hb-title mb-2.5 text-[13.5px] leading-snug">
            2. Cổng vào (Mặt tiền Đường Cù Chính Lan)
          </h3>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              aria-pressed={gateSelection === 'auto'}
              onClick={() => onSelectGate('auto')}
              className={gateClass(gateSelection === 'auto')}
            >
              Tự động chuẩn làn
            </button>
            <button
              type="button"
              aria-pressed={gateSelection === 'gate1'}
              onClick={() => onSelectGate('gate1')}
              className={gateClass(gateSelection === 'gate1', true)}
            >
              Cổng 1 · Ô tô/Cấp cứu
            </button>
            <button
              type="button"
              aria-pressed={gateSelection === 'gate2'}
              onClick={() => onSelectGate('gate2')}
              className={gateClass(gateSelection === 'gate2')}
            >
              Cổng 2 · Xe máy KH
            </button>
            <button
              type="button"
              aria-pressed={gateSelection === 'gate_rear'}
              onClick={() => onSelectGate('gate_rear')}
              className={gateClass(gateSelection === 'gate_rear')}
            >
              Cổng sau · Vành đai
            </button>
          </div>
        </section>

        {/* 3. Destination block inside hospital */}
        <section>
          <label
            htmlFor="route-dest-select"
            className="hb-title mb-2 block text-[13.5px] leading-snug"
          >
            3. Khối nhà đích trong khuôn viên (33 khối)
          </label>
          <select
            id="route-dest-select"
            value={destinationBlockId}
            onChange={(e) => onSelectDestination(e.target.value)}
            className="hb-input h-11 text-[12.5px] font-medium sm:h-10"
          >
            {HOSPITAL_BLOCKS.map((b) => (
              <option key={b.id} value={b.id}>
                {b.code} — {b.name} ({b.floors} tầng)
              </option>
            ))}
          </select>

          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {QUICK_DESTINATIONS.map((id) => {
              const active = destinationBlockId === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelectDestination(id)}
                  className={`hb-chip hb-chip-accent min-h-11 min-w-11 px-2.5 font-mono text-[11.5px] font-semibold tabular-nums sm:min-h-9 sm:min-w-9 ${
                    active ? 'is-active' : ''
                  }`}
                >
                  {id}
                </button>
              );
            })}
          </div>
        </section>

        {/* 4. Route Summary & 3D Drive-in Simulation */}
        {route && (
          <section className="hb-inset space-y-3 p-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="hb-display text-[27px] leading-none tabular-nums">
                  {route.estimatedMinutes}{' '}
                  <span
                    className="hb-serif text-[15px] font-medium italic tracking-normal"
                    style={{ color: 'var(--hb-ink-soft)' }}
                  >
                    phút
                  </span>{' '}
                  <span
                    className="font-mono text-[11px] font-medium tracking-normal"
                    style={{ color: 'var(--hb-muted)' }}
                  >
                    ({formatDist(route.totalDistanceMeters)})
                  </span>
                </div>
                <div className="hb-muted mt-2 text-[11.5px] leading-relaxed">
                  Vào qua{' '}
                  <span className="font-semibold" style={{ color: 'var(--hb-ink)' }}>
                    {HOSPITAL_GATES[route.gateId].shortName}
                  </span>{' '}
                  · Nội viện {formatDist(route.internalDistanceMeters)}
                </div>
              </div>
              {loadingOsrm ? (
                <span
                  className="hb-eyebrow shrink-0 whitespace-nowrap leading-none"
                  style={{ color: 'var(--hb-brand)' }}
                >
                  Đồng bộ OSRM...
                </span>
              ) : route.usedLiveOsrm ? (
                <span
                  className="shrink-0 whitespace-nowrap rounded-[2px] border px-1.5 py-1 font-mono text-[9.5px] font-semibold uppercase tracking-[0.12em]"
                  style={{ borderColor: 'var(--hb-line-strong)', color: 'var(--hb-brand)' }}
                >
                  OSRM thực tế
                </span>
              ) : null}
            </div>

            <button
              type="button"
              onClick={onToggleDrive}
              className={`hb-btn min-h-11 w-full gap-2 px-3.5 py-2.5 text-[12.5px] leading-snug ${
                driveAlongRoute ? 'hb-btn-accent' : 'hb-btn-primary'
              }`}
            >
              {driveAlongRoute ? (
                <>
                  <Square className="h-3.5 w-3.5 shrink-0 fill-current" aria-hidden="true" />
                  Dừng mô phỏng lái xe vào 3D
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 shrink-0 fill-current" aria-hidden="true" />
                  Mô phỏng lái xe từ đường vào cổng 3D
                </>
              )}
            </button>

            {/* Gợi ý gửi xe thực tế theo phương tiện & điểm đến (từ parkingData/campusRouting) */}
            {route.parkingGuidance && (
              <div className="hb-notice hb-notice-gold flex items-start gap-2 text-[12px] leading-relaxed">
                <Car
                  className="mt-0.5 h-3.5 w-3.5 shrink-0"
                  aria-hidden="true"
                  style={{ color: 'var(--hb-gold)' }}
                />
                <div className="min-w-0">
                  <div className="hb-eyebrow" style={{ color: 'var(--hb-gold)' }}>
                    Gửi xe &amp; lối vào
                  </div>
                  <p className="mt-0.5">{route.parkingGuidance}</p>
                </div>
              </div>
            )}

            {/* Step-by-step entrance directions, set like numbered minutes */}
            <ol className="border-t" style={{ borderColor: 'var(--hb-line)' }}>
              {route.steps.map((step, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 border-b py-2 text-[12.5px] last:border-b-0 last:pb-0"
                  style={{ borderColor: 'var(--hb-line)' }}
                >
                  <span
                    className="mt-px flex h-5 w-5 shrink-0 items-center justify-center rounded-[2px] font-mono text-[10px] font-semibold tabular-nums"
                    style={
                      step.phase === 'external'
                        ? { backgroundColor: 'var(--hb-brand)', color: 'var(--hb-on-brand)' }
                        : step.phase === 'gate'
                          ? { backgroundColor: 'var(--hb-accent)', color: 'var(--hb-on-accent)' }
                          : {
                              backgroundColor: 'var(--hb-surface-3)',
                              color: 'var(--hb-ink)',
                              boxShadow: 'inset 0 0 0 1px var(--hb-line)',
                            }
                    }
                    aria-hidden="true"
                  >
                    {idx + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="leading-snug" style={{ color: 'var(--hb-ink-soft)' }}>
                      {step.instruction}
                    </div>
                    {step.distanceMeters > 0 && (
                      <div className="hb-muted mt-1 font-mono text-[10.5px] tabular-nums">
                        {formatDist(step.distanceMeters)}
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ol>

            {/* Color legend — swatches mirror the actual route colours drawn in the 3D scene */}
            <div
              className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t pt-2.5 text-[11px]"
              style={{ borderColor: 'var(--hb-line)', color: 'var(--hb-muted)' }}
            >
              <span className="flex items-center gap-2">
                <span
                  className="inline-block h-[3px] w-5 shrink-0 rounded-[1px]"
                  style={{ backgroundColor: '#4285f4', boxShadow: '0 0 0 1px #1756b8' }}
                  aria-hidden="true"
                />
                Đường phố ngoài
              </span>
              <span className="flex items-center gap-2">
                <span
                  className="inline-block h-[3px] w-5 shrink-0 rounded-[1px]"
                  style={{ backgroundColor: '#1a73e8', boxShadow: '0 0 0 1px #1e40af' }}
                  aria-hidden="true"
                />
                Lối vào cổng & nội viện
              </span>
            </div>
          </section>
        )}

        {/* Quick Reference to real GPS coordinates & direct Google Maps Directions */}
        <div
          className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t pt-3 text-[11px]"
          style={{ borderColor: 'var(--hb-line)' }}
        >
          <span className="hb-muted flex items-center gap-1.5 font-mono text-[10.5px]">
            <Compass className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {CAMPUS_GEO_ORIGIN.lat.toFixed(5)}°N, {CAMPUS_GEO_ORIGIN.lng.toFixed(5)}°E
          </span>
          <div className="flex items-center gap-3">
            <a
              href={`https://www.openstreetmap.org/way/${HOSPITAL_PROFILE_2026.osmWayId}`}
              target="_blank"
              rel="noreferrer"
              className="hb-link text-[11px]"
            >
              OSM
            </a>
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${CAMPUS_GEO_ORIGIN.lat},${CAMPUS_GEO_ORIGIN.lng}`}
              target="_blank"
              rel="noreferrer"
              className="hb-link text-[11px]"
            >
              Google Maps → Cổng 1
            </a>
          </div>
        </div>
      </div>
    </aside>
  );
}
