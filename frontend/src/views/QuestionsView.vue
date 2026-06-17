<template>
  <div class="questions-view">
    <div class="page-header">
      <h2>{{ viewTitle }}{{ currentModuleName ? ' - ' + currentModuleName : '' }}</h2>
      <div class="header-actions">
        <el-button v-if="currentModuleId" @click="clearModuleFilter">返回全部</el-button>
        <!-- 个人/全部题库模式：可操作；官方题库模式：仅管理员可操作 -->
        <template v-if="isMyScope || isAllScope || isAdmin">
          <el-button type="success" @click="showImportDialog">📄 文档导入</el-button>
          <el-button type="primary" @click="showAddDialog">新增题目</el-button>
        </template>
      </div>
    </div>

    <!-- 搜索 & 筛选 -->
    <div class="search-bar">
      <el-input
        v-model="searchKeyword"
        placeholder="搜索题目内容或答案..."
        clearable
        @keyup.enter="fetchQuestions"
        @clear="onSearchClear"
        style="max-width:400px"
      >
        <template #prepend>
          <el-select v-model="searchField" style="width:80px">
            <el-option label="全部" value="all" />
            <el-option label="题目" value="content" />
            <el-option label="答案" value="answer" />
          </el-select>
        </template>
        <template #append>
          <el-button @click="fetchQuestions" type="primary">搜索</el-button>
        </template>
      </el-input>
    </div>
    <el-form :inline="true" class="filter-form">
      <el-form-item v-if="!isMyScope && !isAllScope" label="范围">
        <el-radio-group v-model="questionScope" @change="fetchQuestions">
          <el-radio-button value="all">全部题目</el-radio-button>
          <el-radio-button value="mine">我的题目</el-radio-button>
        </el-radio-group>
      </el-form-item>
      <el-form-item label="模块">
        <el-select v-model="filterModule" placeholder="全部模块" clearable @change="fetchQuestions" popper-class="module-select-popper" class="module-select-auto">
          <el-option v-for="m in modules" :key="m.id" :label="m.name" :value="m.id" />
        </el-select>
      </el-form-item>
    </el-form>

    <!-- 题目列表 -->
    <div>
      <!-- 批量操作工具栏 -->
      <div class="batch-toolbar" v-if="selectedIds.length > 0 && (isMyScope || isAllScope || isAdmin)">
        <span class="batch-info">已选 <strong>{{ selectedIds.length }}</strong> 题</span>
        <el-button type="primary" link @click="selectAll">全选</el-button>
        <el-button type="primary" link @click="clearSelection">取消选择</el-button>
        <el-divider direction="vertical" />
        <el-button type="warning" size="small" @click="showMoveDialog">📦 批量移动</el-button>
        <el-button type="danger" size="small" @click="handleBatchDelete">🗑️ 批量删除</el-button>
      </div>

      <div class="list-actions" v-if="questions.length > 0">
        <span class="question-count">共 {{ questions.length }} 题</span>
      </div>

      <!-- 按题型分 Tab -->
      <el-tabs v-model="activeTypeTab" type="border-card" @tab-change="handleTypeTabChange">
        <el-tab-pane name="all">
          <template #label>
            <span>全部题目</span>
            <el-badge :value="questions.length" :max="999" class="tab-badge" />
          </template>
        </el-tab-pane>
        <el-tab-pane name="choice">
          <template #label>
            <span>📝 选择题</span>
            <el-badge :value="choiceQuestions.length" :max="999" class="tab-badge" />
          </template>
        </el-tab-pane>
        <el-tab-pane name="essay">
          <template #label>
            <span>📖 场景题</span>
            <el-badge :value="essayQuestions.length" :max="999" class="tab-badge" />
          </template>
        </el-tab-pane>
      </el-tabs>

      <el-table :data="paginatedQuestions" stripe style="width: 100%" @selection-change="handleSelectionChange" @row-click="handleRowClick" row-class-name="clickable-row" ref="tableRef" row-key="id">
        <el-table-column type="selection" width="40" />
        <el-table-column label="#" width="55">
          <template #default="scope">
            <span class="question-number-badge">{{ scope.row.sort_order || scope.row.id }}</span>
          </template>
        </el-table-column>
        <el-table-column label="题型" width="80">
          <template #default="scope">
            <el-tag :type="typeTag(scope.row.type)" size="small">{{ typeLabel(scope.row.type) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="熟练度" width="90">
          <template #default="scope">
            <el-tag v-if="scope.row._mastery === 'known'" type="success" size="small" effect="plain">✓ 认识</el-tag>
            <el-tag v-else-if="scope.row._mastery === 'vague'" type="warning" size="small" effect="plain">◐ 模糊</el-tag>
            <el-tag v-else-if="scope.row._mastery === 'unfamiliar'" type="danger" size="small" effect="plain">△ 不熟</el-tag>
            <el-tag v-else-if="scope.row._mastery === 'forgot'" type="info" size="small" effect="plain">✗ 忘记</el-tag>
            <span v-else style="color:#c0c4cc;font-size:12px">未学习</span>
          </template>
        </el-table-column>
        <el-table-column prop="content" label="题目内容" min-width="300">
          <template #default="scope">
            <div class="cell-content">{{ scope.row.content }}</div>
            <div v-if="scope.row._showAnswer || showAnswerMap[scope.row.id]" class="cell-answer-inline">
              <strong>答案：</strong>{{ scope.row.answer }}
            </div>
          </template>
        </el-table-column>
        <el-table-column label="附件" width="70">
          <template #default="scope">
            <el-link v-if="scope.row.file_path" type="primary" :href="fileUrl(scope.row.file_path)" target="_blank" @click.stop>查看</el-link>
            <span v-else>无</span>
          </template>
        </el-table-column>
        <el-table-column label="创建者" :width="isAllScope ? 100 : 80">
          <template #default="scope">
            <span v-if="scope.row.created_by === null" style="color:#909399">系统</span>
            <span v-else>{{ scope.row.creator_name || '用户' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="160" fixed="right">
          <template #default="scope">
            <el-button
              :type="scope.row._favorited ? 'warning' : 'info'"
              link size="small"
              @click.stop="handleToggleFavorite(scope.row)"
            >{{ scope.row._favorited ? '★' : '☆' }}</el-button>
            <el-button
              v-if="isMyScope || isAllScope || isAdmin"
              type="success" link size="small"
              @click.stop="showEditDialog(scope.row)"
            >编辑</el-button>
            <el-button
              v-if="isMyScope || isAllScope || isAdmin"
              type="danger" link size="small"
              @click.stop="handleDeleteQuestion(scope.row.id)"
            >删除</el-button>
          </template>
        </el-table-column>
      </el-table>

      <!-- 分页 -->
      <div v-if="filteredQuestions.length > questionPageSize" style="margin-top:16px;text-align:center">
        <el-pagination
          v-model:current-page="questionPage"
          :page-size="questionPageSize"
          :total="filteredQuestions.length"
          layout="prev, pager, next"
          background
        />
      </div>

      <el-empty v-if="filteredQuestions.length === 0" description="暂无题目数据" />
    </div>

    <!-- 文档导入对话框 -->
    <el-dialog v-model="importDialogVisible" title="📋 粘贴JSON导入" width="700px" :close-on-click-modal="false">
      <div class="json-import-body">
        <el-form label-width="100px">
          <el-form-item label="目标模块" required>
            <el-select v-model="importForm.module_id" placeholder="请选择模块" popper-class="module-select-popper" class="module-select-auto">
              <el-option v-for="m in modules" :key="m.id" :label="m.name" :value="m.id" />
            </el-select>
          </el-form-item>
        </el-form>

        <!-- 使用说明 -->
        <el-alert
          title="使用说明"
          type="info"
          show-icon
          :closable="false"
          style="margin-bottom:16px"
        >
          <template #default>
            <ol style="margin:4px 0;padding-left:20px;line-height:1.8">
              <li>点击下方按钮打开 <strong>豆包官网</strong></li>
              <li>在豆包中上传你的文档，使用提示词让 AI 生成题目</li>
              <li>将豆包返回的 JSON 复制并粘贴到下方文本框</li>
              <li>点击 <strong>"解析并预览"</strong> 查看结果</li>
            </ol>
          </template>
        </el-alert>

        <!-- 提示词模板 -->
        <el-card shadow="never" style="margin-bottom:16px;background:#fafafa">
          <div style="font-size:13px;color:#606266">
            <strong>💡 推荐提示词（复制发给豆包）：</strong>
            <div
              class="prompt-text"
              style="margin-top:8px;padding:10px 14px;background:#f0f5ff;border-radius:6px;border:1px solid #d6e4ff;font-size:13px;line-height:1.6;color:#333;white-space:pre-wrap;word-break:break-word;font-family:monospace;user-select:text"
              @click="selectPromptText"
            >{{ promptTemplate }}</div>
          </div>
          <div style="margin-top:8px;text-align:right">
            <el-button size="small" @click="copyPromptTemplate">📋 复制提示词</el-button>
            <el-button type="primary" size="small" @click="openDoubao">
              🔗 打开豆包官网
            </el-button>
          </div>
        </el-card>

        <!-- JSON 粘贴区域 -->
        <el-form label-width="100px">
          <el-form-item
            label="粘贴 JSON"
            :error="jsonParseError"
            :validate-status="jsonParseError ? 'error' : undefined"
          >
            <el-input
              v-model="pasteJson"
              type="textarea"
              :rows="10"
              placeholder='请将豆包返回的 JSON 粘贴到这里，例如：
[{"question": "什么是HTTP协议？", "answer": "超文本传输协议"}]'
              style="font-family:monospace;font-size:13px"
            />
          </el-form-item>
        </el-form>
      </div>

      <!-- 预览结果 -->
      <div v-if="importStep === 2">
        <el-alert
          :title="'成功识别出 ' + importResult.length + ' 道题目'"
          type="success"
          show-icon
          style="margin-bottom:16px"
        />
        <div class="import-preview">
          <div v-for="(q, idx) in paginatedImportResult" :key="(importPage - 1) * importPageSize + idx" class="preview-item">
            <div class="preview-header">
              <el-tag :type="typeTag(q.type)" size="small">{{ typeLabel(q.type) }}</el-tag>
              <span class="preview-num">#{{ (importPage - 1) * importPageSize + idx + 1 }}</span>
              <el-button type="danger" link size="small" @click="removeImportQuestion((importPage - 1) * importPageSize + idx)">删除</el-button>
            </div>
            <div class="preview-content">{{ q.content }}</div>
            <div v-if="q.options" class="preview-options">
              <span v-for="(val, key) in parseOptions(q.options)" :key="key" class="preview-option">
                {{ key }}. {{ val }}
              </span>
            </div>
            <div class="preview-answer">答案：{{ q.answer }}</div>
          </div>
        </div>
        <!-- 分页 -->
        <div v-if="importResult.length > importPageSize" style="margin-top:16px;text-align:center">
          <el-pagination
            v-model:current-page="importPage"
            :page-size="importPageSize"
            :total="importResult.length"
            layout="prev, pager, next"
            small
          />
        </div>
      </div>

      <template #footer>
        <el-button @click="importDialogVisible = false">取消</el-button>
        <el-button v-if="importStep !== 2" type="primary" :loading="parsingJson" @click="handleParseJson">📋 解析并预览</el-button>
        <el-button v-if="importStep === 2" @click="resetImport">重新导入</el-button>
        <el-button v-if="importStep === 2" type="success" :loading="savingImport" @click="handleSaveImport">保存全部题目</el-button>
      </template>
    </el-dialog>

    <!-- 批量移动对话框 -->
    <el-dialog v-model="moveDialogVisible" title="📦 批量移动题目" width="400px">
      <el-form label-width="80px">
        <el-form-item label="已选题目">
          <span>{{ selectedIds.length }} 道</span>
        </el-form-item>
        <el-form-item label="目标模块" required>
          <el-select v-model="moveTargetModule" placeholder="请选择目标模块" popper-class="module-select-popper" class="module-select-auto">
            <el-option v-for="m in modules" :key="m.id" :label="m.name" :value="m.id" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="moveDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="batchMoving" @click="handleBatchMove">确认移动</el-button>
      </template>
    </el-dialog>

    <!-- 新增/编辑题目对话框 -->
    <el-dialog v-model="dialogVisible" :title="isEditQuestion ? '编辑题目' : '新增题目'" width="600px">
      <el-form :model="form" label-width="100px">
        <el-form-item label="所属模块" required>
          <el-select v-model="form.module_id" placeholder="请选择模块" popper-class="module-select-popper" class="module-select-auto">
            <el-option v-for="m in modules" :key="m.id" :label="m.name" :value="m.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="题型" required>
          <el-select v-model="form.type" placeholder="请选择题型" style="width:100%">
            <el-option label="选择题" value="choice" />
            <el-option label="场景题" value="essay" />
          </el-select>
        </el-form-item>
        <el-form-item label="题目内容" required>
          <el-input v-model="form.content" type="textarea" :rows="3" placeholder="请输入题目内容" />
        </el-form-item>
        <!-- 选择题选项 -->
        <el-form-item v-if="form.type === 'choice'" label="选项">
          <el-input v-model="form.optionA" placeholder="选项A" style="margin-bottom:8px" />
          <el-input v-model="form.optionB" placeholder="选项B" style="margin-bottom:8px" />
          <el-input v-model="form.optionC" placeholder="选项C" style="margin-bottom:8px" />
          <el-input v-model="form.optionD" placeholder="选项D" />
        </el-form-item>
        <el-form-item label="标准答案" required>
          <el-input v-model="form.answer" :placeholder="answerPlaceholder" />
        </el-form-item>
        <el-form-item label="上传附件">
          <el-upload
            :auto-upload="false"
            :on-change="handleFileChange"
            :limit="1"
          >
            <el-button type="primary">选择文件</el-button>
            <template #tip>
              <span class="el-upload__tip">支持PDF、Word、图片格式，不超过10MB</span>
            </template>
          </el-upload>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleSubmit">{{ isEditQuestion ? '保存修改' : '确认添加' }}</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, watch, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getModules, getQuestions, addQuestion, updateQuestion, deleteQuestion, batchDeleteQuestions, batchMoveQuestions, submitAnswer, batchSaveQuestions, toggleFavorite, getFavorites } from '../api'

const route = useRoute()
const router = useRouter()

const modules = ref([])
const questions = ref([])
const filterModule = ref(null)
const filterType = ref(null)
const activeTypeTab = ref('all')
const questionScope = ref('all') // all=全部题目, mine=我的题目
const searchKeyword = ref('')
const searchField = ref('all')
const currentUser = ref(null)
const dialogVisible = ref(false)
const selectedFile = ref(null)
const isEditQuestion = ref(false)
const editQuestionId = ref(null)

// 答案显示状态（按题目 ID 存储）
const showAnswerMap = reactive({})

// 批量管理相关
const tableRef = ref(null)
const selectedIds = ref([])
const moveDialogVisible = ref(false)
const moveTargetModule = ref(null)
const batchMoving = ref(false)

const handleSelectionChange = (selection) => {
  selectedIds.value = selection.map(row => row.id)
}

const selectAll = () => {
  if (tableRef.value) {
    filteredQuestions.value.forEach(row => {
      tableRef.value.toggleRowSelection(row, true)
    })
  }
}

const clearSelection = () => {
  if (tableRef.value) {
    tableRef.value.clearSelection()
  }
  selectedIds.value = []
}

const showMoveDialog = () => {
  moveTargetModule.value = null
  moveDialogVisible.value = true
}

const handleBatchDelete = async () => {
  if (selectedIds.value.length === 0) return
  try {
    await ElMessageBox.confirm(
      `确定要删除选中的 ${selectedIds.value.length} 道题目吗？此操作不可撤销。`,
      '批量删除确认',
      { confirmButtonText: '确认删除', cancelButtonText: '取消', type: 'warning' }
    )
    const res = await batchDeleteQuestions(selectedIds.value)
    ElMessage.success(res.data.message)
    selectedIds.value = []
    fetchQuestions()
  } catch (err) {
    if (err !== 'cancel') {
      ElMessage.error(err.message || '批量删除失败')
    }
  }
}

const handleBatchMove = async () => {
  if (selectedIds.value.length === 0) return
  if (!moveTargetModule.value) {
    ElMessage.warning('请选择目标模块')
    return
  }
  batchMoving.value = true
  try {
    const res = await batchMoveQuestions(selectedIds.value, moveTargetModule.value)
    ElMessage.success(res.data.message)
    moveDialogVisible.value = false
    selectedIds.value = []
    fetchQuestions()
  } catch (err) {
    ElMessage.error(err.message || '批量移动失败')
  } finally {
    batchMoving.value = false
  }
}

// 文档导入相关
const importDialogVisible = ref(false)
const importStep = ref(0)
const savingImport = ref(false)
const importResult = ref([])
const importForm = ref({
  module_id: null
})

// JSON 粘贴导入相关
const pasteJson = ref('')
const jsonParseError = ref('')
const parsingJson = ref(false)

// 导入预览分页
const importPage = ref(1)
const importPageSize = 50
const paginatedImportResult = computed(() => {
  const start = (importPage.value - 1) * importPageSize
  return importResult.value.slice(start, start + importPageSize)
})
watch(importResult, () => { importPage.value = 1 })

const openDoubao = () => {
  window.open('https://www.doubao.com', '_blank')
}

const resetImport = () => {
  importStep.value = 0
  pasteJson.value = ''
  jsonParseError.value = ''
  importResult.value = []
}

const promptTemplate = `请阅读我上传的文档，根据文档内容生成题目。
要求：
1. 只返回标准JSON数组格式，不要任何其他文字
2. 格式严格如下：
[{"question": "题目内容", "answer": "答案内容"}]
3. 题目类型：全部为简答题
4. 覆盖所有核心知识点和关键细节，不得遗漏重要内容，一道题都不要少
5. 编号重新排序
6. 答案要求：
   - 答案必须完全来自文档原文，不得添加文档外的内容`

const selectPromptText = (e) => {
  // 点击提示词区域自动全选文字，方便用户手动复制
  const range = document.createRange()
  range.selectNodeContents(e.currentTarget)
  const sel = window.getSelection()
  sel.removeAllRanges()
  sel.addRange(range)
}

const copyPromptTemplate = () => {
  // 直接使用 textarea 方式复制，兼容性更好（非 HTTPS 下 clipboard API 会被阻止）
  const ta = document.createElement('textarea')
  ta.value = promptTemplate
  ta.style.position = 'fixed'
  ta.style.left = '-9999px'
  ta.style.top = '-9999px'
  document.body.appendChild(ta)
  ta.focus()
  ta.select()
  try {
    const success = document.execCommand('copy')
    if (success) {
      ElMessage.success('提示词已复制，请粘贴到豆包中')
    } else {
      // 如果 execCommand 也失败，提示用户手动复制
      selectPromptText({ currentTarget: document.querySelector('.prompt-text') })
      ElMessage.info('请手动复制上方选中的提示词')
    }
  } catch (e) {
    // 降级：选中文字让用户手动复制
    selectPromptText({ currentTarget: document.querySelector('.prompt-text') })
    ElMessage.info('请手动复制上方选中的提示词')
  }
  document.body.removeChild(ta)
}

const handleParseJson = async () => {
  jsonParseError.value = ''
  if (!importForm.value.module_id) {
    ElMessage.warning('请先选择目标模块')
    return
  }
  const raw = pasteJson.value.trim()
  if (!raw) {
    jsonParseError.value = '请先粘贴 JSON 数据'
    return
  }
  parsingJson.value = true
  try {
    // 1. 先去除 markdown 代码块包裹（```json ... ``` 或 ``` ... ```）
    let clean = raw
      .replace(/^```(?:json)?\s*\n?/i, '')
      .replace(/\n?```\s*$/i, '')
      .trim()

    // 2. 尝试解析 JSON
    let data = JSON.parse(clean)

    // 3. 如果解析结果是字符串（双重 JSON），再解析一次
    if (typeof data === 'string') {
      data = JSON.parse(data)
    }

    // 4. 如果不是数组，尝试从对象中提取数组
    if (!Array.isArray(data)) {
      // 尝试常见包装格式
      const possibleKeys = ['questions', 'data', 'list', 'items', 'records', 'result', 'results']
      for (const key of possibleKeys) {
        if (data[key] && Array.isArray(data[key]) && data[key].length > 0) {
          data = data[key]
          break
        }
      }
      if (!Array.isArray(data)) {
        throw new Error('JSON 必须是数组格式，如 [{"question": "题目", "answer": "答案"}]')
      }
    }

    if (data.length === 0) {
      throw new Error('JSON 数组为空，没有题目数据')
    }

    // 5. 映射为标准格式
    importResult.value = data.map((item) => {
      // 支持多种字段名映射
      const content = item.question || item.content || item.title || item.题目 || item.问题 || item.stem || ''
      const answer = item.answer || item.答案 || item.Answer || ''
      // 如果有 options 字段则作为选择题
      const hasOptions = item.options && typeof item.options === 'object' && Object.keys(item.options).length > 0
      return {
        type: hasOptions ? 'choice' : (item.type || 'essay'),
        content: String(content).trim(),
        answer: String(answer).trim(),
        options: hasOptions ? (typeof item.options === 'string' ? item.options : JSON.stringify(item.options)) : null
      }
    }).filter(q => q.content && q.answer)

    if (importResult.value.length === 0) {
      throw new Error('未找到有效的题目数据，请检查 JSON 中是否包含 question 和 answer 字段')
    }

    importStep.value = 2
    ElMessage.success(`成功解析 ${importResult.value.length} 道题目`)
  } catch (e) {
    jsonParseError.value = 'JSON 解析失败：' + e.message
    console.error('JSON parse error, raw input:', raw.substring(0, 200))
  } finally {
    parsingJson.value = false
  }
}

const form = ref({
  module_id: null,
  type: '',
  content: '',
  optionA: '',
  optionB: '',
  optionC: '',
  optionD: '',
  answer: ''
})

const currentModuleId = computed(() => {
  const mid = route.query.module_id
  return mid ? parseInt(mid) : null
})

const currentModuleName = computed(() => {
  if (!currentModuleId.value) return ''
  const m = modules.value.find(mod => mod.id === currentModuleId.value)
  return m ? m.name : ''
})

// 按题型分类的计算属性
const choiceQuestions = computed(() => questions.value.filter(q => q.type === 'choice'))
const essayQuestions = computed(() => questions.value.filter(q => q.type === 'essay'))

const filteredQuestions = computed(() => {
  switch (activeTypeTab.value) {
    case 'choice': return choiceQuestions.value
    case 'essay': return essayQuestions.value
    default: return questions.value
  }
})

// 主列表分页
const questionPage = ref(1)
const questionPageSize = 50
const paginatedQuestions = computed(() => {
  const start = (questionPage.value - 1) * questionPageSize
  return filteredQuestions.value.slice(start, start + questionPageSize)
})
watch(filteredQuestions, () => { questionPage.value = 1 })

const handleTypeTabChange = () => {
  // Tab 切换时不需要重新请求数据，computed 会自动更新
}

const answerPlaceholder = computed(() => {
  switch (form.value.type) {
    case 'choice': return '请输入正确选项字母（A/B/C/D）'
    case 'essay': return '请输入标准答案'
    default: return '请输入答案'
  }
})

const typeLabel = (type) => {
  const map = { choice: '选择题', judge: '判断题', essay: '场景题' }
  return map[type] || type
}

const typeTag = (type) => {
  const map = { choice: 'primary', judge: 'success', essay: 'warning' }
  return map[type] || ''
}

const fileUrl = (path) => path

const fetchModules = async () => {
  // 根据路由路径或 query 参数判断 scope
  const scope = getRouteScope()
  const res = await getModules({ scope })
  modules.value = res.data.data
}

// 页面标题
const viewTitle = computed(() => {
  if (isAllScope.value) return '👥 个人题库管理'
  if (isMyScope.value) return '📚 我的题库'
  return '📖 官方题库'
})

const onSearchClear = () => {
  searchKeyword.value = ''
  fetchQuestions()
}

const fetchQuestions = async () => {
  const params = {}
  // 根据路由路径或 query 参数判断 scope
  const routeScope = getRouteScope()
  if (filterModule.value) params.module_id = filterModule.value
  if (filterType.value) params.type = filterType.value
  // 搜索参数
  if (searchKeyword.value && searchKeyword.value.trim()) {
    params.keyword = searchKeyword.value.trim()
    params.searchField = searchField.value
  }
  // scope 判断
  if (routeScope === 'mine') {
    params.scope = 'mine'
  } else if (routeScope === 'all') {
    params.scope = 'all'
  } else if (questionScope.value === 'mine') {
    params.scope = 'mine'
  }
  const res = await getQuestions(params)
  questions.value = res.data.data
  // 加载收藏状态
  if (currentUser.value) {
    loadFavoriteStatus()
  }
}

const isAdmin = computed(() => {
  return currentUser.value && currentUser.value.role === 'admin'
})

const handleToggleFavorite = async (row) => {
  try {
    const res = await toggleFavorite({ question_id: row.id })
    row._favorited = res.data.data.favorited
    ElMessage.success(res.data.message)
  } catch (err) {
    ElMessage.error(err.message || '操作失败')
  }
}

const loadFavoriteStatus = async () => {
  try {
    const res = await getFavorites({ page_size: 1000 })
    const favIds = new Set((res.data.data.favorites || []).map(f => f.id))
    questions.value.forEach(q => {
      q._favorited = favIds.has(q.id)
    })
  } catch {}
}

const handleDeleteQuestion = async (id) => {
  try {
    await ElMessageBox.confirm(
      '确定要删除这道题目吗？删除后将移入回收站，10天内可恢复。',
      '删除确认',
      { confirmButtonText: '移入回收站', cancelButtonText: '取消', type: 'warning' }
    )
    await deleteQuestion(id)
    ElMessage.success('已移入回收站')
    fetchQuestions()
  } catch (err) {
    if (err !== 'cancel') {
      ElMessage.error(err.message || '删除失败')
    }
  }
}

const clearModuleFilter = () => {
  if (route.path.startsWith('/my/')) {
    router.push('/my/questions')
  } else if (route.query.scope === 'all') {
    router.push('/admin/user-questions')
  } else {
    router.push('/questions')
  }
}

// 监听路由 query 变化
watch(() => route.query.module_id, (newVal) => {
  filterModule.value = newVal ? parseInt(newVal) : null
  fetchQuestions()
})

// 监听路由路径和 scope 变化
watch(() => [route.path, route.query.scope], () => {
  fetchModules()
  fetchQuestions()
})

const handleRowClick = (row, column) => {
  // 点击行切换答案显示，但排除操作按钮和选择框
  if (column && (column.type === 'selection' || column.label === '操作')) return
  // 检查 row 是否与 questions 中的对象是同一个引用
  const found = questions.value.find(q => q.id === row.id)
  console.log('handleRowClick:', {
    rowId: row.id,
    isSameRef: row === found,
    hasShowAnswer: '_showAnswer' in row,
    questionsHasShowAnswer: found ? ('_showAnswer' in found) : 'N/A',
    currentShowAnswer: row._showAnswer
  })
  // 直接在 row 对象上设置属性
  row._showAnswer = !row._showAnswer
  showAnswerMap[row.id] = row._showAnswer
  console.log('after set:', { rowShowAnswer: row._showAnswer, mapShowAnswer: showAnswerMap[row.id] })
}

const showAddDialog = () => {
  isEditQuestion.value = false
  editQuestionId.value = null
  form.value = { module_id: currentModuleId.value || null, type: '', content: '', optionA: '', optionB: '', optionC: '', optionD: '', answer: '' }
  selectedFile.value = null
  dialogVisible.value = true
}

const showEditDialog = (row) => {
  isEditQuestion.value = true
  editQuestionId.value = row.id
  const opts = parseOptions(row.options)
  form.value = {
    module_id: row.module_id,
    type: row.type,
    content: row.content,
    optionA: opts.A || '',
    optionB: opts.B || '',
    optionC: opts.C || '',
    optionD: opts.D || '',
    answer: row.answer
  }
  selectedFile.value = null
  dialogVisible.value = true
}

const handleFileChange = (file) => {
  selectedFile.value = file.raw
}

const parseOptions = (options) => {
  if (!options) return {}
  try {
    return typeof options === 'string' ? JSON.parse(options) : options
  } catch { return {} }
}

const showImportDialog = async () => {
  importForm.value = {
    module_id: currentModuleId.value || null
  }
  importStep.value = 0
  importResult.value = []
  pasteJson.value = ''
  jsonParseError.value = ''
  importDialogVisible.value = true
}

const removeImportQuestion = (idx) => {
  importResult.value.splice(idx, 1)
}

const handleSaveImport = async () => {
  if (importResult.value.length === 0) {
    ElMessage.warning('没有可保存的题目')
    return
  }

  savingImport.value = true
  try {
    const res = await batchSaveQuestions({
      module_id: importForm.value.module_id,
      questions: importResult.value
    })
    ElMessage.success(res.data.message)
    importDialogVisible.value = false
    importResult.value = []
    fetchQuestions()
  } catch (err) {
    ElMessage.error(err.message || '保存失败')
  } finally {
    savingImport.value = false
  }
}

const handleSubmit = async () => {
  if (!form.value.module_id || !form.value.type || !form.value.content || !form.value.answer) {
    ElMessage.warning('请填写完整信息')
    return
  }

  const options = form.value.type === 'choice' ? JSON.stringify({
    A: form.value.optionA,
    B: form.value.optionB,
    C: form.value.optionC,
    D: form.value.optionD
  }) : null

  if (isEditQuestion.value) {
    // 编辑模式
    await updateQuestion(editQuestionId.value, {
      type: form.value.type,
      content: form.value.content,
      options: options,
      answer: form.value.answer
    })
    ElMessage.success('修改成功')
  } else {
    // 新增模式
    const fd = new FormData()
    fd.append('module_id', form.value.module_id)
    fd.append('type', form.value.type)
    fd.append('content', form.value.content)
    fd.append('answer', form.value.answer)
    if (options) fd.append('options', options)
    if (selectedFile.value) fd.append('file', selectedFile.value)
    await addQuestion(fd)
    ElMessage.success('添加成功')
  }
  dialogVisible.value = false
  fetchQuestions()
}

// 获取当前路由的 scope
const getRouteScope = () => {
  if (route.path.startsWith('/my/')) return 'mine'
  if (route.path.includes('/admin/user-')) return 'all'
  return route.query.scope || 'official'
}
// 是否为个人题库模式
const isMyScope = computed(() => route.path.startsWith('/my/') || route.query.scope === 'mine')
// 是否为管理员查看全部个人题库模式
const isAllScope = computed(() => route.path.includes('/admin/user-') || route.query.scope === 'all')

onMounted(() => {
  // 获取当前用户信息
  const userStr = localStorage.getItem('user')
  if (userStr) {
    try { currentUser.value = JSON.parse(userStr) } catch {}
  }
  fetchModules()
  if (route.query.module_id) {
    filterModule.value = parseInt(route.query.module_id)
  }
  fetchQuestions()
})
</script>

<style scoped>
.questions-view {
  padding: 20px;
}
.search-bar {
  margin-bottom: 16px;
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
.header-actions {
  display: flex;
  gap: 8px;
}
.filter-form {
  margin-bottom: 20px;
}
.batch-toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  margin-bottom: 16px;
  background: #fdf2f8;
  border: 1px solid #f8bbd0;
  border-radius: 4px;
}
.batch-info {
  font-size: 14px;
  color: #d63384;
}
.batch-info strong {
  font-size: 16px;
}
.list-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}
.question-count {
  color: #909399;
  font-size: 14px;
}

/* 答题模式样式 */
.practice-container {
  max-width: 800px;
}
.practice-card {
  margin-bottom: 16px;
}
.practice-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  font-size: 16px;
  font-weight: bold;
  color: #1a1a1a;
}
.question-content {
  font-size: 16px;
  line-height: 1.8;
  margin-bottom: 20px;
  color: #1a1a1a;
}
.question-number {
  font-weight: bold;
  color: #d63384;
  margin-right: 4px;
}
.options {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 16px;
}
.option-item {
  display: flex;
  align-items: center;
  padding: 12px 16px;
  border: 2px solid #e8e0d8;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s;
}
.option-item:hover {
  border-color: #d63384;
  background: #fdf2f8;
}
.option-item.selected {
  border-color: #d63384;
  background: #fdf2f8;
}
.option-item.correct {
  border-color: #67c23a;
  background: #f0f9eb;
}
.option-item.wrong {
  border-color: #f56c6c;
  background: #fef0f0;
}
.option-key {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: #f0f2f5;
  font-weight: bold;
  margin-right: 12px;
  flex-shrink: 0;
}
.option-item.selected .option-key {
  background: #d63384;
  color: white;
}
.option-item.correct .option-key {
  background: #67c23a;
  color: white;
}
.option-item.wrong .option-key {
  background: #f56c6c;
  color: white;
}
.option-value {
  font-size: 15px;
}
.judge-option {
  max-width: 200px;
}
.essay-input {
  margin-bottom: 16px;
}
.answer-hint {
  margin-bottom: 16px;
}
.practice-footer {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid #e8e0d8;
}
.speed-complete-label {
  font-size: 14px;
  color: #909399;
  margin-top: 4px;
}
.speed-complete-tip {
  color: #909399;
  font-size: 14px;
}

.cell-content {
  white-space: pre-wrap;
  word-break: break-word;
  line-height: 1.6;
  font-size: 14px;
  color: #1a1a1a;
  padding: 8px 0;
}
.cell-answer {
  white-space: pre-wrap;
  word-break: break-word;
  line-height: 1.5;
  font-size: 14px;
  color: #67c23a;
  padding: 8px 0;
}
.cell-answer-inline {
  margin-top: 8px;
  padding: 8px 12px;
  background: #f0f9eb;
  border-left: 3px solid #67c23a;
  border-radius: 4px;
  font-size: 14px;
  line-height: 1.6;
  color: #1a1a1a;
  white-space: pre-wrap;
  word-break: break-word;
}
:deep(.clickable-row) {
  cursor: pointer;
}

/* 覆盖表格行高限制，让内容自适应 */
:deep(.el-table) {
  --el-table-row-height: auto;
}
:deep(.el-table .el-table__body-wrapper .el-table__row) {
  height: auto !important;
}
:deep(.el-table .el-table__body-wrapper .el-table__row td .cell) {
  height: auto;
  overflow: visible;
}

.tab-badge {
  margin-left: 6px;
}
.tab-badge :deep(.el-badge__content) {
  font-size: 10px;
}
.answer-status {
  color: #67c23a;
  font-size: 14px;
  margin-left: auto;
}

/* 文档导入样式 */
.form-tip {
  font-size: 12px;
  color: #909399;
  margin-top: 4px;
}
.import-loading {
  text-align: center;
  padding: 40px 0;
}
.loading-icon {
  color: #d63384;
  animation: spin 1.5s linear infinite;
  margin-bottom: 16px;
}
@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
.loading-tip {
  color: #909399;
  font-size: 14px;
}
.import-preview {
  max-height: 400px;
  overflow-y: auto;
  border: 1px solid #e8e0d8;
  border-radius: 4px;
}
.preview-item {
  padding: 12px 16px;
  border-bottom: 1px solid #f0e8e0;
}
.preview-item:last-child {
  border-bottom: none;
}
.preview-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}
.preview-num {
  color: #909399;
  font-size: 13px;
}
.preview-content {
  font-size: 14px;
  line-height: 1.6;
  margin-bottom: 8px;
  color: #1a1a1a;
}
.preview-options {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 8px;
  padding-left: 8px;
}
.preview-option {
  font-size: 13px;
  color: #606266;
}
.preview-answer {
  font-size: 13px;
  color: #67c23a;
  font-weight: 500;
}

.question-number-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 28px;
  height: 24px;
  padding: 0 6px;
  background: #f0f2f5;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 600;
  color: #606266;
  font-family: 'Courier New', monospace;
}
</style>
