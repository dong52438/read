require('dotenv').config({ path: __dirname + '/.env' });
const db = require('./database');
const fs = require('fs');

async function exportDoc() {
  try {
    // 获取所有模块
    const [modules] = await db.query('SELECT * FROM modules ORDER BY id');
    
    let doc = '# 三端互联刷题系统 - 题库管理文档\n\n';
    doc += `> 导出时间：${new Date().toLocaleString('zh-CN')}\n\n`;
    doc += '---\n\n';
    doc += '## 📋 模块总览\n\n';
    doc += '| 模块ID | 模块名称 | 题目数量 | 归属 |\n';
    doc += '|--------|----------|----------|------|\n';
    
    for (const mod of modules) {
      const [[{ count }]] = await db.query(
        'SELECT COUNT(*) as count FROM questions WHERE module_id = ? AND deleted_at IS NULL',
        [mod.id]
      );
      const owner = mod.user_id ? `用户#${mod.user_id}` : '官方';
      doc += `| ${mod.id} | ${mod.name} | ${count} | ${owner} |\n`;
    }
    
    doc += '\n---\n\n';
    
    // 获取每个模块的题目
    for (const mod of modules) {
      const [questions] = await db.query(
        'SELECT * FROM questions WHERE module_id = ? AND deleted_at IS NULL ORDER BY id',
        [mod.id]
      );
      
      if (questions.length === 0) {
        doc += `## 📦 模块：${mod.name}（ID: ${mod.id}）\n\n`;
        doc += '> 暂无题目\n\n---\n\n';
        continue;
      }
      
      doc += `## 📦 模块：${mod.name}（ID: ${mod.id}）\n\n`;
      if (mod.description) doc += `> ${mod.description}\n\n`;
      doc += `**题目总数：${questions.length} 道**\n\n`;
      
      const choiceQuestions = questions.filter(q => q.type === 'choice');
      const essayQuestions = questions.filter(q => q.type === 'essay');
      const judgeQuestions = questions.filter(q => q.type === 'judge');
      
      if (choiceQuestions.length > 0) {
        doc += `### 📝 选择题（${choiceQuestions.length} 道）\n\n`;
        for (let i = 0; i < choiceQuestions.length; i++) {
          const q = choiceQuestions[i];
          doc += `**${i + 1}. [ID:${q.id}] ${q.content}**\n\n`;
          if (q.options) {
            try {
              const opts = typeof q.options === 'string' ? JSON.parse(q.options) : q.options;
              for (const [key, val] of Object.entries(opts)) {
                doc += `- ${key}. ${val}\n`;
              }
            } catch {}
          }
          doc += `\n✅ **答案：${q.answer}**\n\n`;
        }
      }
      
      if (judgeQuestions.length > 0) {
        doc += `### ⚖️ 判断题（${judgeQuestions.length} 道）\n\n`;
        for (let i = 0; i < judgeQuestions.length; i++) {
          const q = judgeQuestions[i];
          doc += `**${i + 1}. [ID:${q.id}] ${q.content}**\n\n`;
          doc += `✅ **答案：${q.answer}**\n\n`;
        }
      }
      
      if (essayQuestions.length > 0) {
        doc += `### 📖 场景题（${essayQuestions.length} 道）\n\n`;
        for (let i = 0; i < essayQuestions.length; i++) {
          const q = essayQuestions[i];
          doc += `**${i + 1}. [ID:${q.id}] ${q.content}**\n\n`;
          doc += `✅ **答案：**\n${q.answer}\n\n`;
        }
      }
      
      doc += '---\n\n';
    }
    
    const filePath = './题库管理文档.md';
    fs.writeFileSync(filePath, doc, 'utf-8');
    console.log(`文档已导出到: ${filePath}`);
    console.log(`共 ${modules.length} 个模块`);
    
    // 统计
    const [[{ total }]] = await db.query('SELECT COUNT(*) as total FROM questions WHERE deleted_at IS NULL');
    const [[{ official }]] = await db.query('SELECT COUNT(*) as official FROM questions WHERE deleted_at IS NULL AND user_id IS NULL');
    const [[{ personal }]] = await db.query('SELECT COUNT(*) as personal FROM questions WHERE deleted_at IS NULL AND user_id IS NOT NULL');
    console.log(`总题目数: ${total} (官方: ${official}, 个人: ${personal})`);
    
    process.exit(0);
  } catch (err) {
    console.error('导出失败:', err.message);
    process.exit(1);
  }
}

exportDoc();
