<template>
  <!-- 標題, 說明和返回的連結顯示在 App 的 header 裡. -->
  <Teleport defer to="#exam-header">
    <h1 class="shrink-0 text-xl leading-tight font-semibold tracking-tight text-paper">考試模式</h1>
    <!-- 小螢幕: 說明在第二列. 大螢幕: 和標題同一列, 太長時截斷. -->
    <p
      class="order-last w-full text-sm text-mat-text sm:order-none sm:w-auto sm:flex-1 sm:truncate"
    >
      {{ description }}
    </p>
    <nav class="ml-auto flex shrink-0 items-center gap-2" aria-label="考試模式">
      <!-- Header 是深色, 所以邊框和底色用半透明的白色. -->
      <RouterLink
        v-for="link in links"
        :key="link.to"
        :to="{ name: link.to }"
        class="flex items-center gap-1.5 rounded-md border border-white/30 bg-white/10 px-2.5 py-1.5 text-sm font-medium text-paper transition-colors hover:border-white/50 hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-paper"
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
        {{ link.label }}
      </RouterLink>
    </nav>
  </Teleport>
</template>

<script setup lang="ts">
import { RouterLink } from 'vue-router'

defineProps<{
  description: string
  /** 返回的連結. to 是 route name. */
  links: { to: string; label: string }[]
}>()
</script>
