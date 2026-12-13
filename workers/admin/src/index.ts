import { json, readJson } from '../../shared/http.ts'
import { generateKey, hashKey } from '../../shared/keys.ts'
import { PAGE_HTML } from './page.ts'

const MAX_BODY_BYTES = 1024
const MAX_NAME_LENGTH = 50

const SPACE_COLUMNS =
  'id, name, created_at AS createdAt, key_rotated_at AS keyRotatedAt, version, updated_at AS updatedAt'

const error = (status: number, message: string) => json({ error: message }, status)

const readName = async (request: Request): Promise<string | undefined> => {
  const body = await readJson(request, MAX_BODY_BYTES)
  const name = (body as { name?: unknown } | undefined)?.name
  if (typeof name !== 'string') {
    return undefined
  }
  const trimmed = name.trim()
  return trimmed && trimmed.length <= MAX_NAME_LENGTH ? trimmed : undefined
}

const listSpaces = async (env: Env) => {
  const { results } = await env.DB.prepare(
    `SELECT ${SPACE_COLUMNS} FROM spaces ORDER BY created_at`,
  ).all()
  return json({ spaces: results })
}

const createSpace = async (request: Request, env: Env) => {
  const name = await readName(request)
  if (!name) {
    return error(400, `name 必須是 1 到 ${MAX_NAME_LENGTH} 個字元`)
  }

  const key = generateKey()
  const now = new Date().toISOString()
  const space = await env.DB.prepare(
    `INSERT INTO spaces (id, name, key_hash, created_at, key_rotated_at)
     VALUES (?, ?, ?, ?, ?) RETURNING ${SPACE_COLUMNS}`,
  )
    .bind(crypto.randomUUID(), name, await hashKey(key), now, now)
    .first()
  return json({ space, key }, 201)
}

/** 換成新的 key. 舊的 key 立刻失效. */
const rotateKey = async (env: Env, spaceId: string) => {
  const key = generateKey()
  const space = await env.DB.prepare(
    `UPDATE spaces SET key_hash = ?, key_rotated_at = ? WHERE id = ? RETURNING ${SPACE_COLUMNS}`,
  )
    .bind(await hashKey(key), new Date().toISOString(), spaceId)
    .first()
  return space ? json({ space, key }) : error(404, '找不到這個 space')
}

const deleteSpace = async (env: Env, spaceId: string) => {
  const { meta } = await env.DB.prepare('DELETE FROM spaces WHERE id = ?').bind(spaceId).run()
  return meta.changes > 0 ? json({ ok: true }) : error(404, '找不到這個 space')
}

const handleApi = async (request: Request, env: Env, url: URL): Promise<Response> => {
  // Access 的 cookie 會跟著跨網站的 request 送出, 所以拒絕其他 origin 的寫入 (CSRF).
  if (request.method !== 'GET' && request.headers.get('Origin') !== url.origin) {
    return error(403, 'Origin 不正確')
  }

  const [resource, spaceId, action] = url.pathname.slice('/api/'.length).split('/')
  if (resource !== 'spaces') {
    return error(404, 'Not found')
  }

  if (!spaceId) {
    if (request.method === 'GET') return listSpaces(env)
    if (request.method === 'POST') return createSpace(request, env)
  } else if (!action) {
    if (request.method === 'DELETE') return deleteSpace(env, spaceId)
  } else if (action === 'rotate-key') {
    if (request.method === 'POST') return rotateKey(env, spaceId)
  }
  return error(405, 'Method not allowed')
}

export default {
  // 回傳型別必須明確標註: Env 的型別由 cloudflare.config.ts 推導, 而 config 又 import 這個檔案.
  async fetch(request, env, ctx): Promise<Response> {
    // 只有通過 Cloudflare Access 的 request 才有 ctx.access.
    // 這個檢查讓 Worker 在 Access 沒有設定時拒絕所有 request, 不會公開管理功能.
    if (!ctx.access) {
      return error(403, '需要通過 Cloudflare Access 認證')
    }

    const url = new URL(request.url)
    try {
      if (url.pathname === '/') {
        return new Response(PAGE_HTML, {
          headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
        })
      }
      if (url.pathname.startsWith('/api/')) {
        return await handleApi(request, env, url)
      }
      return error(404, 'Not found')
    } catch (err) {
      console.error(err)
      return error(500, 'Internal error')
    }
  },
} satisfies ExportedHandler<Env>
