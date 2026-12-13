/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** API Worker 的網址, 例如 https://learn-word-api.<subdomain>.workers.dev */
  readonly VITE_API_URL: string
}
