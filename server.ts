import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import type { Server } from 'node:http';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import {
  HOSPITAL_BLOCKS,
  HOSPITAL_GATES,
  HOSPITAL_PROFILE_2026,
  type FloorDepartment,
  type HospitalBlock,
} from './src/data/hospitalData.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Đọc khóa tại thời điểm tạo app (không phải lúc import module) để test điều khiển được env.
function resolveGeminiApiKey(): string {
  return process.env.GEMINI_API_KEY?.trim() || '';
}

// Grounded hospital campus directory injected into system prompts
const HOSPITAL_CONTEXT = [
  `Tên chính thức: ${HOSPITAL_PROFILE_2026.officialName} (${HOSPITAL_PROFILE_2026.grade}, ${HOSPITAL_PROFILE_2026.actualBeds} giường thực kê, ${HOSPITAL_PROFILE_2026.updatedLabel}).`,
  `Địa chỉ: ${HOSPITAL_PROFILE_2026.address2026} (trước sáp nhập: ${HOSPITAL_PROFILE_2026.legacyAddress}).`,
  `Tổng đài/Hotline: ${HOSPITAL_PROFILE_2026.hotline}. Giờ làm việc: ${HOSPITAL_PROFILE_2026.workingHours}.`,
  `Các cổng vào: ${Object.values(HOSPITAL_GATES)
    .map((g) => `${g.name} (${g.subtitle}) — ${g.vehicleLabel}`)
    .join('; ')}.`,
  `Danh mục 33 khối nhà mở mái 3D:`,
  ...HOSPITAL_BLOCKS.map((b) => {
    const floorsText = b.floorDetails
      .map((f) => `${f.label}: ${f.departments.join(', ')}`)
      .join(' | ');
    return `- [${b.code}] ${b.name} (${b.floors} tầng, cổng gần nhất: ${HOSPITAL_GATES[b.preferredGate].shortName}): ${floorsText}`;
  }),
].join('\n');

function extractTextFromInteraction(interaction: unknown): string {
  const outputs = (interaction as { outputs?: Array<{ type?: string; text?: string }> })?.outputs;
  if (!Array.isArray(outputs)) return '';
  return outputs
    .filter((o) => o && o.type === 'text' && typeof o.text === 'string')
    .map((o) => o.text!)
    .join('\n')
    .trim();
}

interface SearchSourceItem {
  title: string;
  url: string;
}

function extractSourcesFromInteraction(interaction: unknown): SearchSourceItem[] {
  const outputs = (interaction as { outputs?: Array<Record<string, unknown>> })?.outputs;
  if (!Array.isArray(outputs)) return [];
  const seen = new Set<string>();
  const sources: SearchSourceItem[] = [];

  for (const out of outputs) {
    if (!out || out.type !== 'google_search_result') continue;
    const results = (out.result ?? out.results ?? []) as Array<{ title?: string; url?: string }>;
    if (!Array.isArray(results)) continue;
    for (const r of results) {
      if (r?.url && !seen.has(r.url)) {
        seen.add(r.url);
        sources.push({
          title: (r.title || r.url).slice(0, 120),
          url: r.url,
        });
      }
    }
  }
  return sources.slice(0, 6);
}

// Danh sách cổng thực tế sinh trực tiếp từ HOSPITAL_GATES: prompt không bao giờ nhắc cổng không tồn tại.
export function buildGateDirectoryText(): string {
  return Object.values(HOSPITAL_GATES)
    .map((g) => `${g.name} — ${g.vehicleLabel}`)
    .join('; ');
}

/**
 * Dựng prompt cho Trợ lý AI Dẫn đường từ dữ liệu chuẩn (tách riêng để kiểm thử không cần gọi mạng).
 * Danh sách cổng luôn đồng bộ với HOSPITAL_GATES thay vì liệt kê cứng "Cổng số 1/2/3 đường Cù Chính Lan".
 */
export function buildGuidePrompt(
  question: string,
  activeBlock: HospitalBlock | null,
): string {
  return [
    'Bạn là Trợ lý AI Dẫn đường & Kiến trúc 3D của Bệnh viện Đa khoa tỉnh Hòa Bình.',
    `Trả lời bằng tiếng Việt ngắn gọn, rõ ràng, thực tế, dễ đọc (tối đa 160 từ). Luôn ghi rõ mã khối nhà (ví dụ: B3, B8, B4, A2, HM) và cổng vào phù hợp trong danh sách cổng thực tế sau: ${buildGateDirectoryText()}. Chỉ tư vấn các cổng có trong danh sách trên và ưu tiên cổng gần khối nhà nhất (mỗi khối đã ghi rõ cổng gần nhất trong dữ liệu bên dưới). Cổng số 1 và Cổng số 2 nằm trên mặt tiền Đường Cù Chính Lan; Cổng Đường vành đai nằm phía sau khuôn viên, kết nối từ Đường Trần Hưng Đạo.`,
    activeBlock
      ? `Người dùng đang xem khối nhà [${activeBlock.code}] ${activeBlock.name} (${activeBlock.floors} tầng) trên mô hình 3D mở mái.`
      : 'Người dùng đang xem toàn cảnh 3D mở mái của khuôn viên bệnh viện.',
    '',
    'Dữ liệu khuôn viên chuẩn 12/2026:',
    HOSPITAL_CONTEXT,
    '',
    `Câu hỏi của người dùng: ${question}`,
  ].join('\n');
}

// Mã khối sinh từ HOSPITAL_BLOCKS, xếp mã dài trước để B16/PKC1/PKC2/XLNT/NXNT/PCCC không bị cắt ngắn.
const BLOCK_CODES_LONGEST_FIRST = Array.from(new Set(HOSPITAL_BLOCKS.map((b) => b.code))).sort(
  (a, b) => b.length - a.length || a.localeCompare(b, 'vi'),
);

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Không dùng lookbehind: ký tự phân cách phía trước được đưa vào nhóm không bắt và tiêu thụ cùng mã,
// còn lookahead phía sau chỉ kiểm tra nên các mã đứng sát nhau như "B3/B8" hay "(B3, B8)" đều được bắt.
// Biên dùng \p{L}\p{N} (Unicode) để chữ Việt như "ĐT" không bị coi là ký tự phân cách.
const MENTIONED_BLOCK_PATTERN = new RegExp(
  `(?:^|[^\\p{L}\\p{N}])(${BLOCK_CODES_LONGEST_FIRST.map(escapeRegExp).join('|')})(?=$|[^\\p{L}\\p{N}])`,
  'gu',
);

/**
 * Trích các mã khối nhà được nhắc tới trong câu trả lời của AI (tối đa 6, theo thứ tự xuất hiện).
 * Danh sách mã lấy từ HOSPITAL_BLOCKS nên bao gồm cả TH, CT, ST, B16, PCCC, GAS, TD, ĐT, TB, XLNT, NXNT...
 */
export function extractMentionedBlockIds(text: string): string[] {
  if (typeof text !== 'string' || !text) return [];
  const validCodes = new Set(HOSPITAL_BLOCKS.map((b) => b.code));
  const found: string[] = [];
  for (const match of text.matchAll(MENTIONED_BLOCK_PATTERN)) {
    const code = match[1];
    if (validCodes.has(code) && !found.includes(code)) {
      found.push(code);
    }
  }
  return found.slice(0, 6);
}

/**
 * Chọn tối đa 3 tầng trọng tâm để thuyết minh một khối nhà (TTS):
 * 1. Luôn có tầng 1 (hoặc tầng thấp nhất nếu khối không đánh số tầng 1) và đọc trước tiên.
 * 2. Tầng có nhiều khoa nhất trong các tầng còn lại (hoà thì chọn tầng cao hơn).
 * 3. Tầng đặc trưng: tầng cao nhất còn lại (thường là tầng khoa chuyên sâu / tầng điều trị cao).
 * Thứ tự trả về là thứ tự đọc: tầng 1 → tầng nhiều khoa → tầng đặc trưng.
 */
export function selectTtsFocusFloors(
  block: Pick<HospitalBlock, 'floorDetails'>,
): FloorDepartment[] {
  const sorted = [...block.floorDetails].sort((a, b) => a.floor - b.floor);
  if (sorted.length === 0) return [];

  const ground = sorted.find((f) => f.floor === 1) ?? sorted[0];
  const rest = sorted.filter((f) => f !== ground);
  const picked: FloorDepartment[] = [ground];

  const busiest = [...rest].sort(
    (a, b) => b.departments.length - a.departments.length || b.floor - a.floor,
  )[0];
  if (busiest) picked.push(busiest);

  const characteristic = rest
    .filter((f) => f !== busiest)
    .sort((a, b) => b.floor - a.floor)[0];
  if (characteristic) picked.push(characteristic);

  return picked;
}

/**
 * Dựng câu thuyết minh TTS cho một khối nhà; chỉ nói "trên đường Cù Chính Lan" với Cổng số 1 / Cổng số 2.
 * Tầng trệt được đọc đầy đủ hơn (tối đa 3 mục) vì là nơi người bệnh đặt chân tới đầu tiên; các tầng
 * còn lại đọc tối đa 2 khoa đầu tiên để lời thuyết minh gọn, dễ nghe.
 */
export function buildTtsBlockScript(block: HospitalBlock): string {
  const gate = HOSPITAL_GATES[block.preferredGate];
  const focusFloors = selectTtsFocusFloors(block);
  const groundFloor =
    [...block.floorDetails].sort((a, b) => a.floor - b.floor).find((f) => f.floor === 1) ??
    [...block.floorDetails].sort((a, b) => a.floor - b.floor)[0];
  const topDepts = focusFloors
    .map((f) =>
      `${f.label} có ${f.departments.slice(0, f === groundFloor ? 3 : 2).join(' và ')}`,
    )
    .join('. ');
  const approachPhrase =
    gate.id === 'gate1' || gate.id === 'gate2'
      ? `Quý khách nên di chuyển qua ${gate.name} trên đường Cù Chính Lan để tới khối nhà này nhanh nhất.`
      : `Quý khách nên di chuyển qua ${gate.name}, kết nối từ Đường Trần Hưng Đạo vào Đường vành đai phía sau, để tới khối nhà này thuận tiện nhất.`;
  const summary = block.summary.trim().replace(/\.+$/u, '');
  const floorSentence = topDepts ? ` ${topDepts}.` : '';
  return `Đây là khối nhà ${block.code}, ${block.name}, quy mô ${block.floors} tầng tại Bệnh viện Đa khoa tỉnh Hòa Bình. ${summary}.${floorSentence} ${approachPhrase}`;
}

/** Dựng toàn bộ lời thuyết minh TTS theo phạm vi (block / route / overview). */
export function buildTtsScript(input: {
  scope: string;
  block: HospitalBlock | null;
  routeSummary: string;
}): string {
  const { scope, block, routeSummary } = input;
  if (scope === 'block' && block) {
    return buildTtsBlockScript(block);
  }
  if (scope === 'route' && routeSummary) {
    return `Hướng dẫn lộ trình vào Bệnh viện Đa khoa Hòa Bình. ${routeSummary}. Khi vào cổng, quý khách đi theo vạch dẫn đường phát sáng 3D để tới đúng khu vực khoa phòng cần khám.`;
  }
  return `Chào mừng quý khách đến với mô hình số 3D mở mái của Bệnh viện Đa khoa tỉnh Hòa Bình, bệnh viện hạng một với quy mô 33 khối nhà và 45 khoa phòng tại đường Cù Chính Lan, bên bờ sông Đà. Từ Cổng số 1, quý khách dễ dàng tiếp cận khối Cấp cứu B4, nhà khám bệnh A2, khu kỹ thuật B3 và tòa nhà điều trị chất lượng cao B8.`;
}

export interface CreateAppOptions {
  /**
   * Client Gemini thay thế (dùng trong test để chặn gọi mạng thật).
   * Bỏ trống: khởi tạo GoogleGenAI thật từ GEMINI_API_KEY như bình thường.
   */
  aiClient?: GoogleGenAI;
  /** Client Gemini cho TTS (apiVersion v1beta); bỏ trống thì khởi tạo từ GEMINI_API_KEY. */
  audioAiClient?: GoogleGenAI;
}

/**
 * Tạo Express app đã cấu hình middleware JSON và toàn bộ route API.
 * Hàm thuần khởi tạo (không listen, không gắn Vite/static, không gọi mạng) để test dùng trực tiếp.
 * Có thể truyền client giả qua `options` để kiểm thử nội dung prompt/lời thuyết minh mà không gọi Gemini.
 */
export function createApp(options: CreateAppOptions = {}): express.Express {
  // Gemini clients (free-tier models only: gemini-helium + gemini-3.8-flash-lite-tts)
  const apiKey = resolveGeminiApiKey();
  const ai =
    options.aiClient ??
    (apiKey
      ? new GoogleGenAI({
          apiKey,
          httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
        })
      : null);
  const audioAi =
    options.audioAiClient ??
    (apiKey
      ? new GoogleGenAI({
          apiKey,
          apiVersion: 'v1beta',
          httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
        })
      : null);

  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Health check for diagnostics
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      aiConfigured: Boolean(ai),
      models: {
        guide: 'gemini-helium',
        tts: 'gemini-3.8-flash-lite-tts',
      },
    });
  });

  // 1. Free-tier Gemini AI Hospital Navigator + Google Search Grounding
  app.post('/api/ai/guide', async (req, res) => {
    if (!ai) {
      res.status(503).json({
        error: 'Máy chủ chưa cấu hình GEMINI_API_KEY nên chưa thể gọi Trợ lý Gemini AI.',
      });
      return;
    }

    const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
    const selectedBlockId =
      typeof req.body?.selectedBlockId === 'string' ? req.body.selectedBlockId.trim() : '';
    if (!question || question.length > 600) {
      res.status(400).json({ error: 'Vui lòng nhập câu hỏi hợp lệ (tối đa 600 ký tự).' });
      return;
    }

    const activeBlock = selectedBlockId
      ? HOSPITAL_BLOCKS.find((b) => b.id === selectedBlockId)
      : null;

    try {
      const prompt = buildGuidePrompt(question, activeBlock ?? null);

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        tools: [{ type: 'google_search' }],
        store: false,
      });

      const answer = extractTextFromInteraction(interaction);
      if (!answer) {
        res.status(502).json({ error: 'Gemini AI không trả về nội dung văn bản.' });
        return;
      }

      res.json({
        answer,
        mentionedBlocks: extractMentionedBlockIds(answer),
        sources: extractSourcesFromInteraction(interaction),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Lỗi không xác định khi gọi Gemini AI.';
      res.status(500).json({ error: `Không thể kết nối Gemini AI: ${msg}` });
    }
  });

  // 2. Free-tier Gemini Veo 3 Cinematic Prompt & Shotlist Architect
  app.post('/api/ai/veo-prompt', async (req, res) => {
    if (!ai) {
      res.status(503).json({
        error: 'Máy chủ chưa cấu hình GEMINI_API_KEY để tạo kịch bản Veo 3.',
      });
      return;
    }

    const blockId = typeof req.body?.blockId === 'string' ? req.body.blockId.trim() : '';
    const lighting = typeof req.body?.lighting === 'string' ? req.body.lighting.trim() : 'day';
    const style = typeof req.body?.style === 'string' ? req.body.style.trim() : 'architectural_drone';
    const block = HOSPITAL_BLOCKS.find((b) => b.id === blockId) ?? null;

    const lightingDesc =
      lighting === 'night'
        ? 'blue-hour night with glowing warm hospital interior rooms, illuminated emergency bay signage, and street lamps along Cu Chinh Lan road'
        : lighting === 'golden'
          ? 'golden hour sunset light casting warm long shadows over Hoa Binh valley and Da River'
          : 'crisp sunlit architectural morning with lush green multi-tiered tropical trees and Da River shimmering nearby';

    try {
      const prompt = [
        'You are a Google Veo 3 cinematic architectural director.',
        'Create a production-ready Veo 3 video prompt (in English, 75-110 words) + a concise 3-shot Vietnamese director breakdown (3 bullet points) for an architectural open-roof cutaway 3D drone showcase of Hoa Binh Provincial General Hospital (Bệnh viện Đa khoa tỉnh Hòa Bình, Cu Chinh Lan Street, next to Da River, Vietnam).',
        block
          ? `Hero focus block: [${block.code}] ${block.name} (${block.floors} floors) — ${block.summary}`
          : 'Hero focus: Full 33-block open-roof architectural hospital campus, Cổng số 1, lush palm boulevard, central B3/B8/B4 clinical towers, and Da River embankment.',
        `Lighting & Atmosphere: ${lightingDesc}.`,
        `Camera style: ${style}.`,
        'Return strictly valid JSON with keys: "veoPromptEn" (string), "vietnameseDirectorNotes" (array of 3 short strings), "cameraSpecs" (string). No markdown fences.',
      ].join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        store: false,
      });

      const raw = extractTextFromInteraction(interaction)
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/```$/i, '')
        .trim();

      let parsed: {
        veoPromptEn?: string;
        vietnameseDirectorNotes?: string[];
        cameraSpecs?: string;
      } = {};
      try {
        parsed = JSON.parse(raw);
      } catch {
        parsed = {
          veoPromptEn: raw,
          vietnameseDirectorNotes: [
            'Cú máy Drone mở đầu từ Cổng số 1 đường Cù Chính Lan lướt qua hàng cau vua.',
            'Nâng góc nhìn cận cảnh mặt cắt mở mái 3D thấy rõ hành lang, phòng khám và vách ngăn các tầng.',
            'Kéo rộng toàn cảnh 33 khối nhà ôm trọn sông Đà và dãy núi Hòa Bình.',
          ],
          cameraSpecs: '24mm Anamorphic · 8s Drone Orbit · 24fps · Photorealistic Architectural Cutaway',
        };
      }

      res.json({
        veoPromptEn: parsed.veoPromptEn || raw,
        vietnameseDirectorNotes: Array.isArray(parsed.vietnameseDirectorNotes)
          ? parsed.vietnameseDirectorNotes
          : [],
        cameraSpecs:
          parsed.cameraSpecs || '24mm Architectural Drone · 8s Smooth Orbit · Photorealistic 4K',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Lỗi không xác định khi tạo kịch bản Veo 3.';
      res.status(500).json({ error: `Không thể tạo kịch bản Veo 3: ${msg}` });
    }
  });

  // 3. Free-tier Gemini Vietnamese Voice Narration (gemini-3.8-flash-lite-tts on v1beta)
  app.post('/api/ai/tts', async (req, res) => {
    if (!ai || !audioAi) {
      res.status(503).json({
        error: 'Máy chủ chưa cấu hình GEMINI_API_KEY để tạo giọng đọc AI.',
      });
      return;
    }

    const scope = typeof req.body?.scope === 'string' ? req.body.scope : 'overview';
    const blockId = typeof req.body?.blockId === 'string' ? req.body.blockId.trim() : '';
    const routeSummary =
      typeof req.body?.routeSummary === 'string' ? req.body.routeSummary.trim().slice(0, 350) : '';
    const block = HOSPITAL_BLOCKS.find((b) => b.id === blockId) ?? null;

    const script = buildTtsScript({ scope, block, routeSummary });

    try {
      const ttsParams: Record<string, unknown> = {
        model: 'gemini-3.8-flash-lite-tts',
        input: script,
        response_format: { type: 'audio' },
        speech_config: [{ language: 'vi-VN', voice: 'Kore' }],
        store: false,
      };
      const ttsInteraction = await audioAi.interactions.create(
        ttsParams as unknown as Parameters<typeof audioAi.interactions.create>[0],
      );

      const outputAudio = (
        ttsInteraction as { output_audio?: { data?: string; mime_type?: string } }
      )?.output_audio;

      if (!outputAudio?.data) {
        res.status(502).json({
          error: 'Gemini TTS không trả về dữ liệu âm thanh.',
          script,
        });
        return;
      }

      res.json({
        script,
        audioDataUrl: `data:${outputAudio.mime_type || 'audio/wav'};base64,${outputAudio.data}`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Lỗi không xác định khi tạo giọng đọc AI.';
      res.status(500).json({ error: `Không thể tạo thuyết minh giọng nói AI: ${msg}`, script });
    }
  });

  return app;
}

/**
 * Gắn frontend vào app API: Vite middleware ở môi trường dev, static `dist/` + SPA fallback ở production.
 * Tách khỏi `createApp()` để test API không phải khởi động Vite và không phụ thuộc thư mục `dist/`.
 */
export async function mountFrontend(app: express.Express): Promise<void> {
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }
}

/** Dựng app đầy đủ (API + frontend) rồi listen trên PORT (mặc định 3000). */
export async function startServer(): Promise<Server> {
  const port = Number(process.env.PORT || 3000);
  const app = createApp();
  await mountFrontend(app);

  return new Promise<Server>((resolve, reject) => {
    const server = app.listen(port, '0.0.0.0', () => {
      console.log(`BVĐK Hòa Bình 3D Digital Twin server listening on http://0.0.0.0:${port}`);
      resolve(server);
    });
    server.once('error', reject);
  });
}

/**
 * Chỉ true khi server.ts được chạy trực tiếp (tsx server.ts / node server.ts),
 * không phải khi được import từ file test hay module khác.
 */
export function isDirectRun(): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  const currentFile = path.resolve(fileURLToPath(import.meta.url));
  const entryFile = path.resolve(entry);
  // Windows: so sánh không phân biệt hoa/thường ổ đĩa và tên thư mục.
  return process.platform === 'win32'
    ? currentFile.toLowerCase() === entryFile.toLowerCase()
    : currentFile === entryFile;
}

if (isDirectRun()) {
  startServer().catch((err) => {
    console.error('Không thể khởi động máy chủ BenhVienHB:', err);
    process.exitCode = 1;
  });
}
