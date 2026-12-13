import { json, readJson } from '../../shared/http.ts'
import { hashKey } from '../../shared/keys.ts'

// D1 的一列最大是 2 MB.
const MAX_BODY_BYTES = 1024 * 1024

// 前端在 GitHub Pages, 和這個 Worker 是不同的 origin.
// 認證使用 Authorization header, 不使用 cookie, 所以開放所有 origin 是安全的.
const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, PUT',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Access-Control-Max-Age': '86400',
}

interface SpaceRow {
  data: string | null
  version: number
}

const respond = (body: unknown, status = 200) => json(body, status, CORS_HEADERS)

const readBearerKey = (request: Request) => {
  const match = /^Bearer (.+)$/.exec(request.headers.get('Authorization') ?? '')
  return match?.[1]
}

const findSpace = (env: Env, keyHash: string) =>
  env.DB.prepare('SELECT data, version FROM spaces WHERE key_hash = ?')
    .bind(keyHash)
    .first<SpaceRow>()

const toBody = (row: SpaceRow) => ({
  version: row.version,
  data: row.data ? (JSON.parse(row.data) as unknown) : null,
})

const putWords = async (request: Request, env: Env, keyHash: string, current: SpaceRow) => {
  const body = (await readJson(request, MAX_BODY_BYTES)) as
    | { data?: unknown; baseVersion?: unknown }
    | undefined
  if (!body || !Array.isArray(body.data) || !Number.isInteger(body.baseVersion)) {
    return respond(
      { error: '需要 data (array) 和 baseVersion (integer), 而且 body 不能超過 1 MB' },
      400,
    )
  }

  // 只有 baseVersion 等於目前的 version 才寫入. 其他裝置先寫入時, 這裡會更新 0 列.
  const updated = await env.DB.prepare(
    `UPDATE spaces SET data = ?, version = version + 1, updated_at = ?
     WHERE key_hash = ? AND version = ? RETURNING version`,
  )
    .bind(JSON.stringify(body.data), new Date().toISOString(), keyHash, body.baseVersion)
    .first<{ version: number }>()
  if (updated) {
    return respond({ version: updated.version })
  }

  const latest = (await findSpace(env, keyHash)) ?? current
  return respond({ error: '雲端有較新的資料', ...toBody(latest) }, 409)
}

const handleWords = async (request: Request, env: Env): Promise<Response> => {
  const key = readBearerKey(request)
  if (!key) {
    return respond({ error: '需要 space key' }, 401)
  }
  const keyHash = await hashKey(key)
  const space = await findSpace(env, keyHash)
  if (!space) {
    return respond({ error: 'space key 不正確' }, 401)
  }

  if (request.method === 'GET') return respond(toBody(space))
  if (request.method === 'PUT') return putWords(request, env, keyHash, space)
  return respond({ error: 'Method not allowed' }, 405)
}

export default {
  // 回傳型別必須明確標註: Env 的型別由 cloudflare.config.ts 推導, 而 config 又 import 這個檔案.
  async fetch(request, env): Promise<Response> {
    if (new URL(request.url).pathname !== '/api/words') {
      return respond({ error: 'Not found' }, 404)
    }
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS })
    }
    try {
      return await handleWords(request, env)
    } catch (err) {
      console.error(err)
      return respond({ error: 'Internal error' }, 500)
    }
  },
} satisfies ExportedHandler<Env>
