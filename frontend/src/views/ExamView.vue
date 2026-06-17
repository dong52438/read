<template>
  <div class="exam-view">
    <div class="page-header">
      <h2>{{ examMode ? '考试模式' : '考试模式' }}</h2>
      <el-button v-if="!examMode" type="primary" @click="showStartDialog">开始考试</el-button>
    </div>

    <!-- 考试历史 -->
    <el-card v-if="!examMode" shadow="never">
      <template #header><span>考试记录</span></template>
      <el-table :data="examHistory" stripe style="width:100%" v-loading="historyLoading">
        <el-table-column prop="module_name" label="模块" width="120" />
        <el-table-column label="得分" width="80">
          <template #default="scope">
            <el-tag :type="scoreTag(scope.row.score)" size="small">{{ scope.row.score }}分</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="正确率" width="100">
          <template #default="scope">
            {{ scope.row.correct_count }}/{{ scope.row.total_questions }}
          </template>
        </el-table-column>
        <el-table-column label="状态" width="80">
          <template #default="scope">
            <el-tag :type="scope.row.status === 'completed' ? 'success' : 'warning'" size="small">
              {{ scope.row.status === 'completed' ? '已完成' : '进行中' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="时间" width="180">
          <template #default="scope">{{ formatTime(scope.row.created_at) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="180">
          <template #default="scope">
            <el-button type="primary" link size="small" @click="viewDetail(scope.row.id)">详情</el-button>
            <el-button type="warning" link size="small" @click="openEditDialog(scope.row)">编辑</el-button>
            <el-button type="danger" link size="small" @click="handleDeleteSession(scope.row)">删除</el-button>
          </template>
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

    <!-- 开始考试对话框 -->
    <el-dialog v-model="startDialogVisible" title="开始考试" width="400px">
      <el-form :model="examConfig" label-width="80px">
        <el-form-item label="模块" required>
          <el-select v-model="examConfig.module_id" placeholder="请选择模块" popper-class="module-select-popper" class="module-select-auto">
            <el-option v-for="m in modules" :key="m.id" :label="m.name" :value="m.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="题型">
          <el-select v-model="examConfig.type" placeholder="全部题型" clearable style="width:100%">
            <el-option label="选择题" value="choice" />
            <el-option label="场景题" value="essay" />
          </el-select>
        </el-form-item>
        <el-form-item label="题数">
          <el-input-number v-model="examConfig.count" :min="5" :max="50" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="startDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="starting" @click="handleStart">开始</el-button>
      </template>
    </el-dialog>

    <!-- 答题界面 -->
    <div v-if="examMode" class="exam-body">
      <div class="exam-header">
        <span>第{{ currentIndex + 1 }}/{{ questions.length }}题</span>
        <el-progress :percentage="progressPercent" :stroke-width="8" style="width:200px" />
        <span>{{ correctCount }}正确 / {{ answeredCount - correctCount }}错误</span>
      </div>

      <el-card shadow="never" class="question-card">
        <div class="question-content">
          <span class="question-number">{{ currentIndex + 1 }}.</span>
          <span>{{ currentQuestion.content }}</span>
          <el-tag :type="typeTag(currentQuestion.type)" size="small" style="margin-left:8px">
            {{ typeLabel(currentQuestion.type) }}
          </el-tag>
        </div>

        <!-- 选择题选项 -->
        <div v-if="currentQuestion.type === 'choice' && optionsMap" class="options">
          <div
            v-for="(val, key) in optionsMap" :key="key"
            class="option-item"
            :class="{ selected: answers[currentQuestion.id] === key }"
            @click="selectAnswer(key)"
          >
            <span class="option-key">{{ key }}</span>
            <span class="option-value">{{ val }}</span>
          </div>
        </div>

        <!-- 场景题 -->
        <div v-if="currentQuestion.type === 'essay'" class="essay-input">
          <el-input
            v-model="answers[currentQuestion.id]"
            type="textarea"
            :rows="4"
            placeholder="请输入你的答案..."
          />
        </div>
      </el-card>

      <!-- 底部操作 -->
      <div class="exam-footer">
        <el-button @click="prevQuestion" :disabled="currentIndex === 0">上一题</el-button>
        <el-button v-if="currentIndex < questions.length - 1" type="primary" @click="nextQuestion">下一题</el-button>
        <el-button v-else type="success" :loading="submitting" @click="handleSubmitExam">交卷</el-button>
        <span class="answer-status" v-if="answers[currentQuestion.id]">已作答</span>
      </div>
    </div>

    <!-- 考试结果 -->
    <el-dialog v-model="resultDialogVisible" title="考试结果" width="750px" :close-on-click-modal="false" top="5vh">
      <div class="result-content" v-if="examResult">
        <div class="result-score">{{ examResult.score }}分</div>
        <div class="result-detail">
          <span>共 {{ examResult.total }} 题</span>
          <span style="color:#67c23a">正确 {{ examResult.correct }}</span>
          <span style="color:#f56c6c">错误 {{ examResult.wrong }}</span>
        </div>
      </div>
      <!-- 试卷详情 -->
      <div v-if="examResult && examResult.details && examResult.details.length" class="result-review">
        <h4>📋 试卷详情</h4>
        <div v-for="(item, idx) in examResult.details" :key="item.question_id" class="review-item" :class="{ 'review-wrong': !item.is_correct }">
          <div class="review-header">
            <span class="review-num">{{ idx + 1 }}</span>
            <el-tag :type="item.is_correct ? 'success' : 'danger'" size="small">{{ item.is_correct ? '✓ 正确' : '✗ 错误' }}</el-tag>
          </div>
          <div class="review-content">{{ item.question_content }}</div>
          <!-- 选择题选项 -->
          <div v-if="item.question_type === 'choice' && item.question_options" class="review-options">
            <span v-for="(val, key) in parseOptions(item.question_options)" :key="key"
              class="review-option"
              :class="{
                'option-correct': key === item.correct_answer,
                'option-wrong': key === item.selected_answer && !item.is_correct
              }"
            >
              {{ key }}. {{ val }}
            </span>
          </div>
          <div class="review-answers">
            <span class="your-answer">
              你的答案：<strong :class="item.is_correct ? 'text-success' : 'text-danger'">{{ item.selected_answer || '未作答' }}</strong>
            </span>
            <span v-if="!item.is_correct" class="correct-answer">
              正确答案：<strong class="text-success">{{ item.correct_answer }}</strong>
            </span>
          </div>
        </div>
      </div>
      <template #footer>
        <el-button @click="resultDialogVisible = false; examMode = false; fetchHistory()">关闭</el-button>
      </template>
    </el-dialog>

    <!-- 编辑考试记录对话框 -->
    <el-dialog v-model="editDialogVisible" title="编辑考试记录" width="500px">
      <el-form :model="editForm" label-width="120px">
        <el-form-item label="得分">
          <el-input-number v-model="editForm.score" :min="0" :max="100" />
        </el-form-item>
        <el-form-item label="正确数">
          <el-input-number v-model="editForm.correct_count" :min="0" :max="editForm.total_questions || 0" />
        </el-form-item>
        <el-form-item label="总题数">
          <el-input-number v-model="editForm.total_questions" :min="1" />
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="editForm.status" placeholder="请选择状态">
            <el-option label="进行中" value="in_progress" />
            <el-option label="已完成" value="completed" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="editDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleUpdateSession">保存</el-button>
      </template>
    </el-dialog>

    <!-- 考试详情对话框 -->
    <el-dialog v-model="detailDialogVisible" title="考试详情" width="700px">
      <div v-if="detailData">
        <div class="detail-summary">
          <span>模块：{{ detailData.session.module_name }}</span>
          <span>得分：{{ detailData.session.score }}分</span>
          <span>正确：{{ detailData.session.correct_count }}/{{ detailData.session.total_questions }}</span>
        </div>
        <el-table :data="detailData.records" stripe style="width:100%">
          <el-table-column label="题目" min-width="200" show-overflow-tooltip>
            <template #default="scope">{{ scope.row.question_content }}</template>
          </el-table-column>
          <el-table-column label="你的答案" width="100" show-overflow-tooltip>
            <template #default="scope">{{ scope.row.selected_answer }}</template>
          </el-table-column>
          <el-table-column label="正确答案" width="100" show-overflow-tooltip>
            <template #default="scope">{{ scope.row.correct_answer }}</template>
          </el-table-column>
          <el-table-column label="结果" width="70">
            <template #default="scope">
              <el-tag :type="scope.row.is_correct ? 'success' : 'danger'" size="small">
                {{ scope.row.is_correct ? '✓' : '✗' }}
              </el-tag>
            </template>
          </el-table-column>
        </el-table>
      </div>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getModules, startExam, submitExam, getExamHistory, getExamSession, updateExamSession, deleteExamSession } from '../api'

const route = useRoute()

const modules = ref([])
const examMode = ref(false)
const startDialogVisible = ref(false)
const starting = ref(false)
const submitting = ref(false)
const examConfig = ref({ module_id: null, type: null, count: 10 })
const questions = ref([])
const sessionId = ref(null)
const currentIndex = ref(0)
const answers = ref({})
const correctCount = ref(0)
const answeredCount = ref(0)
const resultDialogVisible = ref(false)
const examResult = ref(null)
const examHistory = ref([])
const historyLoading = ref(false)
const historyPage = ref(1)
const historyPageSize = 20
const historyTotal = ref(0)
const detailDialogVisible = ref(false)
const detailData = ref(null)
const editDialogVisible = ref(false)
const editSession = ref(null)
const editForm = ref({ score: 0, correct_count: 0, total_questions: 0, status: 'completed' })

const currentQuestion = computed(() => questions.value[currentIndex.value] || {})
const progressPercent = computed(() => {
  if (questions.value.length === 0) return 0
  return Math.round((currentIndex.value + 1) / questions.value.length * 100)
})

const optionsMap = computed(() => {
  const q = currentQuestion.value
  if (!q.options) return null
  try {
    return typeof q.options === 'string' ? JSON.parse(q.options) : q.options
  } catch { return null }
})

const parseOptions = (options) => {
  if (!options) return {}
  try {
    return typeof options === 'string' ? JSON.parse(options) : options
  } catch { return {} }
}

const typeLabel = (type) => {
  const map = { choice: '选择题', judge: '判断题', essay: '场景题' }
  return map[type] || type
}
const typeTag = (type) => {
  const map = { choice: 'primary', judge: 'success', essay: 'warning' }
  return map[type] || ''
}
const scoreTag = (score) => {
  if (score >= 80) return 'success'
  if (score >= 60) return 'warning'
  return 'danger'
}

const selectAnswer = (key) => {
  answers.value[currentQuestion.value.id] = key
}

const prevQuestion = () => {
  if (currentIndex.value > 0) currentIndex.value--
}
const nextQuestion = () => {
  if (currentIndex.value < questions.value.length - 1) currentIndex.value++
}

const fetchModules = async () => {
  try {
    const res = await getModules()
    modules.value = res.data.data || []
  } catch (err) {
    // Token失效会自动跳转登录页
    console.error('加载模块失败:', err)
  }
}

const showStartDialog = () => {
  examConfig.value = { module_id: null, type: null, count: 10 }
  startDialogVisible.value = true
}

const handleStart = async () => {
  if (!examConfig.value.module_id) {
    ElMessage.warning('请选择模块')
    return
  }
  starting.value = true
  try {
    const res = await startExam(examConfig.value)
    questions.value = res.data.data.questions
    sessionId.value = res.data.data.session_id
    currentIndex.value = 0
    answers.value = {}
    correctCount.value = 0
    answeredCount.value = 0
    examMode.value = true
    startDialogVisible.value = false
  } catch (err) {
    ElMessage.error(err.message)
  } finally {
    starting.value = false
  }
}

const handleSubmitExam = async () => {
  submitting.value = true
  try {
    const answerList = Object.entries(answers.value).map(([qid, ans]) => ({
      question_id: parseInt(qid),
      selected_answer: String(ans)
    }))
    const res = await submitExam({ session_id: sessionId.value, answers: answerList })
    examResult.value = res.data.data
    resultDialogVisible.value = true
  } catch (err) {
    ElMessage.error(err.message)
  } finally {
    submitting.value = false
  }
}

const formatTime = (dateStr) => {
  if (!dateStr) return ''
  const d = new Date(dateStr)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

const fetchHistory = async () => {
  historyLoading.value = true
  try {
    const res = await getExamHistory({ page: historyPage.value, page_size: historyPageSize })
    examHistory.value = res.data.data.sessions
    historyTotal.value = res.data.data.total
  } finally {
    historyLoading.value = false
  }
}

const viewDetail = async (id) => {
  try {
    const res = await getExamSession(id)
    detailData.value = res.data.data
    detailDialogVisible.value = true
  } catch (err) {
    ElMessage.error(err.message)
  }
}

const openEditDialog = (row) => {
  editSession.value = row
  editForm.value = {
    score: row.score || 0,
    correct_count: row.correct_count || 0,
    total_questions: row.total_questions || 0,
    status: row.status || 'completed'
  }
  editDialogVisible.value = true
}

const handleUpdateSession = async () => {
  if (!editSession.value) return
  try {
    const payload = {
      score: editForm.value.score,
      correct_count: editForm.value.correct_count,
      total_questions: editForm.value.total_questions,
      status: editForm.value.status
    }
    await updateExamSession(editSession.value.id, payload)
    ElMessage.success('考试记录已更新')
    editDialogVisible.value = false
    fetchHistory()
  } catch (err) {
    ElMessage.error(err.message)
  }
}

const handleDeleteSession = async (row) => {
  try {
    await ElMessageBox.confirm(
      `确认删除本次考试记录？此操作无法恢复。`,
      '删除确认',
      { confirmButtonText: '删除', cancelButtonText: '取消', type: 'warning' }
    )
    await deleteExamSession(row.id)
    ElMessage.success('考试记录已删除')
    fetchHistory()
  } catch (err) {
    if (err !== 'cancel' && err !== 'close') {
      ElMessage.error(err.message || '删除失败')
    }
  }
}

onMounted(async () => {
  await fetchModules()
  fetchHistory()
  // 从模块页跳转过来时，自动打开考试对话框
  if (route.query.module_id) {
    examConfig.value.module_id = parseInt(route.query.module_id)
    startDialogVisible.value = true
  }
})
</script>

<style scoped>
.exam-view { padding: 20px; }
.page-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; }
.page-header h2 { margin: 0; color: #1a1a1a; }
.pagination-wrap { display: flex; justify-content: center; margin-top: 16px; }

.exam-body { max-width: 800px; margin: 0 auto; }
.exam-header { display: flex; align-items: center; gap: 20px; margin-bottom: 20px; padding: 12px 16px; background: #fff; border-radius: 8px; box-shadow: 0 1px 4px rgba(0,0,0,0.06); border: 1px solid #f0e8e0; }
.question-card { margin-bottom: 20px; }
.question-content { font-size: 16px; line-height: 1.6; margin-bottom: 20px; }
.question-number { font-weight: bold; color: #d63384; margin-right: 4px; }

.options { display: flex; flex-direction: column; gap: 10px; }
.option-item { display: flex; align-items: center; padding: 12px 16px; border: 1px solid #e8e0d8; border-radius: 8px; cursor: pointer; transition: all 0.2s; }
.option-item:hover { border-color: #d63384; }
.option-item.selected { border-color: #d63384; background: #fdf2f8; }
.option-key { display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; border-radius: 50%; background: #f5f7fa; font-weight: bold; margin-right: 12px; flex-shrink: 0; }
.option-item.selected .option-key { background: #d63384; color: #fff; }
.option-value { font-size: 15px; }
.judge-option { justify-content: center; font-size: 16px; }
.essay-input { margin-top: 10px; }

.exam-footer { display: flex; align-items: center; gap: 12px; padding: 16px; background: #fff; border-radius: 8px; box-shadow: 0 1px 4px rgba(0,0,0,0.06); border: 1px solid #f0e8e0; }
.answer-status { color: #67c23a; font-size: 13px; margin-left: auto; }

.result-content { text-align: center; padding: 20px 0; }
.result-score { font-size: 48px; font-weight: bold; color: #d63384; margin-bottom: 16px; }
.result-detail { display: flex; justify-content: center; gap: 24px; font-size: 16px; margin-bottom: 20px; }
.detail-summary { display: flex; gap: 20px; margin-bottom: 16px; font-size: 14px; color: #606266; }

/* 试卷详情回顾 */
.result-review { max-height: 50vh; overflow-y: auto; border-top: 1px solid #e8e0d8; padding-top: 16px; }
.result-review h4 { margin: 0 0 16px; font-size: 16px; color: #1a1a1a; }
.review-item { padding: 14px 16px; margin-bottom: 12px; border: 1px solid #e8e0d8; border-radius: 8px; background: #f0f9eb; }
.review-item.review-wrong { background: #fef0f0; border-color: #fbc4c4; }
.review-header { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
.review-num { font-weight: bold; color: #d63384; font-size: 15px; }
.review-content { font-size: 15px; line-height: 1.6; color: #1a1a1a; margin-bottom: 10px; word-break: break-word; }
.review-options { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 10px; }
.review-option { padding: 4px 10px; border-radius: 4px; background: #f5f7fa; font-size: 13px; color: #606266; }
.review-option.option-correct { background: #f0f9eb; color: #67c23a; font-weight: 600; }
.review-option.option-wrong { background: #fef0f0; color: #f56c6c; text-decoration: line-through; }
.review-answers { display: flex; gap: 20px; font-size: 13px; color: #606266; }
.text-success { color: #67c23a; }
.text-danger { color: #f56c6c; }
</style>
