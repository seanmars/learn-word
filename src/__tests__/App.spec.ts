import { beforeEach, describe, expect, it } from 'vitest'

import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import App from '../App.vue'
import router from '../router'

describe('App', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('renders the vocabulary view', async () => {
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
})
