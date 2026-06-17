require('dotenv').config({ path: __dirname + '/.env' });
const db = require('./database');
const fs = require('fs');
const path = require('path');

// 文件名 -> 模块名映射
const fileModuleMap = {
  'api': 'API接口测试',
  'gongsi': '公司相关',
  'lilun': '理论基础',
  'linux': 'Linux',
  'mysql': 'MySQL',
  'personal': '个人补充',
  'python': 'Python自动化',
  'python基础': 'Python基础',
  'api自动化': '接口自动化',
  'ui自动化': 'UI自动化'
};

async function importAll() {
  try {
    let totalImported = 0;
    let totalSkipped = 0;

    for (const [fileName, moduleName] of Object.entries(fileModuleMap)) {
      const filePath = path.join(__dirname, '..', 'term', fileName);
      
      if (!fs.existsSync(filePath)) {
        console.log(`跳过 ${fileName}: 文件不存在`);
        continue;
      }

      const content = fs.readFileSync(filePath, 'utf-8').trim();
      if (!content) {
        console.log(`跳过 ${fileName}: 文件为空`);
        continue;
      }

      let questions;
      try {
        questions = JSON.parse(content);
      } catch (e) {
        console.error(`跳过 ${fileName}: JSON解析失败 - ${e.message}`);
        continue;
      }

      if (!Array.isArray(questions) || questions.length === 0) {
        console.log(`跳过 ${fileName}: 无有效题目`);
        continue;
      }

      // 查找对应模块
      const [modules] = await db.query('SELECT id FROM modules WHERE name = ?', [moduleName]);
      if (modules.length === 0) {
        console.log(`跳过 ${fileName}: 模块「${moduleName}」不存在`);
        continue;
      }
      const moduleId = modules[0].id;

      let imported = 0;
      let skipped = 0;

      for (const q of questions) {
        const questionText = q.question || q.content || q.title || '';
        const answerText = q.answer || q.solution || '';
        
        if (!questionText || !answerText) {
          skipped++;
          continue;
        }

        // 检查是否已存在（按内容去重）
        const [existing] = await db.query(
          'SELECT id FROM questions WHERE content = ? AND module_id = ?',
          [questionText, moduleId]
        );
        if (existing.length > 0) {
          skipped++;
          continue;
        }

        // 处理选项
        let options = q.options || null;
        if (options && typeof options === 'object') {
          options = JSON.stringify(options);
        }

        const type = q.type || 'essay';

        // 计算 sort_order
        const [[{ maxOrder }]] = await db.query(
          'SELECT COALESCE(MAX(sort_order), 0) as maxOrder FROM questions WHERE module_id = ? AND deleted_at IS NULL',
          [moduleId]
        );

        await db.query(
          'INSERT INTO questions (module_id, type, content, options, answer, sort_order, created_by, user_id) VALUES (?, ?, ?, ?, ?, ?, ?, NULL)',
          [moduleId, type, questionText, options, answerText, maxOrder + 1, 1]
        );
        imported++;
      }

      console.log(`✅ ${moduleName} (${fileName}): 导入 ${imported} 道，跳过 ${skipped} 道`);
      totalImported += imported;
      totalSkipped += skipped;
    }

    console.log(`\n========================================`);
    console.log(`导入完成！总计导入 ${totalImported} 道题目，跳过 ${totalSkipped} 道`);
    console.log(`========================================`);
    process.exit(0);
  } catch (err) {
    console.error('导入失败:', err.message);
    process.exit(1);
  }
}

importAll();
