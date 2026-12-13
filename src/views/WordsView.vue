<template>
  <div class="grid gap-8 lg:grid-cols-[1fr_18rem] lg:items-start">
    <!-- Group 清單: 大螢幕在右邊, 小螢幕在上面 -->
    <section aria-labelledby="group-heading" class="group-section flex flex-col gap-3 lg:order-2">
      <div class="flex items-center justify-between gap-2">
        <h2 id="group-heading" class="font-semibold">Group</h2>
        <RouterLink
          :to="{ name: 'exam' }"
          class="btn gap-1.5 bg-err px-3 py-1 text-sm text-white hover:brightness-90"
        >
          <!-- 鉛筆在線上書寫: 代表聽寫考試 -->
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
            <path d="M13 21h8" />
            <path d="m15 5 4 4" />
            <path
              d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"
            />
          </svg>
          考試模式
        </RouterLink>
      </div>

      <form class="flex gap-2" @submit.prevent="handleAddGroup">
        <input
          v-model="newGroupName"
          type="text"
          placeholder="新的 group 名稱"
          aria-label="新的 group 名稱"
          class="field min-w-0 flex-1"
        />
        <button type="submit" class="btn btn-primary shrink-0">新增</button>
      </form>
      <p v-if="groupError" role="alert" class="text-sm text-err">{{ groupError }}</p>

      <!-- 全選和全取消: 搜尋中只作用在清單裡顯示的 group. -->
      <div v-if="searchResults.length > 0" class="flex items-center gap-1">
        <span class="mr-auto text-sm text-mute">
          已選 {{ shownSelectedCount }} / {{ searchResults.length }}
        </span>
        <button
          type="button"
          class="btn-text"
          :disabled="shownSelectedCount === searchResults.length"
          @click="setShownSelected(true)"
        >
          全選
        </button>
        <button
          type="button"
          class="btn-text"
          :disabled="shownSelectedCount === 0"
          @click="setShownSelected(false)"
        >
          全取消
        </button>
      </div>

      <p v-if="store.groups.length === 0" class="text-sm text-mute">還沒有 group. 先新增一個.</p>

      <p v-else-if="searchResults.length === 0" class="text-sm text-mute">
        找不到符合的 group 或單字.
      </p>

      <!-- 清單太長時在裡面捲動, 不把整個區塊撐高. -->
      <ul v-else class="panel min-h-0 divide-y divide-line overflow-y-auto">
        <li
          v-for="{ group, index, matches } in searchResults"
          :key="group.id"
          class="px-2 py-1.5"
          :class="groupDrag.rowClass(index)"
          @dragover="groupDrag.onDragOver($event, index)"
          @drop.prevent="groupDrag.onDrop(index)"
        >
          <!-- 編輯 group 名稱 -->
          <form
            v-if="editingGroupId === group.id"
            class="flex flex-col gap-2 p-1"
            @submit.prevent="saveGroupName"
            @keydown.esc="cancelEditGroup"
          >
            <input
              :id="`group-name-${group.id}`"
              v-model="editingGroupName"
              type="text"
              aria-label="Group 名稱"
              class="field"
            />
            <div class="flex gap-2">
              <button type="submit" class="btn btn-primary px-3 py-1 text-sm">儲存</button>
              <button
                type="button"
                class="btn btn-secondary px-3 py-1 text-sm"
                @click="cancelEditGroup"
              >
                取消
              </button>
            </div>
          </form>

          <!-- 顯示 group -->
          <div v-else class="relative flex items-center gap-1" @keydown.esc="menuGroupId = null">
            <!-- 搜尋中的清單不完整, 所以不能排序. -->
            <DragHandle
              v-if="!query"
              :label="group.name"
              :data-reorder-handle="group.id"
              @dragstart="groupDrag.onDragStart($event, index)"
              @dragend="groupDrag.onDragEnd"
              @move="groupDrag.onKeyMove(index, $event, store.groups.length, group.id)"
            />
            <label
              class="flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 hover:bg-paper-deep"
            >
              <input
                type="checkbox"
                class="size-4 shrink-0 cursor-pointer accent-mat"
                :checked="group.selected"
                @change="store.toggleSelected(group.id)"
              />
              <!-- 顯示完整名稱: 太長時換行, 不截斷. -->
              <span class="min-w-0 break-words">{{ group.name }}</span>
              <span class="shrink-0 text-sm text-mute">({{ countWords(group) }})</span>
            </label>

            <!--
              改名和刪除: 點擊三個點後, 從三個點的左邊滑出, 蓋在這一列的上方.
              選單是 absolute, 所以不改變這一列的寬度和高度.
            -->
            <Transition
              enter-active-class="transition duration-200 ease-out"
              enter-from-class="translate-x-3 opacity-0"
              leave-active-class="transition duration-150 ease-in"
              leave-to-class="translate-x-3 opacity-0"
            >
              <div
                v-if="menuGroupId === group.id"
                data-group-menu
                class="absolute inset-y-0 right-8 z-10 flex items-center gap-0.5 rounded-md bg-paper-deep px-1 shadow-md ring-1 ring-line-strong"
              >
                <button
                  type="button"
                  class="btn-text hover:bg-white"
                  @click="startEditGroup(group)"
                >
                  改名
                </button>
                <button
                  type="button"
                  :class="[
                    'btn-text hover:bg-white',
                    pendingDeleteId === group.id && 'text-err hover:text-err',
                  ]"
                  @click="handleRemoveGroup(group.id)"
                >
                  {{ pendingDeleteId === group.id ? '確定?' : '刪除' }}
                </button>
              </div>
            </Transition>
            <button
              type="button"
              data-group-menu
              :class="[
                'btn-text shrink-0 px-1',
                menuGroupId === group.id && 'bg-paper-deep text-ink',
              ]"
              :aria-label="`${group.name} 的操作`"
              :aria-expanded="menuGroupId === group.id"
              @click="toggleMenu(group.id)"
            >
              <svg viewBox="0 0 24 24" class="size-5" fill="currentColor" aria-hidden="true">
                <circle cx="12" cy="5" r="1.75" />
                <circle cx="12" cy="12" r="1.75" />
                <circle cx="12" cy="19" r="1.75" />
              </svg>
            </button>
          </div>

          <!-- 符合搜尋的單字 -->
          <p v-if="matches.length > 0" class="truncate px-1.5 pb-0.5 text-xs text-mute">
            {{ matches.join(', ') }}
          </p>
        </li>
      </ul>
    </section>

    <!-- 單字: 只顯示有勾選的 group -->
    <section aria-label="單字" class="flex flex-col gap-3 lg:order-1">
      <!-- 搜尋會同時過濾這裡的單字和右邊的 group 清單. -->
      <div class="flex gap-2">
        <!-- 「搜尋」標籤和 input 合併成一個欄位: 外框和 focus 樣式在外層. -->
        <div class="search-field min-w-0 flex-1">
          <label
            for="word-search"
            class="flex shrink-0 items-center gap-1.5 border-r border-line bg-paper-deep px-3 text-sm font-medium text-mute"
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
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            搜尋
          </label>
          <input
            id="word-search"
            v-model="searchText"
            type="search"
            placeholder="group 名稱或單字"
            aria-label="搜尋 group 或單字"
            autocapitalize="off"
            spellcheck="false"
            class="min-w-0 flex-1 bg-transparent px-3 py-2 outline-none"
          />
        </div>
        <button
          v-if="selectedGroups.length > 0"
          type="button"
          class="btn btn-secondary shrink-0 gap-1.5 px-3"
          @click="toggleAllGroups"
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
            <!-- 收合: 兩個箭頭朝向中間. 展開: 兩個箭頭朝向外面. -->
            <path v-if="allExpanded" d="m7 20 5-5 5 5M7 4l5 5 5-5" />
            <path v-else d="m7 15 5 5 5-5M7 9l5-5 5 5" />
          </svg>
          {{ allExpanded ? '全部收合' : '全部展開' }}
        </button>
      </div>

      <p v-if="!isSpeechSupported" class="text-sm text-mute">
        這個瀏覽器不支援語音合成, 只能使用 Yahoo 發音.
      </p>

      <p v-if="selectedGroups.length === 0" class="text-sm text-mute">
        勾選 group 後, 這裡會顯示它的單字.
      </p>

      <p v-if="selectedGroups.length > 0 && visibleGroups.length === 0" class="text-sm text-mute">
        已勾選的 group 裡沒有符合搜尋的結果.
      </p>

      <article
        v-for="group in visibleGroups"
        :key="group.id"
        class="panel overflow-hidden"
        :aria-labelledby="`group-title-${group.id}`"
      >
        <h2 :id="`group-title-${group.id}`" class="px-2 py-1.5">
          <button
            type="button"
            class="flex w-full items-center gap-2 rounded-md px-2 py-1 text-left transition-colors hover:bg-paper-deep focus-visible:outline-2 focus-visible:outline-mat"
            :aria-expanded="group.expanded"
            :aria-controls="`group-body-${group.id}`"
            @click="store.toggleGroup(group.id)"
          >
            <svg
              viewBox="0 0 24 24"
              class="size-4 shrink-0 text-mute transition-transform"
              :class="{ 'rotate-90': group.expanded }"
              fill="none"
              stroke="currentColor"
              stroke-width="2.5"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="m9 6 6 6-6 6" />
            </svg>
            <span class="truncate font-semibold">{{ group.name }}</span>
            <span class="shrink-0 text-sm font-normal text-mute">({{ countWords(group) }})</span>
          </button>
        </h2>

        <!-- 展開和收合時, 高度在 0 和內容高度之間變化. initial=false: 一開始就展開的 group 不播放動畫. -->
        <AnimatePresence :initial="false">
          <motion.div
            v-if="group.expanded"
            :id="`group-body-${group.id}`"
            class="overflow-hidden"
            :initial="{ height: 0, opacity: 0 }"
            :animate="{ height: 'auto', opacity: 1 }"
            :exit="{ height: 0, opacity: 0 }"
            :transition="expandTransition"
          >
            <WordList :group="group" class="border-t border-line" />
          </motion.div>
        </AnimatePresence>
      </article>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { usePreferredReducedMotion } from '@vueuse/core'
import { AnimatePresence, motion } from 'motion-v'
import { countWords, useWordsStore, type WordGroup } from '@/stores/words'
import { isSpeechSupported } from '@/utils/speech'
import { useDragReorder } from '@/composables/useDragReorder'
import { useConfirmDelete } from '@/composables/useConfirmDelete'
import DragHandle from '@/components/DragHandleComponent.vue'
import WordList from '@/components/WordListComponent.vue'

const store = useWordsStore()
const groupDrag = useDragReorder((from, to) => store.moveGroup(from, to))
const { pendingDeleteId, confirmDelete } = useConfirmDelete()

/* ---------- 搜尋 ---------- */

const searchText = ref('')
const query = computed(() => searchText.value.trim().toLowerCase())

/**
 * 符合搜尋的 group: 名稱符合, 或裡面有單字符合. 沒有輸入時是全部的 group.
 * index 是 group 在 store 裡的位置. matches 是符合的單字.
 */
const searchResults = computed(() =>
  store.groups.flatMap((group, index) => {
    if (!query.value) {
      return [{ group, index, matches: [] as string[] }]
    }
    const matches = group.items.flatMap((item) =>
      item.kind === 'word' && item.text.toLowerCase().includes(query.value) ? [item.text] : [],
    )
    const found = matches.length > 0 || group.name.toLowerCase().includes(query.value)
    return found ? [{ group, index, matches }] : []
  }),
)

const selectedGroups = computed(() => store.groups.filter((group) => group.selected))

/** 右邊清單裡顯示的 group 中, 已勾選的數量. */
const shownSelectedCount = computed(
  () => searchResults.value.filter(({ group }) => group.selected).length,
)

const setShownSelected = (selected: boolean) => {
  store.setSelected(
    searchResults.value.map(({ group }) => group.id),
    selected,
  )
}
// 左邊的順序跟著右邊的 group 清單, 而且只顯示符合搜尋的 group.
const visibleGroups = computed(() =>
  searchResults.value.map(({ group }) => group).filter((group) => group.selected),
)
// 部分展開時, 按鈕的動作是全部展開.
const allExpanded = computed(() => selectedGroups.value.every((group) => group.expanded))

/* ---------- 展開和收合的動畫 ---------- */

const EXPAND_SECONDS = 0.25
const reducedMotion = usePreferredReducedMotion()
/** true 時不播放動畫. */
const skipAnimation = ref(false)

const expandTransition = computed(() => ({
  duration: skipAnimation.value || reducedMotion.value === 'reduce' ? 0 : EXPAND_SECONDS,
  ease: 'easeOut' as const,
}))

// 一次展開或收合全部 group 時不播放動畫. 幾百個 group 同時改變高度會讓畫面卡住.
const toggleAllGroups = async () => {
  skipAnimation.value = true
  await nextTick()
  store.setSelectedExpanded(!allExpanded.value)
  await nextTick()
  skipAnimation.value = false
}

const newGroupName = ref('')
const groupError = ref('')
const editingGroupId = ref<string | null>(null)
const editingGroupName = ref('')
/** 展開「改名 / 刪除」的 group. 同時只展開一個. */
const menuGroupId = ref<string | null>(null)

const toggleMenu = (groupId: string) => {
  menuGroupId.value = menuGroupId.value === groupId ? null : groupId
}

// 點擊選單和三個點以外的地方時, 收合選單.
const closeMenuOnOutside = (event: PointerEvent) => {
  if (menuGroupId.value && !(event.target as Element).closest('[data-group-menu]')) {
    menuGroupId.value = null
  }
}

onMounted(() => document.addEventListener('pointerdown', closeMenuOnOutside))
onBeforeUnmount(() => document.removeEventListener('pointerdown', closeMenuOnOutside))

const validateGroupName = (name: string, exceptId?: string): string => {
  if (!name) {
    return 'Group 名稱不可為空'
  }
  if (store.hasGroupName(name, exceptId)) {
    return `已經有名為 "${name}" 的 group`
  }
  return ''
}

const handleAddGroup = () => {
  const name = newGroupName.value.trim()
  groupError.value = validateGroupName(name)
  if (groupError.value) {
    return
  }

  store.addGroup(name)
  newGroupName.value = ''
}

const startEditGroup = async (group: WordGroup) => {
  groupError.value = ''
  menuGroupId.value = null
  editingGroupId.value = group.id
  editingGroupName.value = group.name
  await nextTick()
  document.getElementById(`group-name-${group.id}`)?.focus()
}

const cancelEditGroup = () => {
  editingGroupId.value = null
  groupError.value = ''
}

const saveGroupName = () => {
  if (!editingGroupId.value) {
    return
  }
  const name = editingGroupName.value.trim()
  groupError.value = validateGroupName(name, editingGroupId.value)
  if (groupError.value) {
    return
  }

  store.renameGroup(editingGroupId.value, name)
  editingGroupId.value = null
}

const handleRemoveGroup = (groupId: string) => {
  if (confirmDelete(groupId)) {
    store.removeGroup(groupId)
  }
}
</script>

<style scoped>
/* 搜尋欄位的外框. 樣式和 .field 相同, 但是 focus 在裡面的 input 時才顯示 focus ring. */
.search-field {
  display: flex;
  overflow: hidden;
  border: 1px solid var(--color-line);
  border-radius: 6px;
  background: #fff;
  transition:
    border-color 120ms,
    box-shadow 120ms;
}

.search-field:hover {
  border-color: var(--color-line-strong);
}

.search-field:focus-within {
  border-color: var(--color-mat);
  box-shadow: 0 0 0 3px rgb(243 213 78 / 0.6);
}

/* 大螢幕: group 清單固定在 header 下方, 上下各留 10px. 最高是 header 下方剩餘的高度. */
@media (min-width: 64rem) {
  .group-section {
    position: sticky;
    top: calc(var(--header-height, 0px) + 10px);
    max-height: calc(100dvh - var(--header-height, 0px) - 20px);
  }
}
</style>
