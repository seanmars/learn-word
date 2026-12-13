import { beforeEach, describe, expect, it } from 'vitest'

import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ExamView from '../ExamView.vue'
import router from '@/router'
import { useWordsStore } from '@/stores/words'
import { buildQuestions, isCorrectAnswer } from '@/utils/exam'

const setupStore = () => {
  const pinia = createPinia()
  setActivePinia(pinia)
  const store = useWordsStore()
  store.addGroup('Fruit')
  const group = store.groups[0]!
  store.addWord(group.id, 'apple')
  store.addDivider(group.id, 'Unit 2')
  store.addWord(group.id, 'banana')
  store.addGroup('Empty')
  return { pinia, store }
}

describe('exam utils', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('ignores case and extra whitespace when it checks an answer', () => {
    expect(isCorrectAnswer('  Ice   Cream ', 'ice cream')).toBe(true)
    expect(isCorrectAnswer('aple', 'apple')).toBe(false)
    expect(isCorrectAnswer('', 'apple')).toBe(false)
  })

  it('builds one question for each word and skips dividers', () => {
    const { store } = setupStore()
    const questions = buildQuestions(store.groups)

    expect(questions.map((question) => question.text).sort()).toEqual(['apple', 'banana'])
    expect(questions.every((question) => question.input === '' && question.result === null)).toBe(
      true,
    )
  })
})

describe('ExamView', () => {
  beforeEach(() => {
    localStorage.clear()
    // jsdom 沒有實作 dialog 的 showModal() 和 close(), 這裡只切換 open 屬性.
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true
    }
    HTMLDialogElement.prototype.close = function () {
      this.open = false
    }
  })

  const mountExam = () => {
    const { pinia } = setupStore()
    // Header 在 App 裡. 單獨測試 ExamView 時, 把 Teleport 的內容留在原地.
    return mount(ExamView, { global: { plugins: [pinia, router], stubs: { teleport: true } } })
  }

  /** 勾選第一個 group (Fruit), 然後開始考試. */
  const startExam = async (wrapper: ReturnType<typeof mountExam>) => {
    await wrapper.find('input[type="checkbox"]').setValue(true)
    await wrapper.find('form').trigger('submit')
  }

  it('starts with no group picked and disables groups without words', async () => {
    const wrapper = mountExam()
    const checkboxes = wrapper.findAll<HTMLInputElement>('input[type="checkbox"]')

    expect(checkboxes).toHaveLength(2)
    expect(checkboxes[0]!.element.checked).toBe(false)
    expect(wrapper.find('button[type="submit"]').attributes('disabled')).toBeDefined()
    expect(checkboxes[1]!.element.disabled).toBe(true)

    await startExam(wrapper)
    expect(wrapper.findAll('input[type="text"]')).toHaveLength(2)
  })

  it('shows only right or wrong when it checks an answer', async () => {
    const wrapper = mountExam()
    await startExam(wrapper)

    // 題目的順序是隨機的: 兩題都填 apple, 一定是一題對, 一題錯.
    for (const input of wrapper.findAll('input[type="text"]')) {
      await input.setValue('apple')
    }
    for (const form of wrapper.findAll('ol form')) {
      await form.trigger('submit')
    }

    const results = wrapper.findAll('[role="status"]').map((status) => status.text())
    expect(results.sort()).toEqual(['對', '錯'])
    expect(wrapper.text()).not.toContain('banana')
    expect(wrapper.html()).not.toContain('banana')
  })

  it('clears the result when the answer changes', async () => {
    const wrapper = mountExam()
    await startExam(wrapper)

    const input = wrapper.find('input[type="text"]')
    await input.setValue('wrong')
    await wrapper.find('ol form').trigger('submit')
    expect(wrapper.find('[role="status"]').text()).toBe('錯')

    await input.setValue('wrong again')
    expect(wrapper.find('[role="status"]').text()).toBe('')
  })

  it('shows the answers only after the confirm dialog is accepted', async () => {
    const wrapper = mountExam()
    await startExam(wrapper)
    for (const input of wrapper.findAll('input[type="text"]')) {
      await input.setValue('apple')
    }

    const dialog = wrapper.find<HTMLDialogElement>('dialog')
    const reveal = wrapper.findAll('button').find((button) => button.text() === '顯示答案')!

    // 點擊「顯示答案」只會開啟確認視窗, 不會顯示答案.
    await reveal.trigger('click')
    expect(dialog.element.open).toBe(true)
    expect(wrapper.text()).not.toContain('banana')

    // 取消後關閉視窗, 答案仍然不顯示.
    await dialog.findAll('button')[0]!.trigger('click')
    expect(dialog.element.open).toBe(false)
    expect(wrapper.text()).not.toContain('banana')

    await reveal.trigger('click')
    await dialog.findAll('button')[1]!.trigger('click')
    expect(dialog.element.open).toBe(false)
    expect(wrapper.text()).toContain('banana')
    expect(wrapper.text()).toContain('答對 1 / 2')
  })
})
