<template>
  <div class="profile-view">
    <div class="page-header">
      <h2>👤 个人中心</h2>
    </div>

    <el-row :gutter="24">
      <!-- 左侧：头像和基本信息 -->
      <el-col :xs="24" :sm="24" :md="8">
        <el-card shadow="never">
          <div class="avatar-section">
            <el-avatar :size="120" :src="profile.avatar || ''" class="user-avatar">
              {{ profile.nickname ? profile.nickname.charAt(0) : '?' }}
            </el-avatar>
            <div class="avatar-actions">
              <el-upload
                :auto-upload="false"
                :show-file-list="false"
                :on-change="handleAvatarChange"
                accept="image/*"
                :before-upload="beforeAvatarUpload"
              >
                <el-button size="small" type="primary">更换头像</el-button>
              </el-upload>
              <el-button v-if="profile.avatar" size="small" type="danger" @click="removeAvatar">移除头像</el-button>
            </div>
          </div>
          <el-divider />
          <div class="info-brief">
            <div class="info-item">
              <span class="info-label">昵称</span>
              <span class="info-value">{{ profile.nickname || '-' }}</span>
            </div>
            <div class="info-item">
              <span class="info-label">修仙等级</span>
              <span class="info-value">
                <CultivationLevel v-if="profile.cultivation" :cultivation="profile.cultivation" size="medium" :showBar="true" />
                <span v-else class="text-muted">加载中...</span>
              </span>
            </div>
            <div class="info-item">
              <span class="info-label">手机</span>
              <span class="info-value">{{ profile.phone || '-' }}</span>
            </div>
            <div class="info-item">
              <span class="info-label">邮箱</span>
              <span class="info-value">{{ profile.email || '-' }}</span>
            </div>
            <div class="info-item">
              <span class="info-label">角色</span>
              <span class="info-value">
                <el-tag :type="profile.role === 'admin' ? 'danger' : 'info'" size="small">
                  {{ profile.role === 'admin' ? '管理员' : '普通用户' }}
                </el-tag>
              </span>
            </div>
            <div class="info-item">
              <span class="info-label">注册时间</span>
              <span class="info-value">{{ formatDate(profile.created_at) }}</span>
            </div>
            <div class="info-item">
              <span class="info-label">最后登录</span>
              <span class="info-value">{{ formatDate(profile.last_login) || '未登录' }}</span>
            </div>
          </div>
        </el-card>

        <!-- 修炼进度卡片 -->
        <el-card shadow="never" style="margin-top:20px">
          <template #header><span>🧘 修炼进度</span></template>
          <div class="cultivation-progress-card">
            <div class="cp-level">
              <CultivationLevel v-if="profile.cultivation" :cultivation="profile.cultivation" size="large" :showBar="false" />
            </div>
            <div class="cp-exp-section" v-if="profile.cultivation">
              <div class="cp-exp-label">
                <span>突破进度</span>
                <span class="cp-exp-num">{{ profile.cultivation.progress }}%</span>
              </div>
              <el-progress
                :percentage="profile.cultivation.progress"
                :stroke-width="12"
                :color="expColor"
                :format="() => ''"
              />
              <div class="cp-exp-detail">
                已刷 <strong>{{ profile.cultivation.questionsAnswered || 0 }}</strong> 题
                <template v-if="profile.cultivation.level < 36">
                  · 还需 <strong>{{ 100 - (profile.cultivation.answeredInLevel || 0) }}</strong> 题突破
                </template>
                <template v-else>
                  · 🎉 已达最高境界！
                </template>
              </div>
            </div>
          </div>
        </el-card>

        <!-- 刷题说明卡片 -->
        <el-card shadow="never" style="margin-top:20px">
          <template #header><span>📖 修炼说明</span></template>
          <div class="cultivation-guide">
            <p>📝 <strong>每刷1题</strong> = 0.01 经验值</p>
            <p>⬆️ <strong>每刷100题</strong> = 突破1层小境界</p>
            <p>🏯 每个大境界分 <strong>前期·中期·后期</strong> 三层</p>
            <p>🌟 共 <strong>12大境界 · 36层</strong> + 凡人</p>
            <el-divider style="margin:12px 0" />
            <div class="guide-realms">
              <div v-for="(realm, i) in realms" :key="i" class="guide-realm">
                <span class="gr-emoji">{{ realm.emoji }}</span>
                <span class="gr-name">{{ realm.name }}</span>
                <span class="gr-levels">Lv.{{ i * 3 + 1 }}-{{ Math.min((i + 1) * 3, 36) }}</span>
              </div>
            </div>
          </div>
        </el-card>
      </el-col>

      <!-- 右侧：编辑表单 -->
      <el-col :xs="24" :sm="24" :md="16">
        <!-- 修改昵称 -->
        <el-card shadow="never" style="margin-bottom:20px">
          <template #header><span>修改昵称</span></template>
          <el-form :model="nicknameForm" label-width="80px" style="max-width:400px">
            <el-form-item label="新昵称">
              <el-input v-model="nicknameForm.nickname" placeholder="请输入新昵称" maxlength="50" show-word-limit />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" :loading="savingNickname" @click="handleUpdateNickname">保存昵称</el-button>
            </el-form-item>
          </el-form>
        </el-card>

        <!-- 修改密码 -->
        <el-card shadow="never" style="margin-bottom:20px">
          <template #header><span>修改密码</span></template>
          <el-form :model="passwordForm" label-width="80px" style="max-width:400px">
            <el-form-item label="原密码">
              <el-input v-model="passwordForm.oldPassword" type="password" placeholder="请输入原密码" show-password />
            </el-form-item>
            <el-form-item label="新密码">
              <el-input v-model="passwordForm.newPassword" type="password" placeholder="请输入新密码（6-50位）" show-password />
            </el-form-item>
            <el-form-item label="确认密码">
              <el-input v-model="passwordForm.confirmPassword" type="password" placeholder="请再次输入新密码" show-password />
            </el-form-item>
            <el-form-item>
              <el-button type="warning" :loading="savingPassword" @click="handleChangePassword">修改密码</el-button>
            </el-form-item>
          </el-form>
        </el-card>

      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { getProfile, updateProfile, changePassword, uploadAvatar } from '../api'
import CultivationLevel from '../components/CultivationLevel.vue'

const profile = ref({})
const savingNickname = ref(false)
const savingPassword = ref(false)

const nicknameForm = reactive({ nickname: '' })
const passwordForm = reactive({ oldPassword: '', newPassword: '', confirmPassword: '' })
const avatarForm = reactive({ avatar: '' })

// 12大境界列表
const realms = [
  { name: '练气', emoji: '💨' },
  { name: '筑基', emoji: '⛰️' },
  { name: '金丹', emoji: '🟡' },
  { name: '元婴', emoji: '🐣' },
  { name: '化神', emoji: '🔮' },
  { name: '炼虚', emoji: '🌀' },
  { name: '合体', emoji: '♾️' },
  { name: '大乘', emoji: '☸️' },
  { name: '渡劫', emoji: '🌩️' },
  { name: '真仙', emoji: '🌠' },
  { name: '金仙', emoji: '👼' },
  { name: '大罗金仙', emoji: '🐉' }
]

// 经验条颜色 - 根据等级变化
const expColor = computed(() => {
  const lv = profile.value.cultivation?.level || 0
  if (lv <= 0) return '#909399'
  if (lv <= 3) return '#4caf50'
  if (lv <= 6) return '#f9a825'
  if (lv <= 9) return '#f57f17'
  if (lv <= 12) return '#7b1fa2'
  if (lv <= 15) return '#1565c0'
  if (lv <= 18) return '#4527a0'
  if (lv <= 21) return '#00838f'
  if (lv <= 24) return '#d84315'
  if (lv <= 27) return '#c62828'
  if (lv <= 30) return '#37474f'
  if (lv <= 33) return '#e65100'
  return '#6a1b9a'
})

const formatDate = (dateStr) => {
  if (!dateStr) return ''
  return new Date(dateStr).toLocaleString('zh-CN')
}

const fetchProfile = async () => {
  try {
    const res = await getProfile()
    profile.value = res.data.data
    nicknameForm.nickname = profile.value.nickname || ''
    avatarForm.avatar = profile.value.avatar || ''
    // 更新 localStorage 中的用户信息（含 cultivation）
    const user = JSON.parse(localStorage.getItem('user') || '{}')
    user.nickname = profile.value.nickname
    user.avatar = profile.value.avatar
    user.cultivation = profile.value.cultivation
    localStorage.setItem('user', JSON.stringify(user))
  } catch (err) {
    ElMessage.error('获取个人信息失败')
  }
}

const handleUpdateNickname = async () => {
  if (!nicknameForm.nickname.trim()) {
    ElMessage.warning('请输入昵称')
    return
  }
  savingNickname.value = true
  try {
    const res = await updateProfile({ nickname: nicknameForm.nickname.trim() })
    ElMessage.success('昵称修改成功')
    profile.value = { ...profile.value, ...res.data.data }
    // 更新 localStorage
    const user = JSON.parse(localStorage.getItem('user') || '{}')
    user.nickname = res.data.data.nickname
    localStorage.setItem('user', JSON.stringify(user))
  } catch (err) {
    ElMessage.error(err.message || '修改失败')
  } finally {
    savingNickname.value = false
  }
}

const handleChangePassword = async () => {
  if (!passwordForm.oldPassword || !passwordForm.newPassword) {
    ElMessage.warning('请填写原密码和新密码')
    return
  }
  if (passwordForm.newPassword.length < 6) {
    ElMessage.warning('新密码长度不能少于6位')
    return
  }
  if (passwordForm.newPassword !== passwordForm.confirmPassword) {
    ElMessage.warning('两次输入的密码不一致')
    return
  }
  savingPassword.value = true
  try {
    await changePassword({
      oldPassword: passwordForm.oldPassword,
      newPassword: passwordForm.newPassword
    })
    ElMessage.success('密码修改成功')
    passwordForm.oldPassword = ''
    passwordForm.newPassword = ''
    passwordForm.confirmPassword = ''
  } catch (err) {
    ElMessage.error(err.message || '修改失败')
  } finally {
    savingPassword.value = false
  }
}

const beforeAvatarUpload = (file) => {
  const isImage = file.type.startsWith('image/')
  const isLt2M = file.size / 1024 / 1024 < 2
  if (!isImage) {
    ElMessage.error('请选择图片文件')
    return false
  }
  if (!isLt2M) {
    ElMessage.error('头像图片不能超过 2MB')
    return false
  }
  return true
}

const handleAvatarChange = async (file) => {
  try {
    const formData = new FormData()
    formData.append('avatar', file.raw)
    const res = await uploadAvatar(formData)
    if (res.data.code === 200) {
      ElMessage.success('头像上传成功')
      profile.value = res.data.data
      avatarForm.avatar = res.data.data.avatar
      const user = JSON.parse(localStorage.getItem('user') || '{}')
      user.avatar = res.data.data.avatar
      localStorage.setItem('user', JSON.stringify(user))
    }
  } catch (err) {
    ElMessage.error(err.message || '头像上传失败')
  }
}

const removeAvatar = async () => {
  try {
    const res = await updateProfile({ avatar: '' })
    ElMessage.success('头像已移除')
    profile.value.avatar = null
    avatarForm.avatar = ''
    const user = JSON.parse(localStorage.getItem('user') || '{}')
    user.avatar = null
    localStorage.setItem('user', JSON.stringify(user))
  } catch (err) {
    ElMessage.error('操作失败')
  }
}

onMounted(() => {
  fetchProfile()
})
</script>

<style scoped>
.profile-view {
  padding: 20px;
}
.page-header {
  margin-bottom: 20px;
}
.page-header h2 {
  margin: 0;
  color: #1a1a1a;
}
.avatar-section {
  text-align: center;
  padding: 20px 0;
}
.user-avatar {
  margin-bottom: 16px;
  background: linear-gradient(135deg, #d63384 0%, #e84393 100%);
  font-size: 48px;
  color: #fff;
}
.avatar-actions {
  display: flex;
  justify-content: center;
  gap: 8px;
}
.info-brief {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.info-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 4px 0;
  border-bottom: 1px solid #f0e8e0;
}
.info-item:last-child {
  border-bottom: none;
}
.info-label {
  color: #909399;
  font-size: 14px;
}
.info-value {
  color: #1a1a1a;
  font-size: 14px;
}

/* 修炼进度卡片 */
.cultivation-progress-card {
  text-align: center;
  padding: 8px 0;
}
.cp-level {
  margin-bottom: 16px;
}
.cp-exp-section {
  text-align: left;
}
.cp-exp-label {
  display: flex;
  justify-content: space-between;
  font-size: 13px;
  color: #606266;
  margin-bottom: 6px;
}
.cp-exp-num {
  font-weight: 700;
  color: #1a1a1a;
}
.cp-exp-detail {
  font-size: 13px;
  color: #909399;
  margin-top: 8px;
  text-align: center;
}
.cp-exp-detail strong {
  color: #d63384;
}

/* 修炼说明卡片 */
.cultivation-guide {
  font-size: 14px;
  line-height: 1.8;
  color: #606266;
}
.cultivation-guide p {
  margin: 6px 0;
}
.guide-realms {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}
.guide-realm {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px;
  background: #f5f7fa;
  border-radius: 6px;
  font-size: 13px;
  border: 1px solid #f0e8e0;
}
.gr-emoji {
  font-size: 16px;
}
.gr-name {
  font-weight: 600;
  color: #1a1a1a;
}
.gr-levels {
  margin-left: auto;
  color: #909399;
  font-size: 11px;
}
</style>
