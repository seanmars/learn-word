import { bindings, defineConfig } from 'cf/config'
import * as entrypoint from './src/index.ts' with { type: 'cf-worker' }
import { DATABASE } from '../database.ts'

/** 前端使用 space key 讀寫單字的 API. */
export default defineConfig({
  worker: {
    name: 'learn-word-api',
    entrypoint,
    compatibilityDate: '2026-12-01',
    env: {
      DB: bindings.d1(DATABASE),
    },
  },
})
