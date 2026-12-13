export const json = (body: unknown, status = 200, headers: HeadersInit = {}) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } })

/** 解析 JSON body. 格式錯誤或超過大小限制時回傳 undefined. */
export const readJson = async (request: Request, maxBytes: number): Promise<unknown> => {
  const text = await request.text()
  if (new TextEncoder().encode(text).byteLength > maxBytes) {
    return undefined
  }
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}
