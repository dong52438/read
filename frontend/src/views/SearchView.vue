<template>
  <div class="search-view">
    <div class="page-header">
      <h2>🔍 题目搜索</h2>
    </div>

    <!-- 搜索框 -->
    <div class="search-bar">
      <div class="search-controls">
        <el-select v-model="searchScope" style="width:120px">
          <el-option label="官方题库" value="official" />
          <el-option label="我的题库" value="mine" />
        </el-select>
        <el-select v-model="searchField" style="width:100px">
          <el-option label="全部" value="all" />
          <el-option label="题目" value="content" />
          <el-option label="答案" value="answer" />
        </el-select>
      </div>
      <div class="search-input-row">
        <el-input
          v-model="keyword"
          placeholder="输入关键词搜索题目内容或答案..."
          size="large"
          clearable
          @keyup.enter="doSearch"
          @clear="doSearch"
          style="flex:1"
        />
        <el-button type="primary" size="large" @click="doSearch" :loading="loading">搜索</el-button>
      </div>
    </div>

    <!-- 搜索结果 -->
    <div v-if="searched" class="search-results">
      <div class="results-info" v-if="total > 0">
        找到 <strong>{{ total }}</strong> 条结果
      </div>

      <div v-if="questions.length > 0" class="result-list">
        <el-card v-for="(q, idx) in questions" :key="q.id" class="result-card" shadow="hover">
          <div class="result-header">
            <el-tag :type="typeTag(q.type)" size="small">{{ typeLabel(q.type) }}</el-tag>
            <el-tag size="small" type="info">{{ q.module_name || '未知模块' }}</el-tag>
            <span class="result-id">ID: {{ q.id }}</span>
          </div>
          <div class="result-content" v-html="highlight(q.content)"></div>
          <div v-if="q.options" class="result-options">
            <span v-for="(val, key) in parseOptions(q.options)" :key="key" class="option-item">
              {{ key }}. {{ val }}
            </span>
          </div>
          <div class="result-answer">
            <strong>答案：</strong>
            <span v-if="showAnswers[q.id]" v-html="highlight(q.answer)"></span>
            <el-button v-else type="primary" link size="small" @click="showAnswers[q.id] = true">显示答案</el-button>
          </div>
          <div class="result-actions">
            <el-button type="primary" size="small" link @click="goToModule(q)">查看所属模块</el-button>
          </div>
        </el-card>
      </div>

      <el-empty v-else-if="searched" description="未找到匹配的题目" />

      <!-- 分页 -->
      <div class="pagination" v-if="total > pageSize">
        <el-pagination
          v-model:current-page="currentPage"
          :page-size="pageSize"
          :total="total"
          layout="prev, pager, next"
          @current-change="doSearch"
        />
      </div>
    </div>

    <el-empty v-if="!searched" description="输入关键词开始搜索" />
  </div>
</template>

<script setup>
import { ref, reactive } from 'vue'
import { useRouter } from 'vue-router'
import { getQuestions } from '../api'

const router = useRouter()
const keyword = ref('')
const searchScope = ref('official')
const searchField = ref('all')
const questions = ref([])
const total = ref(0)
const currentPage = ref(1)
const pageSize = 20
const searched = ref(false)
const loading = ref(false)
const showAnswers = reactive({})

const typeLabel = (type) => {
  const map = { choice: '选择题', judge: '判断题', essay: '场景题' }
  return map[type] || type
}

const typeTag = (type) => {
  const map = { choice: 'primary', judge: 'success', essay: 'warning' }
  return map[type] || ''
}

const parseOptions = (options) => {
  if (!options) return {}
  try {
    return typeof options === 'string' ? JSON.parse(options) : options
  } catch { return {} }
}

// 高亮关键词
const highlight = (text) => {
  if (!text || !keyword.value.trim()) return text
  const kw = keyword.value.trim()
  const regex = new RegExp(`(${kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi')
  return text.replace(regex, '<mark style="background:#ffd700;padding:0 2px;border-radius:2px">$1</mark>')
}

const doSearch = async () => {
  if (!keyword.value.trim()) {
    questions.value = []
    total.value = 0
    searched.value = false
    return
  }
  searched.value = true
  loading.value = true
  try {
    const res = await getQuestions({
      keyword: keyword.value.trim(),
      scope: searchScope.value,
      searchField: searchField.value,
      page: currentPage.value,
      page_size: pageSize
    })
    questions.value = res.data.data
    total.value = res.data.total
  } catch (err) {
    questions.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

const goToModule = (q) => {
  if (searchScope.value === 'mine') {
    router.push({ path: '/my/questions', query: { module_id: q.module_id } })
  } else {
    router.push({ path: '/questions', query: { module_id: q.module_id } })
  }
}
</script>

<style scoped>
.search-view {
  padding: 20px;
  max-width: 900px;
  margin: 0 auto;
}
.page-header h2 {
  margin: 0 0 20px 0;
  color: #1a1a1a;
}
.search-bar {
  margin-bottom: 24px;
}
.search-controls {
  display: flex;
  gap: 12px;
  margin-bottom: 12px;
}
.search-input-row {
  display: flex;
  gap: 12px;
  align-items: center;
}
.results-info {
  color: #909399;
  font-size: 14px;
  margin-bottom: 16px;
}
.result-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.result-card {
  transition: transform 0.2s;
  border: 1px solid #f0e8e0;
}
.result-card:hover {
  transform: translateY(-2px);
  border-color: #d63384;
}
.result-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}
.result-id {
  margin-left: auto;
  color: #909399;
  font-size: 12px;
}
.result-content {
  font-size: 15px;
  line-height: 1.8;
  margin-bottom: 10px;
  color: #1a1a1a;
}
.result-options {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 10px;
  padding-left: 8px;
}
.option-item {
  font-size: 14px;
  color: #606266;
}
.result-answer {
  font-size: 14px;
  color: #67c23a;
  margin-bottom: 8px;
}
.result-actions {
  display: flex;
  justify-content: flex-end;
}
.pagination {
  margin-top: 24px;
  display: flex;
  justify-content: center;
}
</style>
