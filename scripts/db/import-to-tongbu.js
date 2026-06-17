/**
 * 导入 term 目录下所有分类题库文件到「同步部分」模块
 *
 * 文件列表：api, api自动化, gongsi, lilun, linux, mysql, personal, python, python基础, ui自动化, 同步部分
 *
 * 每个文件中的题目都会导入到「同步部分」模块下，
 * 并在题目内容前添加 [分类名] 前缀以区分来源。
 *
 * 使用方式：cd backend && node import-to-tongbu.js
 */
require('dotenv').config({ path: __dirname + '/.env' });
const db = require('./database');
const fs = require('fs');
const path = require('path');

// term 目录下所有要导入的文件（不含扩展名）
const FILES = [
  'api',
  'api自动化',
  'gongsi',
  'lilun',
  'linux',
  'mysql',
  'personal',
  'python',
  'python基础',
  'ui自动化',
  '同步部分'
];

// 文件名 -> 显示名称映射（用于题目前缀）
const FILE_LABELS = {
  'api': 'API接口',
  'api自动化': '接口自动化',
  'gongsi': '公司相关',
  'lilun': '理论基础',
  'linux': 'Linux',
  'mysql': 'MySQL',
  'personal': '个人补充',
  'python': 'Python',
  'python基础': 'Python基础',
  'ui自动化': 'UI自动化',
  '同步部分': 'AI同步'
};

const TERM_DIR = path.join(__dirname, '..', 'term');
const MODULE_NAME = '同步部分';

/**
 * 清理 JSON 字符串中的非法控制字符
 * JSON 标准不允许字符串值中包含未转义的换行符(\n)和回车符(\r)
 */
function sanitizeJsonString(raw) {
  // 移除 BOM
  let s = raw.replace(/^\uFEFF/, '');
  let result = '';
  let inString = false;
  let escape = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (escape) { escape = false; result += ch; continue; }
    if (ch === '\\') { escape = true; result += ch; continue; }
    if (ch === '"' && !escape) { inString = !inString; result += ch; continue; }
    // 在字符串内部，将未转义的换行符/回车符替换为空格
    if (inString && (ch === '\n' || ch === '\r')) { result += ' '; continue; }
    result += ch;
  }
  return result;
}

async function ensureModule() {
  // 检查模块是否已存在
  const [modules] = await db.query('SELECT id FROM modules WHERE name = ?', [MODULE_NAME]);
  if (modules.length > 0) {
    console.log(`✅ 模块「${MODULE_NAME}」已存在 (ID: ${modules[0].id})`);
    return modules[0].id;
  }
  // 创建模块
  const [result] = await db.query(
    'INSERT INTO modules (name, description) VALUES (?, ?)',
    [MODULE_NAME, '各分类同步整理的面试题库']
  );
  console.log(`✅ 已创建模块「${MODULE_NAME}」(ID: ${result.insertId})`);
  return result.insertId;
}

async function importFile(moduleId, fileName) {
  const filePath = path.join(TERM_DIR, fileName);
  
  if (!fs.existsSync(filePath)) {
    console.log(`  ⚠️  跳过 ${fileName}: 文件不存在`);
    return { imported: 0, skipped: 0 };
  }

  const rawContent = fs.readFileSync(filePath, 'utf-8').trim();
  if (!rawContent) {
    console.log(`  ⚠️  跳过 ${fileName}: 文件为空`);
    return { imported: 0, skipped: 0 };
  }

  // 清理 JSON 中的非法控制字符
  const cleanContent = sanitizeJsonString(rawContent);

  let questions;
  try {
    questions = JSON.parse(cleanContent);
  } catch (e) {
    console.log(`  ❌ 跳过 ${fileName}: JSON解析失败 - ${e.message}`);
    return { imported: 0, skipped: 0 };
  }

  if (!Array.isArray(questions) || questions.length === 0) {
    console.log(`  ⚠️  跳过 ${fileName}: 无有效题目`);
    return { imported: 0, skipped: 0 };
  }

  const label = FILE_LABELS[fileName] || fileName;
  let imported = 0;
  let skipped = 0;

  for (const q of questions) {
    // 兼容两种字段名格式：question/content/题目 和 answer/solution/答案
    // mysql 文件使用 title 字段
    const questionText = q.question || q.content || q.题目 || q.title || '';
    const answerText = q.answer || q.solution || q.答案 || '';

    if (!questionText || !answerText) {
      skipped++;
      continue;
    }

    // 在题目内容前添加分类前缀
    const prefixedQuestion = `【${label}】${questionText}`;

    // 检查是否已存在（按内容去重）
    const [existing] = await db.query(
      'SELECT id FROM questions WHERE content = ? AND module_id = ?',
      [prefixedQuestion, moduleId]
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
      [moduleId, type, prefixedQuestion, options, answerText, maxOrder + 1, 1]
    );
    imported++;
  }

  console.log(`  📥 ${label} (${fileName}): 导入 ${imported} 道，跳过 ${skipped} 道（共 ${questions.length} 道）`);
  return { imported, skipped };
}

async function main() {
  console.log('========================================');
  console.log('  导入 term 题库 → 「同步部分」模块');
  console.log('========================================\n');

  try {
    // 1. 确保模块存在
    const moduleId = await ensureModule();

    // 2. 逐个导入文件
    let totalImported = 0;
    let totalSkipped = 0;
    let totalFiles = 0;

    for (const fileName of FILES) {
      const result = await importFile(moduleId, fileName);
      totalImported += result.imported;
      totalSkipped += result.skipped;
      if (result.imported > 0 || result.skipped > 0) totalFiles++;
    }

    // 3. 统计结果
    console.log('\n========================================');
    console.log(`  导入完成！`);
    console.log(`  📁 处理文件: ${totalFiles} 个`);
    console.log(`  ✅ 导入题目: ${totalImported} 道`);
    console.log(`  ⏭️  跳过题目: ${totalSkipped} 道（已存在或无答案）`);
    console.log(`  📦 目标模块: 「${MODULE_NAME}」(ID: ${moduleId})`);
    console.log('========================================');

    process.exit(0);
  } catch (err) {
    console.error('\n❌ 导入失败:', err.message);
    process.exit(1);
  }
}

main();
