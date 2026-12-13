import { defineConfig } from 'vite'
import { cloudflare } from '@cloudflare/vite-plugin'

export default defineConfig({
  // 兩個 Worker 在本機使用同一個目錄, 才會讀寫同一個 D1 database.
  plugins: [cloudflare({ persistState: { path: '../.state' } })],
})
