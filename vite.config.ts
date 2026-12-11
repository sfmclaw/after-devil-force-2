import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages(1GB 한도) 및 모바일 Safari 고화질 WebP 최적화:
// - 4KB 초과 고화질 WebP 스프라이트·지형 타일·512px 초상화·OVA 배경은
//   해시된 정적 .webp 파일로 분리 출력하여 HTTP/2 병렬 로딩 + 영구 브라우저 캐싱 활용
// - 전용 LoadingScreen 프리로더가 초기 실행 시 핵심 에셋을 일괄 디코딩
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    target: 'es2020',
    assetsInlineLimit: 4096,
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/react')) return 'react-vendor';
          if (id.includes('/src/data/stages/')) return 'stages-data';
          if (id.includes('/src/engine/') || id.includes('/src/renderer/')) {
            return 'tactical-engine';
          }
          return undefined;
        },
      },
    },
  },
});
