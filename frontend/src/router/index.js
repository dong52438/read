import { createRouter, createWebHistory } from 'vue-router'
import ModulesView from '../views/ModulesView.vue'
import MyModulesView from '../views/MyModulesView.vue'
import QuestionsView from '../views/QuestionsView.vue'
import LoginView from '../views/LoginView.vue'
import RegisterView from '../views/RegisterView.vue'
import ProgressView from '../views/ProgressView.vue'
import FavoritesView from '../views/FavoritesView.vue'
import SpeedView from '../views/SpeedView.vue'
import ReviewView from '../views/ReviewView.vue'
import ProfileView from '../views/ProfileView.vue'
import TrashView from '../views/TrashView.vue'
import SearchView from '../views/SearchView.vue'
import FeedbackView from '../views/FeedbackView.vue'
import AdminLayout from '../views/admin/AdminLayout.vue'
import AdminDashboardView from '../views/admin/AdminDashboardView.vue'
import AdminUsersView from '../views/admin/AdminUsersView.vue'
import AdminStatsView from '../views/admin/AdminStatsView.vue'
import AdminFeedbackView from '../views/admin/AdminFeedbackView.vue'

const routes = [
  { path: '/', redirect: '/speed' },
  { path: '/login', name: 'Login', component: LoginView, meta: { noAuth: true } },
  { path: '/register', name: 'Register', component: RegisterView, meta: { noAuth: true } },
  // 官方题库（用户端）
  { path: '/modules', name: 'Modules', component: ModulesView, meta: { title: '官方题库' } },
  { path: '/questions', name: 'Questions', component: QuestionsView, meta: { title: '官方题库' } },
  // 个人题库（用户端）
  { path: '/my/modules', name: 'MyModules', component: MyModulesView, meta: { title: '我的题库' } },
  { path: '/my/questions', name: 'MyQuestions', component: QuestionsView, meta: { title: '我的题库' } },
  // 功能页面
  { path: '/review', name: 'Review', component: ReviewView, meta: { title: '待复习' } },
  { path: '/progress', name: 'Progress', component: ProgressView, meta: { title: '学习进度' } },
  { path: '/favorites', name: 'Favorites', component: FavoritesView, meta: { title: '题目参考' } },
  { path: '/profile', name: 'Profile', component: ProfileView, meta: { title: '个人中心' } },
  { path: '/trash', name: 'Trash', component: TrashView, meta: { title: '回收站' } },
  { path: '/search', name: 'Search', component: SearchView, meta: { title: '题目搜索' } },
  { path: '/speed', name: 'Speed', component: SpeedView, meta: { title: '速刷模式' } },
  { path: '/feedback', name: 'Feedback', component: FeedbackView, meta: { title: '留言板' } },
  // 管理后台（独立布局）
  {
    path: '/admin',
    component: AdminLayout,
    meta: { requireAdmin: true },
    children: [
      { path: '', redirect: '/admin/dashboard' },
      { path: 'dashboard', name: 'AdminDashboard', component: AdminDashboardView, meta: { title: '管理控制台', requireAdmin: true } },
      { path: 'modules', name: 'AdminModules', component: ModulesView, meta: { title: '官方模块管理', requireAdmin: true } },
      { path: 'questions', name: 'AdminQuestions', component: QuestionsView, meta: { title: '官方题库管理', requireAdmin: true } },
      { path: 'user-modules', name: 'AdminUserModules', component: ModulesView, meta: { title: '个人模块管理', requireAdmin: true } },
      { path: 'user-questions', name: 'AdminUserQuestions', component: QuestionsView, meta: { title: '个人题库管理', requireAdmin: true } },
      { path: 'users', name: 'AdminUsers', component: AdminUsersView, meta: { title: '用户管理', requireAdmin: true } },
      { path: 'stats', name: 'AdminStats', component: AdminStatsView, meta: { title: '系统统计', requireAdmin: true } },
      { path: 'feedback', name: 'AdminFeedback', component: AdminFeedbackView, meta: { title: '建议反馈', requireAdmin: true } }
    ]
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

// 路由守卫 - 检查登录状态和管理员权限
router.beforeEach((to, from, next) => {
  const token = localStorage.getItem('token')
  if (to.meta.noAuth) {
    next()
  } else if (!token) {
    next('/login')
  } else if (to.meta.requireAdmin) {
    // 检查管理员权限
    try {
      const user = JSON.parse(localStorage.getItem('user'))
      if (user && user.role === 'admin') {
        next()
      } else {
        next('/modules')
      }
    } catch {
      next('/modules')
    }
  } else {
    next()
  }
})

export default router
