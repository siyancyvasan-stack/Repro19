import fs from 'fs';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';

export default defineConfig(({ mode }) => {
  // The shared API lives under backend in this monorepo.
  const backendEnv = loadEnv(mode, path.resolve(__dirname, '../backend'), '');
  const frontendEnv = loadEnv(mode, __dirname, '');
  const combinedEnv = { ...backendEnv, ...frontendEnv };
  const port = Number(frontendEnv.PORT || backendEnv.MANAGER_PORT || '4001');
  const target =
    frontendEnv.VITE_DEV_API_PROXY_TARGET ||
    (frontendEnv.VITE_API_URL && !frontendEnv.VITE_API_URL.includes('api.reproutes.com')
      ? frontendEnv.VITE_API_URL
      : `http://127.0.0.1:${backendEnv.PORT || '4000'}`);
  const appVersion = combinedEnv.VITE_APP_VERSION || combinedEnv.APP_VERSION || '';

  // Automatically sync package.json version with backend .env
  try {
    const pkgPath = path.resolve(__dirname, 'package.json');
    if (fs.existsSync(pkgPath)) {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
      if (appVersion && pkg.version !== appVersion) {
        pkg.version = appVersion;
        fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n', 'utf8');
      }
    }
  } catch {}

  const envDefines: Record<string, string> = {
    'import.meta.env.APP_VERSION': JSON.stringify(combinedEnv.APP_VERSION || appVersion),
    'import.meta.env.VITE_APP_VERSION': JSON.stringify(appVersion),
    'import.meta.env.VITE_MANAGER_APP_VERSION': JSON.stringify(combinedEnv.VITE_MANAGER_APP_VERSION || appVersion),
  };

  for (const [key, val] of Object.entries(combinedEnv)) {
    if (key.startsWith('VITE_') && !envDefines[`import.meta.env.${key}`]) {
      envDefines[`import.meta.env.${key}`] = JSON.stringify(val);
    }
  }

  const createProxyRule = (ws = false) => ({
    target,
    changeOrigin: true,
    ws,
    configure: (proxy: any) => {
      proxy.on('error', (err: any, _req: any, res: any) => {
        if (res && typeof res.writeHead === 'function' && !res.headersSent) {
          res.writeHead(503, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            error: 'Service Temporarily Unavailable',
            message: 'The Reproutes backend service is currently unreachable.',
          }));
        }
      });
    },
  });

  return {
    define: envDefines,
    // Vite/esbuild compiles the project's react-jsx TypeScript directly. The
    // Fast Refresh plugin is intentionally omitted because it requires the HMR
    // preamble/WebSocket that is disabled for this standalone frontend.
    plugins: [tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
      dedupe: ['react', 'react-dom'],
    },
    optimizeDeps: {
      include: ['react', 'react-dom', 'react/jsx-runtime'],
    },
    server: {
      host: '0.0.0.0',
      port,
      strictPort: true,
      proxy: {
        '/api': createProxyRule(false),
        '/health': createProxyRule(false),
        '/api-docs': createProxyRule(false),
        '/socket.io': createProxyRule(true),
        '/uploads': createProxyRule(false),
        '/media': createProxyRule(false),
      },
      // This project runs as a standalone frontend. Disabling HMR prevents the
      // stale injected WebSocket endpoint from reconnecting to port 24680.
      hmr: false,
      headers: {
        'Cache-Control': 'no-store',
      },
    },
    build: {
      chunkSizeWarningLimit: 1500,
      rollupOptions: {
        onwarn(warning, warn) {
          if (warning.code === 'MODULE_LEVEL_DIRECTIVE' || warning.message?.includes('use client')) {
            return;
          }
          warn(warning);
        },
        output: {
          manualChunks(id) {
            if (id.includes('node_modules')) {
              if (id.includes('html2canvas') || id.includes('jspdf') || id.includes('canvg') || id.includes('dompurify')) {
                return 'vendor-export';
              }
              if (id.includes('recharts') || id.includes('d3')) {
                return 'vendor-charts';
              }
              if (id.includes('leaflet')) {
                return 'vendor-maps';
              }
              if (id.includes('lucide-react')) {
                return 'vendor-icons';
              }
            }
          }
        }
      }
    },
  };
});
