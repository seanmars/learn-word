import { beforeEach, describe, expect, it } from 'vitest'

import { nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { countWords, useVocabularyStore } from '../vocabulary'

const STORAGE_KEY = 'learn-word:vocabulary:v1'
const LEGACY_STORAGE_KEY = 'idwwt:vocabulary:v1'

describe('vocabulary store', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  it('adds groups and rejects duplicate names without case sensitivity', () => {
    const store = useVocabularyStore()
    store.addGroup('Fruit')

    expect(store.groups).toHaveLength(1)
    expect(store.hasGroupName('fruit')).toBe(true)
    expect(store.hasGroupName('fruit', store.groups[0]!.id)).toBe(false)
  })

  it('counts words but not dividers', () => {
    const store = useVocabularyStore()
    store.addGroup('Fruit')
    const group = store.groups[0]!
    store.addWord(group.id, 'apple')
    store.addDivider(group.id, 'Unit 2')
    store.addWord(group.id, 'banana')

    expect(group.items).toHaveLength(3)
    expect(countWords(group)).toBe(2)
    expect(store.hasWord(group.id, 'APPLE')).toBe(true)
  })

  it('updates, moves and removes items', () => {
    const store = useVocabularyStore()
    store.addGroup('Fruit')
    const group = store.groups[0]!
    const apple = store.addWord(group.id, 'apple')!
    const banana = store.addWord(group.id, 'banana')!

    store.updateWord(group.id, apple.id, { translation: 'n. 蘋果' })
    store.moveItem(group.id, 0, 1)
    expect(group.items.map((item) => item.id)).toEqual([banana.id, apple.id])
    expect(apple.translation).toBe('n. 蘋果')

    store.removeItem(group.id, banana.id)
    expect(store.groups[0]!.items.map((item) => item.id)).toEqual([apple.id])
  })

  it('saves changes to localStorage', async () => {
    const store = useVocabularyStore()
    store.addGroup('Fruit')
    await nextTick()

    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    expect(saved).toHaveLength(1)
    expect(saved[0].name).toBe('Fruit')
  })

  it('loads data from the legacy key when there is no new data', () => {
    localStorage.setItem(
      LEGACY_STORAGE_KEY,
      JSON.stringify([
        { id: 'g1', name: 'Old', words: [{ id: 'w1', text: 'apple', translation: '' }] },
      ]),
    )

    const store = useVocabularyStore()

    expect(store.groups).toEqual([
      {
        id: 'g1',
        name: 'Old',
        selected: true,
        expanded: true,
        items: [{ id: 'w1', kind: 'word', text: 'apple', translation: '' }],
      },
    ])
  })

  it('prefers the new key over the legacy key', () => {
    localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify([{ id: 'g1', name: 'Old' }]))
    localStorage.setItem(STORAGE_KEY, JSON.stringify([{ id: 'g2', name: 'New' }]))

    const store = useVocabularyStore()

    expect(store.groups.map((group) => group.name)).toEqual(['New'])
  })
})
