<template>
  <div class="mx-auto flex max-w-2xl flex-col gap-4">
    <ExamHeader
      description="選擇要考的 group. 考試會把這些 group 的單字都考一次."
      :links="[{ to: 'words', label: '回到單字' }]"
    />

    <p v-if="store.groups.length === 0" class="text-sm text-mute">
      還沒有 group. 先回到單字頁新增.
    </p>

    <!-- 左邊是兩個清單, 右邊是「開始考試」. 清單捲動時, 右邊的按鈕留在原位. -->
    <form v-else class="fit-height flex gap-3" @submit.prevent="startExam">
      <!-- 左邊: 尚未選擇. 右邊: 要考試的 group. 點擊 group 會移到另一邊. -->
      <div class="grid min-w-0 flex-1 grid-cols-2 grid-rows-[minmax(0,1fr)] gap-3">
        <section class="flex min-h-0 flex-col gap-1.5" aria-labelledby="unpicked-heading">
          <div class="flex items-center gap-1">
            <h2 id="unpicked-heading" class="mr-auto text-sm font-semibold">
              尚未選擇
              <span class="font-normal text-mute">({{ unpickedGroups.length }})</span>
            </h2>
            <button
              type="button"
              class="btn-text"
              :disabled="pickableGroups.length === 0"
              @click="pickAll"
            >
              全選
            </button>
          </div>

          <p v-if="unpickedGroups.length === 0" class="panel px-3.5 py-2.5 text-sm text-mute">
            全部 group 都已選擇.
          </p>
          <!-- 清單太長時在裡面捲動. -->
          <ul
            v-else
            data-list="unpicked"
            class="panel min-h-0 divide-y divide-line overflow-y-auto"
          >
            <li v-for="group in unpickedGroups" :key="group.id" class="px-2 py-1.5">
              <!-- 沒有單字的 group 不能選. -->
              <button
                type="button"
                class="group-row"
                :aria-label="`把 ${group.name} 加入考試範圍`"
                :disabled="countWords(group) === 0"
                @click="pick(group.id)"
              >
                <span class="truncate">{{ group.name }}</span>
                <span class="shrink-0 text-sm text-mute">({{ countWords(group) }})</span>
                <span class="ml-auto shrink-0 text-mute" aria-hidden="true">→</span>
              </button>
            </li>
          </ul>
        </section>

        <section class="flex min-h-0 flex-col gap-1.5" aria-labelledby="picked-heading">
          <div class="flex items-center gap-1">
            <h2 id="picked-heading" class="mr-auto text-sm font-semibold">
              考試範圍
              <span class="font-normal text-mute">({{ pickedGroups.length }})</span>
            </h2>
            <button
              type="button"
              class="btn-text"
              :disabled="pickedGroups.length === 0"
              @click="unpickAll"
            >
              全取消
            </button>
          </div>

          <p v-if="pickedGroups.length === 0" class="panel px-3.5 py-2.5 text-sm text-mute">
            從左邊選擇要考的 group.
          </p>
          <ul v-else data-list="picked" class="panel min-h-0 divide-y divide-line overflow-y-auto">
            <li v-for="group in pickedGroups" :key="group.id" class="px-2 py-1.5">
              <button
                type="button"
                class="group-row"
                :aria-label="`把 ${group.name} 移出考試範圍`"
                @click="unpick(group.id)"
              >
                <span class="shrink-0 text-mute" aria-hidden="true">←</span>
                <span class="truncate">{{ group.name }}</span>
                <span class="shrink-0 text-sm text-mute">({{ countWords(group) }})</span>
              </button>
            </li>
          </ul>
        </section>
      </div>

      <button
        type="submit"
        class="btn btn-primary shrink-0 self-start"
        :disabled="pickedGroups.length === 0"
      >
        開始考試
      </button>
    </form>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import ExamHeader from '@/components/ExamHeaderComponent.vue'
import { countWords, useWordsStore, type WordGroup } from '@/stores/words'
import { loadExamRange, saveExamRange } from '@/utils/exam'

const store = useWordsStore()
const router = useRouter()

// 一開始是上一次考試的範圍. 沒有紀錄時全部不選.
const pickedIds = ref<string[]>(loadExamRange())

const isPicked = (group: WordGroup) => pickedIds.value.includes(group.id)

// 沒有單字的 group 不能考. 上一次的範圍裡, 已刪除或已清空的 group 會在這裡被排除.
const pickedGroups = computed(() =>
  store.groups.filter((group) => isPicked(group) && countWords(group) > 0),
)
const unpickedGroups = computed(() =>
  store.groups.filter((group) => !pickedGroups.value.includes(group)),
)
/** 尚未選擇, 而且可以選的 group. */
const pickableGroups = computed(() => unpickedGroups.value.filter((group) => countWords(group) > 0))

const pick = (groupId: string) => {
  if (!pickedIds.value.includes(groupId)) {
    pickedIds.value.push(groupId)
  }
}

const unpick = (groupId: string) => {
  pickedIds.value = pickedIds.value.filter((id) => id !== groupId)
}

const pickAll = () => pickableGroups.value.forEach((group) => pick(group.id))

const unpickAll = () => {
  pickedIds.value = []
}

// 考試頁面從儲存的範圍建立題目. 下一次進入這個頁面時, 也會直接帶入這個範圍.
const startExam = () => {
  if (pickedGroups.value.length === 0) {
    return
  }
  saveExamRange(pickedGroups.value.map((group) => group.id))
  return router.push({ name: 'exam-test' })
}
</script>

<style scoped>
.group-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  width: 100%;
  padding: 0.25rem 0.375rem;
  border-radius: 6px;
  text-align: left;
  cursor: pointer;
}

.group-row:hover:not(:disabled) {
  background: var(--color-paper-deep);
}

.group-row:focus-visible {
  outline: 2px solid var(--color-mat);
  outline-offset: 2px;
}

.group-row:disabled {
  color: var(--color-mute);
  cursor: not-allowed;
}
</style>
