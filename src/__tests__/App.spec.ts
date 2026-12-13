import { beforeEach, describe, expect, it } from 'vitest'

import { nextTick } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import App from '../App.vue'
import router from '../router'
import { useWordsStore } from '../stores/words'

describe('App', () => {
  beforeEach(async () => {
    localStorage.clear()
    await router.push('/')
  })

  it('renders the words view', async () => {
    const wrapper = mount(App, { global: { plugins: [createPinia(), router] } })
    await router.isReady()

    expect(wrapper.find('h1').text()).toBe('英文單字練習')
    expect(wrapper.text()).toContain('還沒有 group. 先新增一個.')
  })

  it('adds a group and shows its word list', async () => {
    const wrapper = mount(App, { global: { plugins: [createPinia(), router] } })
    await router.isReady()

    await wrapper.find('input[aria-label="新的 group 名稱"]').setValue('Fruit')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(wrapper.find('article').text()).toContain('Fruit')
    expect(wrapper.text()).toContain('這個 group 還沒有單字.')
  })

  it('searches by group name and by word', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const store = useWordsStore()
    store.addGroup('Fruit')
    store.addGroup('Animal')
    store.addWord(store.groups[0]!.id, 'apple')
    store.addWord(store.groups[1]!.id, 'dog')

    const wrapper = mount(App, { global: { plugins: [pinia, router] } })
    await router.isReady()
    const search = wrapper.find('input[type="search"]')
    const groupList = () => wrapper.find('section[aria-labelledby="group-heading"] ul')
    const articles = () => wrapper.findAll('article').map((article) => article.find('h2').text())

    expect(articles()).toHaveLength(2)

    // 單字符合: 只顯示有這個單字的 group, 並列出符合的單字.
    await search.setValue('APP')
    expect(groupList().findAll('li')).toHaveLength(1)
    expect(groupList().text()).toContain('Fruit')
    expect(groupList().find('p').text()).toBe('apple')
    expect(articles()).toEqual(['Fruit(1)'])

    // Group 名稱符合.
    await search.setValue('anim')
    expect(groupList().text()).toContain('Animal')
    expect(articles()).toEqual(['Animal(1)'])

    await search.setValue('zzz')
    expect(wrapper.text()).toContain('找不到符合的 group 或單字.')
    expect(articles()).toHaveLength(0)
  })

  it('shows the exam header without the settings button', async () => {
    // Teleport 用 document 尋找目標, 所以要掛到 document 上.
    const wrapper = mount(App, {
      attachTo: document.body,
      global: { plugins: [createPinia(), router] },
    })
    await router.isReady()
    expect(wrapper.find('button[aria-label="設定"]').exists()).toBe(true)

    await router.push('/exam')
    await flushPromises()
    const header = wrapper.find('header')

    expect(header.find('h1').text()).toBe('考試模式')
    expect(header.text()).toContain('選擇要考的 group.')
    expect(header.find('a').text()).toBe('回到單字')
    expect(wrapper.find('button[aria-label="設定"]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('selects and deselects all groups in the list', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const store = useWordsStore()
    store.addGroup('Fruit')
    store.addGroup('Animal')

    const wrapper = mount(App, { global: { plugins: [pinia, router] } })
    await router.isReady()
    const findButton = (text: string) =>
      wrapper.findAll('button').find((button) => button.text() === text)!
    const selected = () => store.groups.map((group) => group.selected)

    expect(wrapper.text()).toContain('已選 2 / 2')
    expect(findButton('全選').attributes('disabled')).toBeDefined()

    await findButton('全取消').trigger('click')
    expect(selected()).toEqual([false, false])
    expect(wrapper.findAll('article')).toHaveLength(0)

    // 搜尋中只勾選清單裡顯示的 group.
    await wrapper.find('input[type="search"]').setValue('fruit')
    await findButton('全選').trigger('click')
    expect(selected()).toEqual([true, false])
    expect(wrapper.text()).toContain('已選 1 / 1')
  })

  it('shows rename and delete after the menu button is clicked', async () => {
    const wrapper = mount(App, { global: { plugins: [createPinia(), router] } })
    await router.isReady()

    await wrapper.find('input[aria-label="新的 group 名稱"]').setValue('Fruit')
    await wrapper.find('form').trigger('submit')
    const menuButton = wrapper.find('button[aria-label="Fruit 的操作"]')
    const hasRename = () => wrapper.findAll('button').some((button) => button.text() === '改名')

    expect(menuButton.attributes('aria-expanded')).toBe('false')
    expect(hasRename()).toBe(false)

    await menuButton.trigger('click')
    expect(menuButton.attributes('aria-expanded')).toBe('true')
    expect(hasRename()).toBe(true)

    // 點擊選單以外的地方會收合.
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await nextTick()
    expect(hasRename()).toBe(false)

    await menuButton.trigger('click')
    await menuButton.trigger('keydown', { key: 'Escape' })
    expect(hasRename()).toBe(false)
  })

  it('collapses and expands all groups with one button', async () => {
    const wrapper = mount(App, { global: { plugins: [createPinia(), router] } })
    await router.isReady()

    await wrapper.find('input[aria-label="新的 group 名稱"]').setValue('Fruit')
    await wrapper.find('form').trigger('submit')
    const findToggle = () =>
      wrapper.findAll('button').find((button) => /全部(展開|收合)/.test(button.text()))!

    expect(findToggle().text()).toBe('全部收合')
    await findToggle().trigger('click')
    expect(wrapper.text()).not.toContain('這個 group 還沒有單字.')
    expect(findToggle().text()).toBe('全部展開')

    await findToggle().trigger('click')
    expect(wrapper.text()).toContain('這個 group 還沒有單字.')
  })
})
