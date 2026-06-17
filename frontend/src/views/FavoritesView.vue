<template>
  <div class="reference-view">
    <div class="page-header">
      <h2>📄 题目参考</h2>
      <div class="header-actions">
        <el-tag v-if="!isAdmin" type="info" size="small">仅管理员可上传</el-tag>
        <el-upload
          v-if="isAdmin"
          ref="uploadRef"
          :action="uploadUrl"
          :headers="uploadHeaders"
          :on-success="handleUploadSuccess"
          :on-error="handleUploadError"
          :before-upload="handleBeforeUpload"
          :show-file-list="false"
          accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.gif,.txt,.xls,.xlsx,.ppt,.pptx"
        >
          <el-button type="primary" :loading="uploading">
            <el-icon><Upload /></el-icon> 上传文件
          </el-button>
        </el-upload>
      </div>
    </div>

    <!-- 文件列表 -->
    <div class="file-grid" v-loading="loading">
      <div v-for="file in files" :key="file.id" class="file-card">
        <div class="file-icon">
          <el-icon :size="40" :color="iconColor(file.mime_type)"><Document /></el-icon>
        </div>
        <div class="file-info">
          <div class="file-name" :title="file.original_name">{{ file.original_name }}</div>
          <div class="file-meta">
            <span class="file-size">{{ formatSize(file.file_size) }}</span>
            <span class="file-time">{{ formatTime(file.created_at) }}</span>
            <span class="file-uploader" v-if="file.uploader_name">上传者：{{ file.uploader_name }}</span>
          </div>
          <div v-if="file.description" class="file-desc">{{ file.description }}</div>
        </div>
        <div class="file-actions">
          <el-button type="primary" link size="small" @click="handlePreview(file)">
            <el-icon><View /></el-icon> 预览
          </el-button>
          <el-button type="success" link size="small" @click="handleDownload(file)">
            <el-icon><Download /></el-icon> 下载
          </el-button>
          <el-button v-if="isAdmin" type="danger" link size="small" @click="handleDelete(file)">
            <el-icon><Delete /></el-icon> 删除
          </el-button>
        </div>
      </div>

      <el-empty v-if="!loading && files.length === 0" description="暂无文件" />
    </div>

    <!-- 预览对话框 -->
    <el-dialog
      v-model="previewVisible"
      :title="previewData?.original_name || '文件预览'"
      width="80%"
      :fullscreen="previewType === 'html' || previewType === 'pdf' || previewType === 'image'"
      :close-on-click-modal="false"
      destroy-on-close
    >
      <div v-if="previewData" class="preview-container">
        <!-- PDF 预览 -->
        <iframe
          v-if="previewType === 'pdf'"
          :src="previewData.file_path"
          class="pdf-viewer"
          frameborder="0"
        ></iframe>

        <!-- 图片预览 -->
        <img
          v-else-if="previewType === 'image'"
          :src="previewData.file_path"
          class="image-viewer"
          alt="预览"
        />

        <!-- Word/HTML 预览（mammoth 转换） -->
        <div v-else-if="previewType === 'html'" class="word-preview" v-html="previewData.content"></div>

        <!-- 文本预览 -->
        <pre v-else-if="previewType === 'text'" class="text-preview">{{ previewData.content }}</pre>

        <!-- 需要下载的格式 -->
        <div v-else class="no-preview">
          <el-icon :size="60"><Document /></el-icon>
          <p>{{ previewData.message || '该格式不支持在线预览，请下载后查看' }}</p>
          <el-button type="primary" @click="handleDownload(previewFile)">
            <el-icon><Download /></el-icon> 下载文件
          </el-button>
        </div>

        <!-- 加载中 -->
        <div v-if="previewLoading" class="preview-loading">
          <el-icon :size="32" class="is-loading"><Loading /></el-icon>
          <p>正在加载预览...</p>
        </div>
      </div>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Upload, Document, View, Download, Delete, Loading } from '@element-plus/icons-vue'
import { getReferenceFiles, deleteReferenceFile, previewReferenceFile } from '../api'

const loading = ref(false)
const files = ref([])
const uploading = ref(false)
const uploadRef = ref(null)
const previewVisible = ref(false)
const previewFile = ref(null)
const previewData = ref(null)
const previewType = ref('')
const previewLoading = ref(false)

const currentUser = computed(() => {
  try {
    return JSON.parse(localStorage.getItem('user') || '{}')
  } catch {
    return {}
  }
})

const isAdmin = computed(() => currentUser.value.role === 'admin')

const uploadUrl = computed(() => {
  const base = import.meta.env.VITE_USE_TUNNEL === 'true'
    ? (import.meta.env.VITE_API_BASE_URL || '') + '/api/reference/upload'
    : '/api/reference/upload'
  return base
})

const uploadHeaders = computed(() => {
  const token = localStorage.getItem('token')
  return { Authorization: `Bearer ${token}` }
})


const iconColor = (mimeType) => {
  if (!mimeType) return '#409eff'
  if (mimeType.includes('pdf')) return '#f56c6c'
  if (mimeType.includes('word') || mimeType.includes('document')) return '#409eff'
  if (mimeType.includes('image')) return '#67c23a'
  if (mimeType.includes('excel') || mimeType.includes('spreadsheet')) return '#67c23a'
  if (mimeType.includes('powerpoint') || mimeType.includes('presentation')) return '#e6a23c'
  if (mimeType.includes('text')) return '#909399'
  return '#409eff'
}

const formatSize = (bytes) => {
  if (!bytes) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  let i = 0
  let size = bytes
  while (size >= 1024 && i < units.length - 1) {
    size /= 1024
    i++
  }
  return size.toFixed(i === 0 ? 0 : 1) + ' ' + units[i]
}

const formatTime = (dateStr) => {
  if (!dateStr) return ''
  return new Date(dateStr).toLocaleString('zh-CN')
}

const fetchFiles = async () => {
  loading.value = true
  try {
    const res = await getReferenceFiles()
    if (res.data.code === 200) {
      files.value = res.data.data
    }
  } catch (err) {
    ElMessage.error('加载文件列表失败')
  } finally {
    loading.value = false
  }
}

const handleBeforeUpload = (file) => {
  const maxSize = 50 * 1024 * 1024
  if (file.size > maxSize) {
    ElMessage.warning('文件大小不能超过 50MB')
    return false
  }
  uploading.value = true
  return true
}

const handleUploadSuccess = (res) => {
  uploading.value = false
  if (res.code === 200) {
    ElMessage.success('上传成功')
    fetchFiles()
  } else {
    ElMessage.error(res.message || '上传失败')
  }
}

const handleUploadError = (err) => {
  uploading.value = false
  ElMessage.error('上传失败: ' + (err.message || '未知错误'))
}

const handlePreview = async (file) => {
  previewFile.value = file
  previewVisible.value = true
  previewData.value = null
  previewType.value = ''
  previewLoading.value = true

  try {
    const res = await previewReferenceFile(file.id)
    if (res.data.code === 200) {
      const data = res.data.data
      previewData.value = data
      previewType.value = data.type
    } else {
      ElMessage.error(res.data.message || '预览失败')
      previewType.value = 'download'
      previewData.value = {
        message: '预览加载失败，请下载后查看',
        file_path: file.file_path,
        original_name: file.original_name
      }
    }
  } catch (err) {
    console.error('预览失败:', err)
    // 降级：直接使用文件路径预览（PDF/图片）
    const ext = (file.original_name || '').toLowerCase()
    if (ext.endsWith('.pdf')) {
      previewType.value = 'pdf'
      previewData.value = { file_path: file.file_path, original_name: file.original_name }
    } else if (/\.(png|jpg|jpeg|gif)$/i.test(ext)) {
      previewType.value = 'image'
      previewData.value = { file_path: file.file_path, original_name: file.original_name }
    } else {
      previewType.value = 'download'
      previewData.value = {
        message: '预览加载失败，请下载后查看',
        file_path: file.file_path,
        original_name: file.original_name
      }
    }
  } finally {
    previewLoading.value = false
  }
}

const handleDownload = (file) => {
  const baseUrl = import.meta.env.VITE_USE_TUNNEL === 'true'
    ? (import.meta.env.VITE_API_BASE_URL || '')
    : ''
  const url = baseUrl + file.file_path
  const a = document.createElement('a')
  a.href = url
  a.download = file.original_name
  a.target = '_blank'
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
}

const handleDelete = async (file) => {
  try {
    await ElMessageBox.confirm(
      `确定删除文件「${file.original_name}」？`,
      '确认删除',
      { type: 'warning' }
    )
    await deleteReferenceFile(file.id)
    ElMessage.success('已删除')
    fetchFiles()
  } catch (err) {
    if (err !== 'cancel') ElMessage.error('删除失败')
  }
}

onMounted(fetchFiles)
</script>

<style scoped>
.reference-view {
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
.header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.file-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 16px;
}

.file-card {
  background: #fff;
  border-radius: 8px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  box-shadow: 0 1px 4px rgba(0,0,0,0.06);
  transition: box-shadow 0.2s, transform 0.2s;
  border: 1px solid #f0e8e0;
}
.file-card:hover {
  box-shadow: 0 4px 12px rgba(0,0,0,0.08);
  transform: translateY(-2px);
  border-color: #d63384;
}

.file-icon {
  display: flex;
  justify-content: center;
  padding: 8px 0;
}

.file-info {
  flex: 1;
}
.file-name {
  font-weight: 600;
  font-size: 14px;
  color: #1a1a1a;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  margin-bottom: 4px;
}
.file-meta {
  display: flex;
  gap: 12px;
  font-size: 12px;
  color: #909399;
  flex-wrap: wrap;
}
.file-desc {
  font-size: 12px;
  color: #606266;
  margin-top: 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.file-actions {
  display: flex;
  justify-content: center;
  gap: 8px;
  border-top: 1px solid #f0e8e0;
  padding-top: 12px;
}

.preview-container {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 300px;
  position: relative;
}
.pdf-viewer {
  width: 100%;
  height: 80vh;
}
.image-viewer {
  max-width: 100%;
  max-height: 70vh;
  object-fit: contain;
}
.no-preview {
  text-align: center;
  color: #909399;
}
.no-preview p {
  margin: 16px 0;
}

/* Word 文档预览样式（mammoth 转换的 HTML） */
.word-preview {
  width: 100%;
  max-height: 80vh;
  overflow-y: auto;
  padding: 20px 40px;
  background: #fff;
  color: #333;
  font-size: 14px;
  line-height: 1.8;
  text-align: left;
}
.word-preview h1,
.word-preview h2,
.word-preview h3,
.word-preview h4 {
  margin-top: 1.2em;
  margin-bottom: 0.6em;
  color: #1a1a1a;
}
.word-preview p {
  margin: 0.5em 0;
}
.word-preview table {
  border-collapse: collapse;
  width: 100%;
  margin: 1em 0;
}
.word-preview table td,
.word-preview table th {
  border: 1px solid #ddd;
  padding: 8px;
}
.word-preview img {
  max-width: 100%;
  height: auto;
}

/* 文本预览样式 */
.text-preview {
  width: 100%;
  max-height: 70vh;
  overflow-y: auto;
  padding: 16px;
  background: #faf8f5;
  border-radius: 4px;
  font-size: 13px;
  line-height: 1.6;
  white-space: pre-wrap;
  word-wrap: break-word;
  text-align: left;
  margin: 0;
  border: 1px solid #f0e8e0;
}

/* 预览加载中 */
.preview-loading {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  text-align: center;
  color: #909399;
}
.preview-loading .is-loading {
  animation: rotating 1.5s linear infinite;
}
@keyframes rotating {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
</style>
