<template>
  <div class="modules-view">
    <div class="page-header">
      <h2>📚 我的个人题库</h2>
      <el-button type="primary" @click="showAddDialog">➕ 新增模块</el-button>
    </div>

    <!-- 模块卡片列表 -->
    <div class="module-cards">
      <el-card
        v-for="m in modules"
        :key="m.id"
        class="module-card"
        shadow="hover"
      >
        <div class="module-card-body">
          <h3 class="module-name">{{ m.name }}</h3>
          <p class="module-desc">{{ m.description || '暂无简介' }}</p>
          <div class="module-actions">
            <el-button type="primary" size="small" @click="goToQuestions(m.id)">
              查看题目
            </el-button>
            <el-button type="success" size="small" @click="startSpeed(m.id)">
              开始练习
            </el-button>
            <el-button type="warning" size="small" @click="showEditDialog(m)">
              编辑
            </el-button>
            <el-button type="danger" size="small" @click="handleDelete(m)">
              删除
            </el-button>
          </div>
        </div>
      </el-card>
    </div>

    <el-empty v-if="modules.length === 0" description="暂无个人模块，点击右上角创建" />

    <!-- 新增/编辑模块对话框 -->
    <el-dialog v-model="dialogVisible" :title="isEdit ? '编辑模块' : '新增模块'" width="500px">
      <el-form :model="form" label-width="80px">
        <el-form-item label="模块名称" required>
          <el-input v-model="form.name" placeholder="请输入模块名称" />
        </el-form-item>
        <el-form-item label="模块简介">
          <el-input v-model="form.description" type="textarea" :rows="3" placeholder="请输入模块简介（可选）" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleSubmit">
          {{ isEdit ? '保存修改' : '确认添加' }}
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getModules, addModule, updateModule, deleteModule } from '../api'

const router = useRouter()
const modules = ref([])
const dialogVisible = ref(false)
const isEdit = ref(false)
const editId = ref(null)
const submitting = ref(false)

const form = ref({
  name: '',
  description: ''
})

const fetchModules = async () => {
  const res = await getModules({ scope: 'mine' })
  modules.value = res.data.data
}

const goToQuestions = (moduleId) => {
  router.push({ path: '/my/questions', query: { module_id: moduleId, scope: 'mine' } })
}

const startSpeed = (moduleId) => {
  router.push({ path: '/speed', query: { module_id: moduleId } })
}

const showAddDialog = () => {
  isEdit.value = false
  editId.value = null
  form.value = { name: '', description: '' }
  dialogVisible.value = true
}

const showEditDialog = (module) => {
  isEdit.value = true
  editId.value = module.id
  form.value = { name: module.name, description: module.description || '' }
  dialogVisible.value = true
}

const handleSubmit = async () => {
  if (!form.value.name.trim()) {
    ElMessage.warning('请输入模块名称')
    return
  }

  submitting.value = true
  try {
    if (isEdit.value) {
      await updateModule(editId.value, form.value)
      ElMessage.success('修改成功')
    } else {
      await addModule(form.value)
      ElMessage.success('添加成功')
    }
    dialogVisible.value = false
    fetchModules()
  } catch (err) {
    ElMessage.error(err.message || '操作失败')
  } finally {
    submitting.value = false
  }
}

const handleDelete = async (module) => {
  try {
    await ElMessageBox.confirm(
      `确定要删除模块"${module.name}"吗？该模块下的所有题目也会被删除，此操作不可撤销。`,
      '删除确认',
      { confirmButtonText: '确认删除', cancelButtonText: '取消', type: 'warning' }
    )
    const res = await deleteModule(module.id)
    ElMessage.success(res.data.message)
    fetchModules()
  } catch (err) {
    if (err !== 'cancel') {
      ElMessage.error(err.message || '删除失败')
    }
  }
}

onMounted(fetchModules)
</script>

<style scoped>
.modules-view {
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
.module-cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 16px;
}
.module-card {
  transition: transform 0.2s, box-shadow 0.2s;
  border: 1px solid #f0e8e0;
}
.module-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.08);
  border-color: #d63384;
}
.module-card-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.module-name {
  margin: 0;
  font-size: 18px;
  color: #1a1a1a;
}
.module-desc {
  margin: 0;
  font-size: 14px;
  color: #909399;
  line-height: 1.5;
  min-height: 42px;
}
.module-actions {
  display: flex;
  gap: 8px;
  margin-top: 8px;
  flex-wrap: wrap;
}
</style>
