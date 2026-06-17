<template>
  <div class="feedback-admin">
    <div class="page-header">
      <h2>💬 留言板管理</h2>
    </div>

    <el-table :data="feedbackList" stripe style="width:100%" v-loading="loading">
      <el-table-column prop="id" label="ID" width="60" />
      <el-table-column label="置顶" width="60">
        <template #default="scope">
          <el-tag v-if="scope.row.is_pinned" size="small" type="danger">📌</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="用户" width="120">
        <template #default="scope">
          {{ scope.row.nickname || '未知用户' }}
        </template>
      </el-table-column>
      <el-table-column prop="content" label="留言内容" min-width="300" show-overflow-tooltip />
      <el-table-column label="回复数" width="80">
        <template #default="scope">
          <el-tag size="small">{{ (scope.row.replies || []).length }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="时间" width="180">
        <template #default="scope">{{ formatTime(scope.row.created_at) }}</template>
      </el-table-column>
      <el-table-column label="操作" width="180" fixed="right">
        <template #default="scope">
          <el-button type="primary" link size="small" @click="viewReplies(scope.row)">回复</el-button>
          <el-button
            :type="scope.row.is_pinned ? 'warning' : 'default'"
            link
            size="small"
            @click="handleTogglePin(scope.row)"
          >
            {{ scope.row.is_pinned ? '取消置顶' : '置顶' }}
          </el-button>
          <el-button type="danger" link size="small" @click="handleDelete(scope.row)">删除</el-button>
        </template>
      </el-table-column>
    </el-table>

    <el-empty v-if="!loading && feedbackList.length === 0" description="暂无留言" />

    <!-- 查看回复对话框 -->
    <el-dialog v-model="replyDialogVisible" :title="'回复列表 - 留言 #' + currentMsg?.id" width="600px">
      <div v-if="currentMsg" class="original-msg">
        <strong>{{ currentMsg.nickname }}：</strong>
        <p>{{ currentMsg.content }}</p>
      </div>
      <el-divider />
      <div v-if="currentMsg && currentMsg.replies && currentMsg.replies.length > 0">
        <div v-for="reply in currentMsg.replies" :key="reply.id" class="reply-item">
          <div class="reply-header">
            <strong>{{ reply.nickname }}</strong>
            <span class="reply-time">{{ formatTime(reply.created_at) }}</span>
            <el-button type="danger" link size="small" @click="handleDeleteReply(reply)">删除</el-button>
          </div>
          <div class="reply-content">{{ reply.content }}</div>
        </div>
      </div>
      <el-empty v-else description="暂无回复" />
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getFeedbackList, deleteFeedback, deleteFeedbackReply, pinFeedback } from '../../api'

const feedbackList = ref([])
const loading = ref(false)
const replyDialogVisible = ref(false)
const currentMsg = ref(null)

const formatTime = (dateStr) => {
  if (!dateStr) return ''
  return new Date(dateStr).toLocaleString('zh-CN')
}

const fetchData = async () => {
  loading.value = true
  try {
    const res = await getFeedbackList()
    if (res.data.code === 200) {
      feedbackList.value = res.data.data
    }
  } catch (err) {
    ElMessage.error('加载失败')
  } finally {
    loading.value = false
  }
}

const viewReplies = (row) => {
  currentMsg.value = row
  replyDialogVisible.value = true
}

const handleDelete = async (row) => {
  try {
    await ElMessageBox.confirm('确定删除这条留言？', '确认', { type: 'warning' })
    await deleteFeedback(row.id)
    feedbackList.value = feedbackList.value.filter(f => f.id !== row.id)
    ElMessage.success('已删除')
  } catch (err) {
    if (err !== 'cancel') ElMessage.error('删除失败')
  }
}

const handleDeleteReply = async (reply) => {
  try {
    await ElMessageBox.confirm('确定删除这条回复？', '确认', { type: 'warning' })
    await deleteFeedbackReply(reply.id)
    // 刷新
    fetchData()
    ElMessage.success('已删除')
  } catch (err) {
    if (err !== 'cancel') ElMessage.error('删除失败')
  }
}

const handleTogglePin = async (msg) => {
  try {
    const newPinned = !msg.is_pinned
    await pinFeedback(msg.id, newPinned)
    ElMessage.success(newPinned ? '已置顶' : '已取消置顶')
    fetchData()
  } catch (err) {
    ElMessage.error(err.message || '操作失败')
  }
}

onMounted(fetchData)
</script>

<style scoped>
.feedback-admin {
  padding: 20px;
}
.page-header h2 {
  margin: 0 0 20px;
}
.original-msg {
  background: #f5f7fa;
  padding: 12px;
  border-radius: 6px;
  margin-bottom: 8px;
}
.original-msg p {
  margin: 8px 0 0;
  white-space: pre-wrap;
}
.reply-item {
  padding: 10px 0;
  border-bottom: 1px solid #ebeef5;
}
.reply-item:last-child {
  border-bottom: none;
}
.reply-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}
.reply-time {
  font-size: 12px;
  color: #909399;
  flex: 1;
}
.reply-content {
  font-size: 14px;
  color: #303133;
  white-space: pre-wrap;
}
</style>
