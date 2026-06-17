<template>
  <div id="app-container" :data-theme="currentTheme">
    <!-- 水墨粉黛主题：樱花花瓣飘落（SVG超逼真） -->
    <div v-if="currentTheme === 'ink-pink' && isFloatingVisible" class="petal-container">
      <div class="petal" v-for="n in 10" :key="'petal-' + n">
        <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <radialGradient :id="'petalGlow' + n" cx="40%" cy="30%" r="60%">
              <stop offset="0%" stop-color="rgba(255,255,255,0.3)"/>
              <stop offset="100%" stop-color="rgba(255,255,255,0)"/>
            </radialGradient>
            <linearGradient :id="'petalGrad' + n" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#ffe0e8"/>
              <stop offset="30%" stop-color="#ffb6c8"/>
              <stop offset="60%" stop-color="#ffa0b8"/>
              <stop offset="100%" stop-color="#ff8aa8"/>
            </linearGradient>
          </defs>
          <!-- 花瓣主体 - 使用贝塞尔曲线绘制真实樱花花瓣形状 -->
          <path d="M 50 5
            C 55 8, 65 15, 72 25
            C 80 38, 85 50, 82 62
            C 78 75, 68 85, 55 92
            C 52 94, 50 95, 50 95
            C 50 95, 48 94, 45 92
            C 32 85, 22 75, 18 62
            C 15 50, 20 38, 28 25
            C 35 15, 45 8, 50 5 Z"
            :fill="'url(#petalGrad' + n + ')'" opacity="0.85"/>
          <!-- 花瓣边缘波浪卷曲 - 半透明描边 -->
          <path d="M 50 5
            C 55 8, 65 15, 72 25
            C 80 38, 85 50, 82 62
            C 78 75, 68 85, 55 92
            C 52 94, 50 95, 50 95
            C 50 95, 48 94, 45 92
            C 32 85, 22 75, 18 62
            C 15 50, 20 38, 28 25
            C 35 15, 45 8, 50 5 Z"
            fill="none" stroke="rgba(255,200,210,0.3)" stroke-width="0.5"/>
          <!-- 花瓣透光边缘效果 -->
          <path d="M 50 8
            C 54 10, 62 16, 68 24
            C 74 34, 78 44, 76 54"
            fill="none" stroke="rgba(255,220,230,0.25)" stroke-width="2"/>
          <path d="M 50 8
            C 46 10, 38 16, 32 24
            C 26 34, 22 44, 24 54"
            fill="none" stroke="rgba(255,220,230,0.25)" stroke-width="2"/>
          <!-- 细小花脉 -->
          <path d="M 50 5 C 48 20, 45 40, 42 60 C 40 70, 38 80, 35 88"
            fill="none" stroke="rgba(255,120,150,0.15)" stroke-width="0.8"/>
          <path d="M 50 5 C 52 20, 55 40, 58 60 C 60 70, 62 80, 65 88"
            fill="none" stroke="rgba(255,120,150,0.12)" stroke-width="0.6"/>
          <!-- 侧脉 -->
          <path d="M 47 20 C 42 22, 36 26, 30 30" fill="none" stroke="rgba(255,120,150,0.08)" stroke-width="0.4"/>
          <path d="M 53 20 C 58 22, 64 26, 70 30" fill="none" stroke="rgba(255,120,150,0.08)" stroke-width="0.4"/>
          <path d="M 45 35 C 38 38, 30 42, 24 48" fill="none" stroke="rgba(255,120,150,0.07)" stroke-width="0.4"/>
          <path d="M 55 35 C 62 38, 70 42, 76 48" fill="none" stroke="rgba(255,120,150,0.07)" stroke-width="0.4"/>
          <path d="M 43 50 C 36 54, 28 58, 22 64" fill="none" stroke="rgba(255,120,150,0.06)" stroke-width="0.4"/>
          <path d="M 57 50 C 64 54, 72 58, 78 64" fill="none" stroke="rgba(255,120,150,0.06)" stroke-width="0.4"/>
          <!-- 柔和侧光高光 -->
          <ellipse cx="38" cy="35" rx="12" ry="8" transform="rotate(-20 38 35)" :fill="'url(#petalGlow' + n + ')'" opacity="0.4"/>
          <!-- 基部白色渐变（花瓣基部颜色较淡） -->
          <path d="M 50 95 C 50 95, 48 94, 45 92 C 38 88, 32 82, 30 76 C 35 80, 42 84, 50 86 C 58 84, 65 80, 70 76 C 68 82, 62 88, 55 92 C 52 94, 50 95, 50 95 Z"
            fill="rgba(255,255,255,0.2)"/>
        </svg>
      </div>
      <!-- 顶层花瓣 - 更大 -->
      <div class="petal-top" v-for="n in 3" :key="'petal-top-' + n">
        <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <radialGradient :id="'petalGlowTop' + n" cx="40%" cy="30%" r="60%">
              <stop offset="0%" stop-color="rgba(255,255,255,0.35)"/>
              <stop offset="100%" stop-color="rgba(255,255,255,0)"/>
            </radialGradient>
            <linearGradient :id="'petalGradTop' + n" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#ffe4ec"/>
              <stop offset="25%" stop-color="#ffc0d0"/>
              <stop offset="55%" stop-color="#ffa8c0"/>
              <stop offset="100%" stop-color="#ff90ae"/>
            </linearGradient>
          </defs>
          <path d="M 50 3
            C 56 6, 68 14, 76 26
            C 84 40, 88 54, 84 66
            C 80 78, 70 88, 56 94
            C 53 96, 50 97, 50 97
            C 50 97, 47 96, 44 94
            C 30 88, 20 78, 16 66
            C 12 54, 16 40, 24 26
            C 32 14, 44 6, 50 3 Z"
            :fill="'url(#petalGradTop' + n + ')'" opacity="0.9"/>
          <path d="M 50 3
            C 56 6, 68 14, 76 26
            C 84 40, 88 54, 84 66
            C 80 78, 70 88, 56 94
            C 53 96, 50 97, 50 97
            C 50 97, 47 96, 44 94
            C 30 88, 20 78, 16 66
            C 12 54, 16 40, 24 26
            C 32 14, 44 6, 50 3 Z"
            fill="none" stroke="rgba(255,200,215,0.35)" stroke-width="0.6"/>
          <path d="M 50 3 C 47 22, 44 44, 40 64 C 38 74, 36 82, 32 90"
            fill="none" stroke="rgba(255,100,130,0.2)" stroke-width="1"/>
          <path d="M 50 3 C 53 22, 56 44, 60 64 C 62 74, 64 82, 68 90"
            fill="none" stroke="rgba(255,100,130,0.15)" stroke-width="0.8"/>
          <path d="M 46 18 C 40 22, 32 28, 26 34" fill="none" stroke="rgba(255,100,130,0.1)" stroke-width="0.5"/>
          <path d="M 54 18 C 60 22, 68 28, 74 34" fill="none" stroke="rgba(255,100,130,0.1)" stroke-width="0.5"/>
          <path d="M 44 38 C 36 42, 26 48, 20 56" fill="none" stroke="rgba(255,100,130,0.08)" stroke-width="0.5"/>
          <path d="M 56 38 C 64 42, 74 48, 80 56" fill="none" stroke="rgba(255,100,130,0.08)" stroke-width="0.5"/>
          <ellipse cx="36" cy="32" rx="14" ry="10" transform="rotate(-25 36 32)" :fill="'url(#petalGlowTop' + n + ')'" opacity="0.5"/>
          <path d="M 50 97 C 50 97, 47 96, 44 94 C 36 90, 28 84, 26 78 C 32 82, 40 86, 50 88 C 60 86, 68 82, 74 78 C 72 84, 64 90, 56 94 C 53 96, 50 97, 50 97 Z"
            fill="rgba(255,255,255,0.25)"/>
        </svg>
      </div>
    </div>
    <!-- 青花瓷韵主题：超写实纯波纹特效（位置随机） -->
    <div v-if="currentTheme === 'blue-white' && isFloatingVisible" class="ripple-container">
      <!-- 水面波光粼粼 -->
      <div class="water-sparkle"></div>
      <!-- 宽大同心圆波纹组 -->
      <div
        class="ripple-group"
        v-for="item in ripplePositions"
        :key="'ripple-group-' + item.id"
        :style="{ left: 'calc(' + item.left + '% - ' + item.size/2 + 'px)', top: 'calc(' + item.top + 'vh - ' + item.size/2 + 'px)', width: item.size + 'px', height: item.size + 'px' }"
      >
        <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" class="ripple-svg">
          <defs>
            <!-- 波纹发光晕 -->
            <radialGradient :id="'rippleGlow' + item.id" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="rgba(100, 180, 255, 0.08)"/>
              <stop offset="30%" stop-color="rgba(100, 180, 255, 0.03)"/>
              <stop offset="100%" stop-color="rgba(100, 180, 255, 0)"/>
            </radialGradient>
            <!-- 侧光渐变 -->
            <linearGradient :id="'sideLight' + item.id" x1="0%" y1="0%" x2="100%" y2="50%">
              <stop offset="0%" stop-color="rgba(180, 220, 255, 0.12)"/>
              <stop offset="30%" stop-color="rgba(180, 220, 255, 0.04)"/>
              <stop offset="60%" stop-color="rgba(100, 180, 255, 0.02)"/>
              <stop offset="100%" stop-color="rgba(60, 140, 220, 0.08)"/>
            </linearGradient>
            <!-- 明暗过渡 -->
            <radialGradient :id="'rippleShade' + item.id" cx="40%" cy="50%" r="60%">
              <stop offset="0%" stop-color="rgba(200, 230, 255, 0.06)"/>
              <stop offset="50%" stop-color="rgba(100, 180, 255, 0.02)"/>
              <stop offset="100%" stop-color="rgba(60, 140, 220, 0.04)"/>
            </radialGradient>
          </defs>
          <!-- 发光晕背景 -->
          <circle cx="50" cy="50" r="48" :fill="'url(#rippleGlow' + item.id + ')'"/>
          <!-- 明暗过渡层 -->
          <circle cx="50" cy="50" r="46" :fill="'url(#rippleShade' + item.id + ')'"/>
          <!-- 波纹环1 - 最外层（宽大柔和） -->
          <circle cx="50" cy="50" r="44" fill="none" stroke="rgba(100, 180, 255, 0.08)" stroke-width="1.5" class="ripple-circle r1"/>
          <!-- 波纹环2 -->
          <circle cx="50" cy="50" r="36" fill="none" stroke="rgba(120, 190, 255, 0.12)" stroke-width="1.2" class="ripple-circle r2"/>
          <!-- 波纹环3 -->
          <circle cx="50" cy="50" r="28" fill="none" stroke="rgba(140, 200, 255, 0.16)" stroke-width="1" class="ripple-circle r3"/>
          <!-- 波纹环4 -->
          <circle cx="50" cy="50" r="20" fill="none" stroke="rgba(160, 210, 255, 0.2)" stroke-width="0.8" class="ripple-circle r4"/>
          <!-- 波纹环5 - 最内层 -->
          <circle cx="50" cy="50" r="12" fill="none" stroke="rgba(180, 220, 255, 0.25)" stroke-width="0.6" class="ripple-circle r5"/>
          <!-- 中心亮点 -->
          <circle cx="50" cy="50" r="2" fill="rgba(200, 230, 255, 0.2)"/>
          <!-- 侧光弧 -->
          <path d="M 8 50 A 42 42 0 0 1 92 50" fill="none" stroke="rgba(200, 230, 255, 0.06)" stroke-width="6"/>
          <path d="M 12 50 A 38 38 0 0 1 88 50" fill="none" stroke="rgba(200, 230, 255, 0.04)" stroke-width="4"/>
        </svg>
      </div>
      <!-- 水面细腻反光 -->
      <div class="water-surface"></div>
      <!-- 水面光斑 -->
      <div class="water-light-spot"></div>
    </div>
    <!-- 金墨丹青主题：巴洛克卷草纹 + 金色流光 -->
    <div v-if="currentTheme === 'gold-black' && isFloatingVisible" class="baroque-scroll-container">
      <div class="gold-light-sweep"></div>
    </div>
    <!-- 暗夜墨韵主题：萤火虫 + 月光射线 -->
    <div v-if="currentTheme === 'dark-ink' && isFloatingVisible" class="firefly-container">
      <div class="moon-ray"></div>
      <div class="moon-ray-2"></div>
      <div class="firefly" v-for="n in 12" :key="'firefly-' + n"></div>
      <div class="bamboo-leaf" v-for="n in 3" :key="'bamboo-' + n"></div>
    </div>
    <!-- 登录/注册页不显示布局 -->
    <template v-if="$route.path === '/login' || $route.path === '/register'">
      <router-view />
    </template>
    <!-- 管理后台使用独立布局 -->
    <template v-else-if="$route.path.startsWith('/admin')">
      <router-view />
    </template>
    <!-- 用户端布局 -->
    <template v-else>
      <el-container class="app-layout">
        <!-- 顶部导航栏 -->
        <el-header class="app-header">
          <div class="header-left">
            <el-button class="menu-toggle" text @click="drawerVisible = true" v-if="isMobile">
              <el-icon :size="22"><Operation /></el-icon>
            </el-button>
            <!-- PC端：Logo + 标题悬浮显示导航下拉菜单 -->
            <el-dropdown v-if="!isMobile" trigger="hover" @command="navTo">
              <h1 class="app-title">
                <img src="/logo.png" alt="Logo" class="app-logo" />
                <span class="app-title-text">问道速刷</span>
              </h1>
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item command="/speed" :class="{ 'nav-active': $route.path === '/speed' }">
                    <span class="nav-dropdown-item"><el-icon><Lightning /></el-icon> 速刷模式</span>
                  </el-dropdown-item>
                  <el-dropdown-item command="/modules" :class="{ 'nav-active': $route.path === '/modules' }">
                    <span class="nav-dropdown-item"><el-icon><FolderOpened /></el-icon> 官方题库</span>
                  </el-dropdown-item>
                  <el-dropdown-item command="/my/modules" :class="{ 'nav-active': $route.path.startsWith('/my/modules') }">
                    <span class="nav-dropdown-item"><el-icon><Folder /></el-icon> 我的题库</span>
                  </el-dropdown-item>
                  <el-dropdown-item command="/search" :class="{ 'nav-active': $route.path === '/search' }">
                    <span class="nav-dropdown-item"><el-icon><Search /></el-icon> 题目搜索</span>
                  </el-dropdown-item>
                  <el-dropdown-item command="/review" :class="{ 'nav-active': $route.path === '/review' }">
                    <span class="nav-dropdown-item"><el-icon><Refresh /></el-icon> 待复习</span>
                  </el-dropdown-item>
                  <el-dropdown-item command="/favorites" :class="{ 'nav-active': $route.path === '/favorites' }">
                    <span class="nav-dropdown-item"><el-icon><Notebook /></el-icon> 题目参考</span>
                  </el-dropdown-item>
                  <el-dropdown-item command="/trash" :class="{ 'nav-active': $route.path === '/trash' }">
                    <span class="nav-dropdown-item"><el-icon><Delete /></el-icon> 回收站</span>
                  </el-dropdown-item>
                  <el-dropdown-item command="/feedback" :class="{ 'nav-active': $route.path === '/feedback' }">
                    <span class="nav-dropdown-item"><el-icon><ChatDotSquare /></el-icon> 留言板</span>
                  </el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
            <!-- 移动端：标题点击跳转 -->
            <h1 v-else class="app-title" @click="$router.push('/speed')">
              <span class="app-title-text">问道速刷</span>
            </h1>
          </div>
          <div class="header-right">
            <!-- 主题切换 -->
            <el-dropdown trigger="hover" @command="setTheme">
              <el-button text style="color:#f0e6d3;font-size:16px;padding:4px 6px">
                🎨
              </el-button>
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item v-for="t in THEMES" :key="t.id" :command="t.id" :class="{ 'theme-active': currentTheme === t.id }">
                    <span style="display:flex;flex-direction:column;gap:2px">
                      <span>{{ t.label }}</span>
                      <span style="font-size:11px;color:#909399">{{ t.desc }}</span>
                    </span>
                  </el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
            <el-button v-if="user && user.role === 'admin'" text style="color:#ffd700" @click="$router.push('/admin')">🔧 管理后台</el-button>
            <el-dropdown v-if="user" trigger="hover" @command="handleUserCommand">
              <span class="user-info">
                <el-avatar :size="26" :src="user.avatar || ''" class="header-avatar">{{ (user.nickname || '?').charAt(0) }}</el-avatar>
                <span class="user-name">{{ user.nickname || user.account }}</span>
                <CultivationLevel v-if="user.cultivation" :cultivation="user.cultivation" size="small" />
                <el-tag v-if="user.role === 'admin'" size="small" type="danger" style="margin-left:4px">管理员</el-tag>
              </span>
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item v-if="user && user.role === 'admin'" command="admin">🔧 管理后台</el-dropdown-item>
                  <el-dropdown-item command="profile">👤 个人中心</el-dropdown-item>
                  <el-dropdown-item command="switch" divided>🔄 切换账号</el-dropdown-item>
                  <el-dropdown-item command="logout" divided>🚪 退出登录</el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
          </div>
        </el-header>

        <el-container>
          <!-- 移动端抽屉菜单 -->
          <el-drawer
            v-model="drawerVisible"
            direction="ltr"
            size="70%"
            :with-header="false"
            class="mobile-drawer"
          >
            <div class="drawer-header">
              <h2>📚 问道速刷</h2>
            </div>
            <el-menu
              :default-active="$route.path"
              router
              class="mobile-menu"
              @select="drawerVisible = false"
            >
              <el-menu-item index="/search">
                <el-icon><Search /></el-icon>
                <span>题目搜索</span>
              </el-menu-item>
              <el-menu-item index="/modules">
                <el-icon><FolderOpened /></el-icon>
                <span>官方题库</span>
              </el-menu-item>
              <el-divider style="margin:8px 0" />
              <el-menu-item index="/my/modules">
                <el-icon><Folder /></el-icon>
                <span>我的题库</span>
              </el-menu-item>
              <el-menu-item index="/speed">
                <el-icon><Lightning /></el-icon>
                <span>速刷模式</span>
              </el-menu-item>
              <el-menu-item index="/review">
                <el-icon><Refresh /></el-icon>
                <span>待复习</span>
              </el-menu-item>
              <el-menu-item index="/favorites">
                <el-icon><Notebook /></el-icon>
                <span>题目参考</span>
              </el-menu-item>
              <el-menu-item index="/trash">
                <el-icon><Delete /></el-icon>
                <span>回收站</span>
              </el-menu-item>
              <el-menu-item index="/feedback">
                <el-icon><ChatDotSquare /></el-icon>
                <span>留言板</span>
              </el-menu-item>
              <el-divider style="margin:8px 0" />
              <el-menu-item index="/profile">
                <el-icon><User /></el-icon>
                <span>个人中心</span>
              </el-menu-item>
            </el-menu>
          </el-drawer>

          <!-- 主内容区 -->
          <el-main class="app-main" :class="{ 'app-main--no-scroll': $route.path === '/speed' }">
            <router-view />
          </el-main>
        </el-container>

        <!-- 移动端底部导航栏 - 只保留速刷按钮，其余功能移入左上角抽屉菜单 -->
        <div v-if="isMobile && !$route.path.startsWith('/speed')" class="mobile-bottom-nav">
          <div
            class="bottom-nav-item"
            :class="{ active: $route.path === '/speed' }"
            @click="$router.push('/speed')"
          >
            <el-icon :size="20"><Lightning /></el-icon>
            <span class="bottom-nav-label">速刷</span>
          </div>
        </div>
      </el-container>
    </template>
    <!-- 背景音乐播放器 -->
    <MusicPlayer :theme="currentTheme" />
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, computed, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { ElMessageBox } from 'element-plus'
import { FolderOpened, Document, Edit, TrendCharts, Star, User, DataAnalysis, QuestionFilled, Lightning, Folder, Notebook, Refresh, Delete, Search, Message, ChatDotSquare, Operation } from '@element-plus/icons-vue'
import CultivationLevel from './components/CultivationLevel.vue'
import MusicPlayer from './components/MusicPlayer.vue'
import api from './api'

const router = useRouter()
const route = useRoute()
const user = ref(null)
const drawerVisible = ref(false)
const isMobile = ref(window.innerWidth < 768)

/* ===== 主题切换 ===== */
const THEMES = [
  { id: 'ink-pink', label: '🌸 水墨粉墨', desc: '水墨画风 + 粉色点缀' },
  { id: 'blue-white', label: '🏺 青花瓷韵', desc: '青花瓷蓝白风格' },
  { id: 'dark-ink', label: '🌙 暗夜墨韵', desc: '深色暗黑模式' },
  { id: 'gold-black', label: '🏮 金墨丹青', desc: '黑金奢华风格' }
]
const currentTheme = ref(localStorage.getItem('app-theme') || 'ink-pink')

/* 浮动特效仅在速刷模式(/speed)和模块选择(/modules)页面显示 */
const isFloatingVisible = ref(false)

// 监听路由变化，控制浮动特效显示
watch(() => route.path, (path) => {
  isFloatingVisible.value = path === '/speed' || path === '/modules'
}, { immediate: true })

/* ===== 青花瓷韵主题：随机位置生成（3-5个纯波纹） ===== */
const ripplePositions = ref([])

function generateRandomPositions() {
  const ripples = []
  const usedLeft = new Set()
  const count = Math.floor(Math.random() * 3) + 3 // 每次随机3~5个
  for (let i = 0; i < count; i++) {
    let left
    do {
      left = Math.floor(Math.random() * 80) + 5 // 5% ~ 85%
    } while (usedLeft.has(left))
    usedLeft.add(left)
    const top = Math.floor(Math.random() * 40) + 15 // 15vh ~ 55vh
    // 宽大波纹尺寸 200~300px
    const size = [200, 220, 240, 260, 280, 300][Math.floor(Math.random() * 6)]
    ripples.push({ id: i + 1, left, top, size })
  }
  ripplePositions.value = ripples
}

// 主题切换时重新生成随机位置
function setTheme(themeId) {
  currentTheme.value = themeId
  localStorage.setItem('app-theme', themeId)
  if (themeId === 'blue-white') {
    generateRandomPositions()
  }
}

// 初始加载时如果是青花瓷主题也生成
if (currentTheme.value === 'blue-white') {
  generateRandomPositions()
}

const checkMobile = () => {
  isMobile.value = window.innerWidth < 768
}

const bottomNavItems = [
  { path: '/speed', icon: Lightning, label: '速刷' },
  { path: '/modules', icon: FolderOpened, label: '题库' },
  { path: '/search', icon: Search, label: '搜索' },
  { path: '/favorites', icon: Notebook, label: '参考' },
  { path: '/feedback', icon: ChatDotSquare, label: '留言' }
]

// 从 localStorage 更新用户信息（含 cultivation）
const updateUserFromStorage = () => {
  const userStr = localStorage.getItem('user')
  if (userStr) {
    try {
      user.value = JSON.parse(userStr)
    } catch {}
  }
}

// 从后端获取完整用户信息（含头像），补充到 localStorage
const refreshUserProfile = async () => {
  const token = localStorage.getItem('token')
  if (!token) return
  try {
    const res = await api.get('/auth/profile')
    if (res.data.code === 200) {
      const profile = res.data.data
      // 合并到现有 localStorage 中的 user 对象
      const userStr = localStorage.getItem('user')
      if (userStr) {
        const localUser = JSON.parse(userStr)
        Object.assign(localUser, profile)
        localStorage.setItem('user', JSON.stringify(localUser))
        user.value = localUser
      }
    }
  } catch {}
}

onMounted(() => {
  updateUserFromStorage()
  // 如果已登录但缺少头像信息，从后端获取完整信息
  if (localStorage.getItem('token') && !user.value?.avatar) {
    refreshUserProfile()
  }
  window.addEventListener('resize', checkMobile)
  // 监听 storage 变化（其他标签页修改时同步）
  window.addEventListener('storage', updateUserFromStorage)
  // 监听自定义 user-updated 事件（同一标签页内刷题后更新修炼等级）
  window.addEventListener('user-updated', updateUserFromStorage)
})

// 监听路由变化，重新从 localStorage 读取用户数据
// 解决登录成功后跳转页面但右上角不显示昵称/头像的问题
watch(() => route.path, () => {
  updateUserFromStorage()
})

onUnmounted(() => {
  window.removeEventListener('resize', checkMobile)
  window.removeEventListener('storage', updateUserFromStorage)
  window.removeEventListener('user-updated', updateUserFromStorage)
})

const handleLogout = () => {
  localStorage.removeItem('token')
  localStorage.removeItem('user')
  router.push('/login')
}

const handleUserCommand = async (command) => {
  if (command === 'admin') {
    router.push('/admin/dashboard')
  } else if (command === 'profile') {
    router.push('/profile')
  } else if (command === 'switch') {
    try {
      await ElMessageBox.confirm('确定要切换账号吗？将退出当前登录。', '切换账号', {
        confirmButtonText: '确定切换',
        cancelButtonText: '取消',
        type: 'warning'
      })
      handleLogout()
    } catch {}
  } else if (command === 'logout') {
    try {
      await ElMessageBox.confirm('确定要退出登录吗？', '退出登录', {
        confirmButtonText: '确定退出',
        cancelButtonText: '取消',
        type: 'warning'
      })
      handleLogout()
    } catch {}
  }
}

// 导航下拉菜单跳转
const navTo = (path) => {
  router.push(path)
}
</script>

<style>
/* =============================================
   全局视觉美化增强
   ============================================= */

/* 页面切换淡入动画 */
.app-main > :deep(*) {
  animation: page-fade-in 0.3s ease;
}
@keyframes page-fade-in {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
}

/* 全局平滑过渡 */
* {
  transition: background-color 0.3s ease, border-color 0.3s ease, box-shadow 0.3s ease, color 0.3s ease;
}

/* 美化滚动条 */
::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}
::-webkit-scrollbar-track {
  background: transparent;
}
::-webkit-scrollbar-thumb {
  background: #d0c8c0;
  border-radius: 3px;
}
::-webkit-scrollbar-thumb:hover {
  background: #b8b0a8;
}

/* Element Plus 卡片统一美化 */
.el-card {
  border-radius: 10px !important;
  border: 1px solid #f0e8e0 !important;
  transition: transform 0.25s ease, box-shadow 0.25s ease !important;
  overflow: hidden;
}
.el-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 20px rgba(0,0,0,0.06) !important;
}

/* Element Plus 按钮美化 - 基础样式（无主题时默认） */
.el-button--primary {
  border: none !important;
  transition: all 0.25s ease !important;
}
.el-button--primary:hover {
  transform: translateY(-1px);
}
.el-button--primary:active {
  transform: translateY(0);
}

/* Element Plus 标签美化 */
.el-tag {
  border-radius: 6px !important;
}

/* Element Plus 表格美化 */
.el-table {
  border-radius: 8px !important;
  overflow: hidden !important;
}
.el-table th.el-table__cell {
  background: #faf8f5 !important;
  color: #1a1a1a !important;
  font-weight: 600 !important;
}

/* Element Plus 对话框美化 */
.el-dialog {
  border-radius: 12px !important;
  overflow: hidden;
}
.el-dialog__header {
  background: #faf8f5 !important;
  margin: 0 !important;
  padding: 16px 20px !important;
  border-bottom: 1px solid #f0e8e0 !important;
}
.el-dialog__body {
  padding: 20px !important;
}
.el-dialog__footer {
  padding: 12px 20px !important;
  border-top: 1px solid #f0e8e0 !important;
}

/* Element Plus 输入框美化 */
.el-input__wrapper {
  border-radius: 8px !important;
  transition: box-shadow 0.2s ease !important;
}

/* Element Plus 选择器美化 */
.el-select__wrapper {
  border-radius: 8px !important;
}

/* Element Plus 步骤条美化 */
.el-steps {
  padding: 8px 0;
}

/* 导航栏毛玻璃效果 */
.app-header {
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
}

/* 导航栏标题微光动画 */
.app-header h1 {
  position: relative;
  overflow: hidden;
}
.app-header h1::after {
  content: '';
  position: absolute;
  top: -50%;
  left: -50%;
  width: 200%;
  height: 200%;
  background: linear-gradient(
    45deg,
    transparent 30%,
    rgba(255,255,255,0.05) 50%,
    transparent 70%
  );
  animation: shimmer 4s ease-in-out infinite;
}
@keyframes shimmer {
  0% { transform: translateX(-100%) rotate(25deg); }
  50% { transform: translateX(100%) rotate(25deg); }
  100% { transform: translateX(-100%) rotate(25deg); }
}

/* 侧边栏菜单项图标美化 */
.app-menu .el-menu-item .el-icon,
.mobile-menu .el-menu-item .el-icon {
  font-size: 18px;
  transition: transform 0.2s ease;
}
.app-menu .el-menu-item:hover .el-icon,
.mobile-menu .el-menu-item:hover .el-icon {
  transform: scale(1.15);
}
.app-menu .el-menu-item.is-active .el-icon,
.mobile-menu .el-menu-item.is-active .el-icon {
  transform: scale(1.1);
}

/* 底部导航图标动效 */
.bottom-nav-item .el-icon {
  transition: transform 0.2s ease;
}
.bottom-nav-item:hover .el-icon {
  transform: scale(1.15);
}
.bottom-nav-item.active .el-icon {
  transform: scale(1.1);
}

/* 头像悬停旋转效果 */
.header-avatar {
  transition: transform 0.3s ease, box-shadow 0.3s ease !important;
}
.user-info:hover .header-avatar {
  transform: scale(1.08);
}

/* ===== 导航下拉菜单样式 ===== */
.nav-dropdown-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  padding: 2px 0;
}
.nav-dropdown-item .el-icon {
  font-size: 16px;
}
.el-dropdown-menu__item.nav-active {
  font-weight: 600;
}

/* ===== 主题切换下拉菜单 ===== */
.theme-active {
  background: #f0f0f0 !important;
}
.theme-active::after {
  content: '✓';
  position: absolute;
  right: 12px;
  font-weight: bold;
}
/* ========== 全局基础样式 - 水墨粉墨主题 ========== */
body {
  margin: 0;
  font-family: 'Microsoft YaHei', 'STKaiti', 'KaiTi', serif;
  background-color: #fafafa !important;
  color: #1a1a1a;
}
.el-main {
  background-color: transparent !important;
}

/* 修复 el-select 选中后文字不显示的问题 */
.el-select__wrapper *,
.el-select .el-input__inner,
.el-select .el-input__wrapper *,
.el-select__selected-item *,
.el-select__placeholder * {
  color: #1a1a1a !important;
  -webkit-text-fill-color: #1a1a1a !important;
  opacity: 1 !important;
  visibility: visible !important;
}
.el-select__wrapper {
  color: #1a1a1a !important;
}
.el-select-dropdown__item.is-hovering {
  background: #fafafa !important;
}
.el-select-dropdown__item.is-selected {
  font-weight: 700 !important;
}

/* ========== 顶部导航栏 ========== */
.app-layout {
  height: 100vh;
}
.app-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  box-shadow: 0 2px 12px rgba(0,0,0,0.15);
  z-index: 100;
  height: 50px !important;
  padding: 0 12px !important;
}
.header-left {
  display: flex;
  align-items: center;
  gap: 8px;
}
.app-header h1 {
  margin: 0;
  font-size: 18px;
  cursor: pointer;
  white-space: nowrap;
  letter-spacing: 2px;
}

/* ===== Logo 样式 ===== */
.app-title {
  display: flex !important;
  align-items: center !important;
  gap: 8px !important;
  margin: 0 !important;
  font-size: 18px !important;
  cursor: pointer !important;
  white-space: nowrap !important;
}
.app-logo {
  height: 32px;
  width: auto;
  border-radius: 4px;
  flex-shrink: 0;
  transition: filter 0.4s ease, transform 0.3s ease;
}
.app-title:hover .app-logo {
  transform: scale(1.05);
}
.app-title-text {
  letter-spacing: 2px;
}
.menu-toggle {
  font-size: 20px;
}
.header-avatar {
  margin-right: 4px;
  vertical-align: middle;
  font-size: 12px;
  color: #fff;
  flex-shrink: 0;
  border: 1px solid rgba(255,255,255,0.2);
}
.header-right {
  display: flex;
  align-items: center;
  gap: 6px;
}
.user-info {
  font-size: 13px;
  opacity: 0.9;
  display: flex;
  align-items: center;
  gap: 4px;
  cursor: pointer;
  padding: 2px 4px;
  border-radius: 4px;
  transition: background 0.2s;
}
.user-name {
  display: none;
  max-width: 80px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
@media (min-width: 768px) {
  .user-name {
    display: inline;
  }
}

/* ========== PC端侧边栏 ========== */
.app-menu {
  height: calc(100vh - 50px);
  border-right: 1px solid #e0d8d0;
  overflow-y: auto !important;
  overflow-x: hidden;
}
.app-menu .el-menu {
  border-right: none !important;
}
.app-menu .el-menu-item {
  border-left: 3px solid transparent;
  transition: all 0.2s;
}
.app-menu .el-menu-item.is-active {
  font-weight: 600;
}
.app-menu::-webkit-scrollbar {
  width: 4px;
}
.app-menu::-webkit-scrollbar-thumb {
  background: #d0c8c0;
  border-radius: 4px;
}
.app-menu::-webkit-scrollbar-track {
  background: transparent;
}

/* ========== 移动端抽屉菜单 ========== */
.mobile-drawer .el-drawer__body {
  padding: 0;
}
.drawer-header {
  padding: 16px 20px;
}
.drawer-header h2 {
  margin: 0;
  font-size: 18px;
  letter-spacing: 2px;
}
.mobile-menu {
  border-right: none !important;
}
.mobile-menu .el-menu-item {
  height: 48px;
  line-height: 48px;
}

/* ========== 移动端底部导航栏（窄版） ========== */
.mobile-bottom-nav {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  height: clamp(32px, 9vw, 44px);
  display: flex;
  align-items: center;
  justify-content: space-around;
  box-shadow: 0 -1px 6px rgba(0,0,0,0.06);
  z-index: 1000;
  padding-bottom: env(safe-area-inset-bottom, 0);
  overflow: hidden;
}
.bottom-nav-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0;
  cursor: pointer;
  padding: 1px 2px;
  color: #909399;
  transition: color 0.2s;
  -webkit-tap-highlight-color: transparent;
  user-select: none;
  flex: 1;
  min-width: 0;
}
.bottom-nav-item:active {
  opacity: 0.7;
}
.bottom-nav-item .el-icon {
  font-size: clamp(14px, 4vw, 20px) !important;
}
.bottom-nav-label {
  font-size: clamp(6px, 1.8vw, 10px);
  line-height: 1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}

/* ========== 主内容区 ========== */
.app-main {
  padding: 12px !important;
  padding-bottom: 68px !important;
  overflow-y: auto;
  height: calc(100vh - 50px);
}

/* 速刷模式：禁止主内容区滚动，避免干扰左滑手势 */
.app-main--no-scroll {
  overflow: hidden !important;
}
@media (min-width: 768px) {
  .app-main {
    padding: 20px !important;
    padding-bottom: 20px !important;
  }
}

/* ========== 通用响应式工具类 ========== */
@media (max-width: 767px) {
  /* 移动端主内容区避开底部导航栏，防止出现多余滚动条 */
  .app-main {
    height: calc(100vh - 50px - 44px - env(safe-area-inset-bottom, 0px));
    padding-bottom: 56px !important;
  }

  /* 表格在小屏上水平滚动 */
  .el-table {
    font-size: 13px;
  }
  .el-table .cell {
    padding-left: 6px !important;
    padding-right: 6px !important;
  }

  /* 对话框全屏 */
  .el-dialog {
    --el-dialog-width: 92% !important;
    margin-top: 5vh !important;
  }

  /* 卡片内边距缩小 */
  .el-card__body {
    padding: 12px !important;
  }

  /* 按钮组自适应 */
  .el-button + .el-button {
    margin-left: 6px;
  }
}

/* =============================================
   下拉框自适应宽度（全局）
   ============================================= */
/* 模块选择输入框自适应 */
.module-select-auto {
  min-width: 120px;
  width: auto !important;
}
.module-select-auto .el-select__wrapper {
  width: auto !important;
}
.module-select-auto .el-select__selected-item {
  white-space: nowrap !important;
  overflow: visible !important;
  text-overflow: clip !important;
  max-width: none !important;
  flex: 0 1 auto !important;
}
.module-select-auto .el-select__placeholder {
  white-space: nowrap !important;
}
/* 模块选择下拉菜单 popper 自适应内容宽度 */
.module-select-popper {
  max-width: none !important;
  min-width: 0 !important;
  width: auto !important;
}
.module-select-popper .el-popper__arrow {
  display: none;
}
.module-select-popper .el-select-dropdown {
  min-width: 0 !important;
  width: auto !important;
}
.module-select-popper .el-select-dropdown__wrap {
  max-height: 300px;
}
.module-select-popper .el-select-dropdown__list {
  min-width: 0 !important;
  width: auto !important;
}
.module-select-popper .el-select-dropdown__item {
  white-space: nowrap;
  overflow: visible;
  text-overflow: clip;
  padding-right: 32px;
}
</style>
