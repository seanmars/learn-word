import { beforeEach, describe, expect, it, vi } from 'vitest'

import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ExamView from '../ExamView.vue'
import router from '@/router'
import { useWordsStore } from '@/stores/words'
import { buildQuestions, isCorrectAnswer, saveExamRange } from '@/utils/exam'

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

  /** 考試範圍是 Fruit. 選擇範圍的頁面會在開始考試時儲存它. */
  const mountExam = () => {
    const { pinia, store } = setupStore()
    saveExamRange([store.groups[0]!.id])
    // Header 在 App 裡. 單獨測試 ExamView 時, 把 Teleport 的內容留在原地.
    return mount(ExamView, { global: { plugins: [pinia, router], stubs: { teleport: true } } })
  }

  const findButton = (wrapper: ReturnType<typeof mountExam>, text: string) =>
    wrapper.findAll('button').find((button) => button.text() === text)!

  it('builds the questions from the saved range', () => {
    const wrapper = mountExam()

    expect(wrapper.findAll('input[type="text"]')).toHaveLength(2)
    expect(wrapper.findAll('a').map((link) => link.text())).toEqual(['重選範圍', '回到單字'])
  })

  it('goes back to the setup page when there is no question', async () => {
    const { pinia } = setupStore()
    await router.push('/exam/test')
    mount(ExamView, { global: { plugins: [pinia, router], stubs: { teleport: true } } })
    await flushPromises()

    // Route 的元件是 lazy load, 所以要等導覽完成.
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('exam'))
  })

  it('does not show any answer before a question is checked', async () => {
    const wrapper = mountExam()
    for (const input of wrapper.findAll('input[type="text"]')) {
      await input.setValue('cherry')
    }

    expect(wrapper.findAll('ol li p')).toHaveLength(0)
    expect(wrapper.html()).not.toContain('apple')
    expect(wrapper.html()).not.toContain('banana')
  })

  it('shows right or wrong and the answer of each checked question', async () => {
    const wrapper = mountExam()

    // 題目的順序是隨機的: 兩題都填 apple, 一定是一題對, 一題錯.
    for (const input of wrapper.findAll('input[type="text"]')) {
      await input.setValue('apple')
    }
    for (const form of wrapper.findAll('ol form')) {
      await form.trigger('submit')
    }

    const results = wrapper.findAll('[role="status"]').map((status) => status.text())
    expect(results.sort()).toEqual(['對', '錯'])
    const answers = wrapper.findAll('ol li p').map((answer) => answer.text())
    expect(answers.sort()).toEqual(['apple', 'banana'])
  })

  it('shows the answer of the checked question only, and locks that question', async () => {
    const wrapper = mountExam()
    const rows = wrapper.findAll('ol li')

    await rows[0]!.find('input[type="text"]').setValue('cherry')
    await rows[0]!.find('form').trigger('submit')

    expect(rows[0]!.find('[role="status"]').text()).toBe('錯')
    expect(rows[0]!.find('p').exists()).toBe(true)
    expect(rows[0]!.find('input[type="text"]').attributes('readonly')).toBeDefined()
    expect(rows[0]!.find('button[type="submit"]').exists()).toBe(false)

    // 還沒對答案的題目不顯示答案, 而且可以繼續填寫.
    expect(rows[1]!.find('p').exists()).toBe(false)
    expect(rows[1]!.find('input[type="text"]').attributes('readonly')).toBeUndefined()
    expect(rows[1]!.find('button[type="submit"]').exists()).toBe(true)
  })

  it('shows the answers only after the confirm dialog is accepted', async () => {
    const wrapper = mountExam()
    for (const input of wrapper.findAll('input[type="text"]')) {
      await input.setValue('apple')
    }

    const dialog = wrapper.find<HTMLDialogElement>('dialog')
    // 第一個「交卷」在頁面右上角. 第二個在確認視窗裡.
    const reveal = findButton(wrapper, '交卷')

    // 點擊「交卷」只會開啟確認視窗, 不會顯示答案.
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

    // 重新考試: 範圍相同, 答案和結果都清空.
    await findButton(wrapper, '重新考試').trigger('click')
    const inputs = wrapper.findAll<HTMLInputElement>('input[type="text"]')
    expect(inputs.map((input) => input.element.value)).toEqual(['', ''])
    expect(wrapper.text()).not.toContain('banana')
  })
})
