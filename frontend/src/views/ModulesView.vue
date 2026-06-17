<template>
  <div class="modules-view">
    <div class="page-header">
      <h2>{{ viewTitle }}</h2>
      <el-button v-if="isAdmin && currentScope === 'official'" type="primary" @click="showAddDialog">➕ 新增模块</el-button>
    </div>

    <!-- 模块卡片列表 -->
    <div class="module-cards">
      <el-card
        v-for="m in modules"
        :key="m.id"
        class="module-card"
        shadow="hover"
      >
        <div class="module-card-body">
          <h3 class="module-name">{{ m.name }}</h3>
          <p v-if="currentScope === 'all' && m.owner_name" class="module-owner">
            👤 {{ m.owner_name }}
          </p>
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
            <el-button type="primary" size="small" @click="goToQuestions(m.id)">
              浏览题目
            </el-button>
            <el-button v-if="isAdmin" type="warning" size="small" @click="showEditDialog(m)">
              编辑
            </el-button>
            <el-button v-if="isAdmin" type="danger" size="small" @click="handleDelete(m)">
              删除
            </el-button>
          </div>
        </div>
      </el-card>
    </div>

    <el-empty v-if="modules.length === 0" description="暂无模块数据" />

    <!-- 新增/编辑模块对话框 -->
    <el-dialog v-model="dialogVisible" :title="isEdit ? '编辑模块' : '新增模块'" width="500px">
      <el-form :model="form" label-width="80px">
        <el-form-item label="模块名称" required>
          <el-input v-model="form.name" placeholder="请输入模块名称" />
        </el-form-item>
        <el-form-item label="模块简介">
          <el-input v-model="form.description" type="textarea" :rows="3" placeholder="请输入模块简介（可选）" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleSubmit">
          {{ isEdit ? '保存修改' : '确认添加' }}
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted, computed, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getModules, addModule, updateModule, deleteModule, getModuleMasteryStats } from '../api'

const router = useRouter()
const route = useRoute()
const modules = ref([])

// 根据路由路径和 query 判断当前 scope
const currentScope = computed(() => {
  if (route.path.includes('/admin/user-modules')) return 'all'
  return route.query.scope || 'official'
})
const viewTitle = computed(() => {
  if (currentScope.value === 'all') return '👥 个人模块管理'
  if (currentScope.value === 'mine') return '📚 我的模块'
  return '📦 系统模块管理'
})
const dialogVisible = ref(false)
const isEdit = ref(false)
const editId = ref(null)
const submitting = ref(false)

// 判断当前用户是否为管理员
const isAdmin = computed(() => {
  try {
    const user = JSON.parse(localStorage.getItem('user') || '{}')
    return user.role === 'admin'
  } catch {
    return false
  }
})

// ===== 进度辅助函数 =====
const getProgressPercent = (progress) => {
  if (!progress || progress.total_questions === 0) return 0
  return Math.round((progress.evaluated_questions / progress.total_questions) * 100)
}
const getUnratedCount = (progress) => {
  if (!progress) return 0
  return progress.total_questions - progress.evaluated_questions
}
const getProgressGradient = (progress) => {
  if (!progress || progress.total_questions === 0) return '#e4e7ed'
  const pct = progress.evaluated_questions / progress.total_questions
  if (pct >= 0.8) return 'linear-gradient(90deg, #67c23a, #85ce61)'
  if (pct >= 0.5) return 'linear-gradient(90deg, #409eff, #66b1ff)'
  if (pct >= 0.2) return 'linear-gradient(90deg, #e6a23c, #f0c78a)'
  return 'linear-gradient(90deg, #909399, #c0c4cc)'
}

const form = ref({
  name: '',
  description: ''
})

const fetchModules = async () => {
  const scope = currentScope.value
  const res = await getModules({ scope })
  modules.value = res.data.data || []

  // 官方模块：已登录用户获取各模块熟练度进度
  if (scope === 'official') {
    const token = localStorage.getItem('token')
    if (token) {
      try {
        const statsRes = await getModuleMasteryStats()
        const moduleStats = (statsRes.data && statsRes.data.data) || []
        const statsMap = {}
        moduleStats.forEach(s => { statsMap[s.module_id] = s })
        modules.value = modules.value.map(m => ({
          ...m,
          _progress: statsMap[m.id] || null
        }))
      } catch (e) {
        console.log('获取模块熟练度统计失败(可忽略):', e)
      }
    }
  }
}

// 监听路由 query 变化重新加载
watch(() => route.query.scope, () => { fetchModules() })

const goToQuestions = (moduleId) => {
  const scope = currentScope.value
  if (scope === 'all') {
    router.push({ path: '/admin/user-questions', query: { module_id: moduleId, scope: 'all' } })
  } else if (scope === 'mine') {
    router.push({ path: '/my/questions', query: { module_id: moduleId, scope: 'mine' } })
  } else {
    router.push({ path: '/questions', query: { module_id: moduleId } })
  }
}

const showAddDialog = () => {
  isEdit.value = false
  editId.value = null
  form.value = { name: '', description: '' }
  dialogVisible.value = true
}

const showEditDialog = (module) => {
  isEdit.value = true
  editId.value = module.id
  form.value = { name: module.name, description: module.description || '' }
  dialogVisible.value = true
}

const handleSubmit = async () => {
  if (!form.value.name.trim()) {
    ElMessage.warning('请输入模块名称')
    return
  }

  submitting.value = true
  try {
    if (isEdit.value) {
      await updateModule(editId.value, form.value)
      ElMessage.success('修改成功')
    } else {
      await addModule(form.value)
      ElMessage.success('添加成功')
    }
    dialogVisible.value = false
    fetchModules()
  } catch (err) {
    ElMessage.error(err.message || '操作失败')
  } finally {
    submitting.value = false
  }
}

const handleDelete = async (module) => {
  try {
    await ElMessageBox.confirm(
      `确定要删除模块"${module.name}"吗？该模块下的所有题目也会被删除，此操作不可撤销。`,
      '删除确认',
      { confirmButtonText: '确认删除', cancelButtonText: '取消', type: 'warning' }
    )
    const res = await deleteModule(module.id)
    ElMessage.success(res.data.message)
    fetchModules()
  } catch (err) {
    if (err !== 'cancel') {
      ElMessage.error(err.message || '删除失败')
    }
  }
}

onMounted(fetchModules)
</script>

<style scoped>
.modules-view {
  padding: 20px;
}
.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}
.page-header h2 {
  margin: 0;
  color: #1a1a1a;
}
.module-cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 16px;
}
.module-card {
  transition: transform 0.2s, box-shadow 0.2s;
  border: 1px solid #f0e8e0;
}
.module-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.08);
  border-color: #d63384;
}
.module-card-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.module-name {
  margin: 0;
  font-size: 18px;
  color: #1a1a1a;
}
.module-owner {
  margin: 0;
  font-size: 13px;
  color: #e6a23c;
  font-weight: 500;
}
.module-desc {
  margin: 0;
  font-size: 14px;
  color: #909399;
  line-height: 1.5;
  min-height: 42px;
}
.module-progress {
  margin-top: 4px;
  font-size: 12px;
}
.progress-bar-wrap {
  width: 100%;
  height: 6px;
  background: #e8e4e0;
  border-radius: 3px;
  overflow: hidden;
  margin-bottom: 6px;
}
.progress-bar-fill {
  height: 100%;
  border-radius: 3px;
  transition: width 0.5s ease;
}
.progress-stats {
  display: flex;
  gap: 10px;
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
  gap: 8px;
  margin-top: 8px;
  flex-wrap: wrap;
}

/* ===== 移动端适配 ===== */
@media (max-width: 768px) {
  .modules-view {
    padding: 12px;
  }
  .page-header {
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
    margin-bottom: 16px;
  }
  .page-header h2 {
    font-size: 18px;
  }
  .module-cards {
    grid-template-columns: 1fr;
    gap: 12px;
  }
  .module-card-body {
    gap: 10px;
  }
  .module-name {
    font-size: 16px;
  }
  .module-desc {
    font-size: 13px;
    min-height: auto;
  }
  .progress-stats {
    gap: 6px;
    font-size: 11px;
  }
  .progress-stats span {
    font-size: 11px;
  }
  .module-actions {
    gap: 6px;
  }
  .module-actions .el-button {
    font-size: 12px;
    padding: 8px 12px;
  }
}

@media (max-width: 480px) {
  .modules-view {
    padding: 8px;
  }
  .module-card {
    border-radius: 8px;
  }
  .module-card-body {
    gap: 8px;
  }
  .module-name {
    font-size: 15px;
  }
  .module-desc {
    font-size: 12px;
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
  .module-actions {
    flex-direction: column;
    gap: 4px;
  }
  .module-actions .el-button {
    width: 100%;
    font-size: 12px;
    padding: 8px 12px;
  }
}
</style>
