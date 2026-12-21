import {
  AlertCircle,
  CalendarCheck2,
  Clock,
  Layers,
  Navigation,
  Phone,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  HOSPITAL_GATES,
  HOSPITAL_LEADERSHIP_2026,
  HOSPITAL_PROFILE_2026,
  type HospitalBlock,
} from '../data/hospitalData';
import { getBlockOperatingInfo } from '../utils/operatingHours';

interface BuildingInspectorProps {
  block: HospitalBlock | null;
  onClose: () => void;
  onRouteToBlock: (blockId: string) => void;
  onOpenBooking: (blockId: string) => void;
  onOpenAiVoice?: (blockId: string) => void;
}

export function BuildingInspector({
  block,
  onClose,
  onRouteToBlock,
  onOpenBooking,
  onOpenAiVoice,
}: BuildingInspectorProps) {
  if (!block) return null;

  const preferredGate = HOSPITAL_GATES[block.preferredGate];
  const operating = getBlockOperatingInfo(block.id);
  const totalUnitCount = block.floorDetails.reduce((acc, f) => acc + f.departments.length, 0);

  return (
    <section
      aria-label={`Thông tin ${block.name}`}
      className="hb-sheet hb-rise fixed bottom-20 left-3.5 md:left-[72px] z-[850] flex max-h-[calc(100vh-176px)] w-[356px] max-w-[calc(100vw-28px)] flex-col overflow-hidden"
    >
      {/* Masthead rule: pine + ochre */}
      <div className="flex h-[3px] shrink-0" aria-hidden="true">
        <span className="h-full w-[76%]" style={{ backgroundColor: 'var(--hb-brand)' }} />
        <span className="h-full flex-1" style={{ backgroundColor: 'var(--hb-gold)' }} />
      </div>

      {/* Header — catalogue entry for one building */}
      <div
        className="hb-panel-head flex items-start justify-between gap-3"
        style={{ backgroundColor: 'var(--hb-surface-2)' }}
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px]">
            <span
              className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em]"
              style={{ color: 'var(--hb-muted)' }}
            >
              {CATEGORY_LABELS[block.category]}
            </span>
            <span aria-hidden="true" style={{ color: 'var(--hb-line-strong)' }}>
              ·
            </span>
            <span
              className="font-mono text-[10.5px] font-medium tabular-nums whitespace-nowrap"
              style={{ color: 'var(--hb-ink-soft)' }}
            >
              {block.floors} tầng · {totalUnitCount} đơn vị
            </span>
          </div>

          <h3 className="hb-display mt-1.5 text-[21px] leading-[1.18]">
            <span
              className="mr-1.5 inline-flex items-center align-middle font-mono text-[13px] font-bold tracking-[0.04em]"
              style={{
                color: 'var(--hb-accent)',
                border: '1px solid var(--hb-accent)',
                borderRadius: '2px',
                padding: '2px 5px',
                lineHeight: 1.15,
              }}
            >
              {block.code}
            </span>
            <span className="align-middle">{block.name}</span>
          </h3>

          <div
            className="mt-2.5 flex items-start gap-1.5 text-[11.5px] leading-snug"
            style={{ color: 'var(--hb-ink-soft)' }}
          >
            <Clock
              className="mt-0.5 h-3.5 w-3.5 shrink-0"
              aria-hidden="true"
              style={{ color: 'var(--hb-brand)' }}
            />
            <span className="leading-snug">
              <span
                className="mr-1.5 inline-block rounded-[2px] border px-1.5 py-px align-baseline font-mono text-[9.5px] font-semibold uppercase tracking-[0.08em]"
                style={
                  operating.open24h
                    ? {
                        backgroundColor: 'var(--hb-ok-soft)',
                        borderColor: 'var(--hb-ok)',
                        color: 'var(--hb-ok)',
                      }
                    : {
                        backgroundColor: 'var(--hb-surface)',
                        borderColor: 'var(--hb-line-strong)',
                        color: 'var(--hb-ink-soft)',
                      }
                }
              >
                {operating.badge}
              </span>
              {operating.schedule}
            </span>
          </div>

          {operating.note && (
            <div
              className="hb-notice hb-notice-gold mt-2.5 flex items-start gap-1.5 px-2.5 py-2 text-[11.5px] leading-snug"
            >
              <AlertCircle
                className="mt-0.5 h-3.5 w-3.5 shrink-0"
                aria-hidden="true"
                style={{ color: 'var(--hb-gold)' }}
              />
              <span>{operating.note}</span>
            </div>
          )}
        </div>

        <button
          type="button"
          aria-label="Đóng thông tin khối nhà"
          onClick={onClose}
          className="hb-btn hb-btn-ghost h-11 w-11 shrink-0 p-0 hover:bg-[var(--hb-surface-3)] sm:h-8 sm:w-8"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="hb-scroll hb-selectable flex-1 overflow-y-auto px-4 py-4 space-y-4">
        <p
          className="text-[13px] leading-[1.65]"
          style={{ color: 'var(--hb-ink-soft)' }}
        >
          {block.summary}
        </p>

        {/* Official Leadership highlight on A1 */}
        {block.id === 'A1' && (
          <div
            className="space-y-2 rounded-[4px] border p-3"
            style={{
              backgroundColor: 'var(--hb-gold-soft)',
              borderColor: 'var(--hb-line)',
              borderLeft: '3px solid var(--hb-gold)',
            }}
          >
            <div
              className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em]"
              style={{ color: 'var(--hb-gold)' }}
            >
              <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Ban Giám đốc Bệnh viện (Tầng 3)
            </div>
            <div className="space-y-1.5">
              {HOSPITAL_LEADERSHIP_2026.map((leader) => (
                <div key={leader.id} className="text-[11.5px] leading-snug">
                  <span className="hb-serif font-semibold" style={{ color: 'var(--hb-ink)' }}>
                    {leader.titleAndName}
                  </span>
                  <span style={{ color: 'var(--hb-muted)' }}> · {leader.role}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Floor-by-floor directory — ruled like a ledger */}
        <div>
          <div className="mb-2 flex items-center gap-2">
            <span className="hb-rule-label min-w-0 flex-1">
              <Layers
                className="h-3.5 w-3.5 shrink-0"
                aria-hidden="true"
                style={{ color: 'var(--hb-brand)' }}
              />
              <span className="truncate">Phân bổ khoa, phòng ban theo tầng</span>
            </span>
            <span
              className="shrink-0 font-mono text-[10.5px] font-medium tabular-nums"
              style={{ color: 'var(--hb-muted)' }}
            >
              {block.floors} tầng
            </span>
          </div>

          <div
            className="overflow-hidden rounded-[4px] border"
            style={{ backgroundColor: 'var(--hb-surface)', borderColor: 'var(--hb-line)' }}
          >
            {block.floorDetails.map((f) => (
              <div
                key={f.floor}
                className="grid grid-cols-[72px_1fr] gap-2 border-b px-3 py-2.5 last:border-b-0"
                style={{ borderColor: 'var(--hb-line)' }}
              >
                <div
                  className="border-r pr-2 font-mono text-[10.5px] font-semibold leading-[1.7] uppercase tracking-[0.04em] tabular-nums"
                  style={{ borderColor: 'var(--hb-line)', color: 'var(--hb-brand)' }}
                >
                  {f.label}
                </div>
                <div className="space-y-0.5 text-[12.5px] leading-[1.55]">
                  {f.departments.map((d, i) => (
                    <div key={i} style={{ color: 'var(--hb-ink-soft)' }}>
                      {d}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {block.note && (
          <p
            className="border-l-2 pl-2.5 text-[11.5px] leading-relaxed"
            style={{ borderColor: 'var(--hb-line-strong)', color: 'var(--hb-muted)' }}
          >
            {block.note}
          </p>
        )}
      </div>

      {/* Sticky Primary & Quick Action Cluster */}
      <div className="hb-panel-foot shrink-0 space-y-2 px-4 py-3">
        <button
          type="button"
          onClick={() => onRouteToBlock(block.id)}
          className="hb-btn hb-btn-primary min-h-11 w-full gap-2 px-3.5 py-2.5 text-[12.5px] leading-snug"
        >
          <Navigation className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Dẫn đường 3D tới {block.code} ({preferredGate.shortName})
        </button>

        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => onOpenBooking(block.id)}
            className="hb-btn hb-btn-soft min-h-11 gap-1.5 px-2 py-2 text-[11.5px] leading-tight"
          >
            <CalendarCheck2
              className="h-3.5 w-3.5 shrink-0"
              aria-hidden="true"
              style={{ color: 'var(--hb-brand)' }}
            />
            Đặt lịch
          </button>
          {onOpenAiVoice && (
            <button
              type="button"
              onClick={() => onOpenAiVoice(block.id)}
              className="hb-btn hb-btn-soft min-h-11 gap-1.5 px-2 py-2 text-[11.5px] leading-tight"
            >
              <Volume2
                className="h-3.5 w-3.5 shrink-0"
                aria-hidden="true"
                style={{ color: 'var(--hb-gold)' }}
              />
              Nghe AI
            </button>
          )}
          <a
            href={`tel:${HOSPITAL_PROFILE_2026.hotline.replace(/\./g, '')}`}
            className="hb-btn min-h-11 gap-1.5 border-[color:var(--hb-accent)] bg-[var(--hb-accent-soft)] px-2 py-2 text-[11.5px] font-semibold leading-tight text-[color:var(--hb-accent)] transition-colors hover:bg-[var(--hb-accent)] hover:text-[color:var(--hb-on-accent)]"
          >
            <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Cấp cứu
          </a>
        </div>
      </div>
    </section>
  );
}
