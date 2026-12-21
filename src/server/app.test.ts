import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { createApp, isDirectRun } from '../../server.ts';

// Bài test này KHÔNG gọi mạng: chỉ kiểm tra API cục bộ trên cổng ngẫu nhiên.
async function withServer(run: (baseUrl: string) => Promise<void>): Promise<void> {
  let server: Server | undefined;
  try {
    const app = createApp();
    server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const { port } = server.address() as AddressInfo;
    await run(`http://127.0.0.1:${port}`);
  } finally {
    if (server) {
      server.closeAllConnections?.();
      server.close();
      await once(server, 'close').catch(() => {});
    }
  }
}

test('createApp() không tự listen và không gắn frontend', () => {
  assert.equal(isDirectRun(), false);
  const app = createApp();
  assert.equal(typeof app, 'function');
});

test('GET /api/health trả ok=true, xác nhận đã gỡ tính năng AI', async () => {
  await withServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.ok, true);
    assert.equal(body.service, 'bvweb-hospital-guide');
    assert.equal(body.aiFeatures, false);
    assert.deepEqual(body.features, ['campus-3d', 'directory', 'routing', 'patient-guide']);
  });
});

test('các route AI cũ đã bị gỡ: /api/ai/guide, /api/ai/veo-prompt, /api/ai/tts trả 404', async () => {
  await withServer(async (baseUrl) => {
    for (const path of ['/api/ai/guide', '/api/ai/veo-prompt', '/api/ai/tts']) {
      const res = await fetch(`${baseUrl}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: 'Cổng cấp cứu ở đâu?' }),
      });
      assert.equal(res.status, 404, `${path} phải trả 404`);
      const body = await res.json();
      assert.match(body.error, /không tồn tại/i);
    }
  });
});

test('đường dẫn API lạ trả JSON 404 thay vì HTML', async () => {
  await withServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/khong-co-that`);
    assert.equal(res.status, 404);
    assert.match(res.headers.get('content-type') ?? '', /application\/json/);
  });
});
