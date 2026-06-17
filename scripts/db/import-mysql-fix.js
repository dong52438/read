/**
 * 专门修复并导入 term/mysql 文件
 * 该文件包含非法控制字符，需要特殊处理
 */
require('dotenv').config({ path: __dirname + '/.env' });
const db = require('./database');
const fs = require('fs');
const path = require('path');

const MODULE_NAME = '同步部分';
const LABEL = 'MySQL';

async function main() {
  try {
    // 1. 获取模块ID
    let [modules] = await db.query('SELECT id FROM modules WHERE name = ?', [MODULE_NAME]);
    if (modules.length === 0) {
      console.log('❌ 模块不存在');
      process.exit(1);
    }
    const moduleId = modules[0].id;
    console.log(`✅ 模块「${MODULE_NAME}」(ID: ${moduleId})`);

    // 2. 读取文件（二进制模式，避免编码问题）
    const filePath = path.join(__dirname, '..', 'term', 'mysql');
    const raw = fs.readFileSync(filePath);
    
    // 3. 尝试用不同编码解码
    let content;
    const encodings = ['utf8', 'utf-8', 'latin1'];
    for (const enc of encodings) {
      try {
        content = raw.toString(enc);
        // 尝试解析
        JSON.parse(content);
        console.log(`✅ 使用 ${enc} 编码成功`);
        break;
      } catch (e) {
        console.log(`  ${enc}: ${e.message.substring(0, 80)}`);
      }
    }

    if (!content) {
      // 如果都不行，手动清理
      content = raw.toString('utf8');
      // 移除 BOM
      if (content.charCodeAt(0) === 0xFEFF) content = content.substring(1);
      
      // 手动提取所有 question/answer 对
      console.log('尝试手动提取题目...');
      const results = [];
      const qRegex = /"question"\s*:\s*"([^"]*?)"\s*,\s*"answer"\s*:\s*"([^"]*?)"/gs;
      const tRegex = /"title"\s*:\s*"([^"]*?)"\s*,\s*"answer"\s*:\s*"([^"]*?)"/gs;
      
      let match;
      while ((match = qRegex.exec(content)) !== null) {
        results.push({ question: match[1], answer: match[2] });
      }
      while ((match = tRegex.exec(content)) !== null) {
        results.push({ title: match[1], answer: match[2] });
      }
      
      console.log(`手动提取到 ${results.length} 道题目`);
      
      if (results.length === 0) {
        console.log('❌ 无法提取任何题目');
        process.exit(1);
      }
      
      // 导入
      let imported = 0;
      let skipped = 0;
      for (const q of results) {
        const questionText = q.question || q.title || '';
        const answerText = q.answer || '';
        if (!questionText || !answerText) { skipped++; continue; }
        
        const prefixed = `【${LABEL}】${questionText}`;
        const [existing] = await db.query(
          'SELECT id FROM questions WHERE content = ? AND module_id = ?',
          [prefixed, moduleId]
        );
        if (existing.length > 0) { skipped++; continue; }
        
        await db.query(
          'INSERT INTO questions (module_id, type, content, options, answer, created_by, user_id) VALUES (?, ?, ?, ?, ?, ?, NULL)',
          [moduleId, 'essay', prefixed, null, answerText, 1]
        );
        imported++;
      }
      
      console.log(`\n📥 MySQL: 导入 ${imported} 道，跳过 ${skipped} 道`);
      process.exit(0);
    }

    // 4. 正常导入
    const questions = JSON.parse(content);
    let imported = 0;
    let skipped = 0;
    
    for (const q of questions) {
      const questionText = q.question || q.content || q.title || '';
      const answerText = q.answer || q.solution || '';
      if (!questionText || !answerText) { skipped++; continue; }
      
      const prefixed = `【${LABEL}】${questionText}`;
      const [existing] = await db.query(
        'SELECT id FROM questions WHERE content = ? AND module_id = ?',
        [prefixed, moduleId]
      );
      if (existing.length > 0) { skipped++; continue; }
      
      await db.query(
        'INSERT INTO questions (module_id, type, content, options, answer, created_by, user_id) VALUES (?, ?, ?, ?, ?, ?, NULL)',
        [moduleId, 'essay', prefixed, null, answerText, 1]
      );
      imported++;
    }
    
    console.log(`\n📥 MySQL: 导入 ${imported} 道，跳过 ${skipped} 道`);
    process.exit(0);
  } catch (err) {
    console.error('❌ 失败:', err.message);
    process.exit(1);
  }
}

main();
