import { createRouter, createWebHistory } from 'vue-router'
import VocabularyView from '@/views/VocabularyView.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      name: 'vocabulary',
      path: '/',
      component: VocabularyView,
    },
  ],
})

export default router
