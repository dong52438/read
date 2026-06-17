<template>
  <div class="feedback-view">
    <div class="page-header">
      <h2>💬 留言板</h2>
      <el-button type="primary" @click="showNewMessage = true">
        <el-icon><EditPen /></el-icon> 发布留言
      </el-button>
    </div>

    <!-- 发布留言 -->
    <el-card v-if="showNewMessage" shadow="hover" class="new-message-card">
      <el-input
        v-model="newContent"
        type="textarea"
        :rows="3"
        placeholder="写下你想说的话..."
        maxlength="2000"
        show-word-limit
      />
      <div class="new-message-actions">
        <el-button @click="showNewMessage = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleSubmit">发布</el-button>
      </div>
    </el-card>

    <!-- 留言列表 -->
    <div class="message-list" v-loading="loading">
      <div v-for="msg in messages" :key="msg.id" class="message-item" :class="{ 'is-pinned': msg.is_pinned }">
        <div class="message-header">
          <el-avatar :size="36" class="msg-avatar" :src="msg.avatar || ''">
            {{ !msg.avatar ? msg.nickname.charAt(0) : '' }}
          </el-avatar>
          <div class="msg-meta">
            <span class="msg-nickname">
              <el-tag v-if="msg.is_pinned" size="small" type="danger" class="pin-tag">📌 置顶</el-tag>
              {{ msg.nickname }}
              <CultivationLevel v-if="msg.cultivation" :cultivation="msg.cultivation" size="small" />
            </span>
            <span class="msg-time">{{ formatTime(msg.created_at) }}</span>
          </div>
          <el-button
            v-if="isAdmin"
            text
            type="warning"
            size="small"
            class="msg-pin-btn"
            @click="handleTogglePin(msg)"
          >
            {{ msg.is_pinned ? '取消置顶' : '置顶' }}
          </el-button>
          <el-button
            v-if="isOwner(msg.user_id)"
            text
            type="danger"
            size="small"
            class="msg-delete-btn"
            @click="handleDeleteMessage(msg)"
          >
            删除
          </el-button>
        </div>
        <div class="message-content">{{ msg.content }}</div>

        <!-- 回复列表（支持嵌套回复） -->
        <div v-if="msg.replies && msg.replies.length > 0" class="reply-list">
          <div v-for="reply in msg.replies" :key="reply.id" class="reply-item">
            <el-avatar :size="20" class="reply-avatar" :src="reply.avatar || ''">
              {{ !reply.avatar ? reply.nickname.charAt(0) : '' }}
            </el-avatar>
            <span class="reply-nickname">{{ reply.nickname }}</span>
            <CultivationLevel v-if="reply.cultivation" :cultivation="reply.cultivation" size="small" />
            <span v-if="reply.parent_nickname" class="reply-at">回复 <span class="reply-at-name">@{{ reply.parent_nickname }}</span></span>
            <span class="reply-colon">：</span>
            <span class="reply-content">{{ reply.content }}</span>
            <span class="reply-time">{{ formatTime(reply.created_at) }}</span>
            <el-button
              text
              type="primary"
              size="small"
              class="reply-reply-btn"
              @click="startNestedReply(msg.id, reply)"
            >
              回复
            </el-button>
            <el-button
              v-if="isOwner(reply.user_id)"
              text
              type="danger"
              size="small"
              class="reply-delete-btn"
              @click="handleDeleteReply(reply)"
            >
              删除
            </el-button>
          </div>
        </div>

        <!-- 回复输入框（主留言） -->
        <div class="reply-input-area">
          <el-input
            v-model="replyInputs[msg.id]"
            placeholder="输入回复..."
            size="small"
            class="reply-input"
            @keyup.enter="handleReply(msg.id)"
          />
          <el-button
            type="primary"
            size="small"
            :loading="replyingId === msg.id"
            @click="handleReply(msg.id)"
          >
            回复
          </el-button>
        </div>

        <!-- 嵌套回复输入框（回复某条回复） -->
        <div v-if="nestedReplyTarget && nestedReplyTarget.feedbackId === msg.id" class="nested-reply-input-area">
          <el-input
            v-model="nestedReplyInput"
            :placeholder="'回复 @' + nestedReplyTarget.nickname + '...'"
            size="small"
            class="reply-input"
            @keyup.enter="handleNestedReply(msg.id)"
          />
          <el-button size="small" @click="cancelNestedReply">取消</el-button>
          <el-button
            type="primary"
            size="small"
            :loading="nestedReplying"
            @click="handleNestedReply(msg.id)"
          >
            回复
          </el-button>
        </div>
      </div>

      <el-empty v-if="!loading && messages.length === 0" description="暂无留言，快来发布第一条吧！" />
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted, onUnmounted, computed } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { EditPen } from '@element-plus/icons-vue'
import { getFeedbackList, submitFeedback, replyFeedback, deleteFeedback, deleteFeedbackReply, pinFeedback } from '../api'
import CultivationLevel from '../components/CultivationLevel.vue'

const loading = ref(false)
const messages = ref([])
const showNewMessage = ref(false)
const newContent = ref('')
const submitting = ref(false)
const replyingId = ref(null)
const replyInputs = reactive({})

// 嵌套回复相关
const nestedReplyTarget = ref(null) // { feedbackId, replyId, nickname }
const nestedReplyInput = ref('')
const nestedReplying = ref(false)

const currentUser = computed(() => {
  try {
    return JSON.parse(localStorage.getItem('user') || '{}')
  } catch {
    return {}
  }
})

const isAdmin = computed(() => currentUser.value.role === 'admin')

const isOwner = (userId) => {
  return currentUser.value.id === userId || currentUser.value.role === 'admin'
}

const formatTime = (dateStr) => {
  if (!dateStr) return ''
  const d = new Date(dateStr)
  const now = new Date()
  const diff = now - d
  // 今天显示时间
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
  }
  // 昨天
  const yesterday = new Date(now)
  yesterday.setDate(yesterday.getDate() - 1)
  if (d.toDateString() === yesterday.toDateString()) {
    return '昨天 ' + d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
  }
  // 今年
  if (d.getFullYear() === now.getFullYear()) {
    return d.toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
  }
  return d.toLocaleString('zh-CN')
}

const fetchMessages = async () => {
  // 保存当前正在输入的回复内容，防止自动刷新时丢失
  const savedReplyInputs = { ...replyInputs }
  loading.value = true
  try {
    const res = await getFeedbackList()
    if (res.data.code === 200) {
      messages.value = res.data.data
    }
  } catch (err) {
    ElMessage.error('加载留言失败')
  } finally {
    loading.value = false
    // 恢复之前正在输入的回复内容
    Object.keys(savedReplyInputs).forEach((key) => {
      if (savedReplyInputs[key] && !replyInputs[key]) {
        replyInputs[key] = savedReplyInputs[key]
      }
    })
  }
}

const handleSubmit = async () => {
  if (!newContent.value.trim()) {
    ElMessage.warning('请输入留言内容')
    return
  }
  submitting.value = true
  try {
    await submitFeedback({ content: newContent.value.trim() })
    ElMessage.success('留言已发布！')
    newContent.value = ''
    showNewMessage.value = false
    fetchMessages()
  } catch (err) {
    ElMessage.error(err.message || '发布失败')
  } finally {
    submitting.value = false
  }
}

const handleReply = async (feedbackId) => {
  const content = replyInputs[feedbackId]
  if (!content || !content.trim()) return

  replyingId.value = feedbackId
  try {
    await replyFeedback(feedbackId, { content: content.trim() })
    ElMessage.success('回复成功')
    replyInputs[feedbackId] = ''
    fetchMessages()
  } catch (err) {
    ElMessage.error(err.message || '回复失败')
  } finally {
    replyingId.value = null
  }
}

// 开始嵌套回复（回复某条回复）
const startNestedReply = (feedbackId, reply) => {
  nestedReplyTarget.value = {
    feedbackId,
    replyId: reply.id,
    nickname: reply.nickname
  }
  nestedReplyInput.value = ''
}

// 取消嵌套回复
const cancelNestedReply = () => {
  nestedReplyTarget.value = null
  nestedReplyInput.value = ''
}

// 提交嵌套回复
const handleNestedReply = async (feedbackId) => {
  if (!nestedReplyInput.value.trim()) return
  if (!nestedReplyTarget.value) return

  nestedReplying.value = true
  try {
    await replyFeedback(feedbackId, {
      content: nestedReplyInput.value.trim(),
      parent_reply_id: nestedReplyTarget.value.replyId
    })
    ElMessage.success('回复成功')
    nestedReplyInput.value = ''
    nestedReplyTarget.value = null
    fetchMessages()
  } catch (err) {
    ElMessage.error(err.message || '回复失败')
  } finally {
    nestedReplying.value = false
  }
}

const handleDeleteMessage = async (msg) => {
  try {
    await ElMessageBox.confirm('确定删除这条留言？', '确认', { type: 'warning' })
    await deleteFeedback(msg.id)
    ElMessage.success('已删除')
    fetchMessages()
  } catch (err) {
    if (err !== 'cancel') ElMessage.error('删除失败')
  }
}

const handleDeleteReply = async (reply) => {
  try {
    await ElMessageBox.confirm('确定删除这条回复？', '确认', { type: 'warning' })
    await deleteFeedbackReply(reply.id)
    ElMessage.success('已删除')
    fetchMessages()
  } catch (err) {
    if (err !== 'cancel') ElMessage.error('删除失败')
  }
}

const handleTogglePin = async (msg) => {
  try {
    const newPinned = !msg.is_pinned
    await pinFeedback(msg.id, newPinned)
    ElMessage.success(newPinned ? '已置顶' : '已取消置顶')
    fetchMessages()
  } catch (err) {
    ElMessage.error(err.message || '操作失败')
  }
}

let refreshTimer = null

onMounted(() => {
  fetchMessages()
  // 每30秒自动刷新留言列表
  refreshTimer = setInterval(fetchMessages, 30000)
})

onUnmounted(() => {
  if (refreshTimer) {
    clearInterval(refreshTimer)
    refreshTimer = null
  }
})
</script>

<style scoped>
.feedback-view {
  padding: 20px;
  max-width: 800px;
  margin: 0 auto;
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

.new-message-card {
  margin-bottom: 20px;
  padding: 8px;
  border: 1px solid #f0e8e0;
}
.new-message-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 12px;
}

.message-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.message-item {
  background: #fff;
  border-radius: 8px;
  padding: 16px;
  box-shadow: 0 1px 4px rgba(0,0,0,0.06);
  transition: box-shadow 0.2s;
  border: 1px solid #f0e8e0;
}
.message-item:hover {
  box-shadow: 0 2px 8px rgba(0,0,0,0.08);
  border-color: #e8e0d8;
}
.message-item.is-pinned {
  background: linear-gradient(135deg, #fef8e7 0%, #fff8e1 100%);
  border: 1px solid #f5d742;
  box-shadow: 0 2px 8px rgba(245, 215, 66, 0.15);
}

.message-header {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
}
.pin-tag {
  margin-right: 4px;
}
.msg-pin-btn {
  flex-shrink: 0;
}
.msg-avatar {
  background: linear-gradient(135deg, #d63384 0%, #e84393 100%);
  color: #fff;
  flex-shrink: 0;
}
.msg-meta {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.msg-nickname {
  font-weight: 600;
  font-size: 14px;
  color: #1a1a1a;
}
.msg-time {
  font-size: 12px;
  color: #909399;
}
.msg-delete-btn {
  flex-shrink: 0;
}

.message-content {
  font-size: 15px;
  line-height: 1.6;
  color: #1a1a1a;
  white-space: pre-wrap;
  word-break: break-word;
  padding: 0 0 12px 46px;
}

.reply-list {
  margin: 8px 0 8px 46px;
  padding: 8px 12px;
  background: #faf8f5;
  border-radius: 6px;
  border: 1px solid #f0e8e0;
}
.reply-item {
  padding: 4px 0;
  font-size: 14px;
  line-height: 1.5;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
}
.reply-avatar {
  flex-shrink: 0;
  background: linear-gradient(135deg, #d63384 0%, #e84393 100%);
  color: #fff;
  font-size: 10px;
}
.reply-nickname {
  font-weight: 600;
  color: #d63384;
  white-space: nowrap;
}
.reply-at {
  font-size: 12px;
  color: #909399;
  white-space: nowrap;
}
.reply-at-name {
  color: #e6a23c;
  font-weight: 500;
}
.reply-colon {
  color: #1a1a1a;
}
.reply-content {
  color: #1a1a1a;
  word-break: break-word;
}
.reply-time {
  font-size: 11px;
  color: #c0c4cc;
  margin-left: auto;
  white-space: nowrap;
}
.reply-reply-btn {
  flex-shrink: 0;
  margin-left: 4px;
}
.reply-delete-btn {
  margin-left: 4px;
  flex-shrink: 0;
}

.reply-input-area {
  display: flex;
  gap: 8px;
  margin-top: 8px;
  padding-left: 46px;
}
.nested-reply-input-area {
  display: flex;
  gap: 8px;
  margin-top: 8px;
  padding-left: 46px;
  padding-top: 4px;
  border-top: 1px dashed #e8e0d8;
}
.reply-input {
  flex: 1;
}
</style>
