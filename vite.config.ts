import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages 서브 경로 및 모바일 Safari 최적화:
// - 32KB 이하 20인 OVA 초상화(.jpg)는 번들에 인라인하여 초고속 표시 및 403/404 차단
// - 70~115KB 16:9 회화풍 배경은 해시된 정적 .jpg로 분리 캐싱
// - 벤더·스테이지 데이터·엔진 청크 분리로 초기 로딩 성능 개선 및 500KB 경고 해소
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    target: 'es2020',
    assetsInlineLimit: 32768,
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/react')) return 'react-vendor';
          if (id.includes('/src/data/stages/')) return 'stages-data';
          if (id.includes('/src/data/portraitAssets') || id.includes('/src/assets/portraits/')) {
            return 'portraits-bundle';
          }
          if (id.includes('/src/engine/') || id.includes('/src/renderer/')) {
            return 'tactical-engine';
          }
          return undefined;
        },
      },
    },
  },
});
