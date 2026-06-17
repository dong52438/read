<template>
  <div class="progress-view">
    <div class="page-header">
      <h2>学习进度</h2>
    </div>

    <!-- 总体统计 -->
    <el-row :gutter="20" class="stats-row">
      <el-col :span="8">
        <el-card shadow="never">
          <div class="stat-item">
            <div class="stat-value">{{ stats.overall.total_answers }}</div>
            <div class="stat-label">总答题数</div>
          </div>
        </el-card>
      </el-col>
      <el-col :span="8">
        <el-card shadow="never">
          <div class="stat-item">
            <div class="stat-value" style="color:#67c23a">{{ stats.overall.correct_count }}</div>
            <div class="stat-label">正确数</div>
          </div>
        </el-card>
      </el-col>
      <el-col :span="8">
        <el-card shadow="never">
          <div class="stat-item">
            <div class="stat-value" :style="{ color: accuracyColor }">{{ stats.overall.accuracy }}%</div>
            <div class="stat-label">正确率</div>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <!-- 各模块进度 -->
    <el-card shadow="never" class="section-card">
      <template #header><span>各模块学习进度</span></template>
      <div v-for="item in progressData" :key="item.module_id" class="progress-item">
        <div class="progress-header">
          <span class="progress-name">{{ item.module_name }}</span>
          <span class="progress-info">
            {{ item.answered_questions }}/{{ item.total_questions }} 题
            <span :style="{ color: item.accuracy >= 60 ? '#67c23a' : '#e6a23c' }">
              ({{ item.accuracy }}%)
            </span>
          </span>
        </div>
        <el-progress
          :percentage="item.progress"
          :color="item.progress === 100 ? '#67c23a' : '#409eff'"
          :stroke-width="12"
          :format="() => item.progress + '%'"
        />
      </div>
      <el-empty v-if="progressData.length === 0" description="暂无学习数据" />
    </el-card>

    <!-- 答题历史 -->
    <el-card shadow="never" class="section-card">
      <template #header>
        <span>答题历史</span>
        <el-select v-model="historyFilter.module_id" placeholder="全部模块" clearable size="small" style="margin-left:16px" @change="fetchHistory" popper-class="module-select-popper" class="module-select-auto">
          <el-option v-for="m in modules" :key="m.id" :label="m.name" :value="m.id" />
        </el-select>
      </template>
      <el-table :data="historyRecords" stripe style="width:100%" v-loading="historyLoading">
        <el-table-column label="题目" min-width="250" show-overflow-tooltip>
          <template #default="scope">
            <span>{{ scope.row.question_content }}</span>
          </template>
        </el-table-column>
        <el-table-column label="你的答案" width="120" show-overflow-tooltip>
          <template #default="scope">{{ scope.row.selected_answer }}</template>
        </el-table-column>
        <el-table-column label="正确答案" width="120" show-overflow-tooltip>
          <template #default="scope">{{ scope.row.correct_answer }}</template>
        </el-table-column>
        <el-table-column label="结果" width="80">
          <template #default="scope">
            <el-tag :type="scope.row.is_correct ? 'success' : 'danger'" size="small">
              {{ scope.row.is_correct ? '正确' : '错误' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="时间" width="170">
          <template #default="scope">{{ scope.row.created_at }}</template>
        </el-table-column>
      </el-table>
      <div v-if="historyTotal > historyPageSize" class="pagination-wrap">
        <el-pagination
          v-model:current-page="historyPage"
          :page-size="historyPageSize"
          :total="historyTotal"
          layout="prev, pager, next"
          @current-change="fetchHistory"
        />
      </div>
    </el-card>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { getAnswerStats, getProgress, getAnswerHistory, getModules } from '../api'

const modules = ref([])
const stats = ref({ overall: { total_answers: 0, correct_count: 0, accuracy: 0 }, module_stats: [] })
const progressData = ref([])
const historyRecords = ref([])
const historyLoading = ref(false)
const historyPage = ref(1)
const historyPageSize = 20
const historyTotal = ref(0)
const historyFilter = ref({ module_id: null })

const accuracyColor = computed(() => {
  const acc = stats.value.overall.accuracy
  if (acc >= 80) return '#67c23a'
  if (acc >= 60) return '#e6a23c'
  return '#f56c6c'
})

const fetchModules = async () => {
  const res = await getModules()
  modules.value = res.data.data
}

const fetchStats = async () => {
  const res = await getAnswerStats()
  stats.value = res.data.data
}

const fetchProgress = async () => {
  const res = await getProgress()
  progressData.value = res.data.data
}

const fetchHistory = async () => {
  historyLoading.value = true
  try {
    const params = { page: historyPage.value, page_size: historyPageSize }
    if (historyFilter.value.module_id) params.module_id = historyFilter.value.module_id
    const res = await getAnswerHistory(params)
    historyRecords.value = res.data.data.records
    historyTotal.value = res.data.data.total
  } finally {
    historyLoading.value = false
  }
}

onMounted(() => {
  fetchModules()
  fetchStats()
  fetchProgress()
  fetchHistory()
})
</script>

<style scoped>
.progress-view { padding: 20px; }
.page-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; }
.page-header h2 { margin: 0; color: #1a1a1a; }
.stats-row { margin-bottom: 20px; }
.stat-item { text-align: center; padding: 10px 0; }
.stat-value { font-size: 32px; font-weight: bold; color: #d63384; }
.stat-label { font-size: 14px; color: #909399; margin-top: 4px; }
.section-card { margin-bottom: 20px; border: 1px solid #f0e8e0; }
.progress-item { margin-bottom: 20px; }
.progress-item:last-child { margin-bottom: 0; }
.progress-header { display: flex; justify-content: space-between; margin-bottom: 8px; }
.progress-name { font-weight: 500; color: #1a1a1a; }
.progress-info { font-size: 13px; color: #909399; }
.pagination-wrap { display: flex; justify-content: center; margin-top: 16px; }
</style>
