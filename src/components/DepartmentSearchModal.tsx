import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Building2, MapPin, Navigation, Search, X } from 'lucide-react';
import {
  CATEGORY_LABELS,
  type BlockCategory,
} from '../data/hospitalData';
import {
  searchHospitalDirectory,
  type DepartmentSearchHit,
} from '../utils/hospitalSearch';

interface DepartmentSearchModalProps {
  open: boolean;
  onClose: () => void;
  onSelectBlock: (blockId: string) => void;
  onRouteToBlock: (blockId: string) => void;
}

const CATEGORY_FILTERS: Array<{ key: BlockCategory | 'all'; label: string }> = [
  { key: 'all', label: 'Tất cả (33)' },
  { key: 'clinical', label: 'Khám & điều trị' },
  { key: 'admin', label: 'Hành chính' },
  { key: 'service', label: 'Phục vụ & gửi xe' },
  { key: 'utility', label: 'Kỹ thuật' },
];

const SUGGESTED_QUERIES = ['Tim mạch', 'Cấp cứu', 'Răng hàm mặt', 'Sản', 'MRI', 'BHYT'];

/**
 * Hospital directory search.
 *
 * Patients can type departmental names with or without Vietnamese diacritics
 * ("tim mach", "rang ham mat") and get both department-level hits (with floor
 * and building) and building-level hits in one ranked list.
 */
export function DepartmentSearchModal({
  open,
  onClose,
  onSelectBlock,
  onRouteToBlock,
}: DepartmentSearchModalProps) {
  const [query, setQuery] = useState('');
  const [catFilter, setCatFilter] = useState<BlockCategory | 'all'>('all');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const hits = useMemo(
    () =>
      open
        ? searchHospitalDirectory(query, { category: catFilter, limit: 80 })
        : [],
    [open, query, catFilter],
  );

  const departmentHits = hits.filter((h): h is DepartmentSearchHit => h.kind === 'department');
  const blockHits = hits.filter((h) => h.kind === 'block');

  if (!open) return null;

  const handleSelectDepartment = (hit: DepartmentSearchHit) => {
    onSelectBlock(hit.department.blockId);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="directory-search-title"
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-[rgba(8,20,17,0.64)] p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="hb-sheet flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden sm:max-h-[86vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Dòng chạy đầu trang — như đầu trang của một cuốn sổ tay */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-t-[3px] border-t-[var(--hb-brand)] border-b border-b-[var(--hb-line)] bg-[var(--hb-surface-2)] px-4 py-2 sm:px-5">
          <span className="hb-eyebrow truncate text-[var(--hb-ink-soft)]">Sổ tay chỉ dẫn · Hòa Bình</span>
          <span className="hb-eyebrow shrink-0 tabular-nums">Mục 01</span>
        </div>

        <div className="flex shrink-0 items-start justify-between gap-3 px-4 pb-4 pt-4 sm:px-5 sm:pb-5 sm:pt-5">
          <div className="min-w-0 flex-1">
            <h2 id="directory-search-title" className="hb-title text-[23px] leading-[1.15] sm:text-[27px]">
              Tra cứu khoa phòng và khối nhà
            </h2>
            <div className="relative mt-3">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-[var(--hb-brand)]"
                aria-hidden="true"
              />
              <input
                type="search"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Tìm khoa phòng hoặc khối nhà"
                placeholder="Gõ tên khoa hoặc mã tòa nhà (không cần dấu: tim mach, rang ham mat, B8...)"
                className="hb-input min-h-12 py-3 pl-11 pr-3 text-[15px] leading-snug sm:text-base"
              />
            </div>
          </div>
          <button
            type="button"
            aria-label="Đóng cửa sổ tra cứu"
            onClick={onClose}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[3px] border border-[var(--hb-line-strong)] text-[var(--hb-ink-soft)] transition-colors hover:bg-[var(--hb-surface-2)] hover:text-[var(--hb-ink)]"
          >
            <X className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
        </div>

        <div
          role="group"
          aria-label="Lọc theo loại khối"
          className="hb-scroll flex shrink-0 items-center gap-2 overflow-x-auto border-y border-[var(--hb-line)] bg-[var(--hb-surface-2)] px-4 py-2.5 sm:px-5"
        >
          {CATEGORY_FILTERS.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              aria-pressed={catFilter === key}
              onClick={() => setCatFilter(key)}
              className="hb-chip min-h-11 shrink-0 px-3 text-[12.5px] sm:min-h-9"
            >
              {label}
            </button>
          ))}
        </div>

        <div className="hb-scroll flex-1 overflow-y-auto">
          {!query.trim() && (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-2 border-b border-[var(--hb-line)] px-4 py-3 sm:px-5">
              <span className="hb-eyebrow mr-1 text-[var(--hb-ink-soft)]">Gợi ý:</span>
              {SUGGESTED_QUERIES.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setQuery(s)}
                  className="hb-chip min-h-10 px-2.5 text-[12px] font-medium sm:min-h-8"
                >
                  {s}
                </button>
              ))}
            </div>
          )}

          {hits.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <div aria-hidden="true" className="mx-auto mb-4 h-px w-12 bg-[var(--hb-line-strong)]" />
              <p className="hb-serif mx-auto max-w-md text-[18px] leading-snug text-[var(--hb-ink)] sm:text-[20px]">
                Không tìm thấy khoa phòng hoặc khối nhà phù hợp với &ldquo;{query}&rdquo;.
              </p>
              <p className="mx-auto mt-3 max-w-md text-[13px] leading-relaxed hb-muted">
                Thử gõ ngắn hơn (ví dụ &ldquo;tim&rdquo;, &ldquo;nhi&rdquo;, &ldquo;xet nghiem&rdquo;) hoặc chọn một gợi ý ở trên.
              </p>
            </div>
          ) : (
            <div aria-live="polite" aria-atomic="false">
              {departmentHits.length > 0 && (
                <div>
                  <div className="sticky top-0 z-10 border-b border-[var(--hb-line-strong)] bg-[var(--hb-surface-2)] px-4 py-2 sm:px-5">
                    <div className="hb-rule-label text-[11px] text-[var(--hb-ink-soft)]">
                      Khoa / phòng ban ({departmentHits.length})
                    </div>
                  </div>
                  <ul>
                    {departmentHits.map((hit) => {
                      const dept = hit.department;
                      return (
                        <li
                          key={`${dept.blockId}-${dept.name}`}
                          className="group flex flex-col gap-2.5 border-b border-[var(--hb-line)] px-4 py-3.5 transition-colors last:border-b-0 hover:bg-[var(--hb-surface-2)] sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-5"
                        >
                          <button
                            type="button"
                            onClick={() => handleSelectDepartment(hit)}
                            className="min-w-0 flex-1 rounded-[2px] text-left"
                          >
                            <span className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                              <span className="shrink-0 font-mono text-[13px] font-bold tracking-wide text-[var(--hb-accent)]">
                                {dept.blockCode}
                              </span>
                              <span className="hb-title text-[16px] leading-snug transition-colors group-hover:text-[var(--hb-brand)] sm:text-[17px]">
                                {dept.name}
                              </span>
                            </span>
                            <span className="mt-1 flex items-start gap-1.5 text-[12.5px] leading-snug hb-muted">
                              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span>
                                {dept.floorLabel} · {dept.blockName}
                              </span>
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onRouteToBlock(dept.blockId);
                              onClose();
                            }}
                            className="hb-btn hb-btn-ghost min-h-11 shrink-0 gap-1.5 self-start px-3.5 text-[13px] sm:self-center"
                          >
                            <Navigation className="h-4 w-4 shrink-0 text-[var(--hb-brand)]" aria-hidden="true" />
                            Đường vào
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {blockHits.length > 0 && (
                <div>
                  <div className="sticky top-0 z-10 border-b border-[var(--hb-line-strong)] bg-[var(--hb-surface-2)] px-4 py-2 sm:px-5">
                    <div className="hb-rule-label text-[11px] text-[var(--hb-ink-soft)]">
                      Khối nhà ({blockHits.length})
                    </div>
                  </div>
                  <ul>
                    {blockHits.map((hit) =>
                      hit.kind === 'block' ? (
                        <li
                          key={hit.block.id}
                          className="group flex flex-col gap-2.5 border-b border-[var(--hb-line)] px-4 py-3.5 transition-colors last:border-b-0 hover:bg-[var(--hb-surface-2)] sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-5"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onSelectBlock(hit.block.id);
                              onClose();
                            }}
                            className="min-w-0 flex-1 rounded-[2px] text-left"
                          >
                            <span className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                              <span className="shrink-0 font-mono text-[13px] font-bold tracking-wide text-[var(--hb-accent)]">
                                {hit.block.code}
                              </span>
                              <span className="hb-title text-[16px] leading-snug transition-colors group-hover:text-[var(--hb-brand)] sm:text-[17px]">
                                {hit.block.name}
                              </span>
                              <span className="whitespace-nowrap font-mono text-[11px] font-semibold uppercase tracking-[0.06em] hb-muted">
                                · {hit.block.floors} tầng
                              </span>
                            </span>
                            <span className="mt-1 flex items-start gap-1.5 text-[12.5px] leading-snug hb-muted">
                              <Building2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span>
                                {CATEGORY_LABELS[hit.block.category]} · {hit.block.summary}
                              </span>
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onRouteToBlock(hit.block.id);
                              onClose();
                            }}
                            className="hb-btn hb-btn-ghost min-h-11 shrink-0 gap-1.5 self-start px-3.5 text-[13px] sm:self-center"
                          >
                            <Navigation className="h-4 w-4 shrink-0 text-[var(--hb-brand)]" aria-hidden="true" />
                            Đường vào
                          </button>
                        </li>
                      ) : null,
                    )}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="hb-panel-foot flex shrink-0 items-center justify-between gap-3 px-4 py-3 sm:px-5">
          <span className="flex items-center gap-2 text-[12px] leading-snug hb-muted">
            <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Tìm được 45 khoa phòng chính thức và 33 khối nhà
          </span>
          <kbd className="hb-kbd shrink-0">Esc</kbd>
        </div>
      </div>
    </div>
  );
}
