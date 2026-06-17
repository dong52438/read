<template>
  <div class="review-view">
    <div class="page-header">
      <h2>🔄 待复习</h2>
      <div style="display:flex;align-items:center;gap:12px">
        <el-select
          v-model="selectedModuleId"
          placeholder="全部模块"
          clearable
          size="small"
          @change="fetchData"
          popper-class="module-select-popper"
          class="module-select-auto"
        >
          <el-option label="全部模块" :value="null" />
          <el-option
            v-for="m in modules"
            :key="m.id"
            :label="m.name"
            :value="m.id"
          />
        </el-select>
        <el-tag v-if="reviewStats.due_count > 0" type="warning" size="large">
          {{ reviewStats.due_count }} 道题待复习
        </el-tag>
      </div>
    </div>

    <!-- 复习统计 -->
    <el-row :gutter="16" style="margin-bottom:20px">
      <el-col :span="6">
        <el-card shadow="never" class="stat-card">
          <div class="stat-num" style="color:#e6a23c">{{ reviewStats.due_count }}</div>
          <div class="stat-label">到期待复习</div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card shadow="never" class="stat-card">
          <div class="stat-num" style="color:#67c23a">{{ reviewStats.today_count }}</div>
          <div class="stat-label">今日已复习</div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card shadow="never" class="stat-card">
          <div class="stat-num" style="color:#409eff">{{ masteredCount }}</div>
          <div class="stat-label">已掌握</div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card shadow="never" class="stat-card">
          <div class="stat-num" style="color:#909399">{{ totalMastery }}</div>
          <div class="stat-label">总记录</div>
        </el-card>
      </el-col>
    </el-row>

    <!-- 艾宾浩斯等级分布 -->
    <el-card shadow="never" style="margin-bottom:20px" v-if="reviewStats.level_stats && reviewStats.level_stats.length > 0">
      <template #header><span>📊 记忆等级分布（艾宾浩斯曲线）</span></template>
      <div class="level-bars">
        <div v-for="ls in reviewStats.level_stats" :key="ls.review_level" class="level-bar-item">
          <span class="level-name">{{ reviewStats.level_names[ls.review_level] || '未知' }}</span>
          <el-progress
            :percentage="Math.round(ls.count / totalMastery * 100) || 0"
            :stroke-width="16"
            :color="levelColor(ls.review_level)"
            style="flex:1;margin:0 12px"
          />
          <span class="level-count">{{ ls.count }}道</span>
        </div>
      </div>
    </el-card>

    <!-- 待复习题目列表 -->
    <el-card shadow="never">
      <template #header>
        <div style="display:flex;justify-content:space-between;align-items:center">
          <span>📋 待复习题目</span>
          <el-button v-if="reviewQuestions.length > 0" type="primary" @click="startReview">
            开始复习 ({{ reviewQuestions.length }}道)
          </el-button>
        </div>
      </template>

      <el-table :data="reviewQuestions" stripe style="width:100%" v-loading="loading">
        <el-table-column prop="content" label="题目" min-width="300" show-overflow-tooltip />
        <el-table-column label="题型" width="80">
          <template #default="scope">
            <el-tag :type="typeTag(scope.row.type)" size="small">{{ typeLabel(scope.row.type) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="模块" width="120">
          <template #default="scope">{{ scope.row.module_name }}</template>
        </el-table-column>
        <el-table-column label="等级" width="120">
          <template #default="scope">
            <el-tag size="small" :type="levelTagType(scope.row.review_level)">
              Lv.{{ scope.row.review_level }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="到期时间" width="160">
          <template #default="scope">
            <span :class="{ 'overdue': isOverdue(scope.row.next_review_at) }">
              {{ formatTime(scope.row.next_review_at) }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="已复习" width="80">
          <template #default="scope">{{ scope.row.review_count }}次</template>
        </el-table-column>
        <el-table-column label="答案" width="150">
          <template #default="scope">
            <el-button v-if="!showAnswers[scope.row.question_id]" type="primary" link size="small" @click="showAnswers[scope.row.question_id] = true">显示答案</el-button>
            <span v-else class="answer-text">{{ scope.row.answer }}</span>
          </template>
        </el-table-column>
      </el-table>

      <el-empty v-if="!loading && reviewQuestions.length === 0" description="暂无待复习的题目，继续加油学习吧！" />
    </el-card>

    <!-- 复习对话框 -->
    <el-dialog v-model="reviewDialogVisible" title="复习模式" width="600px" :close-on-click-modal="false">
      <div v-if="currentReviewQ" class="review-dialog">
        <div class="review-progress">
          剩余 {{ reviewQuestions.length }} 道题
        </div>
        <div class="review-content">{{ currentReviewQ.content }}</div>
        <div v-if="currentReviewQ.type === 'choice' && reviewOptions" class="review-options">
          <div v-for="(val, key) in reviewOptions" :key="key" class="review-option">
            <span class="option-key">{{ key }}</span>
            <span>{{ val }}</span>
          </div>
        </div>
        <div v-if="showReviewAnswer" class="review-answer">
          <strong>答案：</strong>{{ currentReviewQ.answer }}
        </div>
      </div>
      <template #footer>
        <div v-if="!showReviewAnswer">
          <el-button @click="showReviewAnswer = true" type="primary">查看答案</el-button>
        </div>
        <div v-else style="display:flex;gap:12px;justify-content:center">
          <el-button type="danger" @click="rateReview('forgot')">✗ 忘记了</el-button>
          <el-button type="warning" @click="rateReview('unfamiliar')">△ 不熟</el-button>
          <el-button type="info" @click="rateReview('vague')">◐ 模糊</el-button>
          <el-button type="success" @click="rateReview('known')">✓ 认识</el-button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { getReviewQuestions, getReviewStats, saveMastery, getModules } from '../api'

const loading = ref(false)
const reviewQuestions = ref([])
const showAnswers = reactive({})
const reviewStats = reactive({ due_count: 0, today_count: 0, level_stats: [], level_names: [] })
const modules = ref([])
const selectedModuleId = ref(null)

const reviewDialogVisible = ref(false)
const reviewIndex = ref(0)
const showReviewAnswer = ref(false)

const currentReviewQ = computed(() => reviewQuestions.value[reviewIndex.value] || null)
const reviewOptions = computed(() => {
  if (!currentReviewQ.value?.options) return null
  try {
    return typeof currentReviewQ.value.options === 'string'
      ? JSON.parse(currentReviewQ.value.options)
      : currentReviewQ.value.options
  } catch { return null }
})

const masteredCount = computed(() => {
  const ls = reviewStats.level_stats.find(l => l.review_level === 7)
  return ls ? ls.count : 0
})
const totalMastery = computed(() => {
  return (reviewStats.level_stats || []).reduce((sum, l) => sum + l.count, 0)
})

const typeLabel = (type) => ({ choice: '选择题', judge: '判断题', essay: '场景题' })[type] || type
const typeTag = (type) => ({ choice: 'primary', judge: 'success', essay: 'warning' })[type] || ''

const levelColor = (level) => {
  const colors = ['#f56c6c', '#e6a23c', '#e6a23c', '#409eff', '#409eff', '#67c23a', '#67c23a', '#67c23a']
  return colors[level] || '#909399'
}
const levelTagType = (level) => {
  const types = ['danger', 'warning', 'warning', '', '', 'success', 'success', 'success']
  return types[level] || 'info'
}

const isOverdue = (dateStr) => {
  if (!dateStr) return false
  return new Date(dateStr) < new Date()
}

const formatTime = (dateStr) => {
  if (!dateStr) return '-'
  return new Date(dateStr).toLocaleString('zh-CN')
}

const fetchModules = async () => {
  try {
    const res = await getModules({ scope: 'all' })
    if (res.data.code === 200) {
      modules.value = res.data.data
    }
  } catch (err) {
    console.error(err)
  }
}

const fetchData = async () => {
  loading.value = true
  try {
    const params = {}
    if (selectedModuleId.value) {
      params.module_id = selectedModuleId.value
    }
    const [reviewRes, statsRes] = await Promise.all([
      getReviewQuestions(params),
      getReviewStats()
    ])
    if (reviewRes.data.code === 200) {
      reviewQuestions.value = reviewRes.data.data
    }
    if (statsRes.data.code === 200) {
      Object.assign(reviewStats, statsRes.data.data)
    }
  } catch (err) {
    console.error(err)
  } finally {
    loading.value = false
  }
}

const startReview = () => {
  if (reviewQuestions.value.length === 0) return
  reviewIndex.value = 0
  showReviewAnswer.value = false
  reviewDialogVisible.value = true
}

const rateReview = async (mastery) => {
  if (!currentReviewQ.value) return
  try {
    await saveMastery({ question_id: currentReviewQ.value.question_id, mastery })
    // 从当天复习列表中移除当前题目（已处理，重新计算下次复习时间）
    reviewQuestions.value.splice(reviewIndex.value, 1)
    if (reviewQuestions.value.length > 0) {
      // 索引不变（splice后后面的元素前移）
      if (reviewIndex.value >= reviewQuestions.value.length) {
        reviewIndex.value = reviewQuestions.value.length - 1
      }
      showReviewAnswer.value = false
    } else {
      // 当天复习全部完成
      reviewDialogVisible.value = false
      ElMessage.success('今日复习全部完成！')
      fetchData()
    }
  } catch (err) {
    ElMessage.error('保存失败')
  }
}

onMounted(() => {
  fetchModules()
  fetchData()
})
</script>

<style scoped>
.review-view { padding: 20px; }
.page-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; }
.page-header h2 { margin: 0; color: #1a1a1a; }
.stat-card { text-align: center; border: 1px solid #f0e8e0; }
.stat-num { font-size: 28px; font-weight: bold; color: #d63384; }
.stat-label { font-size: 13px; color: #909399; margin-top: 4px; }

.level-bars { display: flex; flex-direction: column; gap: 10px; }
.level-bar-item { display: flex; align-items: center; }
.level-name { width: 100px; font-size: 13px; color: #606266; flex-shrink: 0; }
.level-count { width: 40px; text-align: right; font-size: 13px; color: #909399; flex-shrink: 0; }

.overdue { color: #f56c6c; font-weight: 600; }
.answer-text { color: #67c23a; font-weight: 600; }

.review-dialog { padding: 16px 0; }
.review-progress { text-align: center; color: #909399; margin-bottom: 16px; }
.review-content { font-size: 18px; line-height: 1.6; margin-bottom: 20px; color: #1a1a1a; }
.review-options { display: flex; flex-direction: column; gap: 8px; margin-bottom: 16px; }
.review-option { display: flex; align-items: center; gap: 10px; padding: 8px 12px; background: #faf8f5; border-radius: 6px; border: 1px solid #f0e8e0; }
.option-key { width: 28px; height: 28px; border-radius: 50%; background: #e8e4e0; display: flex; align-items: center; justify-content: center; font-weight: bold; font-size: 14px; }
.review-answer { padding: 12px 16px; background: #f0f9eb; border-left: 3px solid #67c23a; border-radius: 4px; color: #1a1a1a; font-size: 16px; font-weight: 600; }
</style>
