<template>
  <div class="admin-users-view">
    <div class="page-header">
      <h2>用户管理</h2>
      <el-input v-model="keyword" placeholder="搜索昵称/手机号/邮箱" clearable style="width:250px" @clear="fetchUsers" @keyup.enter="fetchUsers">
        <template #append>
          <el-button @click="fetchUsers">搜索</el-button>
        </template>
      </el-input>
    </div>

    <el-table :data="users" stripe style="width:100%" v-loading="loading">
      <el-table-column prop="id" label="ID" width="60" />
      <el-table-column prop="nickname" label="昵称" width="120" />
      <el-table-column prop="phone" label="手机号" width="130" />
      <el-table-column prop="email" label="邮箱" width="180" show-overflow-tooltip />
      <el-table-column label="角色" width="80">
        <template #default="scope">
          <el-tag :type="scope.row.role === 'admin' ? 'danger' : 'info'" size="small">
            {{ scope.row.role === 'admin' ? '管理员' : '用户' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="状态" width="80">
        <template #default="scope">
          <el-tag :type="scope.row.status === 'active' ? 'success' : 'danger'" size="small">
            {{ scope.row.status === 'active' ? '正常' : '禁用' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="answer_count" label="做题数" width="80" />
      <el-table-column label="注册时间" width="170">
        <template #default="scope">{{ scope.row.created_at }}</template>
      </el-table-column>
      <el-table-column label="最后登录" width="170">
        <template #default="scope">{{ scope.row.last_login || '未登录' }}</template>
      </el-table-column>
      <el-table-column label="操作" width="200" fixed="right">
        <template #default="scope">
          <el-button
            v-if="scope.row.role !== 'admin'"
            :type="scope.row.status === 'active' ? 'danger' : 'success'"
            link size="small"
            @click="handleToggleStatus(scope.row)"
          >
            {{ scope.row.status === 'active' ? '禁用' : '启用' }}
          </el-button>
          <el-button
            v-if="scope.row.role !== 'admin'"
            type="warning" link size="small"
            @click="showResetDialog(scope.row)"
          >
            重置密码
          </el-button>
        </template>
      </el-table-column>
    </el-table>

    <div v-if="total > pageSize" class="pagination-wrap">
      <el-pagination
        v-model:current-page="page"
        :page-size="pageSize"
        :total="total"
        layout="prev, pager, next"
        @current-change="fetchUsers"
      />
    </div>

    <!-- 重置密码对话框 -->
    <el-dialog v-model="resetDialogVisible" title="重置密码" width="400px">
      <el-form label-width="80px">
        <el-form-item label="用户">
          <span>{{ resetTarget?.nickname }} ({{ resetTarget?.phone || resetTarget?.email }})</span>
        </el-form-item>
        <el-form-item label="新密码">
          <el-input v-model="newPassword" type="password" placeholder="请输入新密码（至少6位）" show-password />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="resetDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="resetting" @click="handleResetPassword">确认重置</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getAdminUsers, updateUserStatus, resetUserPassword } from '../../api'

const users = ref([])
const loading = ref(false)
const keyword = ref('')
const page = ref(1)
const pageSize = 20
const total = ref(0)

const resetDialogVisible = ref(false)
const resetTarget = ref(null)
const newPassword = ref('')
const resetting = ref(false)

const fetchUsers = async () => {
  loading.value = true
  try {
    const params = { page: page.value, page_size: pageSize }
    if (keyword.value) params.keyword = keyword.value
    const res = await getAdminUsers(params)
    users.value = res.data.data.users
    total.value = res.data.data.total
  } finally {
    loading.value = false
  }
}

const handleToggleStatus = async (user) => {
  const newStatus = user.status === 'active' ? 'disabled' : 'active'
  const action = newStatus === 'disabled' ? '禁用' : '启用'
  try {
    await ElMessageBox.confirm(`确定${action}用户 "${user.nickname}"？`, '提示')
    await updateUserStatus(user.id, newStatus)
    ElMessage.success(`已${action}`)
    fetchUsers()
  } catch {}
}

const showResetDialog = (user) => {
  resetTarget.value = user
  newPassword.value = ''
  resetDialogVisible.value = true
}

const handleResetPassword = async () => {
  if (!newPassword.value || newPassword.value.length < 6) {
    ElMessage.warning('密码长度不能少于6位')
    return
  }
  resetting.value = true
  try {
    await resetUserPassword(resetTarget.value.id, newPassword.value)
    ElMessage.success('密码重置成功')
    resetDialogVisible.value = false
  } catch (err) {
    ElMessage.error(err.message)
  } finally {
    resetting.value = false
  }
}

onMounted(fetchUsers)
</script>

<style scoped>
.admin-users-view { padding: 20px; }
.page-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; }
.page-header h2 { margin: 0; }
.pagination-wrap { display: flex; justify-content: center; margin-top: 16px; }
</style>
