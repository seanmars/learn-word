<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import { RouterView, useRoute } from 'vue-router'
import { useSyncStore } from '@/stores/sync'
import SettingsModal from '@/components/SettingsModalComponent.vue'

const sync = useSyncStore()
const route = useRoute()
// 考試模式的頁面有自己的 header 內容, 而且不顯示設定按鈕.
const isExam = computed(() => route.name === 'exam' || route.name === 'exam-test')
const settings = useTemplateRef('settings')

// 同步需要使用者處理時, 在齒輪按鈕上顯示提示點.
const needsAttention = computed(() => sync.status === 'conflict' || sync.status === 'error')

// Header 固定在上方, 高度會隨著螢幕寬度改變.
// 把高度寫到 --header-height, 其他區塊才能計算 header 下方剩餘的高度.
const header = useTemplateRef('header')
let headerObserver: ResizeObserver | undefined

onMounted(() => {
  const element = header.value
  if (!element || !('ResizeObserver' in window)) {
    return
  }
  headerObserver = new ResizeObserver(() => {
    document.documentElement.style.setProperty('--header-height', `${element.offsetHeight}px`)
  })
  headerObserver.observe(element)
})

onBeforeUnmount(() => headerObserver?.disconnect())
</script>

<template>
  <div class="flex min-h-screen flex-col">
    <header ref="header" class="mat sticky top-0 z-10 bg-mat px-5 py-2.5 md:px-10">
      <div class="mx-auto flex max-w-6xl items-center justify-between gap-4">
        <!-- 考試模式: ExamHeader 用 Teleport 把標題, 說明和返回的連結放到這裡. -->
        <div
          v-if="isExam"
          id="exam-header"
          class="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1"
        ></div>

        <!-- 標題和說明在同一列. 寬度不夠時說明會被截斷, 小螢幕不顯示說明. -->
        <div v-else class="flex min-w-0 items-baseline gap-3">
          <h1 class="shrink-0 text-xl leading-tight font-semibold tracking-tight text-paper">
            英文單字練習
          </h1>
          <p class="hidden truncate text-sm text-mat-text sm:block">
            分組整理英文單字, 自動翻譯成中文, 點一下就能聽發音.
          </p>
        </div>

        <button
          v-if="!isExam"
          type="button"
          class="relative shrink-0 cursor-pointer rounded-md p-2 text-mat-text transition-colors hover:bg-white/10 hover:text-paper focus-visible:outline-2 focus-visible:outline-paper"
          :aria-label="needsAttention ? '設定 (同步需要處理)' : '設定'"
          @click="settings?.open()"
        >
          <svg
            viewBox="0 0 24 24"
            class="size-6"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path
              d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"
            />
            <circle cx="12" cy="12" r="3" />
          </svg>
          <span
            v-if="needsAttention"
            class="absolute top-1 right-1 size-2.5 rounded-full bg-mark ring-2 ring-mat"
            aria-hidden="true"
          />
        </button>
      </div>
    </header>

    <!-- 大螢幕: 上方留 10px, 和 group 清單固定時的間距相同. -->
    <main class="flex-1 px-5 pt-8 pb-16 md:px-10 lg:pt-2.5">
      <div class="mx-auto max-w-6xl">
        <RouterView />
      </div>
    </main>

    <SettingsModal ref="settings" />
  </div>
</template>

<style scoped>
/* 切割墊格線: 每 24px 一條細線, 每 120px 一條粗線 */
.mat {
  background-image:
    linear-gradient(rgb(255 255 255 / 0.05) 1px, transparent 1px),
    linear-gradient(90deg, rgb(255 255 255 / 0.05) 1px, transparent 1px),
    linear-gradient(rgb(255 255 255 / 0.035) 1px, transparent 1px),
    linear-gradient(90deg, rgb(255 255 255 / 0.035) 1px, transparent 1px);
  background-size:
    120px 120px,
    120px 120px,
    24px 24px,
    24px 24px;
}
</style>
