<template>
  <div class="trash-view">
    <div class="page-header">
      <h2>🗑️ 回收站</h2>
      <div class="header-actions">
        <el-button type="warning" @click="handleCleanTrash" :loading="cleaning">🧹 清理过期题目</el-button>
      </div>
    </div>

    <el-alert
      title="回收站中的题目将在删除后 10 天自动永久删除，请及时恢复需要保留的题目。"
      type="warning"
      show-icon
      :closable="false"
      style="margin-bottom:16px"
    />

    <!-- 批量操作 -->
    <div class="batch-toolbar" v-if="selectedIds.length > 0">
      <span class="batch-info">已选 <strong>{{ selectedIds.length }}</strong> 题</span>
      <el-button type="primary" size="small" @click="handleRestoreSelected">♻️ 批量恢复</el-button>
      <el-button type="danger" size="small" @click="handlePermanentDeleteSelected">💥 彻底删除</el-button>
      <el-button type="primary" link @click="clearSelection">取消选择</el-button>
    </div>

    <!-- 题目列表 -->
    <el-table
      :data="questions"
      stripe
      style="width:100%"
      @selection-change="handleSelectionChange"
      v-loading="loading"
    >
      <el-table-column type="selection" width="50" />
      <el-table-column label="#" width="60">
        <template #default="scope">
          <span class="question-number-badge">{{ scope.row.sort_order || scope.row.id }}</span>
        </template>
      </el-table-column>
      <el-table-column label="题型" width="80">
        <template #default="scope">
          <el-tag :type="typeTag(scope.row.type)" size="small">{{ typeLabel(scope.row.type) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="content" label="题目内容" min-width="250" show-overflow-tooltip />
      <el-table-column prop="module_name" label="所属模块" width="120" />
      <el-table-column label="删除时间" width="170">
        <template #default="scope">{{ formatTime(scope.row.deleted_at) }}</template>
      </el-table-column>
      <el-table-column label="剩余天数" width="100">
        <template #default="scope">
          <el-tag :type="scope.row.days_remaining <= 3 ? 'danger' : 'warning'" size="small">
            {{ scope.row.days_remaining > 0 ? scope.row.days_remaining + '天' : '即将过期' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="160" fixed="right">
        <template #default="scope">
          <el-button type="primary" link size="small" @click="handleRestore([scope.row.id])">♻️ 恢复</el-button>
          <el-button type="danger" link size="small" @click="handlePermanentDelete([scope.row.id])">彻底删除</el-button>
        </template>
      </el-table-column>
    </el-table>

    <el-empty v-if="!loading && questions.length === 0" description="回收站为空" />
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getTrashQuestions, restoreQuestions, permanentDeleteQuestions, cleanTrash } from '../api'

const questions = ref([])
const loading = ref(false)
const cleaning = ref(false)
const selectedIds = ref([])

const typeLabel = (type) => {
  const map = { choice: '选择题', judge: '判断题', essay: '场景题' }
  return map[type] || type
}

const typeTag = (type) => {
  const map = { choice: 'primary', judge: 'success', essay: 'warning' }
  return map[type] || ''
}

const formatTime = (dateStr) => {
  if (!dateStr) return ''
  const d = new Date(dateStr)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

const handleSelectionChange = (selection) => {
  selectedIds.value = selection.map(row => row.id)
}

const clearSelection = () => {
  selectedIds.value = []
}

const fetchTrash = async () => {
  loading.value = true
  try {
    const res = await getTrashQuestions()
    questions.value = res.data.data || []
  } catch (err) {
    ElMessage.error('获取回收站失败')
  } finally {
    loading.value = false
  }
}

const handleRestore = async (ids) => {
  try {
    await ElMessageBox.confirm(`确定要恢复选中的 ${ids.length} 道题目吗？`, '恢复确认', {
      confirmButtonText: '确定恢复', cancelButtonText: '取消', type: 'info'
    })
    const res = await restoreQuestions(ids)
    ElMessage.success(res.data.message)
    fetchTrash()
  } catch (err) {
    if (err !== 'cancel') ElMessage.error(err.message || '恢复失败')
  }
}

const handleRestoreSelected = () => {
  if (selectedIds.value.length === 0) return
  handleRestore(selectedIds.value)
}

const handlePermanentDelete = async (ids) => {
  try {
    await ElMessageBox.confirm(`确定要彻底删除选中的 ${ids.length} 道题目吗？此操作不可撤销！`, '彻底删除', {
      confirmButtonText: '彻底删除', cancelButtonText: '取消', type: 'error'
    })
    const res = await permanentDeleteQuestions(ids)
    ElMessage.success(res.data.message)
    fetchTrash()
  } catch (err) {
    if (err !== 'cancel') ElMessage.error(err.message || '删除失败')
  }
}

const handlePermanentDeleteSelected = () => {
  if (selectedIds.value.length === 0) return
  handlePermanentDelete(selectedIds.value)
}

const handleCleanTrash = async () => {
  cleaning.value = true
  try {
    const res = await cleanTrash()
    ElMessage.success(res.data.message)
    fetchTrash()
  } catch (err) {
    ElMessage.error(err.message || '清理失败')
  } finally {
    cleaning.value = false
  }
}

onMounted(fetchTrash)
</script>

<style scoped>
.trash-view {
  padding: 20px;
}
.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}
.page-header h2 {
  margin: 0;
  color: #1a1a1a;
}
.batch-toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  margin-bottom: 16px;
  background: #fdf6ec;
  border: 1px solid #faecd8;
  border-radius: 4px;
}
.batch-info {
  font-size: 14px;
  color: #e6a23c;
}
.batch-info strong {
  font-size: 16px;
}
</style>
