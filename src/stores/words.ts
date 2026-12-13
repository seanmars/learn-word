import { ref, watch } from 'vue'
import { defineStore } from 'pinia'

// 同一個網域的其他專案也共用 localStorage, 所以 key 加上專案前綴.
const STORAGE_KEY = 'learn-word:words:v1'

export interface Word {
  id: string
  kind: 'word'
  text: string
  translation: string
}

export interface Divider {
  id: string
  kind: 'divider'
  title: string
}

/** Group 裡的一列: 單字或分隔線. */
export type GroupItem = Word | Divider

export interface WordGroup {
  id: string
  name: string
  /** 在右邊清單勾選後, 左邊才顯示這個 group 的單字. */
  selected: boolean
  expanded: boolean
  items: GroupItem[]
}

/** 同步到雲端的內容. selected 和 expanded 是 UI 狀態, 每個裝置各自保存. */
export type SyncedGroup = Pick<WordGroup, 'id' | 'name' | 'items'>

export const toSyncedGroups = (groups: WordGroup[]): SyncedGroup[] =>
  groups.map(({ id, name, items }) => ({ id, name, items }))

const loadGroups = (): WordGroup[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as WordGroup[]) : []
  } catch {
    return []
  }
}

const moveInArray = <T>(items: T[], from: number, to: number) => {
  const [item] = items.splice(from, 1)
  if (item !== undefined) {
    items.splice(to, 0, item)
  }
}

export const countWords = (group: WordGroup) =>
  group.items.filter((item) => item.kind === 'word').length

export const useWordsStore = defineStore('words', () => {
  const groups = ref<WordGroup[]>(loadGroups())

  watch(groups, (value) => localStorage.setItem(STORAGE_KEY, JSON.stringify(value)), {
    deep: true,
  })

  const findGroup = (groupId: string) => groups.value.find((group) => group.id === groupId)

  const findItem = (groupId: string, itemId: string) =>
    findGroup(groupId)?.items.find((item) => item.id === itemId)

  /* ---------- Group ---------- */

  const hasGroupName = (name: string, exceptId?: string) =>
    groups.value.some(
      (group) => group.id !== exceptId && group.name.toLowerCase() === name.toLowerCase(),
    )

  const addGroup = (name: string) => {
    groups.value.push({ id: crypto.randomUUID(), name, selected: true, expanded: true, items: [] })
  }

  const renameGroup = (groupId: string, name: string) => {
    const group = findGroup(groupId)
    if (group) {
      group.name = name
    }
  }

  const toggleSelected = (groupId: string) => {
    const group = findGroup(groupId)
    if (group) {
      group.selected = !group.selected
    }
  }

  /** 一次勾選或取消勾選多個 group. */
  const setSelected = (groupIds: string[], selected: boolean) => {
    const ids = new Set(groupIds)
    for (const group of groups.value) {
      if (ids.has(group.id)) {
        group.selected = selected
      }
    }
  }

  const toggleGroup = (groupId: string) => {
    const group = findGroup(groupId)
    if (group) {
      group.expanded = !group.expanded
    }
  }

  /** 一次展開或收合全部已勾選的 group. 沒有勾選的 group 不顯示, 所以保持原狀. */
  const setSelectedExpanded = (expanded: boolean) => {
    for (const group of groups.value) {
      if (group.selected) {
        group.expanded = expanded
      }
    }
  }

  const removeGroup = (groupId: string) => {
    groups.value = groups.value.filter((group) => group.id !== groupId)
  }

  const moveGroup = (from: number, to: number) => moveInArray(groups.value, from, to)

  /** 用雲端的內容取代全部 group. 已經存在的 group 保留本機的 UI 狀態. */
  const replaceGroups = (synced: SyncedGroup[]) => {
    const local = new Map(groups.value.map((group) => [group.id, group]))
    groups.value = synced.map((group) => ({
      ...group,
      selected: local.get(group.id)?.selected ?? true,
      expanded: local.get(group.id)?.expanded ?? true,
    }))
  }

  /* ---------- Item: 單字與分隔線 ---------- */

  const hasWord = (groupId: string, text: string, exceptId?: string) =>
    findGroup(groupId)?.items.some(
      (item) =>
        item.kind === 'word' &&
        item.id !== exceptId &&
        item.text.toLowerCase() === text.toLowerCase(),
    ) ?? false

  /** 加到最後面, 並回傳 reactive proxy, 之後寫入的值才會觸發畫面更新與儲存. */
  const pushItem = <T extends GroupItem>(groupId: string, item: T): T | undefined => {
    const group = findGroup(groupId)
    if (!group) {
      return undefined
    }
    group.items.push(item)
    return group.items.at(-1) as T
  }

  const addWord = (groupId: string, text: string) =>
    pushItem<Word>(groupId, { id: crypto.randomUUID(), kind: 'word', text, translation: '' })

  const addDivider = (groupId: string, title = '') =>
    pushItem<Divider>(groupId, { id: crypto.randomUUID(), kind: 'divider', title })

  const updateWord = (
    groupId: string,
    wordId: string,
    changes: Partial<Pick<Word, 'text' | 'translation'>>,
  ) => {
    const item = findItem(groupId, wordId)
    if (item?.kind === 'word') {
      Object.assign(item, changes)
    }
  }

  const updateDivider = (groupId: string, dividerId: string, title: string) => {
    const item = findItem(groupId, dividerId)
    if (item?.kind === 'divider') {
      item.title = title
    }
  }

  const removeItem = (groupId: string, itemId: string) => {
    const group = findGroup(groupId)
    if (group) {
      group.items = group.items.filter((item) => item.id !== itemId)
    }
  }

  const moveItem = (groupId: string, from: number, to: number) => {
    const group = findGroup(groupId)
    if (group) {
      moveInArray(group.items, from, to)
    }
  }

  return {
    groups,
    hasGroupName,
    addGroup,
    renameGroup,
    toggleSelected,
    setSelected,
    toggleGroup,
    setSelectedExpanded,
    removeGroup,
    moveGroup,
    replaceGroups,
    hasWord,
    addWord,
    addDivider,
    updateWord,
    updateDivider,
    removeItem,
    moveItem,
  }
})
