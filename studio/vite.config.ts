import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const APP = `http://127.0.0.1:${process.env.FARM_PORT || 4747}`

// Сторінка програми: http://127.0.0.1:4747/studio/. Композиція ролика — та сама, що збирає фінал (../engine).
export default defineConfig({
  base: '/studio/',
  // Без цього на Windows збірка бере PostCSS-конфіг кабінету з папки вище, а його плагінів тут немає
  css: { postcss: {} },
  plugins: [react()],
  server: { fs: { allow: ['..'] }, proxy: Object.fromEntries(['/api', '/root', '/tts', '/engine.js', '/sfx.wav'].map((p) => [p, APP])) },
  build: { outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 4000 },
})
