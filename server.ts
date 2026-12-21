import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import {
  HOSPITAL_BLOCKS,
  HOSPITAL_GATES,
  HOSPITAL_PROFILE_2026,
} from './src/data/hospitalData.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

// Module-scope Gemini clients (free-tier models only: gemini-helium + gemini-3.8-flash-lite-tts)
const apiKey = process.env.GEMINI_API_KEY?.trim() || '';
const ai = apiKey
  ? new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

const audioAi = apiKey
  ? new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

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

function extractMentionedBlockIds(text: string): string[] {
  const validCodes = new Set(HOSPITAL_BLOCKS.map((b) => b.code));
  const found: string[] = [];
  const matches = text.match(/\b(A[1-6]|B[1-9]|C[1-4]|D[1-2]|E[1-2]|HM|BV|TN|NT|KD|PKK|PKC1|PKC2)\b/g) ?? [];
  for (const code of matches) {
    if (validCodes.has(code) && !found.includes(code)) {
      found.push(code);
    }
  }
  return found.slice(0, 6);
}

async function startServer() {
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
      const prompt = [
        'Bạn là Trợ lý AI Dẫn đường & Kiến trúc 3D của Bệnh viện Đa khoa tỉnh Hòa Bình.',
        'Trả lời bằng tiếng Việt ngắn gọn, rõ ràng, thực tế, dễ đọc (tối đa 160 từ). Luôn ghi rõ mã khối nhà (ví dụ: B3, B8, B4, A2, HM) và cổng vào phù hợp (Cổng số 1/2/3 đường Cù Chính Lan).',
        activeBlock
          ? `Người dùng đang xem khối nhà [${activeBlock.code}] ${activeBlock.name} (${activeBlock.floors} tầng) trên mô hình 3D mở mái.`
          : 'Người dùng đang xem toàn cảnh 3D mở mái của khuôn viên bệnh viện.',
        '',
        'Dữ liệu khuôn viên chuẩn 12/2026:',
        HOSPITAL_CONTEXT,
        '',
        `Câu hỏi của người dùng: ${question}`,
      ].join('\n');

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

    let script = '';
    if (scope === 'block' && block) {
      const topDepts = block.floorDetails
        .slice(0, 3)
        .map((f) => `${f.label} có ${f.departments.slice(0, 2).join(' và ')}`)
        .join('. ');
      script = `Đây là khối nhà ${block.code}, ${block.name}, quy mô ${block.floors} tầng tại Bệnh viện Đa khoa tỉnh Hòa Bình. ${block.summary} ${topDepts}. Quý khách nên di chuyển qua ${HOSPITAL_GATES[block.preferredGate].name} trên đường Cù Chính Lan để tới khối nhà này nhanh nhất.`;
    } else if (scope === 'route' && routeSummary) {
      script = `Hướng dẫn lộ trình vào Bệnh viện Đa khoa tỉnh Hòa Bình. ${routeSummary}. Khi vào cổng, quý khách đi theo vạch dẫn đường phát sáng 3D để tới đúng khu vực khoa phòng cần khám.`;
    } else {
      script = `Chào mừng quý khách đến với mô hình số 3D mở mái của Bệnh viện Đa khoa tỉnh Hòa Bình, bệnh viện hạng một với quy mô 33 khối nhà và 45 khoa phòng tại đường Cù Chính Lan, bên bờ sông Đà. Từ Cổng số 1, quý khách dễ dàng tiếp cận khối Cấp cứu B4, nhà khám bệnh A2, khu kỹ thuật B3 và tòa nhà điều trị chất lượng cao B8.`;
    }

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

  // Frontend mounting: Vite middleware in development, static dist/ in production
  if (!IS_PROD) {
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

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BVĐK Hòa Bình 3D Digital Twin server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
