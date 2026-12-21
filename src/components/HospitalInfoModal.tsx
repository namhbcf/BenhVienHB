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
      className="fixed inset-0 z-[1000] flex items-center justify-center p-3 sm:p-4"
      style={{ backgroundColor: 'color-mix(in srgb, var(--hb-ink) 58%, transparent)' }}
      onClick={onClose}
    >
      <div
        className="hb-sheet flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header — bìa hồ sơ: nhãn mono, tên bệnh viện serif, địa chỉ mực nhạt */}
        <div className="hb-panel-head relative flex items-start justify-between gap-3 px-5 py-4 sm:px-6">
          <span aria-hidden="true" className="absolute top-0 bottom-0 left-0 w-[3px] bg-[var(--hb-brand)]" />
          <div className="min-w-0">
            <div className="hb-eyebrow text-[var(--hb-brand)]">
              {HOSPITAL_PROFILE_2026.grade} · {HOSPITAL_PROFILE_2026.updatedLabel} · Thành lập 1948
            </div>
            <h2 className="hb-display mt-1.5 text-xl sm:text-[26px]">
              {HOSPITAL_PROFILE_2026.officialName}
            </h2>
            <p className="hb-muted mt-1.5 flex items-start gap-1.5 text-xs leading-relaxed">
              <MapPin aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--hb-accent)]" />
              {HOSPITAL_PROFILE_2026.address2026}
            </p>
          </div>
          <button
            type="button"
            aria-label="Đóng hồ sơ bệnh viện"
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[3px] border border-[var(--hb-line)] text-[var(--hb-muted)] transition-colors hover:bg-[var(--hb-surface-2)] hover:text-[var(--hb-ink)]"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs — mục lục sổ tay, gạch chân đỏ gạch cho mục đang mở */}
        <div
          className="flex flex-wrap items-center border-b border-[var(--hb-line)] bg-[var(--hb-surface-2)] px-5 sm:px-6"
        >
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
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id as HospitalInfoTab)}
              className="hb-tab"
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="hb-scroll flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
          {tab === 'overview' && (
            <>
              {/* Key metrics */}
              <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[4px] border border-[var(--hb-line)] bg-[var(--hb-line)] sm:grid-cols-4">
                {[
                  { label: 'Giường thực kê', value: HOSPITAL_PROFILE_2026.actualBeds, sub: `Kế hoạch: ${HOSPITAL_PROFILE_2026.plannedBeds}` },
                  { label: 'Cơ cấu khoa phòng', value: HOSPITAL_PROFILE_2026.totalDepartments, sub: '10 P · 27 LS · 8 CLS' },
                  { label: 'Khối nhà & Cầu nối', value: '33 / 7', sub: `~${HOSPITAL_PROFILE_2026.campusAreaHa} ha · 179×209 m` },
                  { label: 'Cao độ địa hình', value: `${weather?.elevationMeters ?? 28} m`, sub: 'Open-Meteo DEM' },
                ].map((metric) => (
                  <div
                    key={metric.label}
                    className="bg-[var(--hb-surface)] p-3.5"
                  >
                    <div className="hb-eyebrow leading-snug whitespace-normal">
                      {metric.label}
                    </div>
                    <div className="hb-serif mt-1.5 text-[24px] leading-none font-semibold text-[var(--hb-ink)] tabular-nums">
                      {metric.value}
                    </div>
                    <div className="hb-muted mt-1.5 font-mono text-[10px] leading-snug tracking-tight tabular-nums">
                      {metric.sub}
                    </div>
                  </div>
                ))}
              </div>

              {/* Live Weather & Air Quality Card */}
              <div className="hb-sheet-flat p-4">
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                  <div className="hb-title flex items-center gap-2 text-[15px]">
                    <CloudSun aria-hidden="true" className="h-4 w-4 shrink-0 text-[var(--hb-gold)]" />
                    Thời tiết & Không khí trực tiếp (Đồng bộ 3D)
                  </div>
                  <span className="hb-muted font-mono text-[10px] tracking-wide">
                    {weather ? weather.source : 'Đang đồng bộ Open-Meteo...'}
                  </span>
                </div>
                {weather ? (
                  <div className="mt-3.5 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-[var(--hb-line)] pt-3.5 sm:grid-cols-4">
                    <div>
                      <div className="hb-eyebrow">Nhiệt độ</div>
                      <div className="mt-1 text-[13px] font-semibold text-[var(--hb-ink)] tabular-nums">
                        {weather.temperatureC}°C · {weather.weatherLabel}
                      </div>
                    </div>
                    <div>
                      <div className="hb-eyebrow">Độ ẩm & Gió</div>
                      <div className="mt-1 flex items-center gap-1 text-[13px] font-semibold text-[var(--hb-ink)] tabular-nums">
                        <Wind aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[var(--hb-brand)]" />
                        {weather.humidityPct}% · {weather.windKmh} km/h
                      </div>
                    </div>
                    <div>
                      <div className="hb-eyebrow">Chỉ số US AQI</div>
                      <div className="mt-1 text-[13px] font-semibold text-[var(--hb-ink)] tabular-nums">
                        {weather.usAqi ?? '—'} ({aqiMeta.label})
                      </div>
                    </div>
                    <div>
                      <div className="hb-eyebrow">Bụi mịn PM2.5 / UV</div>
                      <div className="mt-1 text-[13px] font-semibold text-[var(--hb-ink)] tabular-nums">
                        {weather.pm25 ?? '—'} µg/m³ · UV {weather.uvIndex ?? '—'}
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="hb-soft mt-3 border-t border-[var(--hb-line)] pt-3 text-xs leading-relaxed">
                    Đang tải thông số khí tượng thực tế từ Open-Meteo (GMT+7)...
                  </p>
                )}
              </div>

              {/* Official contact & address */}
              <div className="hb-sheet-flat space-y-3.5 p-4 text-xs">
                <div className="flex items-start gap-3">
                  <MapPin aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[var(--hb-accent)]" />
                  <div className="min-w-0">
                    <div className="text-[13px] leading-snug font-semibold text-[var(--hb-ink)]">
                      {HOSPITAL_PROFILE_2026.address2026}
                    </div>
                    <div className="hb-muted mt-1 leading-relaxed">
                      Địa chỉ trước sáp nhập: {HOSPITAL_PROFILE_2026.legacyAddress}
                    </div>
                  </div>
                </div>
                <div className="flex items-start gap-3 border-t border-[var(--hb-line)] pt-3.5">
                  <Phone aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[var(--hb-brand)]" />
                  <div className="min-w-0 leading-relaxed">
                    <span className="hb-muted">Tổng đài CSKH / Hướng dẫn: </span>
                    <a
                      href={`tel:${HOSPITAL_PROFILE_2026.hotline.replace(/\./g, '')}`}
                      className="hb-link text-[13px] tabular-nums"
                    >
                      {HOSPITAL_PROFILE_2026.hotline}
                    </a>
                    <span className="hb-muted block sm:inline sm:ml-2">· {HOSPITAL_PROFILE_2026.workingHours}</span>
                  </div>
                </div>
                <div className="flex items-start gap-3 border-t border-[var(--hb-line)] pt-3.5">
                  <Building2 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[var(--hb-muted)]" />
                  <div className="hb-soft leading-relaxed">
                    Tọa độ chuẩn OSM (way #{HOSPITAL_PROFILE_2026.osmWayId}):{' '}
                    <span className="font-mono text-[11px] font-semibold text-[var(--hb-ink)] tabular-nums">
                      {CAMPUS_GEO_ORIGIN.lat.toFixed(5)}°N, {CAMPUS_GEO_ORIGIN.lng.toFixed(5)}°E
                    </span>
                  </div>
                </div>
              </div>

              {/* Quick external links */}
              <div className="flex flex-wrap gap-2 border-t border-[var(--hb-line)] pt-4">
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${CAMPUS_GEO_ORIGIN.lat},${CAMPUS_GEO_ORIGIN.lng}`}
                  target="_blank"
                  rel="noreferrer"
                  className="hb-btn hb-btn-primary px-3.5 py-2"
                >
                  <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
                  Chỉ đường Google Maps
                </a>
                <a
                  href={`https://www.openstreetmap.org/way/${HOSPITAL_PROFILE_2026.osmWayId}`}
                  target="_blank"
                  rel="noreferrer"
                  className="hb-btn hb-btn-ghost px-3.5 py-2"
                >
                  <Globe aria-hidden="true" className="h-3.5 w-3.5 text-[var(--hb-brand)]" />
                  OpenStreetMap
                </a>
                <a
                  href={HOSPITAL_PROFILE_2026.website}
                  target="_blank"
                  rel="noreferrer"
                  className="hb-btn hb-btn-ghost px-3.5 py-2"
                >
                  <ExternalLink aria-hidden="true" className="h-3.5 w-3.5 text-[var(--hb-brand)]" />
                  Cổng thông tin BV
                </a>
              </div>
            </>
          )}

          {tab === 'partners' && (
            <div className="space-y-5">
              {/* Central-Level Hospital Network */}
              <div>
                <div className="mb-3 flex items-center gap-2 border-b border-[var(--hb-line)] pb-2">
                  <Handshake aria-hidden="true" className="h-4 w-4 shrink-0 text-[var(--hb-brand)]" />
                  <h3 className="hb-title text-[15px] leading-snug">
                    Mạng lưới Đối tác Bệnh viện Tuyến Trung ương & Bệnh viện Vệ tinh
                  </h3>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {CENTRAL_HOSPITAL_PARTNERS.map((p) => (
                    <div
                      key={p.id}
                      className="hb-sheet-flat flex flex-col justify-between p-4"
                    >
                      <div>
                        <div className="hb-eyebrow text-[var(--hb-accent)]">
                          {p.tier}
                        </div>
                        <div className="hb-title mt-1.5 text-[15px] leading-snug">
                          {p.name}
                        </div>
                        <p className="hb-soft mt-1.5 text-xs leading-relaxed">
                          {p.scope}
                        </p>
                        <div className="hb-muted mt-2 text-[11px] leading-relaxed">
                          Chuyên khoa: {p.specialties.join(' · ')}
                        </div>
                      </div>
                      {onFocusBlock && (
                        <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[var(--hb-line)] pt-2.5">
                          <span className="hb-eyebrow mr-1">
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
                              className="hb-chip px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--hb-accent)]"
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
                <div className="mb-3 flex items-center gap-2 border-b border-[var(--hb-line)] pb-2">
                  <Cpu aria-hidden="true" className="h-4 w-4 shrink-0 text-[var(--hb-brand)]" />
                  <h3 className="hb-title text-[15px] leading-snug">
                    Hạ tầng Chuyển đổi số Y tế (EMR · HIS · LIS · PACS)
                  </h3>
                </div>
                <div className="hb-sheet-flat divide-y divide-[var(--hb-line)] overflow-hidden">
                  {DIGITAL_HEALTH_SYSTEMS.map((sys) => (
                    <div
                      key={sys.id}
                      className="flex flex-col justify-between gap-2 px-4 py-3 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-[2px] border border-[var(--hb-line-strong)] px-1.5 py-0.5 font-mono text-[11px] font-bold text-[var(--hb-brand)]">
                            {sys.code}
                          </span>
                          <span className="text-[13px] font-semibold text-[var(--hb-ink)]">
                            {sys.name}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--hb-gold)]">
                            <Award aria-hidden="true" className="h-3 w-3 shrink-0" />
                            {sys.badge}
                          </span>
                        </div>
                        <p className="hb-soft mt-1 text-xs leading-relaxed">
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
                          className="hb-chip shrink-0 self-start font-mono text-[11px] font-bold sm:self-center"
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
                <h3 className="hb-title mb-3 border-b border-[var(--hb-line)] pb-2 text-[15px] leading-snug">
                  Đối tác Thanh toán số, Bảo hiểm & Định danh Công dân (Bên thứ 5)
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {ECOSYSTEM_PARTNERS.map((ep) => (
                    <div
                      key={ep.id}
                      className="flex flex-col justify-between border-l-2 border-[var(--hb-gold)] bg-[var(--hb-surface-2)] py-2.5 pr-3 pl-3.5"
                    >
                      <div>
                        <div className="hb-eyebrow">
                          {ep.category}
                        </div>
                        <div className="mt-1 text-[13px] font-semibold text-[var(--hb-ink)]">
                          {ep.name}
                        </div>
                        <p className="hb-soft mt-1 text-xs leading-relaxed">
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
                          className="hb-link mt-2.5 self-start text-[11px]"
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
                <div className="mb-3 flex items-center justify-between gap-2 border-b border-[var(--hb-line)] pb-2">
                  <h3 className="hb-title text-[15px] leading-snug">
                    Quy trình đi khám 4 bước chuẩn tại Bệnh viện
                  </h3>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {PATIENT_CHECKUP_STEPS.map((item) => (
                    <div
                      key={item.step}
                      className="hb-sheet-flat flex flex-col justify-between p-4"
                    >
                      <div>
                        <div className="font-mono text-[11px] font-bold tracking-[0.08em] text-[var(--hb-accent)] uppercase">
                          Bước {item.step}
                        </div>
                        <div className="hb-title mt-1 text-[15px] leading-snug">
                          {item.title}
                        </div>
                        <p className="hb-soft mt-1.5 text-xs leading-relaxed">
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
                          className="hb-link mt-3 inline-flex items-center gap-1.5 self-start border-t border-[var(--hb-line)] pt-2.5 text-[11px]"
                        >
                          <Compass aria-hidden="true" className="h-3 w-3 shrink-0" />
                          Xem vị trí {item.blockLabel} trên 3D
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* 1948-2026 Timeline */}
              <div>
                <div className="mb-3 flex items-center justify-between gap-2 border-b border-[var(--hb-line)] pb-2">
                  <h3 className="hb-title text-[15px] leading-snug">
                    Chặng đường 78 năm xây dựng & phát triển (1948 – 2026)
                  </h3>
                </div>

                <div className="border-l-2 border-[var(--hb-brand)]">
                  {HOSPITAL_HISTORY_MILESTONES.map((m) => (
                    <div
                      key={m.year}
                      className="grid grid-cols-1 gap-1 border-b border-[var(--hb-line)] px-4 py-3 last:border-b-0 sm:grid-cols-[84px_1fr] sm:gap-4"
                    >
                      <div className="font-mono text-[13px] font-bold text-[var(--hb-brand)] tabular-nums">
                        {m.year}
                      </div>
                      <div>
                        <div className="text-[13px] leading-snug font-semibold text-[var(--hb-ink)]">{m.title}</div>
                        <p className="hb-soft mt-1 text-xs leading-relaxed">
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
                <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-[var(--hb-line)] pb-2">
                  <h3 className="hb-title flex items-center gap-2 text-[15px] leading-snug">
                    <Users aria-hidden="true" className="h-4 w-4 shrink-0 text-[var(--hb-brand)]" />
                    Ban Giám đốc Bệnh viện Đa khoa Hòa Bình ({HOSPITAL_LEADERSHIP_2026.length} lãnh đạo)
                  </h3>
                  <span className="hb-eyebrow">
                    Bấm khoa/phòng để bay tới tòa nhà 3D
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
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
                      className="flex flex-col justify-between rounded-[4px] border border-[var(--hb-line)] border-t-2 border-t-[var(--hb-brand)] bg-[var(--hb-surface-2)] p-3.5 text-left transition-colors hover:border-[var(--hb-line-strong)] hover:border-t-[var(--hb-accent)] hover:bg-[var(--hb-surface-3)]"
                    >
                      <div>
                        <div className="hb-eyebrow leading-snug whitespace-normal text-[var(--hb-brand)]">
                          {leader.role}
                        </div>
                        <div className="hb-title mt-1.5 text-sm leading-snug">
                          {leader.titleAndName}
                        </div>
                        <p className="hb-soft mt-1.5 text-xs leading-relaxed">
                          {leader.specialtyNote}
                        </p>
                      </div>
                      <div className="mt-3 border-t border-[var(--hb-line)] pt-2 font-mono text-[11px] font-bold text-[var(--hb-accent)]">
                        {leader.floorLabel} →
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* 27 Khoa Lâm sàng */}
              <div>
                <h3 className="mb-2.5 flex items-center gap-2 font-mono text-[11px] font-bold tracking-[0.1em] text-[var(--hb-accent)] uppercase">
                  <span aria-hidden="true" className="inline-block h-2 w-2 shrink-0 bg-[var(--hb-accent)]" />
                  Khối Lâm sàng ({HOSPITAL_PROFILE_2026.departmentsBreakdown.clinical.length} khoa)
                </h3>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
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
                        className="flex items-center justify-between gap-2 rounded-[3px] border border-[var(--hb-line)] bg-[var(--hb-surface)] px-2.5 py-1.5 text-left text-xs text-[var(--hb-ink)] transition-colors hover:border-[var(--hb-line-strong)] hover:bg-[var(--hb-surface-2)]"
                      >
                        <span className="min-w-0 truncate">
                          <span className="mr-1.5 font-mono text-[11px] text-[var(--hb-muted)] tabular-nums">
                            {i + 1}.
                          </span>
                          {d}
                        </span>
                        {loc && (
                          <span className="shrink-0 rounded-[2px] border border-[var(--hb-line)] bg-[var(--hb-surface-2)] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[var(--hb-accent)] tabular-nums">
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
                <h3 className="mb-2.5 flex items-center gap-2 font-mono text-[11px] font-bold tracking-[0.1em] text-[var(--hb-brand)] uppercase">
                  <span aria-hidden="true" className="inline-block h-2 w-2 shrink-0 bg-[var(--hb-brand)]" />
                  Khối Cận lâm sàng ({HOSPITAL_PROFILE_2026.departmentsBreakdown.paraclinical.length} khoa)
                </h3>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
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
                        className="flex items-center justify-between gap-2 rounded-[3px] border border-[var(--hb-line)] bg-[var(--hb-surface)] px-2.5 py-1.5 text-left text-xs text-[var(--hb-ink)] transition-colors hover:border-[var(--hb-line-strong)] hover:bg-[var(--hb-surface-2)]"
                      >
                        <span className="min-w-0 truncate">
                          <span className="mr-1.5 font-mono text-[11px] text-[var(--hb-muted)] tabular-nums">
                            {i + 1}.
                          </span>
                          {d}
                        </span>
                        {loc && (
                          <span className="shrink-0 rounded-[2px] border border-[var(--hb-line)] bg-[var(--hb-surface-2)] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[var(--hb-brand)] tabular-nums">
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
                <h3 className="mb-2.5 flex items-center gap-2 font-mono text-[11px] font-bold tracking-[0.1em] text-[var(--hb-ink-soft)] uppercase">
                  <span aria-hidden="true" className="inline-block h-2 w-2 shrink-0 bg-[var(--hb-muted)]" />
                  Khối Phòng chức năng ({HOSPITAL_PROFILE_2026.departmentsBreakdown.functional.length} phòng)
                </h3>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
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
                        className="flex items-center justify-between gap-2 rounded-[3px] border border-[var(--hb-line)] bg-[var(--hb-surface)] px-2.5 py-1.5 text-left text-xs text-[var(--hb-ink)] transition-colors hover:border-[var(--hb-line-strong)] hover:bg-[var(--hb-surface-2)]"
                      >
                        <span className="min-w-0 truncate">
                          <span className="mr-1.5 font-mono text-[11px] text-[var(--hb-muted)] tabular-nums">
                            {i + 1}.
                          </span>
                          {d}
                        </span>
                        {loc && (
                          <span className="shrink-0 rounded-[2px] border border-[var(--hb-line)] bg-[var(--hb-surface-2)] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[var(--hb-ink-soft)] tabular-nums">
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
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="hb-soft max-w-xl text-xs leading-relaxed">
                  Kết nối dữ liệu thực tế chuẩn kiến trúc 3D mở mái, Google Gemini AI, OpenStreetMap, OSRM và thời tiết miễn phí:
                </p>
                {onRefreshOsm && (
                  <button
                    type="button"
                    onClick={onRefreshOsm}
                    disabled={refreshingOsm}
                    className="hb-btn hb-btn-soft shrink-0 px-3 py-1.5 text-[11px]"
                  >
                    <RefreshCw aria-hidden="true" className={`h-3 w-3 ${refreshingOsm ? 'animate-spin' : ''}`} />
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
                  className="hb-sheet-flat flex flex-col items-start justify-between gap-2 px-4 py-3 sm:flex-row sm:gap-4"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-[13px] leading-snug font-semibold text-[var(--hb-ink)]">
                      <ShieldCheck aria-hidden="true" className="h-4 w-4 shrink-0 text-[var(--hb-brand)]" />
                      {item.name}
                    </div>
                    <div className="hb-soft mt-1 text-xs leading-relaxed">
                      {item.detail}
                    </div>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1.5 rounded-[3px] border border-[var(--hb-line)] bg-[var(--hb-surface-2)] px-2 py-1 font-mono text-[10px] font-semibold tracking-wide whitespace-nowrap text-[var(--hb-brand)]">
                    <span aria-hidden="true" className="inline-block h-1.5 w-1.5 rounded-full bg-[var(--hb-ok)]" />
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
