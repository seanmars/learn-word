import { bindings, defineConfig } from 'cf/config'
import * as entrypoint from './src/index.ts' with { type: 'cf-worker' }
import { DATABASE } from '../database.ts'

/**
 * 管理 space 和 key 的頁面與 API.
 * 部署後必須用 Cloudflare Access 保護整個 Worker. 沒有通過 Access 的 request 會收到 403.
 */
export default defineConfig(({ mode }) => ({
  worker: {
    name: 'learn-word-admin',
    entrypoint,
    compatibilityDate: '2026-12-01',
    env: {
      DB: bindings.d1(DATABASE),
    },
    // 本機開發沒有 Access, 所以模擬一個已登入的使用者. build 的設定不包含這一段.
    access:
      mode === 'development'
        ? { dev: { aud: 'local-dev', identity: { email: 'dev@localhost' } } }
        : undefined,
  },
}))
