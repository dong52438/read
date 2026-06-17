<template>
  <div class="login-view">
    <div class="login-card">
      <h2>📚 问道速刷</h2>
      <el-alert
        v-if="!serverStatus.online"
        title="服务器暂时不可用"
        :description="serverStatus.message"
        type="warning"
        :closable="false"
        show-icon
        style="margin-bottom: 16px;"
      />
      <el-form ref="formRef" :model="form" :rules="rules" @keyup.enter="handleRegister">
        <el-form-item prop="account">
          <el-input v-model="form.account" placeholder="手机号（11位）或邮箱" size="large" />
        </el-form-item>
        <el-form-item prop="nickname">
          <el-input v-model="form.nickname" placeholder="昵称（选填）" size="large" />
        </el-form-item>
        <el-form-item prop="password">
          <el-input v-model="form.password" type="password" placeholder="密码（6-50位）" size="large" show-password />
        </el-form-item>
        <el-form-item prop="confirmPassword">
          <el-input v-model="form.confirmPassword" type="password" placeholder="确认密码" size="large" show-password />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" size="large" style="width:100%" :loading="loading" @click="handleRegister">
            注册
          </el-button>
        </el-form-item>
      </el-form>
      <div class="switch-link">
        已有账号？
        <el-link type="primary" @click="$router.push('/login')">立即登录</el-link>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import api, { checkServerHealth } from '../api'

const router = useRouter()
const formRef = ref(null)
const loading = ref(false)
const serverStatus = ref({ online: true, message: '' })

const form = reactive({
  account: '',
  nickname: '',
  password: '',
  confirmPassword: ''
})

// 页面加载时检测服务器状态
onMounted(async () => {
  const status = await checkServerHealth()
  serverStatus.value = status
  if (!status.online) {
    ElMessage.warning('服务器暂时不可用，注册可能会失败')
  }
})

const validateConfirm = (rule, value, callback) => {
  if (value !== form.password) {
    callback(new Error('两次输入的密码不一致'))
  } else {
    callback()
  }
}

const rules = {
  account: [{ required: true, message: '请输入手机号或邮箱', trigger: 'blur' }],
  password: [
    { required: true, message: '请输入密码', trigger: 'blur' },
    { min: 6, max: 50, message: '密码长度需在6-50个字符之间', trigger: 'blur' }
  ],
  confirmPassword: [
    { required: true, message: '请确认密码', trigger: 'blur' },
    { validator: validateConfirm, trigger: 'blur' }
  ]
}

async function handleRegister() {
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return
  loading.value = true
  try {
    const res = await api.post('/auth/register', {
      account: form.account,
      password: form.password,
      nickname: form.nickname || undefined
    })
    if (res.data.code === 200) {
      const user = res.data.data
      // 注册后获取完整用户信息（含头像）
      try {
        const profileRes = await api.get('/auth/profile')
        if (profileRes.data.code === 200) {
          Object.assign(user, profileRes.data.data)
        }
      } catch {}
      localStorage.setItem('user', JSON.stringify(user))
      localStorage.setItem('token', user.token)
      ElMessage.success('注册成功')
      router.push('/')
    } else {
      ElMessage.error(res.data.message || '注册失败')
    }
  } catch (e) {
    const err = e || {}
    switch (err.type) {
      case 'network':
      case 'timeout':
        ElMessage.error({ message: err.message || '服务器无响应，请稍后重试', duration: 5000 })
        serverStatus.value = { online: false, message: err.message }
        break
      case 'business':
        // 400 参数错误 / 409 账号已注册
        ElMessage.error(err.message || '注册信息有误')
        break
      case 'server':
        ElMessage.error(err.message || '服务器错误，请稍后重试')
        break
      default:
        ElMessage.error(err.message || '注册失败，请重试')
    }
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.login-view {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 100vh;
  background: linear-gradient(135deg, #faf8f5 0%, #fdf2f8 50%, #faf8f5 100%);
  position: relative;
}
.login-view::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: radial-gradient(ellipse at 20% 50%, rgba(214, 51, 132, 0.05) 0%, transparent 50%),
              radial-gradient(ellipse at 80% 50%, rgba(0, 0, 0, 0.03) 0%, transparent 50%);
  pointer-events: none;
}
.login-card {
  width: 380px;
  padding: 40px 32px;
  background: #fff;
  border-radius: 12px;
  border: 1px solid #f0e8e0;
  box-shadow: 0 4px 24px rgba(0, 0, 0, 0.06);
  position: relative;
  z-index: 1;
}
.login-card h2 {
  text-align: center;
  margin: 0 0 28px;
  font-size: 22px;
  color: #1a1a1a;
  letter-spacing: 2px;
}
.switch-link {
  text-align: center;
  margin-top: 16px;
  font-size: 14px;
  color: #909399;
}
</style>
