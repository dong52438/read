import axios from 'axios'

// 根据环境变量动态配置 API 基础地址
// 本地开发时使用 Vite 代理（'/api'）
// 内网穿透时使用完整的公网地址
const getBaseURL = () => {
  const useTunnel = import.meta.env.VITE_USE_TUNNEL === 'true'
  const apiBaseUrl = import.meta.env.VITE_API_BASE_URL
  
  if (useTunnel && apiBaseUrl) {
    // 内网穿透模式：使用完整的公网地址
    return `${apiBaseUrl}/api`
  }
  
  // 本地开发模式：使用 Vite 代理
  return '/api'
}

const api = axios.create({
  baseURL: getBaseURL(),
  timeout: 15000
})

// 请求拦截器 - 自动添加Token
api.interceptors.request.use(config => {
  const token = localStorage.getItem('token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// 响应拦截器 - 统一错误处理
api.interceptors.response.use(
  response => response,
  error => {
    // 服务器有响应（HTTP 状态码 4xx/5xx）
    if (error.response) {
      const { status, data } = error.response
      const msg = data?.message || ''

      // 401 未授权：Token 过期或无效
      if (status === 401) {
        localStorage.removeItem('token')
        localStorage.removeItem('user')
        if (window.location.pathname !== '/login') {
          window.location.href = '/login'
        }
        return Promise.reject({ code: 401, message: msg || '登录已过期，请重新登录', type: 'auth' })
      }

      // 403 禁止访问
      if (status === 403) {
        return Promise.reject({ code: 403, message: msg || '账号已被禁用', type: 'auth' })
      }

      // 409 冲突（如账号已注册）
      if (status === 409) {
        return Promise.reject({ code: 409, message: msg || '数据冲突', type: 'business' })
      }

      // 429 限流
      if (status === 429) {
        return Promise.reject({ code: 429, message: msg || '操作过于频繁，请稍后再试', type: 'rateLimit' })
      }

      // 400 参数错误
      if (status === 400) {
        return Promise.reject({ code: 400, message: msg || '请求参数错误', type: 'business' })
      }

      // 500 服务器错误
      if (status === 500) {
        return Promise.reject({ code: 500, message: msg || '服务器内部错误，请稍后重试', type: 'server' })
      }

      // 其他错误
      return Promise.reject({ code: status, message: msg || '请求失败', type: 'server' })
    }

    // 请求已发出但没有收到响应（网络问题 / 服务器未响应）
    if (error.request) {
      // 超时
      if (error.code === 'ECONNABORTED' || error.message?.includes('timeout')) {
        return Promise.reject({ code: -1, message: '请求超时，服务器响应过慢，请稍后重试', type: 'timeout' })
      }
      // 服务器完全不可达（后端未启动、网络断开等）
      return Promise.reject({ code: -2, message: '无法连接到服务器，请检查网络或联系管理员', type: 'network' })
    }

    // 请求未发出（配置错误等）
    return Promise.reject({ code: -3, message: '请求发送失败: ' + (error.message || '未知错误'), type: 'config' })
  }
)

// 检测后端是否可达
export async function checkServerHealth() {
  try {
    const res = await api.get('/modules', { timeout: 5000, params: { _t: Date.now() } })
    return { online: true, message: '服务器正常' }
  } catch (e) {
    if (e.type === 'network' || e.type === 'timeout') {
      return { online: false, message: e.message }
    }
    // 有响应说明服务在线（即使返回错误）
    return { online: true, message: '服务器在线' }
  }
}

// ========== 认证相关 API ==========
export const login = (data) => api.post('/auth/login', data)
export const register = (data) => api.post('/auth/register', data)
export const getProfile = () => api.get('/auth/profile')
export const updateProfile = (data) => api.put('/auth/profile', data)
export const changePassword = (data) => api.put('/auth/password', data)
export const getAiConfig = () => api.get('/auth/ai-config')
export const saveAiConfig = (data) => api.put('/auth/ai-config', data)
export const getAiKey = () => api.get('/auth/ai-key')
export const uploadAvatar = (formData) => api.post('/auth/avatar', formData, {
  headers: { 'Content-Type': 'multipart/form-data' }
})

// ========== 模块相关 API ==========
// scope: 'official'(默认) | 'mine' | 'all'
export const getModules = (params) => api.get('/modules', { params })
export const addModule = (data) => api.post('/modules', data)
export const updateModule = (id, data) => api.put(`/modules/${id}`, data)
export const deleteModule = (id) => api.delete(`/modules/${id}`)

// ========== 题目相关 API ==========
export const getQuestions = (params) => api.get('/questions', { params })
export const addQuestion = (formData) => api.post('/questions', formData, {
  headers: { 'Content-Type': 'multipart/form-data' }
})
export const deleteQuestion = (id) => api.delete(`/questions/${id}`)
export const batchDeleteQuestions = (ids) => api.delete('/questions/batch', { data: { ids } })
export const batchMoveQuestions = (ids, module_id) => api.put('/questions/batch/move', { ids, module_id })
export const updateQuestion = (id, data) => api.put(`/questions/${id}`, data)
export const importQuestions = (formData) => api.post('/questions/import', formData, {
  headers: { 'Content-Type': 'multipart/form-data' },
  timeout: 120000 // AI生成可能需要较长时间
})
export const batchSaveQuestions = (data) => api.post('/questions/batch-save', data)

// ========== 回收站 API ==========
export const getTrashQuestions = () => api.get('/questions/trash')
export const restoreQuestions = (ids) => api.post('/questions/trash/restore', { ids })
export const permanentDeleteQuestions = (ids) => api.delete('/questions/trash/permanent', { data: { ids } })
export const cleanTrash = () => api.post('/questions/trash/clean')

// ========== 答题记录 API ==========
export const submitAnswer = (data) => api.post('/answers/submit', data)
export const batchSubmitAnswers = (data) => api.post('/answers/batch-submit', data)
export const getAnswerHistory = (params) => api.get('/answers/history', { params })
export const getAnswerStats = (params) => api.get('/answers/stats', { params })
export const getProgress = () => api.get('/answers/progress')

// ========== 收藏 API ==========
export const toggleFavorite = (data) => api.post('/favorites/toggle', data)
export const getFavorites = (params) => api.get('/favorites', { params })
export const checkFavorite = (questionId) => api.get(`/favorites/check/${questionId}`)

// ========== 留言板 API ==========
export const submitFeedback = (data) => api.post('/feedback', data)
export const getFeedbackList = () => api.get('/feedback')
export const replyFeedback = (id, data) => api.post(`/feedback/${id}/reply`, data)
export const deleteFeedback = (id) => api.delete(`/feedback/${id}`)
export const deleteFeedbackReply = (replyId) => api.delete(`/feedback/reply/${replyId}`)
export const updateFeedbackStatus = (id, status) => api.put(`/feedback/${id}/status`, { status })
export const pinFeedback = (id, pinned) => api.put(`/feedback/${id}/pin`, { pinned })

// ========== 熟练度 API ==========
export const saveMastery = (data) => api.post('/mastery/save', data)
export const batchSaveMastery = (data) => api.post('/mastery/batch-save', data)
export const getMasteryList = (params) => api.get('/mastery', { params })
export const getMasteryStats = (params) => api.get('/mastery/stats', { params })
export const getReviewQuestions = (params) => api.get('/mastery/review', { params })
export const getReviewStats = () => api.get('/mastery/review-stats')
export const getModuleMasteryStats = () => api.get('/mastery/module-stats')

// ========== 管理员 API ==========
export const getAdminUsers = (params) => api.get('/admin/users', { params })
export const updateUserStatus = (id, status) => api.put(`/admin/users/${id}/status`, { status })
export const resetUserPassword = (id, new_password) => api.put(`/admin/users/${id}/reset-password`, { new_password })
export const getAdminStatsOverview = () => api.get('/admin/stats/overview')
export const getAdminStatsModules = () => api.get('/admin/stats/modules')
export const getAdminLeaderboard = () => api.get('/admin/stats/leaderboard')

// ========== 题目参考（文件管理）API ==========
export const uploadReferenceFile = (formData) => api.post('/reference/upload', formData, {
  headers: { 'Content-Type': 'multipart/form-data' },
  timeout: 120000
})
export const getReferenceFiles = () => api.get('/reference')
export const deleteReferenceFile = (id) => api.delete(`/reference/${id}`)
export const previewReferenceFile = (id) => api.get(`/reference/preview/${id}`)

export default api
