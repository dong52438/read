<template>
  <div class="admin-stats-view">
    <div class="page-header">
      <h2>系统统计</h2>
    </div>

    <!-- 总览卡片 -->
    <el-row :gutter="20" class="stats-row">
      <el-col :span="6" v-for="item in overviewCards" :key="item.label">
        <el-card shadow="never">
          <div class="stat-item">
            <div class="stat-value" :style="{ color: item.color }">{{ item.value }}</div>
            <div class="stat-label">{{ item.label }}</div>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <!-- 各模块题目数量 -->
    <el-card shadow="never" class="section-card">
      <template #header><span>各模块题目数量</span></template>
      <el-table :data="moduleStats" stripe style="width:100%">
        <el-table-column prop="id" label="ID" width="60" />
        <el-table-column prop="name" label="模块名称" />
        <el-table-column prop="question_count" label="题目数量" width="120" />
        <el-table-column label="占比" width="200">
          <template #default="scope">
            <el-progress
              :percentage="totalQuestions > 0 ? Math.round(scope.row.question_count / totalQuestions * 100) : 0"
              :stroke-width="12"
            />
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <!-- 做题量排行榜 -->
    <el-card shadow="never" class="section-card">
      <template #header><span>做题量排行榜（前10名）</span></template>
      <el-table :data="leaderboard" stripe style="width:100%">
        <el-table-column label="排名" width="80">
          <template #default="scope">
            <span :class="['rank', scope.$index < 3 ? 'rank-top' : '']">{{ scope.$index + 1 }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="nickname" label="昵称" />
        <el-table-column prop="phone" label="手机号" width="130" />
        <el-table-column prop="answer_count" label="做题数" width="100" />
        <el-table-column prop="correct_count" label="正确数" width="100" />
        <el-table-column label="正确率" width="100">
          <template #default="scope">{{ scope.row.accuracy }}%</template>
        </el-table-column>
      </el-table>
      <el-empty v-if="leaderboard.length === 0" description="暂无数据" />
    </el-card>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { getAdminStatsOverview, getAdminStatsModules, getAdminLeaderboard } from '../../api'

const overview = ref({})
const moduleStats = ref([])
const leaderboard = ref([])

const totalQuestions = computed(() => moduleStats.value.reduce((sum, m) => sum + (m.question_count || 0), 0))

const overviewCards = computed(() => [
  { label: '总用户数', value: overview.value.totalUsers || 0, color: '#409eff' },
  { label: '总题目数', value: overview.value.totalQuestions || 0, color: '#67c23a' },
  { label: '总模块数', value: overview.value.totalModules || 0, color: '#e6a23c' },
  { label: '今日新增用户', value: overview.value.todayUsers || 0, color: '#f56c6c' },
])

const fetchData = async () => {
  try {
    const [overviewRes, modulesRes, leaderboardRes] = await Promise.all([
      getAdminStatsOverview(),
      getAdminStatsModules(),
      getAdminLeaderboard()
    ])
    overview.value = overviewRes.data.data
    moduleStats.value = modulesRes.data.data
    leaderboard.value = leaderboardRes.data.data
  } catch (err) {
    console.error('获取统计数据失败:', err)
  }
}

onMounted(fetchData)
</script>

<style scoped>
.admin-stats-view { padding: 20px; }
.page-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; }
.page-header h2 { margin: 0; }
.stats-row { margin-bottom: 20px; }
.stat-item { text-align: center; padding: 10px 0; }
.stat-value { font-size: 32px; font-weight: bold; }
.stat-label { font-size: 14px; color: #909399; margin-top: 4px; }
.section-card { margin-bottom: 20px; }
.rank { display: inline-block; width: 28px; height: 28px; line-height: 28px; text-align: center; border-radius: 50%; font-weight: bold; }
.rank-top { background: #409eff; color: #fff; }
</style>
