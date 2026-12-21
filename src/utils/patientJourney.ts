import {
  APPROACH_ORIGINS,
  HOSPITAL_BLOCKS,
  HOSPITAL_GATES,
  HOSPITAL_PROFILE_2026,
  type GateId,
  type HospitalBlock,
  type HospitalGate,
} from '../data/hospitalData';
import { PATIENT_CHECKUP_STEPS, type CheckupStep } from '../data/youtubeVideos';
import { buildCombinedEntranceRoute, findInternalRoadPath } from './campusRouting';

/** Phương tiện người bệnh dùng để tới cổng bệnh viện (khớp TravelMode của realWorldData). */
export type PatientJourneyTravelMode = 'driving' | 'bike' | 'foot';

export const PATIENT_JOURNEY_TRAVEL_MODE_LABELS: Record<PatientJourneyTravelMode, string> = {
  driving: 'Ô tô',
  bike: 'Xe máy',
  foot: 'Đi bộ',
};

/**
 * Thứ tự chặng gợi ý mặc định của một lượt khám ngoại trú:
 * A2 (tiếp đón & khám bệnh) → A6 (khám dịch vụ theo yêu cầu) → B3 (cận lâm sàng) → TH (nhận thuốc).
 */
export const PATIENT_JOURNEY_ROUTE_BLOCK_IDS = ['A2', 'A6', 'B3', 'TH'] as const;

/**
 * Tốc độ di chuyển nội viện ước tính (mét/phút) theo phương tiện.
 * Đi bộ chậm nhất để thời gian hành trình luôn >= thời gian đi ô tô.
 */
export const PATIENT_JOURNEY_SPEED_METERS_PER_MINUTE: Record<PatientJourneyTravelMode, number> = {
  driving: 180,
  bike: 150,
  foot: 65,
};

/** Thời gian tiếp đón / thực hiện dịch vụ ước tính tại mỗi khối (phút). */
export const PATIENT_JOURNEY_SERVICE_MINUTES: Readonly<Record<string, number>> = {
  A2: 15,
  A6: 20,
  B3: 45,
  TH: 10,
};

/** Thời gian dịch vụ mặc định cho khối không có trong bảng ước tính (phút). */
export const PATIENT_JOURNEY_DEFAULT_SERVICE_MINUTES = 10;

/** Nhãn tầng gợi ý cho từng bước khám (dùng trong timeline của panel). */
export const PATIENT_JOURNEY_STEP_FLOOR_LABELS: Readonly<Record<string, string>> = {
  A2: 'Tầng 1 – 2',
  A6: 'Tầng 1 – 2',
  B3: 'Tầng 1 – 2',
  TH: 'Tầng 1',
};

/** Ghi chú BHYT / giấy tờ / thanh toán mà mọi người bệnh nên đọc trước khi vào khám. */
export const PATIENT_JOURNEY_INSURANCE_NOTES: readonly string[] = [
  'Mang theo CCCD hoặc giấy tờ tùy thân có ảnh; nếu có thẻ BHYT, mang theo thẻ giấy hoặc thẻ điện tử trên VssID.',
  'Làm thủ tục tại quầy tiếp đón Nhà A2; hỏi nhân viên về quyền lợi BHYT và giấy chuyển tuyến (nếu có).',
  'Thanh toán viện phí theo hướng dẫn của nhân viên tại quầy thu viện phí.',
  'Giữ lại hồ sơ khám, đơn thuốc và hóa đơn để đối chiếu khi nhận thuốc tại Nhà thuốc (TH) hoặc tái khám.',
  'Trường hợp khẩn cấp, gọi ngay 115 hoặc tới Khoa Hồi sức cấp cứu (Nhà B4).',
];

/** Ước tính thời gian tiếp đón / dịch vụ tại một khối nhà. */
export function getPatientJourneyServiceMinutes(blockId: string): number {
  return PATIENT_JOURNEY_SERVICE_MINUTES[blockId] ?? PATIENT_JOURNEY_DEFAULT_SERVICE_MINUTES;
}

/** Định dạng số phút thành chuỗi tiếng Việt dễ đọc: "45 phút", "1 giờ", "1 giờ 15 phút". */
export function formatDuration(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return '0 phút';
  const totalMinutes = Math.max(1, Math.round(minutes));
  const hours = Math.floor(totalMinutes / 60);
  const remainder = totalMinutes % 60;
  if (hours === 0) return `${remainder} phút`;
  if (remainder === 0) return `${hours} giờ`;
  return `${hours} giờ ${remainder} phút`;
}

/** Định dạng quãng đường nội viện: "58 m", "1,2 km". */
export function formatDistanceMeters(meters: number): string {
  if (!Number.isFinite(meters) || meters <= 0) return '0 m';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1).replace('.', ',')} km`;
}

export interface PatientJourneyBlockRef {
  id: string;
  code: string;
  name: string;
  shortTitle: string;
  floors: number;
  /** Tầng cần tới cho bước này, ví dụ "Tầng 1 – 2". */
  floorLabel: string;
  preferredGate: GateId;
}

export interface PatientJourneyStep {
  /** Số thứ tự liên tục sau khi dựng (bắt đầu từ 1). */
  step: number;
  /** Số thứ tự gốc trong danh sách bước khám nguồn. */
  sourceStep: number;
  title: string;
  description: string;
  /** Khối nhà tương ứng; null khi dữ liệu khối bị thiếu (bước vẫn được giữ để đọc hướng dẫn). */
  block: PatientJourneyBlockRef | null;
  blockId: string;
  floorLabel: string;
  /** Khoảng cách nội viện ước tính của chặng dẫn tới bước này (mét). */
  legMeters: number;
  /** Thời gian di chuyển nội viện ước tính của chặng (phút). */
  legMinutes: number;
  /** Thời gian tiếp đón / dịch vụ ước tính tại khối (phút). */
  serviceMinutes: number;
  /** Tổng phút ước tính tính tới khi hoàn tất bước này. */
  cumulativeMinutes: number;
  /** Gợi ý cách đi cho chặng này. */
  travelHint: string;
  /** Mẹo thực tế tại khối (BHYT, giấy tờ, thanh toán, nhận thuốc...). */
  notes: readonly string[];
  /** true khi bước tham chiếu khối không tồn tại trong sơ đồ 33 khối. */
  skipped: boolean;
  skippedReason?: string;
  /** true nếu khối thuộc thứ tự chặng gợi ý mặc định. */
  inDefaultRoute: boolean;
}

export interface PatientJourney {
  travelMode: PatientJourneyTravelMode;
  travelModeLabel: string;
  /** Cổng thực tế sẽ dùng (đã giải quyết 'auto' theo khối bước đầu). */
  gateId: GateId;
  gate: {
    id: GateId;
    code: string;
    name: string;
    shortName: string;
    vehicleLabel: string;
  };
  /** true khi người bệnh để chế độ chọn cổng tự động. */
  gateSelectionWasAuto: boolean;
  /** Điểm xuất phát thực tế nếu có (chỉ dùng để ước tính thời gian tới cổng). */
  origin: { id: string; name: string; shortName: string } | null;
  steps: PatientJourneyStep[];
  /** Số bước hiển thị (gồm cả bước thiếu dữ liệu khối). */
  stepCount: number;
  /** Số bước có khối nhà hợp lệ. */
  validStepCount: number;
  /** Số bước trong danh sách nguồn. */
  sourceStepCount: number;
  /** Các blockId tham chiếu nhưng không tồn tại trong HOSPITAL_BLOCKS. */
  skippedBlockIds: string[];
  /** Danh sách mã khối theo đúng thứ tự đi qua. */
  visitedBlockIds: string[];
  /** Tổng quãng đường di chuyển nội viện ước tính (mét). */
  totalInternalMeters: number;
  totalWalkMinutes: number;
  totalServiceMinutes: number;
  /** Tổng thời gian ước tính tại bệnh viện = di chuyển nội viện + tiếp đón/dịch vụ (phút). */
  estimatedMinutes: number;
  /** Thời gian từ điểm xuất phát tới khối đầu tiên (chỉ có khi truyền originId). */
  approachMinutes: number | null;
  /** Thứ tự chặng gợi ý đang áp dụng. */
  routeBlockIds: readonly string[];
  insuranceNotes: readonly string[];
  /** Hướng dẫn chọn cổng cho lượt khám này. */
  entryInstructions: string;
  /** Tóm tắt ngắn gọn dùng ở đầu panel. */
  summary: string;
  hotline: string;
}

export interface BuildPatientJourneyParams {
  /** id trong APPROACH_ORIGINS; bỏ trống nếu chỉ cần hành trình nội viện. */
  originId?: string;
  travelMode: PatientJourneyTravelMode;
  gateId: GateId | 'auto';
  /** Cho phép bơm danh sách bước khác (dùng cho kiểm thử hoặc cấu hình riêng). */
  steps?: readonly CheckupStep[];
  /** Cho phép đổi thứ tự chặng gợi ý mặc định. */
  routeBlockIds?: readonly string[];
}

function resolveBlock(blockId: string | undefined): HospitalBlock | null {
  if (!blockId) return null;
  return HOSPITAL_BLOCKS.find((block) => block.id === blockId) ?? null;
}

function resolveOrigin(originId: string | undefined) {
  if (!originId) return null;
  return APPROACH_ORIGINS.find((origin) => origin.id === originId) ?? APPROACH_ORIGINS[0] ?? null;
}

function resolveGate(gateId: GateId | 'auto', firstBlock: HospitalBlock | null): GateId {
  if (gateId !== 'auto' && HOSPITAL_GATES[gateId]) {
    return gateId;
  }
  return firstBlock?.preferredGate ?? 'gate1';
}

function toBlockRef(block: HospitalBlock): PatientJourneyBlockRef {
  const defaultFloor =
    block.floors > 1 ? `Tầng 1 – ${Math.min(2, block.floors)}` : 'Tầng 1';
  return {
    id: block.id,
    code: block.code,
    name: block.name,
    shortTitle: block.shortTitle,
    floors: block.floors,
    floorLabel: PATIENT_JOURNEY_STEP_FLOOR_LABELS[block.id] ?? defaultFloor,
    preferredGate: block.preferredGate,
  };
}

/** Thời gian đi bộ / di chuyển nội viện ước tính, tối thiểu 1 phút cho mỗi chặng có phát sinh di chuyển. */
function estimateLegMinutes(meters: number, speedMetersPerMinute: number): number {
  if (meters <= 0) return 0;
  return Math.max(1, Math.ceil(meters / speedMetersPerMinute));
}

/**
 * Đo chặng nội viện giữa hai khối bằng mạng đường nội bộ của campusRouting
 * (Dijkstra trên ROAD_NODES) + đoạn từ sảnh khối ra/vào điểm đỗ gần nhất.
 */
function measureBlockToBlockMeters(from: HospitalBlock, to: HospitalBlock): number {
  if (from.id === to.id) return 0;
  const path = findInternalRoadPath(from.dropOff.nodeId, to.dropOff.nodeId);
  let meters = 0;
  for (let index = 1; index < path.length; index += 1) {
    meters += Math.hypot(path[index].x - path[index - 1].x, path[index].z - path[index - 1].z);
  }
  const firstNode = path[0];
  const lastNode = path[path.length - 1];
  const startOffset = firstNode
    ? Math.hypot(from.dropOff.x - firstNode.x, from.dropOff.z - firstNode.z)
    : 0;
  const endOffset = lastNode
    ? Math.hypot(to.dropOff.x - lastNode.x, to.dropOff.z - lastNode.z)
    : 0;
  const straightLine = Math.hypot(to.dropOff.x - from.dropOff.x, to.dropOff.z - from.dropOff.z);
  const estimate = meters + startOffset + endOffset;
  // Không có đường nội bộ hợp lệ: ước tính theo khoảng cách thẳng + hệ số đường vòng.
  return Math.round(estimate > 0 ? estimate : straightLine * 1.25);
}

function buildStepTravelHint(params: {
  block: HospitalBlock | null;
  previousBlock: HospitalBlock | null;
  gate: HospitalGate;
  legMeters: number;
}): string {
  const { block, previousBlock, gate, legMeters } = params;
  if (!block) {
    return 'Bước này chưa gắn được khối nhà cụ thể trong sơ đồ 33 khối. Vui lòng hỏi quầy tiếp đón hoặc gọi hotline để được chỉ đường.';
  }
  if (!previousBlock) {
    return `Vào bằng ${gate.shortName} (${gate.vehicleLabel}). Từ cổng, đi theo biển chỉ dẫn tới ${block.code} — ${block.shortTitle}.`;
  }
  if (legMeters <= 0) {
    return `Bạn đang ở ${previousBlock.code}, ${block.code} nằm ngay tại đây — hỏi quầy tiếp đón để được chỉ phòng.`;
  }
  if (legMeters <= 45) {
    return `Từ ${previousBlock.code}, ${block.code} ở ngay sát bên — chỉ vài bước chân theo biển chỉ dẫn.`;
  }
  return `Từ ${previousBlock.code}, nối sang ${block.code} theo trục đường nội bộ, khoảng ${formatDistanceMeters(legMeters)}.`;
}

function buildStepNotes(block: HospitalBlock | null): readonly string[] {
  if (!block) return [];
  switch (block.id) {
    case 'A2':
      return [
        'Xuất trình CCCD hoặc thẻ BHYT (nếu có) tại quầy tiếp đón để được hướng dẫn làm thủ tục.',
        'Nếu quầy đông hoặc chưa rõ quầy khám, hỏi nhân viên hướng dẫn tại sảnh để được chỉ dẫn.',
      ];
    case 'A6':
      return [
        'Nếu đã đăng ký khám theo yêu cầu hoặc chọn bác sĩ, gói tầm soát, hãy báo rõ với nhân viên và mang theo thông tin lịch hẹn (nếu có) để được hướng dẫn vào đúng phòng.',
      ];
    case 'B3':
      return [
        'Thanh toán viện phí theo hướng dẫn của nhân viên tại quầy thu viện phí.',
        'Một số chụp chiếu cần nhịn ăn / uống theo hướng dẫn của bác sĩ — hỏi trước tại quầy.',
      ];
    case 'TH':
      return [
        'Kiểm tra đơn thuốc cùng dược sĩ và giữ lại hóa đơn, đơn thuốc để tái khám.',
      ];
    default:
      return ['Đi theo biển chỉ dẫn của khối nhà và hỏi nhân viên nếu cần hỗ trợ.'];
  }
}

/**
 * Dựng hành trình khám bệnh hoàn chỉnh (hàm thuần, không gọi mạng):
 * từ điểm xuất phát → cổng phù hợp → các khối nhà theo thứ tự khám → nhận thuốc.
 * Mọi bước thiếu dữ liệu khối đều được giữ lại và đánh dấu `skipped` thay vì ném lỗi.
 */
export function buildPatientJourney(params: BuildPatientJourneyParams): PatientJourney {
  const travelMode = params.travelMode;
  const travelModeLabel = PATIENT_JOURNEY_TRAVEL_MODE_LABELS[travelMode] ?? 'Đi bộ';
  const speedMetersPerMinute =
    PATIENT_JOURNEY_SPEED_METERS_PER_MINUTE[travelMode] ??
    PATIENT_JOURNEY_SPEED_METERS_PER_MINUTE.foot;

  const sourceSteps: readonly CheckupStep[] =
    params.steps && params.steps.length > 0 ? params.steps : PATIENT_CHECKUP_STEPS;
  const routeBlockIds = params.routeBlockIds ?? PATIENT_JOURNEY_ROUTE_BLOCK_IDS;
  const defaultRouteSet = new Set<string>(routeBlockIds);

  const firstSourceBlock = resolveBlock(sourceSteps[0]?.blockId);
  const gateId = resolveGate(params.gateId, firstSourceBlock);
  const gate = HOSPITAL_GATES[gateId] ?? HOSPITAL_GATES.gate1;
  const origin = resolveOrigin(params.originId);
  // Route luôn cần một origin hợp lệ; khi không có origin thực tế ta chỉ lấy phần nội viện.
  const routingOrigin = origin ?? APPROACH_ORIGINS[0];

  const steps: PatientJourneyStep[] = [];
  const skippedBlockIds: string[] = [];
  const visitedBlockIds: string[] = [];
  let previousBlock: HospitalBlock | null = null;
  let totalInternalMeters = 0;
  let totalWalkMinutes = 0;
  let totalServiceMinutes = 0;
  let cumulativeMinutes = 0;
  let approachMinutes: number | null = null;

  sourceSteps.forEach((sourceStep, index) => {
    const block = resolveBlock(sourceStep.blockId);
    let legMeters = 0;

    if (block) {
      if (!previousBlock) {
        // Chặng đầu: từ cổng vào tới khối đầu tiên (dùng route thật của campusRouting).
        const route = buildCombinedEntranceRoute({
          origin: {
            id: routingOrigin.id,
            name: routingOrigin.name,
            lat: routingOrigin.lat,
            lng: routingOrigin.lng,
            entrySide: routingOrigin.entrySide,
            streetWaypoints: routingOrigin.streetWaypoints,
          },
          destinationBlockId: block.id,
          gateSelection: gateId,
          travelMode,
        });
        legMeters = route.internalDistanceMeters;
        if (origin) {
          // Có điểm xuất phát thực tế: ghi nhận thời gian ra tới cổng + vào khối đầu.
          approachMinutes = Math.max(1, route.estimatedMinutes);
        }
      } else {
        legMeters = measureBlockToBlockMeters(previousBlock, block);
      }
    } else if (sourceStep.blockId && !skippedBlockIds.includes(sourceStep.blockId)) {
      skippedBlockIds.push(sourceStep.blockId);
    }

    const legMinutes = estimateLegMinutes(legMeters, speedMetersPerMinute);
    const serviceMinutes = block ? getPatientJourneyServiceMinutes(block.id) : 0;
    cumulativeMinutes += legMinutes + serviceMinutes;
    totalInternalMeters += legMeters;
    totalWalkMinutes += legMinutes;
    totalServiceMinutes += serviceMinutes;

    if (block && !visitedBlockIds.includes(block.id)) {
      visitedBlockIds.push(block.id);
    }

    const floorLabel =
      block ? toBlockRef(block).floorLabel : sourceStep.blockLabel || 'Chưa xác định tầng';

    steps.push({
      step: index + 1,
      sourceStep: sourceStep.step,
      title: sourceStep.title,
      description: sourceStep.detail,
      block: block ? toBlockRef(block) : null,
      blockId: sourceStep.blockId,
      floorLabel,
      legMeters,
      legMinutes,
      serviceMinutes,
      cumulativeMinutes,
      travelHint: buildStepTravelHint({
        block,
        previousBlock,
        gate,
        legMeters,
      }),
      notes: buildStepNotes(block),
      skipped: block === null,
      skippedReason: block
        ? undefined
        : `Khối "${sourceStep.blockLabel || sourceStep.blockId}" chưa có trong sơ đồ 33 khối hiện tại — bước này chỉ mang tính hướng dẫn, vui lòng hỏi quầy tiếp đón.`,
      inDefaultRoute: defaultRouteSet.has(sourceStep.blockId),
    });

    if (block) previousBlock = block;
  });

  const stepCount = steps.length;
  const validStepCount = steps.filter((step) => step.block !== null).length;
  const estimatedMinutes = Math.max(1, totalWalkMinutes + totalServiceMinutes);

  const summary =
    stepCount > 0
      ? `Hành trình ${validStepCount} bước · khoảng ${formatDuration(estimatedMinutes)} tại bệnh viện · di chuyển nội viện ${formatDistanceMeters(totalInternalMeters)}.`
      : 'Chưa có dữ liệu các bước khám. Vui lòng hỏi quầy tiếp đón để được hướng dẫn.';

  const entryInstructions = `Lượt khám này nên đi vào bằng ${gate.shortName} — ${gate.vehicleLabel.toLowerCase()}. ${gate.subtitle}.`;
  const firstStepBlock = steps.find((step) => step.block !== null)?.block ?? null;
  const autoGateHint =
    params.gateId === 'auto' && firstStepBlock
      ? ` Hệ thống tự chọn cổng này vì bước đầu tiên là ${firstStepBlock.code}.`
      : '';

  return {
    travelMode,
    travelModeLabel,
    gateId,
    gate: {
      id: gateId,
      code: gate.code,
      name: gate.name,
      shortName: gate.shortName,
      vehicleLabel: gate.vehicleLabel,
    },
    gateSelectionWasAuto: params.gateId === 'auto',
    origin: origin
      ? { id: origin.id, name: origin.name, shortName: origin.shortName }
      : null,
    steps,
    stepCount,
    validStepCount,
    sourceStepCount: sourceSteps.length,
    skippedBlockIds,
    visitedBlockIds,
    totalInternalMeters,
    totalWalkMinutes,
    totalServiceMinutes,
    estimatedMinutes,
    approachMinutes,
    routeBlockIds,
    insuranceNotes: PATIENT_JOURNEY_INSURANCE_NOTES,
    entryInstructions: `${entryInstructions}${autoGateHint}`,
    summary,
    hotline: HOSPITAL_PROFILE_2026.hotline,
  };
}
