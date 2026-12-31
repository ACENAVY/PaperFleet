import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  optimizeDeps: { include: ['qrcode-generator'] },
  build: { target: 'es2022' },
})
