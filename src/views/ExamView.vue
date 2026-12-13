<template>
  <div class="mx-auto flex max-w-2xl flex-col gap-4">
    <!-- 標題, 說明和「回到單字」顯示在 App 的 header 裡. -->
    <Teleport defer to="#exam-header">
      <h1 class="shrink-0 text-xl leading-tight font-semibold tracking-tight text-paper">
        考試模式
      </h1>
      <!-- 小螢幕: 說明在第二列. 大螢幕: 和標題同一列, 太長時截斷. -->
      <p
        class="order-last w-full text-sm text-mat-text sm:order-none sm:w-auto sm:flex-1 sm:truncate"
      >
        {{ description }}
      </p>
      <RouterLink
        :to="{ name: 'words' }"
        class="ml-auto flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm font-medium text-mat-text transition-colors hover:bg-white/10 hover:text-paper focus-visible:outline-2 focus-visible:outline-paper"
      >
        <svg
          viewBox="0 0 24 24"
          class="size-4"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M19 12H5M12 19l-7-7 7-7" />
        </svg>
        回到單字
      </RouterLink>
    </Teleport>

    <!-- 步驟 1: 選擇 group -->
    <form v-if="!started" class="flex flex-col gap-3" @submit.prevent="startExam">
      <p v-if="store.groups.length === 0" class="text-sm text-mute">
        還沒有 group. 先回到單字頁新增.
      </p>

      <template v-else>
        <ul class="panel divide-y divide-line">
          <li v-for="group in store.groups" :key="group.id" class="px-2 py-1.5">
            <label
              class="flex items-center gap-2 rounded-md px-1.5 py-1"
              :class="
                countWords(group) === 0
                  ? 'cursor-not-allowed text-mute'
                  : 'cursor-pointer hover:bg-paper-deep'
              "
            >
              <input
                v-model="pickedIds"
                type="checkbox"
                class="size-4 shrink-0 cursor-[inherit] accent-mat"
                :value="group.id"
                :disabled="countWords(group) === 0"
              />
              <span class="truncate">{{ group.name }}</span>
              <span class="shrink-0 text-sm text-mute">({{ countWords(group) }})</span>
            </label>
          </li>
        </ul>

        <div>
          <button type="submit" class="btn btn-primary" :disabled="pickedIds.length === 0">
            開始考試
          </button>
        </div>
      </template>
    </form>

    <!-- 步驟 2: 考試 -->
    <template v-else>
      <p v-if="!isSpeechSupported" class="text-sm text-mute">
        這個瀏覽器不支援語音合成, 只能使用 Yahoo 發音.
      </p>

      <ol class="panel divide-y divide-line">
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
              :readonly="revealed"
              @input="question.result = null"
            />

            <button v-if="!revealed" type="submit" class="btn btn-secondary shrink-0">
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

          <p v-if="revealed" class="mt-1.5 pl-9 text-sm">
            <span class="font-mono font-semibold">{{ question.text }}</span>
            <span v-if="question.translation" class="ml-2 text-mute">
              {{ question.translation }}
            </span>
          </p>
        </li>
      </ol>

      <div class="flex flex-wrap items-center gap-3">
        <template v-if="revealed">
          <p class="font-semibold">答對 {{ correctCount }} / {{ questions.length }}</p>
          <button type="button" class="btn btn-primary" @click="resetExam">重新考試</button>
        </template>
        <button v-else type="button" class="btn btn-secondary" @click="openRevealDialog">
          顯示答案
        </button>
      </div>
    </template>

    <!-- 顯示答案的確認視窗. 點擊 backdrop 時, event target 是 dialog 本身. -->
    <dialog
      ref="revealDialog"
      aria-labelledby="reveal-heading"
      class="m-auto w-[calc(100%-2rem)] max-w-sm rounded-[10px] border border-line bg-white p-0 text-ink shadow-xl backdrop:bg-black/40"
      @click.self="closeRevealDialog"
    >
      <div class="flex flex-col gap-3 p-5">
        <h3 id="reveal-heading" class="text-lg font-semibold">確定要顯示答案?</h3>
        <p class="text-sm text-mute">顯示答案後會批改全部題目, 而且不能再修改答案.</p>
        <div class="flex justify-end gap-2">
          <!-- focus 預設在取消, 誤按 Enter 或連點都不會顯示答案. -->
          <button type="button" class="btn btn-secondary" autofocus @click="closeRevealDialog">
            取消
          </button>
          <button type="button" class="btn btn-primary" @click="confirmReveal">顯示答案</button>
        </div>
      </div>
    </dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import { RouterLink } from 'vue-router'
import { countWords, useWordsStore } from '@/stores/words'
import { hasYahooAudio, isSpeechSupported, speak, speakByYahoo } from '@/utils/speech'
import { buildQuestions, isCorrectAnswer, type ExamQuestion } from '@/utils/exam'

const store = useWordsStore()
const revealDialog = useTemplateRef('revealDialog')

/* ---------- 選擇 group ---------- */

// 一開始全部不選. 沒有單字的 group 不能選.
const pickedIds = ref<string[]>([])

/* ---------- 考試 ---------- */

const started = ref(false)
const revealed = ref(false)
// 題目是開始考試時的複本. 考試中途雲端同步改了單字, 題目也不會變.
const questions = ref<ExamQuestion[]>([])

/** 顯示在 header 的說明. */
const description = computed(() =>
  started.value
    ? `共 ${questions.value.length} 題. 點擊發音按鈕聽題目, 填寫單字後按「對答案」.`
    : '選擇要考的 group. 考試會把這些 group 的單字都考一次.',
)

const correctCount = computed(
  () => questions.value.filter((question) => question.result === 'correct').length,
)

const startExam = () => {
  const groups = store.groups.filter((group) => pickedIds.value.includes(group.id))
  questions.value = buildQuestions(groups)
  if (questions.value.length === 0) {
    return
  }
  revealed.value = false
  started.value = true
}

const resetExam = () => {
  started.value = false
  revealed.value = false
  questions.value = []
}

const checkAnswer = (question: ExamQuestion) => {
  question.result = isCorrectAnswer(question.input, question.text) ? 'correct' : 'wrong'
}

const resultText = (question: ExamQuestion) => {
  if (question.result === null) {
    return ''
  }
  return question.result === 'correct' ? '對' : '錯'
}

/* ---------- 顯示答案 ---------- */

// 顯示答案要先在確認視窗按「顯示答案」, 避免誤按.
const openRevealDialog = () => revealDialog.value?.showModal()
const closeRevealDialog = () => revealDialog.value?.close()

// 顯示答案時一併批改全部題目, 之後不能再修改.
const confirmReveal = () => {
  closeRevealDialog()
  questions.value.forEach(checkAnswer)
  revealed.value = true
}
</script>
