<template>
  <div id="admin-container">
    <el-container>
      <el-header class="admin-header">
        <h1>🔧 问道速刷 · 管理后台</h1>
        <div class="header-right">
          <el-button text style="color:#ffd700" @click="goToFrontend">🏠 前台首页</el-button>
          <el-dropdown v-if="user" trigger="hover" @command="handleUserCommand">
            <span class="user-info">
              <el-avatar :size="28" :src="user.avatar || ''" class="header-avatar">{{ (user.nickname || '?').charAt(0) }}</el-avatar>
              {{ user.nickname || user.account }}
              <el-tag size="small" type="danger" style="margin-left:4px">管理员</el-tag>
            </span>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="profile">👤 个人中心</el-dropdown-item>
                <el-dropdown-item command="switch" divided>🔄 切换账号</el-dropdown-item>
                <el-dropdown-item command="logout" divided>🚪 退出登录</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </el-header>
      <el-container>
        <el-aside width="200px">
          <el-menu
            :default-active="$route.path"
            router
            class="admin-menu"
          >
            <el-menu-item index="/admin/dashboard">
              <el-icon><DataAnalysis /></el-icon>
              <span>控制台</span>
            </el-menu-item>
            <el-menu-item index="/admin/modules">
              <el-icon><FolderOpened /></el-icon>
              <span>系统模块管理</span>
            </el-menu-item>
            <el-menu-item index="/admin/questions">
              <el-icon><Document /></el-icon>
              <span>系统题库管理</span>
            </el-menu-item>
            <el-divider style="margin:8px 0" />
            <el-menu-item index="/admin/user-modules">
              <el-icon><FolderOpened /></el-icon>
              <span>个人模块管理</span>
            </el-menu-item>
            <el-menu-item index="/admin/user-questions">
              <el-icon><Document /></el-icon>
              <span>个人题库管理</span>
            </el-menu-item>
            <el-divider style="margin:8px 0" />
            <el-menu-item index="/admin/users">
              <el-icon><User /></el-icon>
              <span>用户管理</span>
            </el-menu-item>
            <el-menu-item index="/admin/stats">
              <el-icon><TrendCharts /></el-icon>
              <span>系统统计</span>
            </el-menu-item>
            <el-menu-item index="/admin/feedback">
              <el-icon><ChatDotRound /></el-icon>
              <span>建议反馈</span>
            </el-menu-item>
          </el-menu>
        </el-aside>
        <el-main>
          <router-view />
        </el-main>
      </el-container>
    </el-container>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { FolderOpened, Document, User, DataAnalysis, TrendCharts, ChatDotRound } from '@element-plus/icons-vue'

const router = useRouter()
const user = ref(null)

onMounted(() => {
  const userStr = localStorage.getItem('user')
  if (userStr) {
    try { user.value = JSON.parse(userStr) } catch {}
  }
})

import { ElMessageBox } from 'element-plus'

const goToFrontend = () => {
  router.push('/modules')
}

const handleLogout = () => {
  localStorage.removeItem('token')
  localStorage.removeItem('user')
  router.push('/login')
}

const handleUserCommand = async (command) => {
  if (command === 'profile') {
    router.push('/profile')
  } else if (command === 'switch') {
    try {
      await ElMessageBox.confirm('确定要切换账号吗？将退出当前登录。', '切换账号', {
        confirmButtonText: '确定切换', cancelButtonText: '取消', type: 'warning'
      })
      handleLogout()
    } catch {}
  } else if (command === 'logout') {
    try {
      await ElMessageBox.confirm('确定要退出登录吗？', '退出登录', {
        confirmButtonText: '确定退出', cancelButtonText: '取消', type: 'warning'
      })
      handleLogout()
    } catch {}
  }
}
</script>

<style scoped>
#admin-container {
  min-height: 100vh;
}
.admin-header {
  background: #1d1e1f;
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 20px;
}
.admin-header h1 {
  margin: 0;
  font-size: 20px;
}
.header-avatar {
  margin-right: 6px;
  vertical-align: middle;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  font-size: 14px;
  color: #fff;
}
.header-right {
  display: flex;
  align-items: center;
  gap: 12px;
}
.user-info {
  font-size: 14px;
}
.admin-menu {
  height: calc(100vh - 60px);
  border-right: solid 1px #e6e6e6;
}
</style>
