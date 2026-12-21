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
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-950/50 p-3 backdrop-blur-xs sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/60 bg-white/95 shadow-2xl backdrop-blur-xl dark:border-slate-700/80 dark:bg-slate-900/95"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-slate-200/80 px-4 py-3 dark:border-slate-800">
          <Search className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          <h2 id="directory-search-title" className="sr-only">
            Tra cứu khoa phòng và khối nhà
          </h2>
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Tìm khoa phòng hoặc khối nhà"
            placeholder="Gõ tên khoa hoặc mã tòa nhà (không cần dấu: tim mach, rang ham mat, B8...)"
            className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none dark:text-white dark:placeholder:text-slate-400"
          />
          <button
            type="button"
            aria-label="Đóng cửa sổ tra cứu"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div
          role="group"
          aria-label="Lọc theo loại khối"
          className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-200/80 px-4 py-2 dark:border-slate-800"
        >
          {CATEGORY_FILTERS.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              aria-pressed={catFilter === key}
              onClick={() => setCatFilter(key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                catFilter === key
                  ? 'bg-slate-900 text-white dark:bg-sky-600'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="hb-scroll flex-1 overflow-y-auto">
          {!query.trim() && (
            <div className="border-b border-slate-100 px-4 py-2.5 dark:border-slate-800">
              <span className="mr-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Gợi ý:
              </span>
              {SUGGESTED_QUERIES.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setQuery(s)}
                  className="mb-1 mr-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition-colors hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  {s}
                </button>
              ))}
            </div>
          )}

          {hits.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              <p>
                Không tìm thấy khoa phòng hoặc khối nhà phù hợp với &ldquo;{query}&rdquo;.
              </p>
              <p className="mt-1.5 text-xs">
                Thử gõ ngắn hơn (ví dụ &ldquo;tim&rdquo;, &ldquo;nhi&rdquo;, &ldquo;xet nghiem&rdquo;) hoặc chọn một gợi ý ở trên.
              </p>
            </div>
          ) : (
            <div aria-live="polite" aria-atomic="false">
              {departmentHits.length > 0 && (
                <div>
                  <div className="sticky top-0 z-10 bg-white/95 px-4 py-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500 backdrop-blur dark:bg-slate-900/95 dark:text-slate-400">
                    Khoa / phòng ban ({departmentHits.length})
                  </div>
                  <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                    {departmentHits.map((hit) => {
                      const dept = hit.department;
                      return (
                        <li
                          key={`${dept.blockId}-${dept.name}`}
                          className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/70"
                        >
                          <button
                            type="button"
                            onClick={() => handleSelectDepartment(hit)}
                            className="min-w-0 flex-1 text-left"
                          >
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-sm font-bold text-rose-600 dark:text-rose-400">
                                {dept.blockCode}
                              </span>
                              <span className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                                {dept.name}
                              </span>
                            </div>
                            <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                              <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                              <span className="truncate">
                                {dept.floorLabel} · {dept.blockName}
                              </span>
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onRouteToBlock(dept.blockId);
                              onClose();
                            }}
                            className="flex shrink-0 items-center gap-1.5 rounded-xl bg-sky-50 px-3 py-2 text-xs font-semibold whitespace-nowrap text-sky-800 hover:bg-sky-100 dark:bg-sky-950/70 dark:text-sky-300 dark:hover:bg-sky-900/70"
                          >
                            <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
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
                  <div className="sticky top-0 z-10 bg-white/95 px-4 py-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500 backdrop-blur dark:bg-slate-900/95 dark:text-slate-400">
                    Khối nhà ({blockHits.length})
                  </div>
                  <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                    {blockHits.map((hit) =>
                      hit.kind === 'block' ? (
                        <li
                          key={hit.block.id}
                          className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/70"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onSelectBlock(hit.block.id);
                              onClose();
                            }}
                            className="min-w-0 flex-1 text-left"
                          >
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-sm font-bold text-rose-600 dark:text-rose-400">
                                {hit.block.code}
                              </span>
                              <span className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                                {hit.block.name}
                              </span>
                              <span className="whitespace-nowrap text-xs text-slate-500 dark:text-slate-400">
                                · {hit.block.floors} tầng
                              </span>
                            </div>
                            <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                              <Building2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                              <span className="truncate">
                                {CATEGORY_LABELS[hit.block.category]} · {hit.block.summary}
                              </span>
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onRouteToBlock(hit.block.id);
                              onClose();
                            }}
                            className="flex shrink-0 items-center gap-1.5 rounded-xl bg-sky-50 px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-sky-800 hover:bg-sky-100 dark:bg-sky-950/70 dark:text-sky-300 dark:hover:bg-sky-900/70"
                          >
                            <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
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

        <div className="flex items-center justify-between gap-2 border-t border-slate-200/80 px-4 py-2 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <span className="flex items-center gap-1">
            <ArrowRight className="h-3 w-3" aria-hidden="true" />
            Tìm được 45 khoa phòng chính thức và 33 khối nhà
          </span>
          <kbd className="rounded border border-slate-300 px-1.5 py-0.5 font-mono text-[10px] dark:border-slate-600">
            Esc
          </kbd>
        </div>
      </div>
    </div>
  );
}
