const KEY_PREFIX = 'lw_'
const KEY_BYTES = 32

const toBase64Url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')

/** 產生 space key. key 只在建立和輪替時回傳一次, 資料庫只儲存 hash. */
export const generateKey = () =>
  KEY_PREFIX + toBase64Url(crypto.getRandomValues(new Uint8Array(KEY_BYTES)))

// key 是 256 bits 的隨機值, 不能用字典猜測, 所以 SHA-256 不需要 salt.
export const hashKey = async (key: string) => {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key))
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}
