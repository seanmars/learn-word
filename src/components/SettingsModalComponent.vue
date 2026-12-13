<template>
  <!-- 點擊 backdrop 時, event target 是 dialog 本身 -->
  <dialog
    ref="dialog"
    aria-labelledby="settings-heading"
    class="m-auto w-[calc(100%-2rem)] max-w-md rounded-[10px] border border-line bg-white p-0 text-ink shadow-xl backdrop:bg-black/40"
    @click.self="close"
  >
    <div class="flex flex-col gap-4 p-5">
      <div class="flex items-center justify-between gap-2">
        <h2 id="settings-heading" class="text-lg font-semibold">設定</h2>
        <button type="button" class="btn-text" aria-label="關閉設定" @click="close">
          <svg
            viewBox="0 0 24 24"
            class="size-5"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            aria-hidden="true"
          >
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </div>

      <SyncPanel />
    </div>
  </dialog>
</template>

<script setup lang="ts">
import { useTemplateRef } from 'vue'
import SyncPanel from '@/components/SyncPanelComponent.vue'

const dialog = useTemplateRef('dialog')

const open = () => dialog.value?.showModal()
const close = () => dialog.value?.close()

defineExpose({ open })
</script>
