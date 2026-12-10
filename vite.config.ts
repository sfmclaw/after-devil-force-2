import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages 서브 경로 및 모바일 Safari 오프라인 대응:
// 32KB 이하 초상화·SVG 에셋을 번들에 자동 인라인해 이미지 403/404 및 로딩 지연을 원천 차단
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    target: 'es2020',
    assetsInlineLimit: 32768,
  },
});
