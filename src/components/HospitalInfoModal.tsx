import { useEffect, useState } from 'react';
import {
  Award,
  Building2,
  CloudSun,
  Compass,
  Cpu,
  ExternalLink,
  Globe,
  Handshake,
  MapPin,
  Phone,
  RefreshCw,
  ShieldCheck,
  Users,
  Wind,
  X,
} from 'lucide-react';
import {
  DEPARTMENT_BLOCK_MAP,
  HOSPITAL_LEADERSHIP_2026,
  HOSPITAL_PROFILE_2026,
} from '../data/hospitalData';
import {
  CENTRAL_HOSPITAL_PARTNERS,
  DIGITAL_HEALTH_SYSTEMS,
  ECOSYSTEM_PARTNERS,
} from '../data/partnersData';
import {
  HOSPITAL_HISTORY_MILESTONES,
  PATIENT_CHECKUP_STEPS,
} from '../data/youtubeVideos';
import {
  describeAqiVi,
  type LiveWeatherInfo,
  type ThirdPartyServiceStatus,
} from '../services/realWorldData';
import { CAMPUS_GEO_ORIGIN } from '../utils/geoProjection';
import type { DigitalHealthTab } from './DigitalHealthModal';

export type HospitalInfoTab = 'overview' | 'partners' | 'history' | 'departments' | 'sources';

interface HospitalInfoModalProps {
  open: boolean;
  initialTab?: HospitalInfoTab;
  onClose: () => void;
  weather: LiveWeatherInfo | null;
  serviceStatus: ThirdPartyServiceStatus;
  osmPoiCount: number;
  onRefreshOsm?: () => void;
  refreshingOsm?: boolean;
  onFocusBlock?: (blockId: string) => void;
  onOpenDigitalHealth?: (tab: DigitalHealthTab) => void;
}

export function HospitalInfoModal({
  open,
  initialTab = 'overview',
  onClose,
  weather,
  serviceStatus,
  osmPoiCount,
  onRefreshOsm,
  refreshingOsm = false,
  onFocusBlock,
  onOpenDigitalHealth,
}: HospitalInfoModalProps) {
  const [tab, setTab] = useState<HospitalInfoTab>(initialTab);

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const aqiMeta = describeAqiVi(weather?.usAqi ?? null);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Hồ sơ thực tế 12/2026, mạng lưới đối tác tuyến Trung ương và dữ liệu miễn phí"
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-950/55 backdrop-blur-xs p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/60 dark:border-slate-700/80 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200/80 dark:border-slate-800 px-5 py-4">
          <div>
            <div className="text-xs font-semibold text-sky-700 dark:text-sky-400">
              {HOSPITAL_PROFILE_2026.grade} · {HOSPITAL_PROFILE_2026.updatedLabel} · Thành lập 1948
            </div>
            <h2 className="mt-0.5 text-lg font-bold text-slate-900 dark:text-white">
              {HOSPITAL_PROFILE_2026.officialName}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {HOSPITAL_PROFILE_2026.address2026}
            </p>
          </div>
          <button
            type="button"
            aria-label="Đóng hồ sơ bệnh viện"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 transition-colors hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Segmented Tabs */}
        <div className="flex flex-wrap items-center gap-1 border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 px-5 py-2">
          {[
            { id: 'overview', label: 'Tổng quan 12/2026' },
            { id: 'partners', label: 'Đối tác & Y tế số' },
            { id: 'history', label: 'Lịch sử & Quy trình' },
            { id: 'departments', label: 'Ban ngành & 45 Khoa' },
            { id: 'sources', label: 'API Miễn phí' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as HospitalInfoTab)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                tab === t.id
                  ? 'bg-slate-900 dark:bg-sky-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="hb-scroll flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {tab === 'overview' && (
            <>
              {/* Key metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {[
                  { label: 'Giường thực kê', value: HOSPITAL_PROFILE_2026.actualBeds, sub: `Kế hoạch: ${HOSPITAL_PROFILE_2026.plannedBeds}` },
                  { label: 'Cơ cấu khoa phòng', value: HOSPITAL_PROFILE_2026.totalDepartments, sub: '10 P · 27 LS · 8 CLS' },
                  { label: 'Khối nhà & Cầu nối', value: '33 / 7', sub: `~${HOSPITAL_PROFILE_2026.campusAreaHa} ha · 179×209 m` },
                  { label: 'Cao độ địa hình', value: `${weather?.elevationMeters ?? 28} m`, sub: 'Open-Meteo DEM' },
                ].map((metric) => (
                  <div
                    key={metric.label}
                    className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/60 p-3"
                  >
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {metric.label}
                    </div>
                    <div className="mt-1 text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                      {metric.value}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {metric.sub}
                    </div>
                  </div>
                ))}
              </div>

              {/* Live Weather & Air Quality Card */}
              <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                    <CloudSun className="h-4 w-4 text-sky-700 dark:text-sky-400" />
                    Thời tiết & Không khí trực tiếp (Đồng bộ 3D)
                  </div>
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {weather ? weather.source : 'Đang đồng bộ Open-Meteo...'}
                  </span>
                </div>
                {weather ? (
                  <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Nhiệt độ</div>
                      <div className="font-bold text-slate-900 dark:text-white tabular-nums">
                        {weather.temperatureC}°C · {weather.weatherLabel}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Độ ẩm & Gió</div>
                      <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1 tabular-nums">
                        <Wind className="h-3.5 w-3.5 text-sky-700 dark:text-sky-400" />
                        {weather.humidityPct}% · {weather.windKmh} km/h
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Chỉ số US AQI</div>
                      <div className="font-bold text-slate-900 dark:text-white tabular-nums">
                        {weather.usAqi ?? '—'} ({aqiMeta.label})
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Bụi mịn PM2.5 / UV</div>
                      <div className="font-bold text-slate-900 dark:text-white tabular-nums">
                        {weather.pm25 ?? '—'} µg/m³ · UV {weather.uvIndex ?? '—'}
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                    Đang tải thông số khí tượng thực tế từ Open-Meteo (GMT+7)...
                  </p>
                )}
              </div>

              {/* Official contact & address */}
              <div className="space-y-2 rounded-xl border border-slate-200/80 dark:border-slate-800 p-3.5 text-xs">
                <div className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-rose-400" />
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">
                      {HOSPITAL_PROFILE_2026.address2026}
                    </div>
                    <div className="text-slate-500 dark:text-slate-400">
                      Địa chỉ trước sáp nhập: {HOSPITAL_PROFILE_2026.legacyAddress}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2.5">
                  <Phone className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">Tổng đài CSKH / Hướng dẫn: </span>
                    <a
                      href={`tel:${HOSPITAL_PROFILE_2026.hotline.replace(/\./g, '')}`}
                      className="font-bold text-slate-900 dark:text-white hover:underline tabular-nums"
                    >
                      {HOSPITAL_PROFILE_2026.hotline}
                    </a>
                    <span className="ml-2 text-slate-500 dark:text-slate-400">· {HOSPITAL_PROFILE_2026.workingHours}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2.5">
                  <Building2 className="h-4 w-4 shrink-0 text-sky-700 dark:text-sky-400" />
                  <div className="text-slate-600 dark:text-slate-300">
                    Tọa độ chuẩn OSM (way #{HOSPITAL_PROFILE_2026.osmWayId}):{' '}
                    <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                      {CAMPUS_GEO_ORIGIN.lat.toFixed(5)}°N, {CAMPUS_GEO_ORIGIN.lng.toFixed(5)}°E
                    </span>
                  </div>
                </div>
              </div>

              {/* Quick external links */}
              <div className="flex flex-wrap gap-2">
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${CAMPUS_GEO_ORIGIN.lat},${CAMPUS_GEO_ORIGIN.lng}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-sky-700"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Chỉ đường Google Maps
                </a>
                <a
                  href={`https://www.openstreetmap.org/way/${HOSPITAL_PROFILE_2026.osmWayId}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700"
                >
                  <Globe className="h-3.5 w-3.5 text-sky-700 dark:text-sky-400" />
                  OpenStreetMap
                </a>
                <a
                  href={HOSPITAL_PROFILE_2026.website}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700"
                >
                  <ExternalLink className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                  Cổng thông tin BV
                </a>
              </div>
            </>
          )}

          {tab === 'partners' && (
            <div className="space-y-5">
              {/* Central-Level Hospital Network */}
              <div>
                <div className="flex items-center gap-2 mb-2.5">
                  <Handshake className="h-4 w-4 text-sky-700 dark:text-sky-400" />
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                    Mạng lưới Đối tác Bệnh viện Tuyến Trung ương & Bệnh viện Vệ tinh
                  </h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {CENTRAL_HOSPITAL_PARTNERS.map((p) => (
                    <div
                      key={p.id}
                      className="flex flex-col justify-between rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/60 p-3.5"
                    >
                      <div>
                        <div className="text-[11px] font-semibold text-sky-700 dark:text-sky-400">
                          {p.tier}
                        </div>
                        <div className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">
                          {p.name}
                        </div>
                        <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                          {p.scope}
                        </p>
                        <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                          Chuyên khoa: {p.specialties.join(' · ')}
                        </div>
                      </div>
                      {onFocusBlock && (
                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-200/70 dark:border-slate-700/70">
                          <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                            Xem trên 3D:
                          </span>
                          {p.linkedBlockIds.map((bId) => (
                            <button
                              key={bId}
                              type="button"
                              onClick={() => {
                                onFocusBlock(bId);
                                onClose();
                              }}
                              className="rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2 py-0.5 font-mono text-[11px] font-bold text-red-600 dark:text-rose-400 hover:border-sky-500 transition-colors"
                            >
                              {bId}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Digital Health Architecture (Vietnam Digital Awards) */}
              <div>
                <div className="flex items-center gap-2 mb-2.5">
                  <Cpu className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                    Hạ tầng Chuyển đổi số Y tế (EMR · HIS · LIS · PACS)
                  </h3>
                </div>
                <div className="divide-y divide-slate-200/80 dark:divide-slate-800 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900">
                  {DIGITAL_HEALTH_SYSTEMS.map((sys) => (
                    <div
                      key={sys.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-sky-700 dark:text-sky-400">
                            {sys.code}
                          </span>
                          <span className="text-xs font-bold text-slate-900 dark:text-white">
                            {sys.name}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                            <Award className="h-3 w-3" />
                            {sys.badge}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                          {sys.description}
                        </p>
                      </div>
                      {sys.linkedBlockId && onFocusBlock && (
                        <button
                          type="button"
                          onClick={() => {
                            onFocusBlock(sys.linkedBlockId!);
                            onClose();
                          }}
                          className="shrink-0 self-start sm:self-center rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 font-mono text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          Nhà {sys.linkedBlockId}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Payment, Banking, Insurance & Citizen ID Partners */}
              <div>
                <h3 className="text-xs font-bold text-slate-900 dark:text-white mb-2.5">
                  Đối tác Thanh toán số, Bảo hiểm & Định danh Công dân (Bên thứ 5)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {ECOSYSTEM_PARTNERS.map((ep) => (
                    <div
                      key={ep.id}
                      className="flex flex-col justify-between rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/50 p-3"
                    >
                      <div>
                        <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                          {ep.category}
                        </div>
                        <div className="mt-0.5 text-xs font-bold text-slate-900 dark:text-white">
                          {ep.name}
                        </div>
                        <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                          {ep.summary}
                        </p>
                      </div>
                      {ep.modalTab && onOpenDigitalHealth && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenDigitalHealth(ep.modalTab!);
                          }}
                          className="mt-2.5 self-start text-[11px] font-bold text-sky-700 dark:text-sky-400 hover:underline"
                        >
                          {ep.actionLabel} →
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'history' && (
            <div className="space-y-5">
              {/* 4-step Patient Checkup Guide */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                    Quy trình đi khám 4 bước chuẩn tại Bệnh viện
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {PATIENT_CHECKUP_STEPS.map((item) => (
                    <div
                      key={item.step}
                      className="flex flex-col justify-between rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/50 p-3"
                    >
                      <div>
                        <div className="text-[11px] font-mono font-bold text-sky-700 dark:text-sky-400">
                          Bước {item.step}
                        </div>
                        <div className="mt-0.5 text-xs font-bold text-slate-900 dark:text-white">
                          {item.title}
                        </div>
                        <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                          {item.detail}
                        </p>
                      </div>
                      {onFocusBlock && (
                        <button
                          type="button"
                          onClick={() => {
                            onFocusBlock(item.blockId);
                            onClose();
                          }}
                          className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-semibold text-slate-800 dark:text-slate-200 hover:text-sky-700 dark:hover:text-sky-400"
                        >
                          <Compass className="h-3 w-3 text-sky-700 dark:text-sky-400" />
                          Xem vị trí {item.blockLabel} trên 3D
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* 1948-2026 Timeline */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                    Chặng đường 78 năm xây dựng & phát triển (1948 – 2026)
                  </h3>
                </div>

                <div className="divide-y divide-slate-200/80 dark:divide-slate-800 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900">
                  {HOSPITAL_HISTORY_MILESTONES.map((m) => (
                    <div
                      key={m.year}
                      className="grid grid-cols-1 sm:grid-cols-[100px_1fr] gap-1.5 sm:gap-3 px-3.5 py-2.5"
                    >
                      <div className="font-mono text-xs font-bold text-sky-800 dark:text-sky-400 tabular-nums">
                        {m.year}
                      </div>
                      <div>
                        <div className="text-xs font-bold text-slate-900 dark:text-white">{m.title}</div>
                        <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                          {m.detail}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'departments' && (
            <div className="space-y-5">
              {/* Ban Giám đốc Bệnh viện */}
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                    <Users className="h-3.5 w-3.5 text-sky-700 dark:text-sky-400" />
                    Ban Giám đốc Bệnh viện Đa khoa Hòa Bình ({HOSPITAL_LEADERSHIP_2026.length} lãnh đạo)
                  </h3>
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Bấm khoa/phòng để bay tới tòa nhà 3D
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {HOSPITAL_LEADERSHIP_2026.map((leader) => (
                    <button
                      key={leader.id}
                      type="button"
                      onClick={() => {
                        if (onFocusBlock) {
                          onFocusBlock(leader.blockId);
                          onClose();
                        }
                      }}
                      className="flex flex-col justify-between rounded-xl border border-sky-200/80 dark:border-sky-900/60 bg-sky-50/70 dark:bg-sky-950/35 p-3 text-left transition-colors hover:border-sky-400 dark:hover:border-sky-600"
                    >
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-wide text-sky-700 dark:text-sky-400">
                          {leader.role}
                        </div>
                        <div className="mt-0.5 text-xs font-bold text-slate-900 dark:text-white">
                          {leader.titleAndName}
                        </div>
                        <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                          {leader.specialtyNote}
                        </p>
                      </div>
                      <div className="mt-2 pt-1.5 border-t border-sky-200/60 dark:border-sky-900/60 font-mono text-[11px] font-bold text-red-600 dark:text-rose-400">
                        {leader.floorLabel} →
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* 27 Khoa Lâm sàng */}
              <div>
                <h3 className="text-xs font-bold text-red-700 dark:text-rose-400 mb-2">
                  Khối Lâm sàng ({HOSPITAL_PROFILE_2026.departmentsBreakdown.clinical.length} khoa)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {HOSPITAL_PROFILE_2026.departmentsBreakdown.clinical.map((d, i) => {
                    const loc = DEPARTMENT_BLOCK_MAP[d];
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => {
                          if (loc && onFocusBlock) {
                            onFocusBlock(loc.blockId);
                            onClose();
                          }
                        }}
                        className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 px-2.5 py-1.5 text-left text-xs text-slate-800 dark:text-slate-200 transition-colors hover:border-sky-400 dark:hover:border-sky-500 hover:bg-sky-50/70 dark:hover:bg-slate-800"
                      >
                        <span className="min-w-0 truncate">
                          <span className="mr-1.5 font-mono text-[11px] text-slate-400 tabular-nums">
                            {i + 1}.
                          </span>
                          {d}
                        </span>
                        {loc && (
                          <span className="shrink-0 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-1.5 py-0.5 font-mono text-[10px] font-bold text-red-600 dark:text-rose-400 tabular-nums">
                            {loc.blockId} · {loc.floorLabel}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 8 Khoa Cận lâm sàng */}
              <div>
                <h3 className="text-xs font-bold text-sky-700 dark:text-sky-400 mb-2">
                  Khối Cận lâm sàng ({HOSPITAL_PROFILE_2026.departmentsBreakdown.paraclinical.length} khoa)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {HOSPITAL_PROFILE_2026.departmentsBreakdown.paraclinical.map((d, i) => {
                    const loc = DEPARTMENT_BLOCK_MAP[d];
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => {
                          if (loc && onFocusBlock) {
                            onFocusBlock(loc.blockId);
                            onClose();
                          }
                        }}
                        className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 px-2.5 py-1.5 text-left text-xs text-slate-800 dark:text-slate-200 transition-colors hover:border-sky-400 dark:hover:border-sky-500 hover:bg-sky-50/70 dark:hover:bg-slate-800"
                      >
                        <span className="min-w-0 truncate">
                          <span className="mr-1.5 font-mono text-[11px] text-slate-400 tabular-nums">
                            {i + 1}.
                          </span>
                          {d}
                        </span>
                        {loc && (
                          <span className="shrink-0 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-1.5 py-0.5 font-mono text-[10px] font-bold text-sky-700 dark:text-sky-400 tabular-nums">
                            {loc.blockId} · {loc.floorLabel}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 10 Phòng chức năng */}
              <div>
                <h3 className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                  Khối Phòng chức năng ({HOSPITAL_PROFILE_2026.departmentsBreakdown.functional.length} phòng)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {HOSPITAL_PROFILE_2026.departmentsBreakdown.functional.map((d, i) => {
                    const loc = DEPARTMENT_BLOCK_MAP[d];
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => {
                          if (loc && onFocusBlock) {
                            onFocusBlock(loc.blockId);
                            onClose();
                          }
                        }}
                        className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 px-2.5 py-1.5 text-left text-xs text-slate-800 dark:text-slate-200 transition-colors hover:border-sky-400 dark:hover:border-sky-500 hover:bg-sky-50/70 dark:hover:bg-slate-800"
                      >
                        <span className="min-w-0 truncate">
                          <span className="mr-1.5 font-mono text-[11px] text-slate-400 tabular-nums">
                            {i + 1}.
                          </span>
                          {d}
                        </span>
                        {loc && (
                          <span className="shrink-0 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-700 dark:text-slate-300 tabular-nums">
                            {loc.blockId} · {loc.floorLabel}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'sources' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Kết nối dữ liệu thực tế chuẩn kiến trúc 3D mở mái, Google Gemini AI, OpenStreetMap, OSRM và thời tiết miễn phí:
                </p>
                {onRefreshOsm && (
                  <button
                    type="button"
                    onClick={onRefreshOsm}
                    disabled={refreshingOsm}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-60"
                  >
                    <RefreshCw className={`h-3 w-3 ${refreshingOsm ? 'animate-spin' : ''}`} />
                    {refreshingOsm ? 'Đang đồng bộ...' : 'Cập nhật OSM'}
                  </button>
                )}
              </div>
              {[
                {
                  name: 'Google Gemini AI Studio & Quay Drone 3D',
                  detail: 'Trợ lý dẫn đường AI kết nối Google Search, thuyết minh giọng nói tiếng Việt AI (Gemini TTS), xuất kịch bản Veo 3 & quay video 3D Drone trực tiếp',
                  status: 'Tích hợp sẵn',
                },
                {
                  name: 'OpenStreetMap & Overpass API (Bên thứ 3)',
                  detail: `120 công trình lân cận 3D, 69 tuyến đường thực tế, mặt cắt mở mái 33 khối nhà, sông Đà & ${osmPoiCount} tiện ích quanh viện`,
                  status: serviceStatus.osmOverpass === 'live' ? 'Đồng bộ trực tiếp' : 'Dữ liệu chuẩn OSM',
                },
                {
                  name: 'Project-OSRM Public Routing (Bên thứ 3)',
                  detail: 'Tính tuyến thực tế theo đường phố cho Ô tô, Xe máy và Đi bộ nối liền vào đường dẫn phát sáng 3D',
                  status: serviceStatus.osrmRouting === 'live' ? 'Tuyến OSRM trực tiếp' : 'Tuyến chuẩn dự phòng',
                },
                {
                  name: 'Open-Meteo Weather, Air Quality & DEM (Bên thứ 4)',
                  detail: 'Nhiệt độ, độ ẩm, gió, US AQI, PM2.5, UV & đồng bộ sương mù/mưa trực tiếp vào bầu trời 3D',
                  status: serviceStatus.openMeteo === 'live' ? 'Đang đồng bộ 3D' : 'Sẵn sàng',
                },
                {
                  name: 'Hệ sinh thái Y tế số (Bên thứ 5)',
                  detail: 'VNeID/CCCD, tra cứu BHYT, Zalo OA, VietQR VietinBank/Viettel & Mạng lưới 6 bệnh viện tuyến Trung ương',
                  status: 'Tích hợp sẵn',
                },
              ].map((item) => (
                <div
                  key={item.name}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/60 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      {item.name}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                      {item.detail}
                    </div>
                  </div>
                  <span className="shrink-0 text-[11px] font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    {item.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
