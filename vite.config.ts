import { fileURLToPath } from 'node:url'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Ảnh tải lên được API trả về dạng /uploads/... — khi chạy dev, chuyển tiếp sang máy chủ API (cùng origin với VITE_API_URL).
  // VITE_API_URL tương đối (ví dụ /api, sau reverse proxy) → chuyển tiếp cả /api lẫn /uploads sang be_admin cổng 8091.
  const apiUrl = loadEnv(mode, process.cwd(), 'VITE_').VITE_API_URL ?? 'http://localhost:8091/api'
  const absolute = /^https?:\/\//.test(apiUrl)
  const apiOrigin = absolute ? new URL(apiUrl).origin : 'http://localhost:8091'
  return {
    plugins: [
      react(),
      babel({ presets: [reactCompilerPreset()] }),
      tailwindcss(),
    ],
    server: { proxy: { '/uploads': apiOrigin, ...(absolute ? {} : { '/api': apiOrigin }) } },
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
  }
})
