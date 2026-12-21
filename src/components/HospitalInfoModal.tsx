import { useEffect, useState } from 'react';
import {
  Building2,
  CloudSun,
  ExternalLink,
  Globe,
  MapPin,
  Phone,
  RefreshCw,
  ShieldCheck,
  Wind,
  X,
} from 'lucide-react';
import { HOSPITAL_PROFILE_2026 } from '../data/hospitalData';
import {
  describeAqiVi,
  type LiveWeatherInfo,
  type ThirdPartyServiceStatus,
} from '../services/realWorldData';
import { CAMPUS_GEO_ORIGIN } from '../utils/geoProjection';

interface HospitalInfoModalProps {
  open: boolean;
  onClose: () => void;
  weather: LiveWeatherInfo | null;
  serviceStatus: ThirdPartyServiceStatus;
  osmPoiCount: number;
  onRefreshOsm?: () => void;
  refreshingOsm?: boolean;
}

export function HospitalInfoModal({
  open,
  onClose,
  weather,
  serviceStatus,
  osmPoiCount,
  onRefreshOsm,
  refreshingOsm = false,
}: HospitalInfoModalProps) {
  const [tab, setTab] = useState<'overview' | 'departments' | 'sources'>('overview');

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
      aria-label="Hồ sơ thực tế 12/2026 và liên kết dữ liệu miễn phí"
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-950/45 p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-sky-700">
              {HOSPITAL_PROFILE_2026.grade} · {HOSPITAL_PROFILE_2026.updatedLabel}
            </div>
            <h2 className="mt-0.5 text-lg font-bold text-slate-900">
              {HOSPITAL_PROFILE_2026.officialName}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {HOSPITAL_PROFILE_2026.address2026}
            </p>
          </div>
          <button
            type="button"
            aria-label="Đóng hồ sơ bệnh viện"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1.5 border-b border-slate-200 bg-slate-50 px-5 py-2">
          {[
            { id: 'overview', label: 'Tổng quan 12/2026' },
            { id: 'departments', label: `45 Khoa & Phòng` },
            { id: 'sources', label: 'Liên kết bên thứ 3 miễn phí' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                tab === t.id
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-200/70'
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
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="text-[11px] font-medium text-slate-500">Giường thực kê</div>
                  <div className="mt-1 text-lg font-bold text-slate-900 tabular-nums">
                    {HOSPITAL_PROFILE_2026.actualBeds}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Kế hoạch: {HOSPITAL_PROFILE_2026.plannedBeds}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="text-[11px] font-medium text-slate-500">Cơ cấu khoa phòng</div>
                  <div className="mt-1 text-lg font-bold text-slate-900 tabular-nums">
                    {HOSPITAL_PROFILE_2026.totalDepartments}
                  </div>
                  <div className="text-[11px] text-slate-500">10 P · 27 LS · 8 CLS</div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="text-[11px] font-medium text-slate-500">Khối nhà & Cầu nối</div>
                  <div className="mt-1 text-lg font-bold text-slate-900 tabular-nums">
                    33 / 7
                  </div>
                  <div className="text-[11px] text-slate-500">
                    ~{HOSPITAL_PROFILE_2026.campusAreaHa} ha · 179×209 m
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="text-[11px] font-medium text-slate-500">Cao độ địa hình</div>
                  <div className="mt-1 text-lg font-bold text-slate-900 tabular-nums">
                    {weather?.elevationMeters ?? 28} m
                  </div>
                  <div className="text-[11px] text-slate-500">Open-Meteo DEM</div>
                </div>
              </div>

              {/* Live Weather & Air Quality Card */}
              <div className="rounded-xl border border-sky-200 bg-sky-50/60 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-sky-900">
                    <CloudSun className="h-4 w-4 text-sky-700" />
                    Thời tiết & Không khí trực tiếp tại khuôn viên bệnh viện
                  </div>
                  <span className="text-[11px] font-medium text-sky-700">
                    {weather ? weather.source : 'Đang đồng bộ Open-Meteo...'}
                  </span>
                </div>
                {weather ? (
                  <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    <div>
                      <div className="text-slate-500">Nhiệt độ</div>
                      <div className="font-bold text-slate-900">
                        {weather.temperatureC}°C · {weather.weatherLabel}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Độ ẩm & Gió</div>
                      <div className="font-bold text-slate-900 flex items-center gap-1">
                        <Wind className="h-3.5 w-3.5 text-sky-700" />
                        {weather.humidityPct}% · {weather.windKmh} km/h
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Chỉ số US AQI</div>
                      <div className="font-bold text-slate-900">
                        {weather.usAqi ?? '—'} ({aqiMeta.label})
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Bụi mịn PM2.5 / UV</div>
                      <div className="font-bold text-slate-900">
                        {weather.pm25 ?? '—'} µg/m³ · UV {weather.uvIndex ?? '—'}
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-slate-600">
                    Đang tải thông số khí tượng thực tế từ Open-Meteo (GMT+7)...
                  </p>
                )}
              </div>

              {/* Official contact & address */}
              <div className="space-y-2 rounded-xl border border-slate-200 p-3.5 text-xs">
                <div className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                  <div>
                    <div className="font-semibold text-slate-900">
                      {HOSPITAL_PROFILE_2026.address2026}
                    </div>
                    <div className="text-slate-500">
                      Địa chỉ trước sáp nhập: {HOSPITAL_PROFILE_2026.legacyAddress}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2.5">
                  <Phone className="h-4 w-4 shrink-0 text-emerald-700" />
                  <div>
                    <span className="text-slate-500">Tổng đài CSKH / Hướng dẫn: </span>
                    <a
                      href={`tel:${HOSPITAL_PROFILE_2026.hotline.replace(/\./g, '')}`}
                      className="font-bold text-slate-900 hover:underline"
                    >
                      {HOSPITAL_PROFILE_2026.hotline}
                    </a>
                    <span className="ml-2 text-slate-500">· {HOSPITAL_PROFILE_2026.workingHours}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2.5">
                  <Building2 className="h-4 w-4 shrink-0 text-sky-700" />
                  <div className="text-slate-600">
                    Tọa độ chuẩn OSM (way #{HOSPITAL_PROFILE_2026.osmWayId}):{' '}
                    <span className="font-mono font-semibold text-slate-900">
                      {CAMPUS_GEO_ORIGIN.lat.toFixed(5)}°N, {CAMPUS_GEO_ORIGIN.lng.toFixed(5)}°E
                    </span>
                  </div>
                </div>
              </div>

              {/* Quick external links */}
              <div className="flex flex-wrap gap-2">
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${CAMPUS_GEO_ORIGIN.lat},${CAMPUS_GEO_ORIGIN.lng}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Mở Google Maps
                </a>
                <a
                  href={`https://www.openstreetmap.org/way/${HOSPITAL_PROFILE_2026.osmWayId}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  <Globe className="h-3.5 w-3.5 text-sky-700" />
                  Xem thửa đất trên OpenStreetMap
                </a>
                <a
                  href={HOSPITAL_PROFILE_2026.website}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  <ExternalLink className="h-3.5 w-3.5 text-emerald-700" />
                  Cổng thông tin Bệnh viện
                </a>
              </div>
            </>
          )}

          {tab === 'departments' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wide text-red-700 mb-2">
                  Khối Lâm sàng ({HOSPITAL_PROFILE_2026.departmentsBreakdown.clinical.length} khoa)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {HOSPITAL_PROFILE_2026.departmentsBreakdown.clinical.map((d, i) => (
                    <div
                      key={d}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800"
                    >
                      <span className="mr-1.5 font-mono text-[11px] text-slate-400">{i + 1}.</span>
                      {d}
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wide text-sky-700 mb-2">
                  Khối Cận lâm sàng ({HOSPITAL_PROFILE_2026.departmentsBreakdown.paraclinical.length} khoa)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {HOSPITAL_PROFILE_2026.departmentsBreakdown.paraclinical.map((d, i) => (
                    <div
                      key={d}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800"
                    >
                      <span className="mr-1.5 font-mono text-[11px] text-slate-400">{i + 1}.</span>
                      {d}
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700 mb-2">
                  Khối Phòng chức năng ({HOSPITAL_PROFILE_2026.departmentsBreakdown.functional.length} phòng)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {HOSPITAL_PROFILE_2026.departmentsBreakdown.functional.map((d, i) => (
                    <div
                      key={d}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800"
                    >
                      <span className="mr-1.5 font-mono text-[11px] text-slate-400">{i + 1}.</span>
                      {d}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'sources' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-slate-600">
                  Tự động kết nối 100% dịch vụ bản đồ, địa hình, định tuyến và thời tiết miễn phí (không cần khóa API trả phí):
                </p>
                {onRefreshOsm && (
                  <button
                    type="button"
                    onClick={onRefreshOsm}
                    disabled={refreshingOsm}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                  >
                    <RefreshCw className={`h-3 w-3 ${refreshingOsm ? 'animate-spin' : ''}`} />
                    {refreshingOsm ? 'Đang đồng bộ...' : 'Cập nhật OSM'}
                  </button>
                )}
              </div>
              {[
                {
                  name: 'OpenStreetMap & Overpass API',
                  detail: `120 công trình lân cận 3D, 69 tuyến đường thực tế, ranh giới thửa đất #988243339 & ${osmPoiCount} tiện ích quanh viện`,
                  status: serviceStatus.osmOverpass === 'live' ? 'Đồng bộ trực tiếp' : 'Dữ liệu chuẩn OSM',
                },
                {
                  name: 'Esri World Imagery & Reference',
                  detail: 'Ảnh vệ tinh độ phân giải cao zoom 17 phủ trực tiếp 1:1 lên nền địa hình 3D và bản đồ GIS',
                  status: serviceStatus.esriSatellite === 'live' ? 'Đã phủ vệ tinh 3D' : 'Sẵn sàng',
                },
                {
                  name: 'Project-OSRM Public Routing',
                  detail: 'Tính tuyến thực tế theo đường phố cho Ô tô, Xe máy và Đi bộ nối liền vào cổng & nội viện 3D',
                  status: serviceStatus.osrmRouting === 'live' ? 'Tuyến OSRM trực tiếp' : 'Tuyến chuẩn dự phòng',
                },
                {
                  name: 'Nominatim OpenStreetMap Geocoder',
                  detail: 'Tìm kiếm địa chỉ xuất phát thực tế tại Hòa Bình / Phú Thọ và định vị ngược khi chấm trên bản đồ',
                  status: 'Miễn phí · Trực tuyến',
                },
                {
                  name: 'Open-Meteo Weather, Air Quality & Elevation',
                  detail: 'Nhiệt độ, độ ẩm, gió, chỉ số US AQI, PM2.5, UV và cao độ thực tế (28 m) cập nhật GMT+7',
                  status: serviceStatus.openMeteo === 'live' ? 'Đang cập nhật trực tiếp' : 'Sẵn sàng',
                },
              ].map((item) => (
                <div
                  key={item.name}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                      {item.name}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-600 leading-relaxed">
                      {item.detail}
                    </div>
                  </div>
                  <span className="shrink-0 rounded-lg bg-white border border-slate-200 px-2 py-1 text-[10px] font-semibold text-slate-700">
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
