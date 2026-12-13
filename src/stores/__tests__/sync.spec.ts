import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { useSyncStore } from '../sync'
import { useWordsStore, type SyncedGroup } from '../words'

const SYNC_KEY = 'learn-word:sync:v1'
const PUSH_DELAY_MS = 1500

const fruit: SyncedGroup = { id: 'g1', name: 'Fruit', items: [] }
const animal: SyncedGroup = { id: 'g2', name: 'Animal', items: [] }

const respond = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

const fetchMock = vi.fn<typeof fetch>()

const lastRequest = () => {
  const init = fetchMock.mock.calls.at(-1)![1]
  return {
    method: init?.method ?? 'GET',
    body: init?.body ? JSON.parse(init.body as string) : null,
  }
}

describe('sync store', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('sends the key and loads cloud data when there is no local data', async () => {
    fetchMock.mockResolvedValueOnce(respond({ version: 3, data: [fruit] }))
    const sync = useSyncStore()

    await sync.connect('lw_key')

    expect(fetchMock.mock.calls[0]![1]?.headers).toEqual({ Authorization: 'Bearer lw_key' })
    expect(sync.status).toBe('synced')
    // 新的 group 使用預設的 UI 狀態.
    expect(useWordsStore().groups).toEqual([{ ...fruit, selected: true, expanded: true }])
  })

  it('writes local data when the cloud is empty, without the UI state', async () => {
    useWordsStore().addGroup('Fruit')
    fetchMock
      .mockResolvedValueOnce(respond({ version: 0, data: null }))
      .mockResolvedValueOnce(respond({ version: 1 }))
    const sync = useSyncStore()

    await sync.connect('lw_key')

    const { method, body } = lastRequest()
    expect(method).toBe('PUT')
    expect(body.baseVersion).toBe(0)
    expect(Object.keys(body.data[0])).toEqual(['id', 'name', 'items'])
    expect(sync.status).toBe('synced')
  })

  it('asks the user when local and cloud data are different', async () => {
    const words = useWordsStore()
    words.addGroup('Local')
    fetchMock.mockResolvedValueOnce(respond({ version: 2, data: [fruit] }))
    const sync = useSyncStore()

    await sync.connect('lw_key')
    expect(sync.status).toBe('conflict')
    expect(words.groups[0]!.name).toBe('Local')

    await sync.resolveConflict('remote')
    expect(sync.status).toBe('synced')
    expect(words.groups.map((group) => group.name)).toEqual(['Fruit'])
  })

  it('overwrites the cloud when the user keeps local data', async () => {
    useWordsStore().addGroup('Local')
    fetchMock
      .mockResolvedValueOnce(respond({ version: 2, data: [fruit] }))
      .mockResolvedValueOnce(respond({ version: 3 }))
    const sync = useSyncStore()
    await sync.connect('lw_key')

    await sync.resolveConflict('local')

    expect(lastRequest().body.baseVersion).toBe(2)
    expect(lastRequest().body.data[0].name).toBe('Local')
    expect(sync.status).toBe('synced')
  })

  it('writes a change after the delay, but not a change of UI state', async () => {
    fetchMock.mockResolvedValueOnce(respond({ version: 1, data: [fruit] }))
    const words = useWordsStore()
    const sync = useSyncStore()
    await sync.connect('lw_key')

    words.toggleSelected('g1')
    await nextTick()
    await vi.advanceTimersByTimeAsync(PUSH_DELAY_MS)
    expect(fetchMock).toHaveBeenCalledTimes(1)

    fetchMock.mockResolvedValueOnce(respond({ version: 2 }))
    words.renameGroup('g1', 'Fruits')
    await nextTick()
    expect(JSON.parse(localStorage.getItem(SYNC_KEY)!).dirty).toBe(true)
    await vi.advanceTimersByTimeAsync(PUSH_DELAY_MS)

    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(lastRequest().body).toEqual({ data: [{ ...fruit, name: 'Fruits' }], baseVersion: 1 })
    expect(JSON.parse(localStorage.getItem(SYNC_KEY)!)).toEqual({
      key: 'lw_key',
      version: 2,
      dirty: false,
    })
  })

  it('reports a conflict when another device wrote first', async () => {
    fetchMock.mockResolvedValueOnce(respond({ version: 1, data: [fruit] }))
    const words = useWordsStore()
    const sync = useSyncStore()
    await sync.connect('lw_key')

    fetchMock.mockResolvedValueOnce(respond({ version: 2, data: [animal] }, 409))
    words.renameGroup('g1', 'Fruits')
    await nextTick()
    await vi.advanceTimersByTimeAsync(PUSH_DELAY_MS)

    expect(sync.status).toBe('conflict')
    expect(words.groups[0]!.name).toBe('Fruits')
  })

  it('loads changes from another device and keeps the local UI state', async () => {
    fetchMock.mockResolvedValueOnce(respond({ version: 1, data: [fruit] }))
    const words = useWordsStore()
    const sync = useSyncStore()
    await sync.connect('lw_key')
    words.toggleSelected('g1')

    fetchMock.mockResolvedValueOnce(respond({ version: 2, data: [fruit, animal] }))
    await sync.pull()

    expect(words.groups.map((group) => [group.name, group.selected])).toEqual([
      ['Fruit', false],
      ['Animal', true],
    ])
    // 套用雲端的內容不算是本機的修改, 所以不寫回雲端.
    await nextTick()
    await vi.advanceTimersByTimeAsync(PUSH_DELAY_MS)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('sends the known version and keeps local data when the cloud is unchanged', async () => {
    fetchMock.mockResolvedValueOnce(respond({ version: 1, data: [fruit] }))
    const words = useWordsStore()
    const sync = useSyncStore()
    await sync.connect('lw_key')
    // 第一次連線時沒有已知的 version.
    expect(fetchMock.mock.calls[0]![0]).not.toContain('knownVersion')

    fetchMock.mockResolvedValueOnce(respond({ version: 1, unchanged: true }))
    await sync.pull()

    expect(fetchMock.mock.calls[1]![0]).toContain('?knownVersion=1')
    expect(sync.status).toBe('synced')
    expect(words.groups.map((group) => group.name)).toEqual(['Fruit'])
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('writes local changes when the cloud is unchanged', async () => {
    fetchMock.mockResolvedValueOnce(respond({ version: 1, data: [fruit] }))
    const words = useWordsStore()
    const sync = useSyncStore()
    await sync.connect('lw_key')
    words.renameGroup('g1', 'Fruits')
    await nextTick()

    fetchMock
      .mockResolvedValueOnce(respond({ version: 1, unchanged: true }))
      .mockResolvedValueOnce(respond({ version: 2 }))
    await sync.pull()

    expect(lastRequest().body).toEqual({ data: [{ ...fruit, name: 'Fruits' }], baseVersion: 1 })
    expect(sync.status).toBe('synced')
  })

  it('shows an error for a wrong key and keeps local data', async () => {
    const words = useWordsStore()
    words.addGroup('Local')
    fetchMock.mockResolvedValueOnce(respond({ error: 'space key 不正確' }, 401))
    const sync = useSyncStore()

    await sync.connect('bad')

    expect(sync.status).toBe('error')
    expect(sync.errorMessage).toContain('Key 不正確')
    expect(words.groups).toHaveLength(1)
  })

  it('removes the key on disconnect', async () => {
    fetchMock.mockResolvedValueOnce(respond({ version: 1, data: [fruit] }))
    const sync = useSyncStore()
    await sync.connect('lw_key')

    sync.disconnect()
    await nextTick()

    expect(sync.connected).toBe(false)
    expect(localStorage.getItem(SYNC_KEY)).toBeNull()
    expect(useWordsStore().groups).toHaveLength(1)
  })
})
