/**
 * 同步 功法更新部分 到数据库
 * - 概念相关题目 → MySQL 数据库金丹修炼心法（模块ID=28）
 * - 语法题目 → MySQL 中阶功法（模块ID=42）
 * - 自动去重
 */
require('dotenv').config({ path: __dirname + '/.env' });
const db = require('./database');
const fs = require('fs');
const path = require('path');

const FILE_PATH = path.join(__dirname, '..', 'term', '功法更新部分');

// 语法题索引范围（第1-22条，0-based: 0-21）
const SYNTAX_INDICES = new Set(Array.from({ length: 22 }, (_, i) => i));

async function main() {
  console.log('========================================');
  console.log('  功法更新部分 → 数据库 同步');
  console.log('========================================\n');

  // 1. 读取文件
  if (!fs.existsSync(FILE_PATH)) {
    console.error('❌ 文件不存在:', FILE_PATH);
    process.exit(1);
  }
  const raw = fs.readFileSync(FILE_PATH, 'utf-8').trim();
  if (!raw) {
    console.error('❌ 文件为空');
    process.exit(1);
  }

  let questions;
  try {
    questions = JSON.parse(raw);
  } catch (e) {
    console.error('❌ JSON解析失败:', e.message);
    process.exit(1);
  }

  if (!Array.isArray(questions) || questions.length === 0) {
    console.error('❌ 无有效题目');
    process.exit(1);
  }

  console.log(`📄 共读取 ${questions.length} 道题目\n`);

  // 2. 获取模块ID
  const [modules] = await db.query(
    "SELECT id, name FROM modules WHERE name IN ('MySQL 数据库金丹修炼心法', 'MySQL 中阶功法')"
  );
  const moduleMap = {};
  for (const m of modules) {
    moduleMap[m.name] = m.id;
  }

  const conceptModuleId = moduleMap['MySQL 数据库金丹修炼心法'];
  const syntaxModuleId = moduleMap['MySQL 中阶功法'];

  if (!conceptModuleId) {
    console.error('❌ 未找到模块: MySQL 数据库金丹修炼心法');
    process.exit(1);
  }
  if (!syntaxModuleId) {
    console.error('❌ 未找到模块: MySQL 中阶功法');
    process.exit(1);
  }

  console.log(`📦 概念题 → MySQL 数据库金丹修炼心法 (ID=${conceptModuleId})`);
  console.log(`📦 语法题 → MySQL 中阶功法 (ID=${syntaxModuleId})\n`);

  let conceptImported = 0, conceptSkipped = 0;
  let syntaxImported = 0, syntaxSkipped = 0;

  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    const content = (q.question || q.问题 || q.content || '').trim();
    const answer = (q.answer || q.答案 || '').trim();

    if (!content || !answer) {
      console.log(`  ⚠️ 第${i+1}题跳过：内容或答案为空`);
      continue;
    }

    const isSyntax = SYNTAX_INDICES.has(i);
    const moduleId = isSyntax ? syntaxModuleId : conceptModuleId;
    const moduleName = isSyntax ? 'MySQL 中阶功法' : 'MySQL 数据库金丹修炼心法';

    // 去重检查
    const [existing] = await db.query(
      'SELECT id FROM questions WHERE content = ? AND module_id = ?',
      [content, moduleId]
    );

    if (existing.length > 0) {
      if (isSyntax) syntaxSkipped++;
      else conceptSkipped++;
      console.log(`  ⏭️ [${moduleName}] 已存在: ${content.substring(0, 30)}...`);
      continue;
    }

    // 插入
    await db.query(
      'INSERT INTO questions (module_id, type, content, answer, created_by, user_id) VALUES (?, ?, ?, ?, ?, NULL)',
      [moduleId, 'essay', content, answer, 5]
    );

    if (isSyntax) syntaxImported++;
    else conceptImported++;
    console.log(`  ✅ [${moduleName}] 导入: ${content.substring(0, 30)}...`);
  }

  console.log('\n========================================');
  console.log('  同步完成！');
  console.log('========================================');
  console.log(`📘 MySQL 数据库金丹修炼心法: 导入 ${conceptImported} 道，跳过 ${conceptSkipped} 道`);
  console.log(`📗 MySQL 中阶功法: 导入 ${syntaxImported} 道，跳过 ${syntaxSkipped} 道`);
  console.log(`📊 总计: 导入 ${conceptImported + syntaxImported} 道，跳过 ${conceptSkipped + syntaxSkipped} 道`);

  process.exit(0);
}

main().catch(err => {
  console.error('❌ 同步失败:', err.message);
  process.exit(1);
});
