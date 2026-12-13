import { createRouter, createWebHistory } from 'vue-router'
import WordsView from '@/views/WordsView.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      name: 'words',
      path: '/',
      component: WordsView,
    },
    {
      name: 'exam',
      path: '/exam',
      component: () => import('@/views/ExamSetupView.vue'),
    },
    {
      name: 'exam-test',
      path: '/exam/test',
      component: () => import('@/views/ExamView.vue'),
    },
  ],
})

export default router
