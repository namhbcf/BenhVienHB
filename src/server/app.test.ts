import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { createApp, isDirectRun } from '../../server.ts';

// Bài test này KHÔNG được gọi mạng: chỉ kiểm tra mã lỗi 400/404/503 và /api/health.
// Xóa khóa Gemini khỏi tiến trình test (dotenv đã nạp .env trước khi file này chạy nếu có).
delete process.env.GEMINI_API_KEY;

// Khóa giả: chỉ để createApp() khởi tạo client Gemini, KHÔNG route nào ở đây gọi mạng.
// Nhờ vậy nhánh kiểm tra dữ liệu vào (400) chạy đúng thứ tự như production.
const FAKE_API_KEY = 'test-key-khong-bao-gio-goi-mang';

interface WithServerOptions {
  /** Giá trị GEMINI_API_KEY muốn giả lập; undefined = không cấu hình khóa. */
  apiKey?: string;
}

/**
 * Mở server trên cổng ngẫu nhiên (listen(0)) rồi đóng sau khi chạy xong.
 * createApp() đọc biến môi trường tại thời điểm gọi nên phải set env trước khi tạo app.
 */
async function withServer(
  options: WithServerOptions,
  run: (baseUrl: string) => Promise<void>,
): Promise<void> {
  const previousKey = process.env.GEMINI_API_KEY;
  if (options.apiKey === undefined) {
    delete process.env.GEMINI_API_KEY;
  } else {
    process.env.GEMINI_API_KEY = options.apiKey;
  }

  let server: Server | undefined;
  try {
    const app = createApp();
    server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const address = server.address() as AddressInfo;
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    if (server) {
      await new Promise<void>((resolve, reject) => {
        server!.close((err) => (err ? reject(err) : resolve()));
        // fetch (undici) giữ kết nối keep-alive: đóng cưỡng bức để test không bị treo.
        server!.closeAllConnections?.();
      });
    }
    if (previousKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = previousKey;
    }
  }
}

function postJson(baseUrl: string, route: string, body: unknown): Promise<Response> {
  return fetch(`${baseUrl}${route}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

test('createApp() không tự listen và không gắn frontend: route lạ trả 404', async () => {
  assert.equal(isDirectRun(), false, 'Khi import từ test, isDirectRun() phải trả false');
  await withServer({}, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/duong-dan-khong-ton-tai`);
    assert.equal(res.status, 404);
  });
});

test('GET /api/health trả ok=true, models đúng và aiConfigured=false khi thiếu khóa', async () => {
  await withServer({}, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      ok: boolean;
      aiConfigured: boolean;
      models: { guide: string; tts: string };
    };
    assert.equal(body.ok, true);
    assert.equal(body.aiConfigured, false);
    assert.deepEqual(body.models, {
      guide: 'gemini-helium',
      tts: 'gemini-3.8-flash-lite-tts',
    });
  });
});

test('GET /api/health phản ánh GEMINI_API_KEY có mặt (không gọi API Google)', async () => {
  await withServer({ apiKey: FAKE_API_KEY }, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as { ok: boolean; aiConfigured: boolean };
    assert.equal(body.ok, true);
    assert.equal(body.aiConfigured, true);
  });
});

test('POST /api/ai/guide trả 400 khi thiếu question, question rỗng hoặc chỉ khoảng trắng', async () => {
  await withServer({ apiKey: FAKE_API_KEY }, async (baseUrl) => {
    const noBody = await postJson(baseUrl, '/api/ai/guide', {});
    assert.equal(noBody.status, 400);

    const empty = await postJson(baseUrl, '/api/ai/guide', { question: '' });
    assert.equal(empty.status, 400);
    const emptyBody = (await empty.json()) as { error: string };
    assert.match(emptyBody.error, /600/);

    const whitespace = await postJson(baseUrl, '/api/ai/guide', { question: '   ' });
    assert.equal(whitespace.status, 400);

    const wrongType = await postJson(baseUrl, '/api/ai/guide', { question: 42 });
    assert.equal(wrongType.status, 400);
  });
});

test('POST /api/ai/guide trả 400 khi question dài hơn 600 ký tự', async () => {
  await withServer({ apiKey: FAKE_API_KEY }, async (baseUrl) => {
    const tooLong = 'a'.repeat(601);
    const res = await postJson(baseUrl, '/api/ai/guide', { question: tooLong });
    assert.equal(res.status, 400);
    const body = (await res.json()) as { error: string };
    assert.match(body.error, /600/);
  });
});

test('POST /api/ai/guide trả 503 khi câu hỏi hợp lệ nhưng thiếu GEMINI_API_KEY', async () => {
  await withServer({}, async (baseUrl) => {
    const res = await postJson(baseUrl, '/api/ai/guide', {
      question: 'Khoa Cấp cứu nằm ở khối nào?',
      selectedBlockId: 'B4',
    });
    assert.equal(res.status, 503);
    const body = (await res.json()) as { error: string };
    assert.match(body.error, /GEMINI_API_KEY/);
  });
});

test('POST /api/ai/veo-prompt trả 503 khi thiếu GEMINI_API_KEY', async () => {
  await withServer({}, async (baseUrl) => {
    const res = await postJson(baseUrl, '/api/ai/veo-prompt', {
      blockId: 'B3',
      lighting: 'night',
      style: 'architectural_drone',
    });
    assert.equal(res.status, 503);
    const body = (await res.json()) as { error: string };
    assert.match(body.error, /GEMINI_API_KEY/);
  });
});

test('POST /api/ai/tts trả 503 khi thiếu GEMINI_API_KEY', async () => {
  await withServer({}, async (baseUrl) => {
    const blockScope = await postJson(baseUrl, '/api/ai/tts', { scope: 'block', blockId: 'A2' });
    assert.equal(blockScope.status, 503);

    const overview = await postJson(baseUrl, '/api/ai/tts', { scope: 'overview' });
    assert.equal(overview.status, 503);
    const body = (await overview.json()) as { error: string };
    assert.match(body.error, /GEMINI_API_KEY/);
  });
});
