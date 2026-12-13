<script setup lang="ts">
import { RouterView } from 'vue-router'
</script>

<template>
  <div class="flex min-h-screen flex-col">
    <header class="mat bg-mat px-5 py-6 md:px-10 md:py-8">
      <div class="mx-auto max-w-6xl">
        <h1 class="text-[1.75rem] leading-tight font-semibold tracking-tight text-paper">
          英文單字練習
        </h1>
        <p class="mt-1.5 text-mat-text">分組整理英文單字, 自動翻譯成中文, 點一下就能聽發音.</p>
      </div>
    </header>

    <main class="flex-1 px-5 pt-8 pb-16 md:px-10">
      <div class="mx-auto max-w-6xl">
        <RouterView />
      </div>
    </main>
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
