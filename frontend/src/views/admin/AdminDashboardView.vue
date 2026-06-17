<template>
  <div class="admin-dashboard">
    <h2>📊 管理控制台</h2>
    <el-row :gutter="20" style="margin-bottom:20px">
      <el-col :span="4">
        <el-card shadow="hover">
          <div class="stat-card">
            <div class="stat-value" style="color:#409eff">{{ stats.userCount || 0 }}</div>
            <div class="stat-label">注册用户</div>
          </div>
        </el-card>
      </el-col>
      <el-col :span="4">
        <el-card shadow="hover">
          <div class="stat-card">
            <div class="stat-value" style="color:#67c23a">{{ stats.moduleCount || 0 }}</div>
            <div class="stat-label">系统模块</div>
          </div>
        </el-card>
      </el-col>
      <el-col :span="4">
        <el-card shadow="hover">
          <div class="stat-card">
            <div class="stat-value" style="color:#e6a23c">{{ stats.questionCount || 0 }}</div>
            <div class="stat-label">系统题目</div>
          </div>
        </el-card>
      </el-col>
      <el-col :span="4">
        <el-card shadow="hover">
          <div class="stat-card">
            <div class="stat-value" style="color:#9b59b6">{{ stats.userModuleCount || 0 }}</div>
            <div class="stat-label">个人模块</div>
          </div>
        </el-card>
      </el-col>
      <el-col :span="4">
        <el-card shadow="hover">
          <div class="stat-card">
            <div class="stat-value" style="color:#1abc9c">{{ stats.userQuestionCount || 0 }}</div>
            <div class="stat-label">个人题目</div>
          </div>
        </el-card>
      </el-col>
      <el-col :span="4">
        <el-card shadow="hover">
          <div class="stat-card">
            <div class="stat-value" style="color:#f56c6c">{{ stats.answerCount || 0 }}</div>
            <div class="stat-label">总答题数</div>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <el-row :gutter="20">
      <el-col :span="12">
        <el-card shadow="never">
          <template #header><span>系统题库</span></template>
          <div class="quick-actions">
            <el-button type="primary" @click="$router.push('/admin/modules')">📦 系统模块管理</el-button>
            <el-button type="success" @click="$router.push('/admin/questions')">📖 系统题库管理</el-button>
          </div>
        </el-card>
      </el-col>
      <el-col :span="12">
        <el-card shadow="never">
          <template #header><span>个人题库</span></template>
          <div class="quick-actions">
            <el-button type="warning" @click="$router.push('/admin/user-modules')">👥 个人模块管理</el-button>
            <el-button type="info" @click="$router.push('/admin/user-questions')">📚 个人题库管理</el-button>
          </div>
        </el-card>
      </el-col>
    </el-row>
    <el-row :gutter="20" style="margin-top:20px">
      <el-col :span="12">
        <el-card shadow="never">
          <template #header><span>系统管理</span></template>
          <div class="quick-actions">
            <el-button type="warning" @click="$router.push('/admin/users')">👤 用户管理</el-button>
            <el-button type="info" @click="$router.push('/admin/stats')">📊 系统统计</el-button>
            <el-button type="danger" @click="$router.push('/admin/feedback')">💬 建议反馈</el-button>
          </div>
        </el-card>
      </el-col>
      <el-col :span="12">
        <el-card shadow="never">
          <template #header><span>系统信息</span></template>
          <el-descriptions :column="1" border>
            <el-descriptions-item label="系统版本">v2.0.0</el-descriptions-item>
            <el-descriptions-item label="后端框架">Node.js + Express</el-descriptions-item>
            <el-descriptions-item label="前端框架">Vue 3 + Element Plus</el-descriptions-item>
            <el-descriptions-item label="数据库">MySQL</el-descriptions-item>
          </el-descriptions>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { getModules, getQuestions } from '../../api'

const stats = ref({
  userCount: 0,
  moduleCount: 0,
  questionCount: 0,
  userModuleCount: 0,
  userQuestionCount: 0,
  answerCount: 0
})

onMounted(async () => {
  try {
    const modRes = await getModules({ scope: 'official' })
    stats.value.moduleCount = modRes.data.data.length

    const qRes = await getQuestions({ scope: 'official', page_size: 1 })
    stats.value.questionCount = qRes.data.total || 0

    // 个人题库统计
    const userModRes = await getModules({ scope: 'all' })
    const allModules = userModRes.data.data || []
    stats.value.userModuleCount = allModules.filter(m => m.user_id != null).length
    stats.value.userCount = new Set(allModules.filter(m => m.user_id != null).map(m => m.user_id)).size || 0

    const userQRes = await getQuestions({ scope: 'all', page_size: 1 })
    stats.value.userQuestionCount = userQRes.data.total || 0
  } catch {}
})
</script>

<style scoped>
.admin-dashboard {
  padding: 20px;
}
.admin-dashboard h2 {
  margin: 0 0 20px 0;
}
.stat-card {
  text-align: center;
  padding: 10px 0;
}
.stat-value {
  font-size: 32px;
  font-weight: bold;
}
.stat-label {
  font-size: 14px;
  color: #909399;
  margin-top: 8px;
}
.quick-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
</style>
