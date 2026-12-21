import {
  DEPARTMENT_BLOCK_MAP,
  HOSPITAL_BLOCKS,
  HOSPITAL_GATES,
  HOSPITAL_PROFILE_2026,
  type BlockCategory,
  type GateId,
  type HospitalBlock,
} from '../data/hospitalData';

/**
 * Vietnamese-aware search helpers for the hospital directory.
 *
 * Patients type fast on phones and usually drop the diacritics ("tim mach",
 * "rang ham mat", "cap cuu"), or they type the official department name that is
 * only present in HOSPITAL_PROFILE_2026.departmentsBreakdown / the 3D floor plans.
 * This module normalises both sides of the comparison and ranks results so the
 * closest, most useful destination is always first.
 */

const VIETNAMESE_D_MAP: Record<string, string> = {
  đ: 'd',
  Đ: 'd',
};

/**
 * Fold a Vietnamese string into a diacritic-free, lower-case, single-spaced form.
 * "Khoa Răng – Hàm – Mặt" -> "khoa rang ham mat"
 */
export function normalizeVietnamese(input: string): string {
  if (!input) return '';
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, (ch) => VIETNAMESE_D_MAP[ch] ?? 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

export interface DepartmentEntry {
  /** Official department name as published by the hospital */
  name: string;
  blockId: string;
  blockCode: string;
  blockName: string;
  floorLabel: string;
  category: BlockCategory;
  /** Where the mapping comes from, useful for transparency in the UI */
  source: 'official-map' | 'floor-plan';
}

export interface DepartmentSearchHit {
  kind: 'department';
  department: DepartmentEntry;
  score: number;
}

export interface BlockSearchHit {
  kind: 'block';
  block: HospitalBlock;
  score: number;
}

export type HospitalSearchHit = DepartmentSearchHit | BlockSearchHit;

const BLOCK_BY_ID = new Map(HOSPITAL_BLOCKS.map((b) => [b.id, b]));

function toEntry(
  name: string,
  blockId: string,
  floorLabel: string,
  source: DepartmentEntry['source'],
): DepartmentEntry | null {
  const block = BLOCK_BY_ID.get(blockId);
  if (!block) return null;
  return {
    name,
    blockId,
    blockCode: block.code,
    blockName: block.name,
    floorLabel,
    category: block.category,
    source,
  };
}

let cachedDirectory: DepartmentEntry[] | null = null;

/**
 * Build the full department directory by combining the official 45-department
 * mapping with the floor-by-floor plan of all 33 blocks (deduplicated).
 */
export function buildDepartmentDirectory(): DepartmentEntry[] {
  if (cachedDirectory) return cachedDirectory;

  const entries: DepartmentEntry[] = [];
  const seen = new Set<string>();

  const push = (entry: DepartmentEntry | null) => {
    if (!entry) return;
    // Một khoa có thể trải nhiều tầng trong cùng một khối (vd. VLTL–PHCN ở B5 T1–T2):
    // gộp theo tên + khối, giữ nhãn tầng đầu tiên đã có (thường là từ DEPARTMENT_BLOCK_MAP).
    const key = normalizeVietnamese(`${entry.name}|${entry.blockId}`);
    if (seen.has(key)) return;
    seen.add(key);
    entries.push(entry);
  };

  for (const [name, info] of Object.entries(DEPARTMENT_BLOCK_MAP)) {
    push(toEntry(name, info.blockId, info.floorLabel, 'official-map'));
  }

  for (const block of HOSPITAL_BLOCKS) {
    for (const floor of block.floorDetails) {
      for (const dept of floor.departments) {
        push(toEntry(dept, block.id, floor.label, 'floor-plan'));
      }
    }
  }

  cachedDirectory = entries;
  return entries;
}

/** All department names from HOSPITAL_PROFILE_2026 (45 official units). */
export function getOfficialDepartments(): string[] {
  const { functional, clinical, paraclinical } =
    HOSPITAL_PROFILE_2026.departmentsBreakdown;
  return [...functional, ...clinical, ...paraclinical];
}

/**
 * Score a query against a candidate string. Higher is better, 0 means no match.
 * Exact code / exact department wins; token-prefix and substring matches follow.
 */
function scoreCandidate(queryNorm: string, candidateNorm: string, isCode: boolean): number {
  if (!queryNorm || !candidateNorm) return 0;
  if (queryNorm === candidateNorm) return isCode ? 120 : 100;

  if (isCode) {
    // "b8" should match "b8" but not every string merely containing "b8".
    return candidateNorm.startsWith(queryNorm) ? 80 : 0;
  }

  if (candidateNorm.startsWith(queryNorm)) return 70;

  const tokens = queryNorm.split(' ').filter(Boolean);
  const candTokens = candidateNorm.split(' ');
  if (tokens.every((t) => candTokens.some((c) => c.startsWith(t)))) {
    return 55 - Math.max(0, candTokens.length - tokens.length);
  }
  if (candidateNorm.includes(queryNorm)) return 40;
  if (tokens.every((t) => candidateNorm.includes(t))) return 25;
  return 0;
}

export interface SearchDirectoryOptions {
  category?: BlockCategory | 'all';
  /** Only return department hits, bundle hits, or both (default) */
  kind?: 'all' | 'department' | 'block';
  limit?: number;
}

/**
 * Search the hospital directory with Vietnamese diacritic-insensitive matching.
 * Empty query returns the 33 blocks (same behaviour as searchHospitalBlocks).
 */
export function searchHospitalDirectory(
  query: string,
  options: SearchDirectoryOptions = {},
): HospitalSearchHit[] {
  const { category = 'all', kind = 'all', limit = 60 } = options;
  const queryNorm = normalizeVietnamese(query);

  if (!queryNorm) {
    return HOSPITAL_BLOCKS.filter((b) => category === 'all' || b.category === category)
      .slice(0, limit)
      .map((block) => ({ kind: 'block' as const, block, score: 0 }));
  }

  const hits: HospitalSearchHit[] = [];

  if (kind !== 'block') {
    for (const department of buildDepartmentDirectory()) {
      if (category !== 'all' && department.category !== category) continue;
      const scored = Math.max(
        scoreCandidate(queryNorm, normalizeVietnamese(department.name), false),
        // Also let patients search by the block code attached to a department.
        scoreCandidate(queryNorm, normalizeVietnamese(department.blockCode), true) > 0
          ? 30
          : 0,
      );
      if (scored > 0) hits.push({ kind: 'department', department, score: scored });
    }
  }

  if (kind !== 'department') {
    for (const block of HOSPITAL_BLOCKS) {
      if (category !== 'all' && block.category !== category) continue;
      const scored = Math.max(
        scoreCandidate(queryNorm, normalizeVietnamese(block.code), true),
        scoreCandidate(queryNorm, normalizeVietnamese(block.name), false),
        scoreCandidate(queryNorm, normalizeVietnamese(block.shortTitle), false),
        scoreCandidate(queryNorm, normalizeVietnamese(block.summary), false),
      );
      if (scored > 0) hits.push({ kind: 'block', block, score: scored });
    }
  }

  return hits
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      const aCode = a.kind === 'block' ? a.block.code : a.department.blockCode;
      const bCode = b.kind === 'block' ? b.block.code : b.department.blockCode;
      return aCode.localeCompare(bCode, 'vi');
    })
    .slice(0, limit);
}

export interface DepartmentDestination {
  id: string;
  /** Short, human label such as "B7 · Nội tim mạch" */
  label: string;
  department: string;
  blockId: string;
  blockCode: string;
  blockName: string;
  floorLabel: string;
  gateId: GateId;
  gateName: string;
}

/**
 * Resolve a department name (with or without diacritics) to its exact block,
 * floor and the recommended entrance gate — used by the directions panel and
 * the AI assistant so every answer points at a real door.
 */
export function resolveDepartmentDestination(
  departmentQuery: string,
): DepartmentDestination | null {
  const hits = searchHospitalDirectory(departmentQuery, { kind: 'department', limit: 1 });
  const first = hits[0];
  if (!first || first.kind !== 'department') return null;
  const { department } = first;
  const block = BLOCK_BY_ID.get(department.blockId);
  if (!block) return null;
  const gate = HOSPITAL_GATES[block.preferredGate];
  return {
    id: `${department.blockId}:${department.name}`,
    label: `${department.blockCode} · ${department.name}`,
    department: department.name,
    blockId: department.blockId,
    blockCode: department.blockCode,
    blockName: block.name,
    floorLabel: department.floorLabel,
    gateId: gate.id,
    gateName: gate.name,
  };
}

/**
 * Group department hits by block for a compact "which building do I go to" view.
 */
export function groupDepartmentHitsByBlock(
  hits: HospitalSearchHit[],
): Map<string, DepartmentSearchHit[]> {
  const grouped = new Map<string, DepartmentSearchHit[]>();
  for (const hit of hits) {
    if (hit.kind !== 'department') continue;
    const list = grouped.get(hit.department.blockId) ?? [];
    list.push(hit);
    grouped.set(hit.department.blockId, list);
  }
  return grouped;
}
