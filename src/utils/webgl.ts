/**
 * WebGL availability probe shared by App (to decide whether the "Enable WebGL"
 * popup must open on load) and the 3D scene (to fail fast before constructing
 * THREE.WebGLRenderer).
 */
export function isWebGLAvailable(): boolean {
  const attempts: Array<[string, WebGLContextAttributes]> = [
    ['webgl2', { failIfMajorPerformanceCaveat: false, antialias: false }],
    ['webgl', { failIfMajorPerformanceCaveat: false, antialias: false }],
    ['experimental-webgl', { failIfMajorPerformanceCaveat: false }],
    ['webgl2', { failIfMajorPerformanceCaveat: false, powerPreference: 'high-performance' }],
    ['webgl2', {}],
    ['webgl', {}],
  ];
  for (const [kind, attrs] of attempts) {
    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext(kind, attrs) as
        | WebGLRenderingContext
        | WebGL2RenderingContext
        | null;
      if (gl) {
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return true;
      }
    } catch {
      // try the next configuration
    }
  }
  return false;
}

export type BrowserFamily = 'chromium' | 'firefox' | 'safari' | 'other';

export function detectBrowserFamily(userAgent: string): BrowserFamily {
  const ua = userAgent || '';
  if (/Firefox\//i.test(ua)) return 'firefox';
  if (/Safari\//i.test(ua) && !/Chrome\/|Chromium\/|Edg\//i.test(ua)) return 'safari';
  if (/Chrome\/|Chromium\/|Edg\/|CocCoc/i.test(ua)) return 'chromium';
  return 'other';
}
