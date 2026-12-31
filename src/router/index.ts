import { createRouter, createWebHistory } from 'vue-router'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', redirect: '/apply' },
    {
      path: '/apply',
      name: 'apply',
      component: () => import('../pages/ApplyPage.vue'),
      meta: { title: '请假' },
    },
    {
      path: '/records',
      name: 'records',
      component: () => import('../pages/RecordsPage.vue'),
      meta: { title: '销假' },
    },
    {
      path: '/account',
      name: 'account',
      component: () => import('../pages/AccountPage.vue'),
      meta: { title: '账户设置' },
    },
    {
      path: '/bind',
      name: 'bind',
      component: () => import('../pages/BindPage.vue'),
      meta: { title: '账户绑定' },
    },
    {
      path: '/:pathMatch(.*)*',
      name: 'not-found',
      component: () => import('../pages/NotFoundPage.vue'),
      meta: { title: '页面不存在' },
    },
  ],
  scrollBehavior() {
    return { top: 0 }
  },
})

router.afterEach((to) => {
  document.title = typeof to.meta.title === 'string' ? to.meta.title : '请假'
})

export default router
