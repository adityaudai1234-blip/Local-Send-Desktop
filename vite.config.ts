import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig, type UserConfig } from 'vite';

const versionMetaPath = path.resolve(import.meta.dirname || process.cwd(), 'version.json');
const versionMeta = fs.existsSync(versionMetaPath)
  ? JSON.parse(fs.readFileSync(versionMetaPath, 'utf8'))
  : { version: '1.0.0', buildNumber: 100 };

export default defineConfig((): UserConfig => {
  return {
    plugins: [react(), tailwindcss()],
    define: {
      __APP_VERSION__: JSON.stringify(versionMeta.version),
      __BUILD_NUMBER__: JSON.stringify(versionMeta.buildNumber),
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname || process.cwd(), '.'),
      },
    },
    build: {
      target: 'es2022',
      minify: true,
      sourcemap: false,
      cssCodeSplit: true,
      chunkSizeWarningLimit: 650,
      rollupOptions: {
        output: {
          manualChunks(id: string) {
            if (id.includes('node_modules/react') || id.includes('node_modules/zustand')) {
              return 'react-vendor';
            }
            if (id.includes('node_modules/lucide-react')) {
              return 'ui-icons';
            }
            if (id.includes('node_modules/qrcode.react') || id.includes('node_modules/jsqr')) {
              return 'qr-tools';
            }
            return undefined;
          },
        },
      },
    },
    server: {
      port: 3000,
      host: '0.0.0.0',
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
