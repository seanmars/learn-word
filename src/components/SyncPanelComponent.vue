<template>
  <section aria-labelledby="sync-heading" class="flex flex-col gap-2">
    <h2 id="sync-heading" class="font-semibold">雲端同步</h2>

    <p v-if="!isSyncAvailable" class="text-sm text-mute">
      尚未設定 VITE_API_URL, 不能使用雲端同步.
    </p>

    <form v-else-if="!sync.connected" class="flex flex-col gap-2" @submit.prevent="handleConnect">
      <p class="text-sm text-mute">填寫 space key 後, 單字會同步到雲端.</p>
      <div class="flex gap-2">
        <input
          v-model="key"
          type="password"
          autocomplete="off"
          placeholder="Space key"
          aria-label="Space key"
          class="field min-w-0 flex-1"
        />
        <button type="submit" class="btn btn-primary shrink-0" :disabled="!key.trim()">連線</button>
      </div>
    </form>

    <template v-else>
      <p role="status" :class="['text-sm', sync.status === 'error' ? 'text-err' : 'text-mute']">
        {{ statusText }}
      </p>

      <div v-if="sync.status === 'conflict'" class="flex flex-wrap gap-2">
        <button
          type="button"
          class="btn btn-secondary px-3 py-1 text-sm"
          @click="sync.resolveConflict('remote')"
        >
          使用雲端
        </button>
        <button
          type="button"
          class="btn btn-secondary px-3 py-1 text-sm"
          @click="sync.resolveConflict('local')"
        >
          使用本機
        </button>
      </div>

      <div class="flex gap-1">
        <button
          type="button"
          class="btn-text"
          :disabled="sync.status === 'syncing'"
          @click="sync.pull()"
        >
          重新同步
        </button>
        <button type="button" class="btn-text" @click="sync.disconnect()">中斷連線</button>
      </div>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { isSyncAvailable, useSyncStore, type SyncStatus } from '@/stores/sync'

const sync = useSyncStore()
const key = ref('')

const STATUS_TEXT: Record<SyncStatus, string> = {
  off: '',
  syncing: '同步中...',
  synced: '已同步.',
  conflict: '本機和雲端的內容不同. 請選擇要保留哪一份.',
  error: '',
}

const statusText = computed(() => sync.errorMessage || STATUS_TEXT[sync.status])

const handleConnect = async () => {
  await sync.connect(key.value.trim())
  key.value = ''
}

// 回到這個分頁時, 讀取其他裝置的修改.
const pullWhenVisible = () => {
  if (document.visibilityState === 'visible' && sync.connected && sync.status !== 'syncing') {
    void sync.pull()
  }
}

onMounted(() => {
  document.addEventListener('visibilitychange', pullWhenVisible)
  pullWhenVisible()
})
onBeforeUnmount(() => document.removeEventListener('visibilitychange', pullWhenVisible))
</script>
