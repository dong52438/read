/**
 * 从 trem/testcase.json 导入题目到「200道精华题」模块
 *
 * 使用方式：cd backend && node import-trem-to-module.js
 */

require('dotenv').config({ path: __dirname + '/.env' });
const db = require('./database');
const fs = require('fs');
const path = require('path');

const TREM_FILE = path.join(__dirname, '..', 'trem', 'testcase.json');
const MODULE_NAME = '200道精华题';

/**
 * 智能解析 trem/testcase.json
 * 该文件中的 answer 字段包含未转义的双引号，导致 JSON.parse 失败
 * 使用逐行解析方式提取 question 和 answer
 */
function parseQuestions(raw) {
  const questions = [];
  // 匹配每个 JSON 对象：{"question": "...", "answer": "..."}
  // 使用正则逐条匹配
  const regex = /\{"question":\s*"((?:[^"\\]|\\.)*?)",\s*"answer":\s*"((?:[^"\\]|\\.)*?)"\}/g;
  
  let match;
  while ((match = regex.exec(raw)) !== null) {
    const question = match[1].replace(/\\n/g, '\n').replace(/\\"/g, '"').replace(/\\\\/g, '\\');
    const answer = match[2].replace(/\\n/g, '\n').replace(/\\"/g, '"').replace(/\\\\/g, '\\');
    questions.push({ question, answer });
  }
  
  return questions;
}

async function main() {
  console.log('========================================');
  console.log('  导入 trem/testcase.json → 200道精华题');
  console.log('========================================\n');

  // 1. 读取 trem/testcase.json
  if (!fs.existsSync(TREM_FILE)) {
    console.error(`❌ 文件不存在: ${TREM_FILE}`);
    process.exit(1);
  }

  const rawContent = fs.readFileSync(TREM_FILE, 'utf-8');
  
  // 尝试标准 JSON 解析
  let questions;
  try {
    questions = JSON.parse(rawContent);
    console.log('✅ 标准 JSON 解析成功');
  } catch (err) {
    console.log('⚠️  标准 JSON 解析失败，使用智能解析模式...');
    questions = parseQuestions(rawContent);
  }

  if (!Array.isArray(questions) || questions.length === 0) {
    console.error('❌ 文件中无有效题目数据');
    process.exit(1);
  }

  console.log(`📖 读取到 ${questions.length} 道题目\n`);

  // 2. 创建或获取「200道精华题」模块
  const [existingModules] = await db.query(
    'SELECT id FROM modules WHERE name = ?',
    [MODULE_NAME]
  );

  let moduleId;
  if (existingModules.length > 0) {
    moduleId = existingModules[0].id;
    console.log(`📂 模块「${MODULE_NAME}」已存在 (ID: ${moduleId})`);
  } else {
    const [result] = await db.query(
      'INSERT INTO modules (name, description, user_id) VALUES (?, ?, NULL)',
      [MODULE_NAME, '精选200道软件测试面试精华题']
    );
    moduleId = result.insertId;
    console.log(`🆕 已创建模块「${MODULE_NAME}」(ID: ${moduleId})`);
  }

  // 3. 获取该模块现有题目（用于去重）
  const [existingQuestions] = await db.query(
    'SELECT content FROM questions WHERE module_id = ? AND deleted_at IS NULL',
    [moduleId]
  );
  const existingContentSet = new Set(existingQuestions.map(q => q.content));
  console.log(`📚 模块中现有 ${existingQuestions.length} 道题目\n`);

  // 4. 导入题目
  let imported = 0;
  let skipped = 0;

  for (const q of questions) {
    const questionText = (q.question || q.content || q.title || '').trim();
    const answerText = (q.answer || q.solution || '').trim();

    if (!questionText || !answerText) {
      skipped++;
      continue;
    }

    // 去重检查
    if (existingContentSet.has(questionText)) {
      skipped++;
      continue;
    }

    // 计算 sort_order
    const [[{ maxOrder }]] = await db.query(
      'SELECT COALESCE(MAX(sort_order), 0) as maxOrder FROM questions WHERE module_id = ? AND deleted_at IS NULL',
      [moduleId]
    );

    await db.query(
      'INSERT INTO questions (module_id, type, content, answer, sort_order, created_by, user_id) VALUES (?, ?, ?, ?, ?, NULL, NULL)',
      [moduleId, 'essay', questionText, answerText, maxOrder + 1]
    );

    existingContentSet.add(questionText);
    imported++;
  }

  // 5. 输出结果
  console.log('========================================');
  console.log('  导入完成！');
  console.log('========================================');
  console.log(`  ✅ 导入: ${imported} 道`);
  console.log(`  ⏭️  跳过: ${skipped} 道（已存在或无内容）`);
  console.log(`  📊 总计: ${questions.length} 道`);
  console.log(`  📂 模块: ${MODULE_NAME} (ID: ${moduleId})`);
  console.log('========================================\n');

  process.exit(0);
}

main().catch(err => {
  console.error('\n❌ 导入失败:', err.message);
  process.exit(1);
});
