import type { Word, WordGroup } from '@/stores/words'

export interface ExamQuestion {
  id: string
  text: string
  translation: string
  /** 使用者填寫的答案. */
  input: string
  /** null 表示還沒對答案, 或對答案後又修改了內容. */
  result: 'correct' | 'wrong' | null
}

const normalize = (text: string) => text.trim().replace(/\s+/g, ' ').toLowerCase()

/** 不分大小寫, 並忽略前後與重複的空白. */
export const isCorrectAnswer = (input: string, answer: string) =>
  normalize(input) === normalize(answer)

/** Fisher-Yates. 回傳新的陣列, 不修改原本的陣列. */
const shuffle = <T>(items: T[]): T[] => {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j]!, result[i]!]
  }
  return result
}

/** 取出 group 裡全部的單字 (不含分隔線), 打亂順序後做成題目. */
export const buildQuestions = (groups: WordGroup[]): ExamQuestion[] => {
  const words = groups.flatMap((group) =>
    group.items.filter((item): item is Word => item.kind === 'word'),
  )
  return shuffle(words).map(({ id, text, translation }) => ({
    id,
    text,
    translation,
    input: '',
    result: null,
  }))
}
