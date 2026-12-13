import { defineConfig } from 'vite'
import { cloudflare } from '@cloudflare/vite-plugin'

export default defineConfig({
  // 兩個 Worker 在本機使用同一個目錄, 才會讀寫同一個 D1 database.
  // 兩個 Worker 會同時執行, 所以 debugger 使用不同的 port.
  plugins: [cloudflare({ persistState: { path: '../.state' }, inspectorPort: 9230 })],
})
