<template>
  <div class="mx-auto flex max-w-2xl flex-col gap-4">
    <ExamHeader :description="description" :links="headerLinks" />

    <!-- 左邊是題目, 右邊是「交卷」. 題目捲動時, 右邊的按鈕留在原位. -->
    <div class="fit-height flex gap-3">
      <div class="flex min-w-0 flex-1 flex-col gap-3">
        <p v-if="!isSpeechSupported" class="text-sm text-mute">
          這個瀏覽器不支援語音合成, 只能使用 Yahoo 發音.
        </p>

        <!-- 題目太多時在清單裡捲動. -->
        <ol class="panel min-h-0 divide-y divide-line overflow-y-auto">
          <li v-for="(question, index) in questions" :key="question.id" class="px-4 py-3">
            <form class="flex flex-wrap items-center gap-2" @submit.prevent="checkAnswer(question)">
              <span class="w-7 shrink-0 text-sm text-mute">{{ index + 1 }}.</span>

              <!-- aria-label 只用題號, 不可包含單字, 否則會洩漏答案. -->
              <button
                v-if="isSpeechSupported"
                type="button"
                class="btn-speak"
                :aria-label="`用瀏覽器播放第 ${index + 1} 題的發音`"
                title="瀏覽器發音"
                @click="speak(question.text)"
              >
                <svg
                  viewBox="0 0 24 24"
                  class="size-4.5"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M11 5 6 9H2v6h4l5 4V5z" />
                  <path d="M15.5 8.5a5 5 0 0 1 0 7" />
                  <path d="M19 5a10 10 0 0 1 0 14" />
                </svg>
              </button>
              <button
                v-if="hasYahooAudio(question.text)"
                type="button"
                class="btn-speak text-xs font-medium"
                :aria-label="`用 Yahoo 播放第 ${index + 1} 題的發音`"
                title="Yahoo 字典真人發音"
                @click="speakByYahoo(question.text)"
              >
                Yahoo
              </button>

              <input
                v-model="question.input"
                type="text"
                :aria-label="`第 ${index + 1} 題的答案`"
                autocomplete="off"
                autocapitalize="off"
                spellcheck="false"
                class="field min-w-0 flex-1 basis-40 font-mono text-[0.9375rem]"
                :readonly="isAnswerShown(question)"
              />

              <button
                v-if="!isAnswerShown(question)"
                type="submit"
                class="btn btn-secondary shrink-0"
              >
                對答案
              </button>

              <span
                role="status"
                class="w-6 shrink-0 text-center font-semibold"
                :class="question.result === 'wrong' ? 'text-err' : 'text-mat'"
              >
                {{ resultText(question) }}
              </span>
            </form>

            <p v-if="isAnswerShown(question)" class="mt-1.5 pl-9 text-sm">
              <span class="font-mono font-semibold">{{ question.text }}</span>
              <span v-if="question.translation" class="ml-2 text-mute">
                {{ question.translation }}
              </span>
            </p>
          </li>
        </ol>
      </div>

      <!-- 交卷前: 「交卷」. 交卷後: 分數和「重新考試」. -->
      <div class="flex shrink-0 flex-col gap-2 self-start">
        <template v-if="revealed">
          <p class="text-center font-semibold">答對 {{ correctCount }} / {{ questions.length }}</p>
          <button type="button" class="btn btn-primary" @click="resetExam">重新考試</button>
        </template>
        <button v-else type="button" class="btn btn-primary" @click="openRevealDialog">交卷</button>
      </div>
    </div>

    <!-- 交卷的確認視窗. 點擊 backdrop 時, event target 是 dialog 本身. -->
    <dialog
      ref="revealDialog"
      aria-labelledby="reveal-heading"
      class="m-auto w-[calc(100%-2rem)] max-w-sm rounded-[10px] border border-line bg-white p-0 text-ink shadow-xl backdrop:bg-black/40"
      @click.self="closeRevealDialog"
    >
      <div class="flex flex-col gap-3 p-5">
        <h3 id="reveal-heading" class="text-lg font-semibold">確定要交卷?</h3>
        <p class="text-sm text-mute">交卷後會批改全部題目並顯示答案, 而且不能再修改答案.</p>
        <div class="flex justify-end gap-2">
          <!-- focus 預設在取消, 誤按 Enter 或連點都不會交卷. -->
          <button type="button" class="btn btn-secondary" autofocus @click="closeRevealDialog">
            取消
          </button>
          <button type="button" class="btn btn-primary" @click="confirmReveal">交卷</button>
        </div>
      </div>
    </dialog>

    <!-- 離開考試的確認視窗. 按 Esc 關閉時會觸發 close, 等同取消. -->
    <dialog
      ref="leaveDialog"
      aria-labelledby="leave-heading"
      class="m-auto w-[calc(100%-2rem)] max-w-sm rounded-[10px] border border-line bg-white p-0 text-ink shadow-xl backdrop:bg-black/40"
      @click.self="answerLeave(false)"
      @close="answerLeave(false)"
    >
      <div class="flex flex-col gap-3 p-5">
        <h3 id="leave-heading" class="text-lg font-semibold">確定要離開考試?</h3>
        <p class="text-sm text-mute">還沒有交卷. 離開後, 已填寫的答案會消失.</p>
        <div class="flex justify-end gap-2">
          <!-- focus 預設在繼續考試, 誤按 Enter 或連點都不會離開. -->
          <button type="button" class="btn btn-secondary" autofocus @click="answerLeave(false)">
            繼續考試
          </button>
          <button type="button" class="btn btn-primary" @click="answerLeave(true)">離開</button>
        </div>
      </div>
    </dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import { onBeforeRouteLeave, useRouter } from 'vue-router'
import ExamHeader from '@/components/ExamHeaderComponent.vue'
import { useWordsStore } from '@/stores/words'
import { hasYahooAudio, isSpeechSupported, speak, speakByYahoo } from '@/utils/speech'
import { buildQuestions, isCorrectAnswer, loadExamRange, type ExamQuestion } from '@/utils/exam'

const store = useWordsStore()
const router = useRouter()
const revealDialog = useTemplateRef('revealDialog')
const leaveDialog = useTemplateRef('leaveDialog')

const headerLinks = [
  { to: 'exam', label: '重選範圍' },
  { to: 'words', label: '回到單字' },
]

/* ---------- 考試 ---------- */

const revealed = ref(false)

// 範圍是選擇範圍的頁面儲存的. 已刪除或沒有單字的 group 不會產生題目.
const buildExam = (): ExamQuestion[] => {
  const range = loadExamRange()
  return buildQuestions(store.groups.filter((group) => range.includes(group.id)))
}

// 題目是開始考試時的複本. 考試中途雲端同步改了單字, 題目也不會變.
const questions = ref<ExamQuestion[]>(buildExam())

// 沒有題目時不能考試, 例如直接開啟這個網址. 回到選擇範圍的頁面.
if (questions.value.length === 0) {
  router.replace({ name: 'exam' })
}

/** 顯示在 header 的說明. */
const description = computed(
  () =>
    `共 ${questions.value.length} 題. 點擊發音按鈕聽題目, 填寫單字後按「對答案」. 全部完成後按「交卷」.`,
)

const correctCount = computed(
  () => questions.value.filter((question) => question.result === 'correct').length,
)

// 用相同的範圍重新出題, 題目的順序會重新打亂.
const resetExam = () => {
  questions.value = buildExam()
  revealed.value = false
}

// 對答案或交卷後顯示正確答案. 這一題之後不能再修改, 否則可以照著答案重填.
const isAnswerShown = (question: ExamQuestion) => revealed.value || question.result !== null

const checkAnswer = (question: ExamQuestion) => {
  question.result = isCorrectAnswer(question.input, question.text) ? 'correct' : 'wrong'
}

const resultText = (question: ExamQuestion) => {
  if (question.result === null) {
    return ''
  }
  return question.result === 'correct' ? '對' : '錯'
}

/* ---------- 交卷 ---------- */

// 交卷要先在確認視窗按「交卷」, 避免誤按.
const openRevealDialog = () => revealDialog.value?.showModal()
const closeRevealDialog = () => revealDialog.value?.close()

// 交卷時批改全部題目並顯示答案, 之後不能再修改.
const confirmReveal = () => {
  closeRevealDialog()
  questions.value.forEach(checkAnswer)
  revealed.value = true
}

/* ---------- 離開考試 ---------- */

// 交卷前離開, 已填寫的答案會消失. 交卷後沒有內容會消失, 所以不用確認.
const isInProgress = () => questions.value.length > 0 && !revealed.value

let resolveLeave: ((leave: boolean) => void) | undefined

const answerLeave = (leave: boolean) => {
  leaveDialog.value?.close()
  resolveLeave?.(leave)
  resolveLeave = undefined
}

// App 裡的連結和瀏覽器的上一頁: 開啟確認視窗, 等使用者回答後才決定是否離開.
onBeforeRouteLeave(() => {
  if (!isInProgress()) {
    return true
  }
  leaveDialog.value?.showModal()
  return new Promise<boolean>((resolve) => {
    resolveLeave = resolve
  })
})

// 重新整理和關閉分頁不經過 router. 這裡只能顯示瀏覽器內建的確認視窗.
const onBeforeUnload = (event: BeforeUnloadEvent) => {
  if (isInProgress()) {
    event.preventDefault()
  }
}

onMounted(() => window.addEventListener('beforeunload', onBeforeUnload))
onBeforeUnmount(() => window.removeEventListener('beforeunload', onBeforeUnload))
</script>
