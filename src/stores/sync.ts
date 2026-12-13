import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { toSyncedGroups, useWordsStore, type SyncedGroup } from './words'

const STORAGE_KEY = 'learn-word:sync:v1'
// 前端在 GitHub Pages, API 在 Cloudflare Worker, 所以需要完整的網址.
const API_BASE_URL = import.meta.env.VITE_API_URL ?? ''
const API_URL = `${API_BASE_URL}/api/words`
/** 沒有設定 API 網址時, 不能使用雲端同步. */
export const isSyncAvailable = API_BASE_URL !== ''
// 打字時每個按鍵都會改變內容. 停止輸入後才寫到雲端.
const PUSH_DELAY_MS = 1500

interface SyncState {
  key: string
  /** 上一次同步時雲端的 version. null 表示這個 key 還沒有同步過. */
  version: number | null
  /** 本機有還沒寫到雲端的修改. */
  dirty: boolean
}

interface RemoteWords {
  version: number
  data: SyncedGroup[] | null
}

/** 雲端的 version 和前端送出的 knownVersion 相同時的回應. 不包含 data. */
interface RemoteUnchanged {
  version: number
  unchanged: true
}

export type SyncStatus = 'off' | 'syncing' | 'synced' | 'conflict' | 'error'

const loadState = (): SyncState | null => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as SyncState) : null
  } catch {
    return null
  }
}

export const useSyncStore = defineStore('sync', () => {
  const words = useWordsStore()

  const state = ref<SyncState | null>(loadState())
  const status = ref<SyncStatus>('off')
  const errorMessage = ref('')
  /** 發生衝突時雲端的內容. 使用者選擇後清除. */
  const conflict = ref<RemoteWords | null>(null)

  const content = computed(() => JSON.stringify(toSyncedGroups(words.groups)))
  /** 和雲端相同的內容. 用來分辨使用者的修改和套用雲端資料造成的改變. */
  let syncedContent: string | undefined
  let pushTimer = 0

  watch(
    state,
    (value) => {
      if (value) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(value))
      } else {
        localStorage.removeItem(STORAGE_KEY)
      }
    },
    { deep: true },
  )

  const fail = (message: string) => {
    status.value = 'error'
    errorMessage.value = message
  }

  /** 送出 request. 失敗時設定錯誤狀態並回傳 undefined. */
  const request = async (init?: RequestInit, query = ''): Promise<Response | undefined> => {
    if (!state.value) {
      return undefined
    }
    status.value = 'syncing'
    errorMessage.value = ''
    try {
      const response = await fetch(API_URL + query, {
        ...init,
        headers: { Authorization: `Bearer ${state.value.key}` },
      })
      if (response.ok || response.status === 409) {
        return response
      }
      fail(
        response.status === 401 ? 'Key 不正確, 或已經輪替.' : `同步失敗 (HTTP ${response.status}).`,
      )
    } catch {
      fail('無法連線到雲端.')
    }
    return undefined
  }

  const applyRemote = (remote: RemoteWords) => {
    if (!state.value) {
      return
    }
    words.replaceGroups(remote.data ?? [])
    syncedContent = content.value
    state.value.version = remote.version
    state.value.dirty = false
    conflict.value = null
    status.value = 'synced'
  }

  const push = async (baseVersion: number) => {
    const pushed = content.value
    const response = await request({
      method: 'PUT',
      body: JSON.stringify({ data: JSON.parse(pushed), baseVersion }),
    })
    if (!response || !state.value) {
      return
    }
    if (response.status === 409) {
      conflict.value = (await response.json()) as RemoteWords
      status.value = 'conflict'
      return
    }

    const { version } = (await response.json()) as { version: number }
    syncedContent = pushed
    state.value.version = version
    conflict.value = null
    status.value = 'synced'
    // 等待回應時使用者又修改了內容, 所以再寫一次.
    state.value.dirty = content.value !== pushed
    if (state.value.dirty) {
      schedulePush()
    }
  }

  const schedulePush = () => {
    window.clearTimeout(pushTimer)
    pushTimer = window.setTimeout(() => {
      if (state.value?.version != null && status.value !== 'conflict') {
        void push(state.value.version)
      }
    }, PUSH_DELAY_MS)
  }

  /** 讀取雲端的內容, 然後決定使用哪一份. */
  const pull = async () => {
    // 送出已經同步過的 version. 雲端沒有新的修改時, 不需要下載全部的單字.
    const known = state.value?.version
    const response = await request(undefined, known == null ? '' : `?knownVersion=${known}`)
    if (!response || !state.value) {
      return
    }
    const remote = (await response.json()) as RemoteWords | RemoteUnchanged
    if ('unchanged' in remote) {
      if (state.value.dirty) {
        await push(remote.version)
      } else {
        // 本機沒有修改, 所以本機的內容和雲端相同.
        syncedContent = content.value
        status.value = 'synced'
      }
      return
    }
    const remoteContent = JSON.stringify(remote.data ?? [])
    const { version, dirty } = state.value
    const neverSynced = version === null

    if (remoteContent === content.value) {
      applyRemote(remote)
    } else if (remote.data === null || (remote.version === version && dirty)) {
      // 雲端是空的, 或雲端沒有新的修改: 寫入本機的內容.
      await push(remote.version)
    } else if (neverSynced ? words.groups.length === 0 : !dirty) {
      // 本機沒有需要保留的修改: 使用雲端的內容.
      applyRemote(remote)
    } else {
      conflict.value = remote
      status.value = 'conflict'
    }
  }

  const connect = async (key: string) => {
    window.clearTimeout(pushTimer)
    state.value = { key, version: null, dirty: false }
    conflict.value = null
    await pull()
  }

  /** 停止同步. 本機的單字保留不變. */
  const disconnect = () => {
    window.clearTimeout(pushTimer)
    state.value = null
    conflict.value = null
    syncedContent = undefined
    status.value = 'off'
    errorMessage.value = ''
  }

  const resolveConflict = async (keep: 'local' | 'remote') => {
    if (!conflict.value) {
      return
    }
    if (keep === 'remote') {
      applyRemote(conflict.value)
    } else {
      await push(conflict.value.version)
    }
  }

  watch(content, (value) => {
    if (!state.value || value === syncedContent) {
      return
    }
    state.value.dirty = true
    schedulePush()
  })

  return {
    connected: computed(() => state.value !== null),
    status,
    errorMessage,
    connect,
    disconnect,
    pull,
    resolveConflict,
  }
})
