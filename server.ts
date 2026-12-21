import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import type { Server } from 'node:http';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Express API của Sổ tay chỉ dẫn 3D Bệnh viện Đa khoa Hòa Bình.
 *
 * Các tính năng AI (Trợ lý Gemini, Veo, TTS) đã được gỡ bỏ để trang tập trung
 * vào dữ liệu bệnh viện thực tế. Server chỉ còn endpoint kiểm tra tình trạng.
 */
export function createApp(): express.Express {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'bvweb-hospital-guide',
      aiFeatures: false,
      features: ['campus-3d', 'directory', 'routing', 'patient-guide'],
    });
  });

  // Mọi đường dẫn /api khác đều không tồn tại (không còn /api/ai/*).
  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'Đường dẫn API không tồn tại.' });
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
      console.log(`BVĐK Hòa Bình — Sổ tay chỉ dẫn 3D đang chạy tại http://0.0.0.0:${port}`);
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
    console.error('Không thể khởi động máy chủ BVWeb:', err);
    process.exitCode = 1;
  });
}
