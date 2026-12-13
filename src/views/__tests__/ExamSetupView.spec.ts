import { beforeEach, describe, expect, it, vi } from 'vitest'

import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ExamSetupView from '../ExamSetupView.vue'
import router from '@/router'
import { useWordsStore } from '@/stores/words'
import { loadExamRange } from '@/utils/exam'

const setupStore = () => {
  const pinia = createPinia()
  setActivePinia(pinia)
  const store = useWordsStore()
  store.addGroup('Fruit')
  const group = store.groups[0]!
  store.addWord(group.id, 'apple')
  store.addWord(group.id, 'banana')
  store.addGroup('Empty')
  return { pinia, store }
}

describe('ExamSetupView', () => {
  beforeEach(async () => {
    localStorage.clear()
    await router.push('/exam')
  })

  // Header 在 App 裡. 單獨測試時, 把 Teleport 的內容留在原地.
  const mountSetup = (pinia = setupStore().pinia) =>
    mount(ExamSetupView, { global: { plugins: [pinia, router], stubs: { teleport: true } } })

  type Wrapper = ReturnType<typeof mountSetup>

  const unpickedRows = (wrapper: Wrapper) =>
    wrapper.findAll<HTMLButtonElement>('[data-list="unpicked"] button')
  const pickedRows = (wrapper: Wrapper) =>
    wrapper.findAll<HTMLButtonElement>('[data-list="picked"] button')
  const findButton = (wrapper: Wrapper, text: string) =>
    wrapper.findAll('button').find((button) => button.text() === text)!

  /** 選擇第一個 group (Fruit), 然後開始考試. */
  const startExam = async (wrapper: Wrapper) => {
    await unpickedRows(wrapper)[0]!.trigger('click')
    await wrapper.find('form').trigger('submit')
  }

  it('starts with no group picked and disables groups without words', () => {
    const wrapper = mountSetup()

    expect(unpickedRows(wrapper)).toHaveLength(2)
    expect(pickedRows(wrapper)).toHaveLength(0)
    expect(wrapper.find('button[type="submit"]').attributes('disabled')).toBeDefined()
    expect(unpickedRows(wrapper)[1]!.element.disabled).toBe(true)
  })

  it('saves the range and opens the exam page when the exam starts', async () => {
    const { pinia, store } = setupStore()
    const wrapper = mountSetup(pinia)

    await startExam(wrapper)
    await flushPromises()

    expect(loadExamRange()).toEqual([store.groups[0]!.id])
    // Route 的元件是 lazy load, 所以要等導覽完成.
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('exam-test'))
  })

  it('moves a group between the two lists when it is clicked', async () => {
    const wrapper = mountSetup()

    await unpickedRows(wrapper)[0]!.trigger('click')
    expect(pickedRows(wrapper).map((row) => row.text())).toEqual(['←Fruit(2)'])
    expect(unpickedRows(wrapper)).toHaveLength(1)

    await pickedRows(wrapper)[0]!.trigger('click')
    expect(pickedRows(wrapper)).toHaveLength(0)
    expect(unpickedRows(wrapper)).toHaveLength(2)
  })

  it('picks every group with words, and clears the picked list', async () => {
    const wrapper = mountSetup()
    expect(findButton(wrapper, '全取消').attributes('disabled')).toBeDefined()

    // Empty 沒有單字, 所以留在左邊.
    await findButton(wrapper, '全選').trigger('click')
    expect(pickedRows(wrapper)).toHaveLength(1)
    expect(unpickedRows(wrapper)).toHaveLength(1)
    expect(findButton(wrapper, '全選').attributes('disabled')).toBeDefined()

    await findButton(wrapper, '全取消').trigger('click')
    expect(pickedRows(wrapper)).toHaveLength(0)
  })

  it('remembers the range of the last exam', async () => {
    const { pinia, store } = setupStore()
    const mountWithStore = () => mountSetup(pinia)

    const first = mountWithStore()
    await startExam(first)
    first.unmount()

    const second = mountWithStore()
    expect(pickedRows(second)).toHaveLength(1)
    expect(second.find('button[type="submit"]').attributes('disabled')).toBeUndefined()
    second.unmount()

    // 上一次範圍裡的 group 被刪除後, 不再出現在考試範圍.
    store.removeGroup(store.groups[0]!.id)
    expect(pickedRows(mountWithStore())).toHaveLength(0)
  })
})
