import { beforeEach, describe, expect, it } from 'vitest'

import { nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { countWords, useWordsStore } from '../words'

const STORAGE_KEY = 'learn-word:words:v1'

describe('words store', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  it('adds groups and rejects duplicate names without case sensitivity', () => {
    const store = useWordsStore()
    store.addGroup('Fruit')

    expect(store.groups).toHaveLength(1)
    expect(store.hasGroupName('fruit')).toBe(true)
    expect(store.hasGroupName('fruit', store.groups[0]!.id)).toBe(false)
  })

  it('counts words but not dividers', () => {
    const store = useWordsStore()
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
    const store = useWordsStore()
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

  it('expands and collapses only the selected groups', () => {
    const store = useWordsStore()
    store.addGroup('Fruit')
    store.addGroup('Animal')
    const fruit = store.groups[0]!
    const animal = store.groups[1]!
    store.toggleSelected(animal.id)

    store.setSelectedExpanded(false)
    expect(fruit.expanded).toBe(false)
    expect(animal.expanded).toBe(true)

    store.setSelectedExpanded(true)
    expect(fruit.expanded).toBe(true)
  })

  it('saves changes to localStorage', async () => {
    const store = useWordsStore()
    store.addGroup('Fruit')
    await nextTick()

    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    expect(saved).toHaveLength(1)
    expect(saved[0].name).toBe('Fruit')
  })

  it('loads saved data from localStorage', () => {
    const saved = [
      {
        id: 'g1',
        name: 'Fruit',
        selected: false,
        expanded: true,
        items: [{ id: 'w1', kind: 'word', text: 'apple', translation: 'n. 蘋果' }],
      },
    ]
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved))

    const store = useWordsStore()

    expect(store.groups).toEqual(saved)
  })
})
