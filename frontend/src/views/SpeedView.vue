<template>
  <div class="speed-view">
    <!-- 选择模块 -->
    <div v-if="!speedMode" class="speed-start">
      <div class="start-header">
        <h2>⚡ 问道速刷</h2>
        <p class="start-desc">像背单词一样刷题，点击卡片翻转查看答案</p>
      </div>

      <!-- 模块卡片列表 -->
      <div class="module-cards">
        <el-card
          v-for="m in modules"
          :key="m.id"
          class="module-card"
          shadow="hover"
        >
          <div class="module-card-body" @click="startSpeedWithModule(m)">
            <h3 class="module-name">{{ m.name }}</h3>
            <p class="module-desc">{{ m.description || '暂无简介' }}</p>
            <!-- 熟练度进度 -->
            <div class="module-progress">
              <div class="progress-bar-wrap">
                <div
                  class="progress-bar-fill"
                  :style="{
                    width: (m._progress ? getProgressPercent(m._progress) : 0) + '%',
                    background: m._progress ? getProgressGradient(m._progress) : '#e4e7ed'
                  }"
                ></div>
              </div>
              <div v-if="m._progress" class="progress-stats">
                <span class="prog-known">✓ {{ m._progress.stats.known }}</span>
                <span class="prog-vague">◐ {{ m._progress.stats.vague }}</span>
                <span class="prog-unfamiliar">△ {{ m._progress.stats.unfamiliar }}</span>
                <span class="prog-unrated">○ {{ getUnratedCount(m._progress) }}</span>
                <span class="prog-total">共 {{ m._progress.total_questions }} 题</span>
              </div>
              <div v-else class="progress-stats">
                <span class="prog-total">共 {{ m.question_count || '?' }} 题</span>
              </div>
            </div>
            <div class="module-actions">
              <el-button type="primary" size="small" @click.stop="startSpeedWithModule(m)">
                ⚡ 开始速刷
              </el-button>
            </div>
          </div>
        </el-card>
      </div>
      <el-empty v-if="modules.length === 0" description="暂无模块" />
    </div>

    <!-- 速刷模式 - 沉浸式卡片 -->
    <!-- 速刷模式 - 沉浸式卡片 -->
    <div v-else class="speed-immersive">
      <!-- 顶部状态栏 -->
      <div class="speed-topbar">
        <div class="topbar-left">
          <el-button text @click="exitSpeedMode" class="back-btn">
            <el-icon><ArrowLeft /></el-icon>
          </el-button>
          <span class="topbar-title">{{ currentModuleName }}</span>
          <el-tag v-if="reviewFilter !== 'all'" size="small" type="warning" style="margin-left:8px">
            复习{{ reviewFilterLabel }}
          </el-tag>
        </div>
        <div class="topbar-right">
          <span class="topbar-timer">⏱ {{ formatTimer(timerSeconds) }}</span>
          <span class="topbar-count">{{ speedIndex + 1 }}/{{ speedQuestions.length }}</span>
          <el-button size="small" type="warning" @click="restartSpeedMode" class="topbar-btn">重刷</el-button>
        </div>
      </div>

      <!-- 进度条 -->
      <div class="speed-progress-bar">
        <div class="progress-fill" :style="{ width: speedPercent + '%' }"></div>
      </div>

      <!-- 统计条 -->
      <div class="speed-stats-bar">
        <div class="stat-item stat-known">
          <span class="stat-icon">✓</span>
          <span class="stat-num">{{ speedKnown }}</span>
        </div>
        <div class="stat-item stat-vague">
          <span class="stat-icon">◐</span>
          <span class="stat-num">{{ speedVague }}</span>
        </div>
        <div class="stat-item stat-unfamiliar">
          <span class="stat-icon">△</span>
          <span class="stat-num">{{ speedUnfamiliar }}</span>
        </div>
      </div>

      <!-- 滑动方向提示 -->
      <div v-if="swiping && speedShowAnswer" class="swipe-indicators">
        <div class="swipe-indicator swipe-left" :class="{ active: swipeDirection === 'left' }">
          <span class="swipe-icon">△</span>
          <span>不熟</span>
        </div>
        <div class="swipe-indicator swipe-up" :class="{ active: swipeDirection === 'up' }">
          <span class="swipe-icon">◐</span>
          <span>模糊</span>
        </div>
        <div class="swipe-indicator swipe-right" :class="{ active: swipeDirection === 'right' }">
          <span class="swipe-icon">✓</span>
          <span>认识</span>
        </div>
        <div class="swipe-indicator swipe-down" :class="{ active: swipeDirection === 'down' }">
          <span class="swipe-icon">⏭</span>
          <span>跳过</span>
        </div>
      </div>

      <!-- 卡片区域 -->
      <div class="card-area"
           @click="handleCardClick"
           @touchstart.passive="onTouchStart"
           @touchmove.passive="onTouchMove"
           @touchend="onTouchEnd"
           @mousedown.prevent="onMouseDown">
        <div :key="speedIndex" class="question-card" :class="{ 'swiping': swiping, ...cardSwipeClass }" :style="cardSwipeStyle">
          <div class="card-type-badge">
            <el-tag :type="typeTag(currentSpeedQuestion.type)" size="small" effect="dark">
              {{ typeLabel(currentSpeedQuestion.type) }}
            </el-tag>
          </div>
          <div class="card-question">{{ currentSpeedQuestion.content }}</div>

          <!-- 未显示答案时的提示 -->
          <div v-if="!speedShowAnswer" class="tap-hint">
            <span>👆 点击任意位置显示答案</span>
          </div>

          <!-- 答案区域 -->
          <div v-else class="answer-section">
            <el-divider />
            <div class="answer-label">📝 参考答案</div>
            <div class="answer-text" v-html="formatAnswer(currentSpeedQuestion.answer)"></div>
          </div>
        </div>
      </div>

      <!-- 底部操作区 - 始终显示 -->
      <div class="bottom-bar show">
        <div class="rating-bar">
          <button class="rating-btn rating-skip" @click.stop="skipQuestion">
            <span class="rating-icon">⏭</span>
            <span class="rating-label">跳过</span>
          </button>
          <button class="rating-btn rating-unfamiliar" @click.stop="speedRate('unfamiliar')">
            <span class="rating-icon">△</span>
            <span class="rating-label">不熟</span>
          </button>
          <button class="rating-btn rating-vague" @click.stop="speedRate('vague')">
            <span class="rating-icon">◐</span>
            <span class="rating-label">模糊</span>
          </button>
          <button class="rating-btn rating-known" @click.stop="speedRate('known')">
            <span class="rating-icon">✓</span>
            <span class="rating-label">认识</span>
          </button>
        </div>
      </div>

      <!-- 完成弹窗 -->
      <el-dialog v-model="speedCompleteVisible" title="" width="380px" :show-close="false" :close-on-click-modal="false" class="complete-dialog">
        <div class="complete-content">
          <div class="complete-emoji">🎉</div>
          <h3 class="complete-title">速刷完成！</h3>
          <p class="complete-subtitle">{{ currentModuleName }} · {{ speedQuestions.length }} 道题</p>
          
          <div class="complete-stats">
            <div class="complete-stat">
              <div class="cs-num cs-known">{{ speedKnown }}</div>
              <div class="cs-label">认识</div>
            </div>
            <div class="complete-stat">
              <div class="cs-num cs-vague">{{ speedVague }}</div>
              <div class="cs-label">模糊</div>
            </div>
            <div class="complete-stat">
              <div class="cs-num cs-unfamiliar">{{ speedUnfamiliar }}</div>
              <div class="cs-label">不熟</div>
            </div>
          </div>

          <div class="complete-rate">
            <span>掌握率 </span>
            <span class="rate-value" :style="{ color: masteryColor }">{{ masteryRate }}%</span>
          </div>
        </div>
        <template #footer>
          <div class="complete-actions">
            <el-button @click="exitSpeedMode" plain>返回选择</el-button>
            <el-button type="primary" @click="restartSpeedMode">再来一轮</el-button>
          </div>
        </template>
      </el-dialog>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { ArrowLeft } from '@element-plus/icons-vue'
import { getModules, getQuestions, saveMastery, getMasteryList, getModuleMasteryStats } from '../api'

// 速刷进度 localStorage key
const SPEED_PROGRESS_KEY = 'speed_progress'

// ===== 进度辅助函数 =====
// 计算已评价进度百分比
const getProgressPercent = (progress) => {
  if (!progress || progress.total_questions === 0) return 0
  return Math.round((progress.evaluated_questions / progress.total_questions) * 100)
}

// 获取未评价题目数
const getUnratedCount = (progress) => {
  if (!progress) return 0
  return progress.total_questions - progress.evaluated_questions
}

// 根据进度生成渐变色
const getProgressGradient = (progress) => {
  if (!progress || progress.total_questions === 0) return '#e4e7ed'
  const pct = progress.evaluated_questions / progress.total_questions
  if (pct >= 0.8) return 'linear-gradient(90deg, #67c23a, #85ce61)'
  if (pct >= 0.5) return 'linear-gradient(90deg, #409eff, #66b1ff)'
  if (pct >= 0.2) return 'linear-gradient(90deg, #e6a23c, #f0c78a)'
  return 'linear-gradient(90deg, #909399, #c0c4cc)'
}

const modules = ref([])
const speedMode = ref(false)
const speedQuestions = ref([])
const totalQuestionCount = ref(0)  // 原始总题数（用于进度条）
const speedIndex = ref(0)
const speedShowAnswer = ref(false)
const speedRated = ref(false)
const currentRatedMastery = ref('')
const ratedLabel = computed(() => {
  const map = { known: '✓ 认识', vague: '◐ 模糊', unfamiliar: '△ 不熟' }
  return map[currentRatedMastery.value] || ''
})
const speedKnown = ref(0)
const speedVague = ref(0)
const speedUnfamiliar = ref(0)
const speedCompleteVisible = ref(false)
const currentModuleName = ref('')
const currentModuleId = ref(null)
const reviewFilter = ref('all')
const masteryStats = ref({})
const timerSeconds = ref(0)
let timerInterval = null

const formatTimer = (seconds) => {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

// ===== 滑动手势状态 =====
const touchStartX = ref(0)
const touchStartY = ref(0)
const touchCurrentX = ref(0)
const touchCurrentY = ref(0)
const swiping = ref(false)
const swipeDirection = ref('') // 'left' | 'right' | 'up' | ''
const SWIPE_THRESHOLD = 80 // 触发操作的最小滑动距离
const SWIPE_MAX_ROTATION = 15 // 卡片最大旋转角度（度）
const swipeCompleted = ref(false) // 标记滑动操作已完成，防止触发click

const cardSwipeStyle = computed(() => {
  if (!swiping.value) return {}
  const dx = touchCurrentX.value - touchStartX.value
  const dy = touchCurrentY.value - touchStartY.value
  const rotation = (dx / window.innerWidth) * SWIPE_MAX_ROTATION
  // 如果是水平滑动，跟随手指；如果是上滑，只做轻微水平偏移
  if (Math.abs(dx) > Math.abs(dy)) {
    return {
      transform: `translateX(${dx}px) rotate(${rotation}deg)`,
      transition: 'none'
    }
  } else {
    return {
      transform: `translateX(${dx * 0.2}px) translateY(${Math.min(dy, 0)}px)`,
      transition: 'none'
    }
  }
})

const cardSwipeClass = computed(() => {
  if (!swiping.value) return {}
  return {
    'swipe-left': swipeDirection.value === 'left',
    'swipe-right': swipeDirection.value === 'right',
    'swipe-up': swipeDirection.value === 'up'
  }
})

const currentSpeedQuestion = computed(() => speedQuestions.value[speedIndex.value] || {})
const speedPercent = computed(() => {
  // 基于原始总题数计算进度，确保进度条稳步增长
  const total = totalQuestionCount.value
  if (total === 0) return 0
  const answered = total - speedQuestions.value.length
  return Math.round(answered / total * 100)
})
const speedOptions = computed(() => {
  const q = currentSpeedQuestion.value
  if (!q.options) return null
  try {
    return typeof q.options === 'string' ? JSON.parse(q.options) : q.options
  } catch { return null }
})

// 选项随机排序（每次切换题目时重新打乱）
const shuffledOptions = computed(() => {
  const opts = speedOptions.value
  if (!opts) return []
  // 读取 speedIndex 使其成为依赖，确保切换题目时重新计算
  const _idx = speedIndex.value
  const entries = Object.entries(opts).map(([key, val]) => ({ key, val }))
  // Fisher-Yates 洗牌算法
  for (let i = entries.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[entries[i], entries[j]] = [entries[j], entries[i]]
  }
  return entries
})
const masteryRate = computed(() => {
  const total = speedKnown.value + speedVague.value + speedUnfamiliar.value
  if (total === 0) return 0
  return Math.round((speedKnown.value + speedVague.value * 0.5) / total * 100)
})
const masteryColor = computed(() => {
  const r = masteryRate.value
  if (r >= 80) return '#67c23a'
  if (r >= 60) return '#e6a23c'
  return '#f56c6c'
})
const reviewFilterLabel = computed(() => {
  const map = { unfamiliar: '不熟的', vague: '模糊的', known: '已掌握的' }
  return map[reviewFilter.value] || ''
})

const typeLabel = (type) => {
  const map = { choice: '选择题', judge: '判断题', essay: '场景题' }
  return map[type] || type
}
const typeTag = (type) => {
  const map = { choice: '', judge: 'success', essay: 'warning' }
  return map[type] || ''
}

// 格式化答案文本：将换行符转为 <br>，支持 HTML 渲染
const formatAnswer = (text) => {
  if (!text) return ''
  return String(text).replace(/\n/g, '<br>')
}

const fetchModules = async () => {
  try {
    // 获取官方模块（不需要登录）
    const officialRes = await getModules({ scope: 'official' })
    const officialModules = (officialRes.data && officialRes.data.data) || []
    console.log('[调试] 官方模块数量:', officialModules.length)
    // 只有已登录用户才获取个人模块（避免401重定向）
    let personalModules = []
    const token = localStorage.getItem('token')
    console.log('[调试] token是否存在:', !!token)
    if (token) {
      try {
        const personalRes = await getModules({ scope: 'mine' })
        personalModules = (personalRes.data && personalRes.data.data) || []
        console.log('[调试] 个人模块数量:', personalModules.length)
      } catch (e) {
        console.log('个人模块加载失败(可忽略):', e)
      }
    }
    // 合并，个人模块标记来源
    modules.value = [
      ...officialModules.map(m => ({ ...m, _source: 'official' })),
      ...personalModules.map(m => ({ ...m, _source: 'mine', name: '📌 ' + m.name }))
    ]

    // 已登录用户获取各模块熟练度进度
    if (token) {
      try {
        const statsRes = await getModuleMasteryStats()
        console.log('[调试] getModuleMasteryStats 完整响应:', JSON.stringify(statsRes))
        const moduleStats = (statsRes.data && statsRes.data.data) || []
        console.log('[调试] moduleStats 数据:', JSON.stringify(moduleStats))
        // 将进度关联到对应模块
        const statsMap = {}
        moduleStats.forEach(s => { statsMap[s.module_id] = s })
        console.log('[调试] statsMap:', JSON.stringify(statsMap))
        modules.value = modules.value.map(m => {
          const hasProgress = !!statsMap[m.id]
          console.log(`[调试] 模块 ${m.id}(${m.name}): 有进度=${hasProgress}`)
          return {
            ...m,
            _progress: statsMap[m.id] || null
          }
        })
        // 打印第一个模块的_progress
        if (modules.value.length > 0) {
          console.log('[调试] 第一个模块的_progress:', JSON.stringify(modules.value[0]._progress))
        }
      } catch (e) {
        console.log('获取模块熟练度统计失败(可忽略):', e)
      }
    } else {
      console.log('[调试] 未登录，不获取熟练度进度')
    }
  } catch (err) {
    console.error('加载模块失败:', err)
    modules.value = []
  }
}

// 保存速刷进度到 localStorage
const saveSpeedProgress = () => {
  if (!speedMode.value || speedQuestions.value.length === 0) return
  const progress = {
    moduleId: currentModuleId.value,
    moduleName: currentModuleName.value,
    questions: speedQuestions.value,
    index: speedIndex.value,
    known: speedKnown.value,
    vague: speedVague.value,
    unfamiliar: speedUnfamiliar.value,
    savedAt: Date.now()
  }
  localStorage.setItem(SPEED_PROGRESS_KEY, JSON.stringify(progress))
}

// 清除速刷进度
const clearSpeedProgress = () => {
  localStorage.removeItem(SPEED_PROGRESS_KEY)
}

// 恢复速刷进度
const restoreSpeedProgress = (progress) => {
  currentModuleId.value = progress.moduleId
  currentModuleName.value = progress.moduleName
  speedQuestions.value = progress.questions
  speedIndex.value = progress.index
  speedKnown.value = progress.known
  speedVague.value = progress.vague
  speedUnfamiliar.value = progress.unfamiliar
  speedShowAnswer.value = false
  currentRatedMastery.value = ''
  speedMode.value = true
  startTimer()
}

const startSpeedWithModule = async (module) => {
  try {
    let questions
    const scope = module._source === 'mine' ? 'mine' : 'official'
    const res = await getQuestions({ module_id: module.id, scope })
    questions = res.data.data || []

    if (questions.length === 0) {
      ElMessage.warning('该模块暂无题目')
      return
    }

    // 显示所有类型的题目
    let filtered = questions

    if (filtered.length === 0) {
      ElMessage.success('该模块所有题目都已评价，太棒了！')
      return
    }

    currentModuleName.value = module.name
    currentModuleId.value = module.id

    // 检查是否有该模块的保存进度，有则自动恢复
    const saved = localStorage.getItem(SPEED_PROGRESS_KEY)
    if (saved) {
      try {
        const progress = JSON.parse(saved)
        if (progress.moduleId === module.id) {
          // 有该模块的保存进度，自动恢复
          restoreSpeedProgress(progress)
          ElMessage.info('已恢复上次进度，点击「重刷」可从头开始')
          return
        }
      } catch (e) {
        // 解析失败则忽略，从头开始
        console.warn('进度解析失败，从头开始:', e)
      }
    }

    // 没有保存进度，从头开始
    speedQuestions.value = [...filtered].sort(() => Math.random() - 0.5)
    totalQuestionCount.value = speedQuestions.value.length
    speedIndex.value = 0
    speedShowAnswer.value = false
    speedKnown.value = 0
    speedVague.value = 0
    speedUnfamiliar.value = 0
    speedMode.value = true
    startTimer()
    // 保存进度
    saveSpeedProgress()
  } catch (err) {
    ElMessage.error('加载题目失败')
  }
}

// 重置滑动状态，防止下一题卡片残留偏移
const resetSwipeState = () => {
  swiping.value = false
  swipeDirection.value = ''
  touchStartX.value = 0
  touchStartY.value = 0
  touchCurrentX.value = 0
  touchCurrentY.value = 0
  swipeCompleted.value = false
}

const speedRate = async (rating) => {
  // 先重置滑动状态，防止下一题卡片残留 transform 偏移
  resetSwipeState()

  if (rating === 'known') speedKnown.value++
  else if (rating === 'vague') speedVague.value++
  else if (rating === 'unfamiliar') speedUnfamiliar.value++

  // 保存熟练度到后端
  try {
    const res = await saveMastery({
      question_id: currentSpeedQuestion.value.id,
      mastery: rating
    })
    // 更新 localStorage 中的 cultivation（修炼进度随刷题数实时更新）
    if (res.data && res.data.data && res.data.data.cultivation) {
      const userStr = localStorage.getItem('user')
      if (userStr) {
        try {
          const userData = JSON.parse(userStr)
          userData.cultivation = res.data.data.cultivation
          userData.questions_answered = res.data.data.questions_answered
          localStorage.setItem('user', JSON.stringify(userData))
          // 触发自定义事件，通知 App.vue 更新右上角修炼等级显示
          window.dispatchEvent(new CustomEvent('user-updated'))
        } catch {}
      }
    }
  } catch (err) {
    console.error('保存熟练度失败:', err)
  }

  // 从当前列表中移除已评价的题目
  speedQuestions.value.splice(speedIndex.value, 1)

  if (speedQuestions.value.length > 0) {
    // 索引调整（splice后后面的元素前移）
    if (speedIndex.value >= speedQuestions.value.length) {
      speedIndex.value = speedQuestions.value.length - 1
    }
    // 自动进入下一题
    speedShowAnswer.value = false
    speedRated.value = false
    currentRatedMastery.value = ''
  } else {
    // 所有题目评价完毕
    stopTimer()
    speedCompleteVisible.value = true
  }
  // 保存进度
  saveSpeedProgress()
}

const startTimer = () => {
  if (timerInterval) clearInterval(timerInterval)
  timerSeconds.value = 0
  timerInterval = setInterval(() => { timerSeconds.value++ }, 1000)
}

const stopTimer = () => {
  if (timerInterval) { clearInterval(timerInterval); timerInterval = null }
}

const skipQuestion = () => {
  // 先重置滑动状态，防止下一题卡片残留 transform 偏移
  resetSwipeState()
  // 跳过当前题目，从列表中移除，进入下一题
  speedQuestions.value.splice(speedIndex.value, 1)
  if (speedQuestions.value.length > 0) {
    if (speedIndex.value >= speedQuestions.value.length) {
      speedIndex.value = speedQuestions.value.length - 1
    }
    speedShowAnswer.value = false
    currentRatedMastery.value = ''
  } else {
    stopTimer()
    speedCompleteVisible.value = true
  }
  saveSpeedProgress()
}

const prevSpeed = () => {
  resetSwipeState()
  if (speedIndex.value > 0) {
    speedIndex.value--
    speedShowAnswer.value = false
    currentRatedMastery.value = ''
    saveSpeedProgress()
  }
}

const nextSpeed = () => {
  resetSwipeState()
  if (speedIndex.value < speedQuestions.value.length - 1) {
    speedIndex.value++
    speedShowAnswer.value = false
    currentRatedMastery.value = ''
    saveSpeedProgress()
  }
}

const exitSpeedMode = () => {
  stopTimer()
  speedCompleteVisible.value = false
  // 先保存进度再退出（下次可继续）
  saveSpeedProgress()
  speedMode.value = false
  // 刷新模块的熟练度统计
  fetchModules()
}

const continueSpeedMode = () => {
  // 继续当前进度，已评价的题目继续从列表中移除
  speedCompleteVisible.value = false
  ElMessage.success('继续刷题，已评价的题目已跳过')
}

const restartSpeedMode = () => {
  speedCompleteVisible.value = false
  // 重刷：清除该模块的保存进度，重新加载所有题目从头开始
  clearSpeedProgress()
  const mod = modules.value.find(m => m.id === currentModuleId.value)
  if (mod) {
    // 直接加载题目，不走 startSpeedWithModule 的进度检查
    loadModuleQuestions(mod)
  }
}

// 加载模块题目（不检查进度，强制从头开始）
const loadModuleQuestions = async (module) => {
  try {
    const scope = module._source === 'mine' ? 'mine' : 'official'
    const res = await getQuestions({ module_id: module.id, scope })
    const questions = res.data.data || []

    if (questions.length === 0) {
      ElMessage.warning('该模块暂无题目')
      return
    }

    currentModuleName.value = module.name
    currentModuleId.value = module.id
    speedQuestions.value = [...questions].sort(() => Math.random() - 0.5)
    totalQuestionCount.value = speedQuestions.value.length
    speedIndex.value = 0
    speedShowAnswer.value = false
    speedKnown.value = 0
    speedVague.value = 0
    speedUnfamiliar.value = 0
    speedMode.value = true
    startTimer()
    saveSpeedProgress()
  } catch (err) {
    ElMessage.error('加载题目失败')
  }
}

// 检查并保留旧的速刷进度（不再提示恢复，进入模块时自动恢复）
const checkSavedProgress = () => {
  // 保留进度，进入模块时自动恢复
  // 如果保存的进度超过7天，则清除
  const saved = localStorage.getItem(SPEED_PROGRESS_KEY)
  if (saved) {
    try {
      const progress = JSON.parse(saved)
      const daysOld = (Date.now() - progress.savedAt) / (1000 * 60 * 60 * 24)
      if (daysOld > 7) {
        localStorage.removeItem(SPEED_PROGRESS_KEY)
      }
    } catch (e) {
      localStorage.removeItem(SPEED_PROGRESS_KEY)
    }
  }
}

// 页面关闭/刷新前保存进度
const handleBeforeUnload = () => {
  saveSpeedProgress()
}

const handleCardClick = () => {
  // 如果正在滑动或刚完成滑动，不触发点击
  if (swiping.value || swipeCompleted.value) return
  // 点击卡片切换答案显示/隐藏
  speedShowAnswer.value = !speedShowAnswer.value
}

// ===== 鼠标拖拽支持（桌面端） =====
const onMouseDown = (e) => {
  touchStartX.value = e.clientX
  touchStartY.value = e.clientY
  touchCurrentX.value = e.clientX
  touchCurrentY.value = e.clientY
  swiping.value = true
  swipeDirection.value = ''
  // 绑定全局 mousemove/mouseup
  document.addEventListener('mousemove', onMouseMove)
  document.addEventListener('mouseup', onMouseUp)
}

const onMouseMove = (e) => {
  if (!swiping.value) return
  touchCurrentX.value = e.clientX
  touchCurrentY.value = e.clientY

  const dx = e.clientX - touchStartX.value
  const dy = e.clientY - touchStartY.value
  const absDx = Math.abs(dx)
  const absDy = Math.abs(dy)

  if (absDx > 30 || absDy > 30) {
    if (absDx > absDy) {
      swipeDirection.value = dx > 0 ? 'right' : 'left'
    } else if (dy < 0) {
      swipeDirection.value = 'up'
    } else if (dy > 0) {
      swipeDirection.value = 'down'
    } else {
      swipeDirection.value = ''
    }
  } else {
    swipeDirection.value = ''
  }
}

const onMouseUp = () => {
  if (!swiping.value) return

  // 解绑全局事件
  document.removeEventListener('mousemove', onMouseMove)
  document.removeEventListener('mouseup', onMouseUp)

  const dx = touchCurrentX.value - touchStartX.value
  const dy = touchCurrentY.value - touchStartY.value
  const absDx = Math.abs(dx)
  const absDy = Math.abs(dy)

  const isSwipe = (absDx > SWIPE_THRESHOLD || absDy > SWIPE_THRESHOLD)

  if (isSwipe) {
    if (absDx > absDy) {
      // 水平滑动
      if (speedShowAnswer.value) {
        // 答案已显示 → 评价
        if (dx > 0) {
          speedRate('known')
        } else {
          speedRate('unfamiliar')
        }
      } else {
        // 答案未显示 → 切换题目
        if (dx > 0) {
          prevSpeed()
        } else {
          nextSpeed()
        }
      }
    } else if (dy < 0) {
      // 上滑
      if (speedShowAnswer.value) {
        speedRate('vague')
      }
    } else if (dy > 0) {
      // 下滑
      if (speedShowAnswer.value) {
        skipQuestion()
      }
    }
    // speedRate/prevSpeed/nextSpeed/skipQuestion 内部已调用 resetSwipeState
    // 这里只需设置 swipeCompleted 防止触发 click
    swipeCompleted.value = true
    setTimeout(() => { swipeCompleted.value = false }, 150)
  } else {
    // 滑动不足阈值 → 立即关闭 swiping 让 click 事件能正常触发
    // 同时将坐标归零，卡片通过 CSS transition 平滑弹回
    swiping.value = false
    swipeDirection.value = ''
    touchStartX.value = 0
    touchStartY.value = 0
    touchCurrentX.value = 0
    touchCurrentY.value = 0
    return
  }
}

const onTouchStart = (e) => {
  const touch = e.touches[0]
  touchStartX.value = touch.clientX
  touchStartY.value = touch.clientY
  touchCurrentX.value = touch.clientX
  touchCurrentY.value = touch.clientY
  swiping.value = true
  swipeDirection.value = ''
}

const onTouchMove = (e) => {
  if (!swiping.value) return
  const touch = e.touches[0]
  touchCurrentX.value = touch.clientX
  touchCurrentY.value = touch.clientY

  const dx = touch.clientX - touchStartX.value
  const dy = touch.clientY - touchStartY.value
  const absDx = Math.abs(dx)
  const absDy = Math.abs(dy)

  // 判断滑动方向（水平优先）
  if (absDx > 30 || absDy > 30) {
    if (absDx > absDy) {
      swipeDirection.value = dx > 0 ? 'right' : 'left'
    } else if (dy < 0) {
      swipeDirection.value = 'up'
    } else if (dy > 0) {
      swipeDirection.value = 'down'
    } else {
      swipeDirection.value = ''
    }
  } else {
    swipeDirection.value = ''
  }
}

const onTouchEnd = (e) => {
  if (!swiping.value) return

  const dx = touchCurrentX.value - touchStartX.value
  const dy = touchCurrentY.value - touchStartY.value
  const absDx = Math.abs(dx)
  const absDy = Math.abs(dy)

  const isSwipe = (absDx > SWIPE_THRESHOLD || absDy > SWIPE_THRESHOLD)

  if (isSwipe) {
    if (absDx > absDy) {
      // 水平滑动
      if (speedShowAnswer.value) {
        // 答案已显示 → 评价
        if (dx > 0) {
          speedRate('known')
        } else {
          speedRate('unfamiliar')
        }
      } else {
        // 答案未显示 → 切换题目（手机端左右滑动切换）
        if (dx > 0) {
          prevSpeed()
        } else {
          nextSpeed()
        }
      }
    } else if (dy < 0) {
      // 上滑
      if (speedShowAnswer.value) {
        speedRate('vague')
      }
    } else if (dy > 0) {
      // 下滑
      if (speedShowAnswer.value) {
        skipQuestion()
      }
    }
    // speedRate/prevSpeed/nextSpeed/skipQuestion 内部已调用 resetSwipeState
    // 这里只需设置 swipeCompleted 防止触发 click
    swipeCompleted.value = true
    setTimeout(() => { swipeCompleted.value = false }, 150)
  } else {
    // 滑动不足阈值 → 先归零坐标让卡片通过 CSS transition 平滑弹回
    touchCurrentX.value = touchStartX.value
    touchCurrentY.value = touchStartY.value
    swipeDirection.value = ''
    // 延迟关闭 swiping，让 transition 有时间执行弹回动画
    setTimeout(() => {
      swiping.value = false
      touchStartX.value = 0
      touchStartY.value = 0
      touchCurrentX.value = 0
      touchCurrentY.value = 0
    }, 50)
    return
  }
}

onMounted(() => {
  fetchModules()
  checkSavedProgress()
  window.addEventListener('beforeunload', handleBeforeUnload)
})

onUnmounted(() => {
  stopTimer()
  // 组件销毁前保存进度（如通过侧边栏导航离开）
  saveSpeedProgress()
  window.removeEventListener('beforeunload', handleBeforeUnload)
  // 清理鼠标事件监听
  document.removeEventListener('mousemove', onMouseMove)
  document.removeEventListener('mouseup', onMouseUp)
})
</script>

<style scoped>
/* 速刷视图：允许模块选择页面滚动，速刷模式由 .speed-immersive 自身控制 overflow */
.speed-view {
  min-height: calc(100vh - 60px);
  overflow-y: auto;
  height: 100%;
}

/* ===== 选择模块 ===== */
.speed-start {
  padding: 16px 24px;
  max-width: 1200px;
  margin: 0 auto;
}
.start-header {
  text-align: center;
  margin-bottom: 16px;
}
.start-header h2 {
  font-size: 22px;
  margin: 0 0 4px;
  color: #1a1a1a;
  letter-spacing: 2px;
}
.start-desc {
  color: #888;
  font-size: 13px;
  margin: 0;
}

/* 模块卡片列表 - 紧凑布局 */
.module-cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 10px;
}
.module-card {
  cursor: pointer;
  transition: all 0.2s;
  border: 1px solid #e8e0d8 !important;
  border-radius: 6px !important;
}
.module-card :deep(.el-card__body) {
  padding: 12px 16px;
}
.module-card:hover {
  transform: translateY(-1px);
  box-shadow: 0 2px 10px rgba(214, 51, 132, 0.08) !important;
  border-color: #f0c8d8 !important;
}
.module-card-body {
  padding: 0;
}
.module-card-body .module-name {
  font-size: 14px;
  font-weight: 600;
  color: #1a1a1a;
  margin: 0 0 4px;
}
.module-card-body .module-desc {
  font-size: 11px;
  color: #888;
  margin: 0 0 6px;
  line-height: 1.3;
}
.module-progress {
  margin-bottom: 6px;
  font-size: 10px;
}
.progress-bar-wrap {
  width: 100%;
  height: 3px;
  background: #e8e4e0;
  border-radius: 2px;
  overflow: hidden;
  margin-bottom: 3px;
}
.progress-bar-fill {
  height: 100%;
  border-radius: 2px;
  transition: width 0.5s ease;
}
.progress-stats {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
.progress-stats span {
  font-weight: 500;
}
.progress-stats .prog-known { color: #67c23a; }
.progress-stats .prog-vague { color: #d63384; }
.progress-stats .prog-unfamiliar { color: #e6a23c; }
.progress-stats .prog-unrated { color: #c0c4cc; }
.progress-stats .prog-total { color: #909399; }
.module-actions {
  display: flex;
  gap: 4px;
}
/* ===== 沉浸式速刷 ===== */
.speed-immersive {
  display: flex;
  flex-direction: column;
  height: calc(100vh - 60px);
  background: #faf8f5;
  overflow: hidden;
  position: relative;
  padding-bottom: 80px;
}

/* 移动端速刷模式：修正高度计算，避免出现滚动条 */
@media (max-width: 767px) {
  .speed-immersive {
    height: calc(100vh - 50px - 44px - env(safe-area-inset-bottom, 0px));
  }
}

/* 顶部状态栏 - 缩窄到与导航栏一致 */
.speed-topbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 6px 12px;
  background: white;
  min-height: 36px;
  gap: 6px;
  border-bottom: 1px solid #e8e0d8;
}
.topbar-left {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  flex: 1;
}
.back-btn {
  font-size: 16px;
  flex-shrink: 0;
  color: #d63384;
}
.topbar-title {
  font-size: 14px;
  font-weight: 600;
  color: #1a1a1a;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
}
.topbar-right {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}
.topbar-count {
  font-size: 12px;
  color: #888;
  font-weight: 500;
  white-space: nowrap;
}
.topbar-btn {
  font-size: 11px !important;
  padding: 3px 8px !important;
  flex-shrink: 0;
}
.topbar-timer {
  font-size: 12px;
  color: #d63384;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

/* 进度条 - 更细 */
.speed-progress-bar {
  height: 2px;
  background: #e8e4e0;
}
.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #d63384, #e84393);
  transition: width 0.3s ease;
  border-radius: 0 2px 2px 0;
}

/* 统计条 - 缩窄 */
.speed-stats-bar {
  display: flex;
  justify-content: center;
  gap: 16px;
  padding: 6px 12px;
  background: white;
  border-bottom: 1px solid #f0ece8;
  flex-shrink: 0;
}
.stat-item {
  display: flex;
  align-items: center;
  gap: 3px;
  font-size: 12px;
}
.stat-icon {
  font-size: 13px;
}
.stat-known { color: #67c23a; }
.stat-vague { color: #d63384; }
.stat-unfamiliar { color: #e6a23c; }
.stat-forgot { color: #f56c6c; }
.stat-num {
  font-weight: 600;
}

/* 卡片区域 - 内容过长时允许垂直滚动 */
.card-area {
  flex: 1;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: 16px 24px;
  cursor: pointer;
  user-select: none;
  overflow-y: auto;
  overflow-x: hidden;
  min-height: 0;
}

/* 卡片区域滚动条样式 */
.card-area::-webkit-scrollbar {
  width: 4px;
}
.card-area::-webkit-scrollbar-thumb {
  background: #d0c8c0;
  border-radius: 2px;
}
.card-area::-webkit-scrollbar-track {
  background: transparent;
}

/* 手机端减少左右边距，充分利用屏幕宽度 */
@media (max-width: 768px) {
  .card-area {
    padding: 12px 8px;
  }
}

/* 题目卡片 - 添加 transform 过渡，确保滑动弹回平滑 */
.question-card {
  width: 100%;
  max-width: 800px;
  background: white;
  border-radius: 16px;
  padding: 24px 28px;
  box-shadow: 0 4px 24px rgba(0,0,0,0.06);
  transition: box-shadow 0.3s ease, transform 0.3s ease;
  will-change: transform;
  flex-shrink: 0;
  overflow-wrap: break-word;
  word-break: break-word;
  border: 1px solid #f0e8e0;
}

/* 手机端卡片减少内边距，充分利用屏幕宽度 */
@media (max-width: 768px) {
  .question-card {
    padding: 16px 12px;
  }
}
.card-type-badge {
  margin-bottom: 12px;
}
.card-question {
  font-size: 18px;
  line-height: 1.8;
  color: #303133;
  word-break: break-word;
  overflow-wrap: break-word;
  margin-bottom: 8px;
  max-height: none;
}
.answer-section {
  margin-top: 8px;
}
.answer-label {
  font-size: 14px;
  color: #909399;
  margin-bottom: 8px;
  font-weight: 600;
}
.answer-text {
  font-size: 18px;
  font-weight: 600;
  line-height: 1.6;
  color: #303133;
  word-break: break-word;
  overflow-wrap: break-word;
  max-height: none;
}
.tap-hint {
  text-align: center;
  padding: 20px 0;
  color: #c0c4cc;
  font-size: 15px;
}
.tap-hint span {
  animation: pulse 2s infinite;
}
@keyframes pulse {
  0%, 100% { opacity: 0.5; }
  50% { opacity: 1; }
}
.answer-options {
  margin-top: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.answer-option {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: 14px;
  color: #606266;
  padding: 8px 12px;
  background: #f8f9fa;
  border-radius: 8px;
  line-height: 1.5;
}
.option-key {
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: #f0f2f5;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: bold;
  flex-shrink: 0;
  font-size: 13px;
}
.option-key.option-correct {
  background: #67c23a;
  color: white;
}

/* 底部操作区 - 固定定位，始终可见 */
.bottom-bar {
  background: white;
  border-top: 1px solid #e8e0d8;
  flex-shrink: 0;
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  z-index: 1000;
  padding-bottom: env(safe-area-inset-bottom, 0);
}
.rating-bar {
  display: flex;
  gap: 6px;
  padding: 10px 12px;
}
.nav-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
}
.nav-btn {
  flex: 1;
  height: 48px;
  font-size: 16px;
  border-radius: 12px;
}
.nav-rated {
  flex: 1;
  text-align: center;
}
.rated-badge {
  display: inline-block;
  padding: 6px 16px;
  border-radius: 20px;
  font-size: 14px;
  font-weight: 600;
}
.rated-known { background: #f0f9eb; color: #67c23a; }
.rated-vague { background: #fdf2f8; color: #d63384; }
.rated-unfamiliar { background: #fdf6ec; color: #e6a23c; }
.rated-forgot { background: #fef0f0; color: #f56c6c; }
.rating-btn {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 6px 6px;
  border: 1.5px solid #e8e0d8;
  border-radius: 8px;
  background: white;
  cursor: pointer;
  transition: all 0.2s;
  min-height: 42px;
}
.rating-btn:hover {
  transform: translateY(-1px);
}
.rating-icon {
  font-size: 18px;
  margin-bottom: 1px;
}
.rating-label {
  font-size: 12px;
  font-weight: 700;
}
.rating-desc {
  font-size: 11px;
  color: #909399;
  margin-top: 2px;
}
.rating-known { border-color: #67c23a; }
.rating-known .rating-icon, .rating-known .rating-label { color: #67c23a; }
.rating-known:hover { background: #f0f9eb; }

.rating-vague { border-color: #d63384; }
.rating-vague .rating-icon, .rating-vague .rating-label { color: #d63384; }
.rating-vague:hover { background: #fdf2f8; }

.rating-unfamiliar { border-color: #e6a23c; }
.rating-unfamiliar .rating-icon, .rating-unfamiliar .rating-label { color: #e6a23c; }
.rating-unfamiliar:hover { background: #fdf6ec; }

.rating-forgot { border-color: #f56c6c; }
.rating-forgot .rating-icon, .rating-forgot .rating-label { color: #f56c6c; }
.rating-forgot:hover { background: #fef0f0; }

.rating-skip { border-color: #c0c4cc; }
.rating-skip .rating-icon, .rating-skip .rating-label { color: #909399; }
.rating-skip:hover { background: #f5f7fa; border-color: #909399; }

/* 完成弹窗 */
.complete-content {
  text-align: center;
  padding: 16px 0;
}
.complete-emoji {
  font-size: 48px;
  margin-bottom: 12px;
}
.complete-title {
  font-size: 22px;
  margin: 0 0 8px;
  color: #303133;
}
.complete-subtitle {
  font-size: 14px;
  color: #909399;
  margin: 0 0 24px;
}
.complete-stats {
  display: flex;
  justify-content: center;
  gap: 20px;
  margin-bottom: 20px;
}
.complete-stat {
  text-align: center;
}
.cs-num {
  font-size: 28px;
  font-weight: bold;
}
.cs-known { color: #67c23a; }
.cs-vague { color: #409eff; }
.cs-unfamiliar { color: #e6a23c; }
.cs-forgot { color: #f56c6c; }
.cs-label {
  font-size: 12px;
  color: #909399;
  margin-top: 4px;
}
.complete-rate {
  font-size: 16px;
  color: #606266;
}
.rate-value {
  font-size: 24px;
  font-weight: bold;
}
.complete-actions {
  display: flex;
  gap: 12px;
  justify-content: center;
}

/* ===== 滑动手势样式 ===== */
.swipe-indicators {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  pointer-events: none;
  z-index: 10;
}
.swipe-indicator {
  position: absolute;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  font-size: 14px;
  font-weight: 600;
  opacity: 0;
  transition: opacity 0.2s;
}
.swipe-indicator.active {
  opacity: 1;
}
.swipe-indicator .swipe-icon {
  font-size: 32px;
}
.swipe-indicator.swipe-left {
  left: 20px;
  top: 50%;
  transform: translateY(-50%);
  color: #e6a23c;
}
.swipe-indicator.swipe-right {
  right: 20px;
  top: 50%;
  transform: translateY(-50%);
  color: #67c23a;
}
.swipe-indicator.swipe-up {
  top: 16px;
  left: 50%;
  transform: translateX(-50%);
  color: #409eff;
}
.swipe-indicator.swipe-down {
  bottom: 16px;
  left: 50%;
  transform: translateX(-50%);
  color: #909399;
}

/* 选项答案高亮 */
.answer-option.option-show-answer {
  background: #f0f9eb;
  border: 1px solid #67c23a;
}

/* 卡片滑动状态 */
.question-card.swiping {
  transition: none !important;
}
.question-card.swipe-left {
  box-shadow: 0 0 20px rgba(230, 162, 60, 0.3);
}
.question-card.swipe-right {
  box-shadow: 0 0 20px rgba(103, 194, 58, 0.3);
}
.question-card.swipe-up {
  box-shadow: 0 0 20px rgba(64, 158, 255, 0.3);
}
/* ===== 移动端适配 ===== */
@media (max-width: 768px) {
  .speed-start {
    padding: 16px;
  }
  .start-header h2 {
    font-size: 22px;
  }
  .module-card :deep(.el-card__body) {
    padding: 10px 12px;
  }
  .module-icon {
    width: 40px;
    height: 40px;
    font-size: 16px;
    border-radius: 10px;
  }
  .module-info {
    margin-left: 12px;
  }
  .module-name {
    font-size: 14px;
  }
  .module-desc {
    font-size: 12px;
  }
  .progress-stats {
    gap: 6px;
    font-size: 11px;
  }
  .progress-stats span {
    font-size: 11px;
  }

  /* 沉浸式速刷 */
  .speed-immersive {
    height: calc(100vh - 50px);
  }
  .speed-topbar {
    padding: 5px 10px;
  }
  .topbar-title {
    font-size: 13px;
  }
  .topbar-count {
    font-size: 11px;
  }
  .speed-stats-bar {
    gap: 10px;
    padding: 5px 10px;
    flex-wrap: wrap;
    justify-content: flex-start;
  }
  .stat-item {
    font-size: 11px;
  }
  .card-area {
    padding: 16px;
  }
  .question-card {
    padding: 20px;
    border-radius: 12px;
  }
  .card-question {
    font-size: 17px;
  }
  .answer-text {
    font-size: 17px;
  }
  .rating-bar {
    padding: 8px;
    gap: 4px;
  }
  .rating-btn {
    padding: 8px 6px;
    min-height: 48px;
    border-radius: 8px;
  }
  .rating-icon {
    font-size: 20px;
    margin-bottom: 2px;
  }
  .rating-label {
    font-size: 12px;
  }
  .rating-desc {
    font-size: 10px;
  }
  .nav-bar {
    padding: 12px;
    gap: 8px;
  }
  .nav-btn {
    height: 42px;
    font-size: 14px;
    border-radius: 10px;
  }
  .complete-stats {
    gap: 12px;
  }
  .cs-num {
    font-size: 22px;
  }
}

@media (max-width: 480px) {
  .speed-start {
    padding: 12px;
  }
  .start-header h2 {
    font-size: 18px;
  }
  .start-desc {
    font-size: 12px;
  }
  .review-filter {
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
    padding: 10px 12px;
  }
  .module-grid {
    gap: 8px;
  }
  .module-card {
    padding: 10px 12px;
    border-radius: 10px;
  }
  .module-icon {
    width: 36px;
    height: 36px;
    font-size: 14px;
    border-radius: 8px;
  }
  .module-info {
    margin-left: 10px;
  }
  .module-name {
    font-size: 13px;
  }
  .module-desc {
    font-size: 11px;
    margin-top: 2px;
  }
  .module-progress {
    margin-top: 6px;
  }
  .progress-bar-wrap {
    height: 5px;
  }
  .progress-stats {
    gap: 4px;
    font-size: 10px;
  }
  .progress-stats span {
    font-size: 10px;
  }

  /* 沉浸式速刷 - 小屏 */
  .speed-topbar {
    padding: 4px 8px;
  }
  .topbar-title {
    font-size: 12px;
  }
  .topbar-count {
    font-size: 10px;
  }
  .topbar-btn {
    font-size: 10px !important;
    padding: 2px 6px !important;
  }
  .topbar-timer {
    font-size: 11px;
    margin-right: 6px;
  }
  .speed-stats-bar {
    gap: 6px;
    padding: 4px 8px;
  }
  .stat-item {
    font-size: 10px;
  }
  .card-area {
    padding: 12px;
  }
  .question-card {
    padding: 16px;
    border-radius: 10px;
  }
  .card-question {
    font-size: 15px;
    line-height: 1.6;
  }
  .answer-text {
    font-size: 15px;
  }
  .answer-option {
    font-size: 13px;
    padding: 6px 10px;
  }
  .tap-hint {
    font-size: 13px;
    padding: 12px 0;
  }
  .rating-bar {
    padding: 6px;
    gap: 3px;
  }
  .rating-btn {
    padding: 6px 4px;
    min-height: 42px;
    border-radius: 6px;
    border-width: 1.5px;
  }
  .rating-icon {
    font-size: 16px;
    margin-bottom: 1px;
  }
  .rating-label {
    font-size: 11px;
  }
  .rating-desc {
    display: none;
  }
  .nav-bar {
    padding: 8px 10px;
    gap: 6px;
  }
  .nav-btn {
    height: 38px;
    font-size: 13px;
    border-radius: 8px;
  }
  .complete-content {
    padding: 8px 0;
  }
  .complete-emoji {
    font-size: 36px;
  }
  .complete-title {
    font-size: 18px;
  }
  .complete-stats {
    gap: 8px;
    flex-wrap: wrap;
  }
  .cs-num {
    font-size: 18px;
  }
  .cs-label {
    font-size: 10px;
  }
  .complete-rate {
    font-size: 14px;
  }
  .rate-value {
    font-size: 20px;
  }
  .complete-actions {
    flex-direction: column;
    gap: 8px;
  }
  .complete-actions .el-button {
    width: 100%;
  }
}
</style>
