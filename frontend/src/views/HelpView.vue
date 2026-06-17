<template>
  <div class="help-view">
    <div class="page-header">
      <h2>📖 使用说明</h2>
    </div>

    <el-collapse v-model="activeSection">
      <!-- 快速开始 -->
      <el-collapse-item title="🚀 快速开始" name="quickstart">
        <div class="help-content">
          <h4>1. 登录系统</h4>
          <p>打开系统后，使用手机号或邮箱注册账号并登录。默认管理员账号：</p>
          <ul>
            <li>手机号：<code>13800000000</code></li>
            <li>密码：<code>admin123</code></li>
          </ul>

          <h4>2. 选择模块</h4>
          <p>在首页可以看到所有刷题模块，点击模块卡片进入该模块的题目列表。</p>

          <h4>3. 开始答题</h4>
          <p>在题目列表页面，点击「开始答题」按钮或直接点击某道题目即可进入答题模式。</p>
        </div>
      </el-collapse-item>

      <!-- 功能说明 -->
      <el-collapse-item title="📚 功能说明" name="features">
        <div class="help-content">
          <h4>模块管理</h4>
          <p>浏览所有刷题模块，点击模块可查看该模块下的所有题目。</p>

          <h4>题库管理</h4>
          <p>查看、筛选和答题。支持按模块和题型筛选，提供三种题型：</p>
          <ul>
            <li><strong>选择题</strong>：从 A/B/C/D 中选择正确答案</li>
            <li><strong>判断题</strong>：判断题目描述是否正确</li>
            <li><strong>场景题</strong>：输入文字答案</li>
          </ul>

          <h4>学习进度</h4>
          <p>查看总体答题统计、各模块完成进度和答题历史记录。</p>

          <h4>我的收藏</h4>
          <p>在答题过程中可以收藏重要题目，方便后续复习。</p>
        </div>
      </el-collapse-item>

      <!-- 文档导入 -->
      <el-collapse-item title="📄 文档智能导入" name="import">
        <div class="help-content">
          <h4>功能介绍</h4>
          <p>通过上传学习文档（PDF、Word、TXT），AI 会自动分析文档内容并生成题目。</p>

          <h4>使用步骤</h4>
          <ol>
            <li>进入「题库管理」页面</li>
            <li>点击右上角「📄 文档导入」按钮</li>
            <li>选择目标模块</li>
            <li>填写 AI 服务商配置：
              <ul>
                <li><strong>AI服务商</strong>：选择使用的 AI 服务（OpenAI、DeepSeek、通义千问等）</li>
                <li><strong>API Key</strong>：填写对应服务商的 API 密钥</li>
                <li><strong>模型名称</strong>：选择或输入要使用的模型</li>
              </ul>
            </li>
            <li>设置生成题数（1-30）和题目类型</li>
            <li>上传文档文件</li>
            <li>点击「开始识别」，等待 AI 分析（约 10-30 秒）</li>
            <li>预览生成的题目，可删除不需要的题目</li>
            <li>点击「保存全部题目」将题目入库</li>
          </ol>

          <h4>支持的 AI 服务商</h4>
          <el-table :data="providers" stripe size="small">
            <el-table-column prop="name" label="服务商" width="120" />
            <el-table-column prop="url" label="API 地址" />
            <el-table-column prop="models" label="推荐模型" />
            <el-table-column prop="note" label="说明" width="150" />
          </el-table>

          <h4>支持的文档格式</h4>
          <ul>
            <li><strong>PDF</strong>：.pdf 格式</li>
            <li><strong>Word</strong>：.docx 格式</li>
            <li><strong>文本</strong>：.txt 格式（UTF-8 编码）</li>
          </ul>

          <div class="tip-box">
            <el-icon><InfoFilled /></el-icon>
            <span>提示：文档内容越清晰、结构越规范，AI 生成的题目质量越高。建议使用包含知识点总结、问答格式的文档。</span>
          </div>
        </div>
      </el-collapse-item>

      <!-- 管理员功能 -->
      <el-collapse-item title="👑 管理员功能" name="admin">
        <div class="help-content">
          <p>管理员账号登录后，侧边栏会显示额外的管理功能：</p>

          <h4>用户管理</h4>
          <ul>
            <li>查看所有注册用户列表</li>
            <li>按昵称、手机号、邮箱搜索用户</li>
            <li>禁用/启用用户账号</li>
            <li>重置用户密码</li>
          </ul>

          <h4>系统统计</h4>
          <ul>
            <li>查看系统总览数据（用户数、题目数、模块数等）</li>
            <li>各模块题目数量统计</li>
            <li>做题量排行榜（前 10 名）</li>
          </ul>
        </div>
      </el-collapse-item>

      <!-- 常见问题 -->
      <el-collapse-item title="❓ 常见问题" name="faq">
        <div class="help-content">
          <h4>Q: 忘记密码怎么办？</h4>
          <p>请联系管理员重置密码。</p>

          <h4>Q: 文档导入失败怎么办？</h4>
          <p>请检查：</p>
          <ul>
            <li>API Key 是否正确且有效</li>
            <li>选择的 API 地址是否与服务商匹配</li>
            <li>文档格式是否为 PDF/Word/TXT</li>
            <li>文档内容是否足够（至少 50 个字符）</li>
          </ul>

          <h4>Q: AI 生成的题目不准确怎么办？</h4>
          <p>可以：</p>
          <ul>
            <li>在预览步骤中删除不准确的题目</li>
            <li>使用更高质量的文档</li>
            <li>尝试使用更强的模型（如 GPT-4）</li>
            <li>减少单次生成的题目数量</li>
          </ul>

          <h4>Q: 支持哪些浏览器？</h4>
          <p>推荐使用 Chrome、Edge、Firefox 等现代浏览器。</p>
        </div>
      </el-collapse-item>
    </el-collapse>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { InfoFilled } from '@element-plus/icons-vue'

const activeSection = ref(['quickstart'])

const providers = [
  { name: 'OpenAI', url: 'https://api.openai.com/v1', models: 'gpt-3.5-turbo, gpt-4o', note: '需要海外网络' },
  { name: 'DeepSeek', url: 'https://api.deepseek.com/v1', models: 'deepseek-chat', note: '国内可用，性价比高' },
  { name: '通义千问', url: 'https://dashscope.aliyuncs.com/compatible-mode/v1', models: 'qwen-turbo, qwen-plus', note: '阿里云，国内可用' },
  { name: '文心一言', url: 'https://aip.baidubce.com/...', models: 'ERNIE Speed（免费）', note: '百度，部分免费' },
  { name: '智谱AI', url: 'https://open.bigmodel.cn/api/paas/v4', models: 'GLM-4-Flash（免费）', note: '国内可用，有免费模型' },
  { name: 'Moonshot', url: 'https://api.moonshot.cn/v1', models: 'moonshot-v1-8k', note: 'Kimi，国内可用' }
]
</script>

<style scoped>
.help-view {
  padding: 20px;
  max-width: 900px;
}
.page-header {
  margin-bottom: 20px;
}
.page-header h2 {
  margin: 0;
  color: #1a1a1a;
}
.help-content {
  padding: 10px 0;
  line-height: 1.8;
}
.help-content h4 {
  margin: 16px 0 8px;
  color: #1a1a1a;
}
.help-content h4:first-child {
  margin-top: 0;
}
.help-content p {
  margin: 8px 0;
  color: #606266;
}
.help-content ul, .help-content ol {
  margin: 8px 0;
  padding-left: 24px;
  color: #606266;
}
.help-content li {
  margin: 4px 0;
}
.help-content code {
  background: #faf8f5;
  padding: 2px 6px;
  border-radius: 4px;
  font-family: monospace;
  color: #d63384;
  border: 1px solid #f0e8e0;
}
.tip-box {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  background: #fdf2f8;
  border: 1px solid #f8bbd0;
  border-radius: 4px;
  padding: 12px 16px;
  margin-top: 16px;
  color: #d63384;
  font-size: 14px;
}
.tip-box .el-icon {
  margin-top: 2px;
  flex-shrink: 0;
}
</style>
