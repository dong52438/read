/**
 * 检测 term/ 目录下 JSON 文件的变更，同步更新数据库中对应模块的题目
 *
 * 功能：
 * 1. 扫描 term/ 目录下所有 JSON 文件
 * 2. 根据文件名匹配数据库中的模块（自动创建不存在的模块）
 * 3. 同步题目：
 *    - 新增：文件中存在但数据库中不存在的题目
 *    - 更新：题目内容相同但答案不同的题目
 *    - 删除：数据库中已删除但文件中不再存在的题目（可选）
 *
 * 使用方式：cd backend && node sync-term-to-db.js
 */

require('dotenv').config({ path: __dirname + '/.env' });
const db = require('./database');
const fs = require('fs');
const path = require('path');

// ============================================
// 配置
// ============================================

const TERM_DIR = path.join(__dirname, '..', 'term');
const MODEL_FILE = path.join(__dirname, '..', 'model', 'model');

// 文件名 → 模块名映射（从 model/model 文件读取）
function loadModuleNameMap() {
  const map = {};
  if (fs.existsSync(MODEL_FILE)) {
    const names = fs.readFileSync(MODEL_FILE, 'utf-8')
      .split('\n')
      .map(s => s.trim())
      .filter(Boolean);
    names.forEach(name => {
      // 文件名就是模块名（去掉扩展名）
      map[name] = name;
    });
  }
  return map;
}

// ============================================
// 工具函数
// ============================================

// 从 JSON 文件中提取题目数组
function extractQuestions(data) {
  if (Array.isArray(data)) return data;
  // 如果是对象，取第一个数组值
  for (const key of Object.keys(data)) {
    if (Array.isArray(data[key])) {
      return data[key];
    }
  }
  return [];
}

// 标准化题目对象
function normalizeQuestion(q) {
  return {
    content: (q.问题 || q.question || q.content || q.title || '').trim(),
    answer: (q.答案 || q.answer || q.solution || '').trim(),
    type: q.type || 'essay'
  };
}

// 生成内容哈希用于快速比较
function contentHash(text) {
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    const char = text.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return hash;
}

// ============================================
// 主逻辑
// ============================================

async function main() {
  console.log('========================================');
  console.log('  term/ → 数据库 同步脚本');
  console.log('========================================\n');

  // 1. 读取 term/ 目录
  if (!fs.existsSync(TERM_DIR)) {
    console.error(`❌ term/ 目录不存在: ${TERM_DIR}`);
    process.exit(1);
  }

  const termFiles = fs.readdirSync(TERM_DIR)
    .filter(f => fs.statSync(path.join(TERM_DIR, f)).isFile())
    .sort();

  console.log(`📂 term/ 目录中找到 ${termFiles.length} 个文件\n`);

  // 2. 加载模块名映射
  const nameMap = loadModuleNameMap();
  console.log('📋 模块名映射（来自 model/model）:');
  for (const [fileName, moduleName] of Object.entries(nameMap)) {
    console.log(`   ${fileName} → ${moduleName}`);
  }
  console.log();

  // 3. 获取数据库中所有官方模块
  const [dbModules] = await db.query(
    'SELECT id, name FROM modules WHERE user_id IS NULL ORDER BY id'
  );
  const dbModuleMap = {};
  for (const m of dbModules) {
    dbModuleMap[m.name] = m.id;
  }
  console.log(`🗄️  数据库中已有 ${dbModules.length} 个官方模块\n`);

  // 4. 遍历每个 term 文件，执行同步
  let totalAdded = 0;
  let totalUpdated = 0;
  let totalDeleted = 0;
  let totalSkipped = 0;

  for (const fileName of termFiles) {
    const filePath = path.join(TERM_DIR, fileName);
    const fileModuleName = nameMap[fileName];

    if (!fileModuleName) {
      console.log(`⚠️  跳过 "${fileName}"：未在映射表中找到对应模块名`);
      continue;
    }

    // 4a. 读取并解析 JSON
    let rawData;
    try {
      rawData = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    } catch (err) {
      console.log(`❌  "${fileName}" JSON 解析失败: ${err.message}`);
      continue;
    }

    const rawQuestions = extractQuestions(rawData);
    if (rawQuestions.length === 0) {
      console.log(`⚠️  跳过 "${fileName}"：未找到题目数据`);
      continue;
    }

    // 标准化题目
    const fileQuestions = rawQuestions.map(normalizeQuestion).filter(q => q.content && q.answer);

    // 4b. 获取或创建模块
    let moduleId = dbModuleMap[fileModuleName];
    if (!moduleId) {
      const [result] = await db.query(
        'INSERT INTO modules (name, description, user_id) VALUES (?, ?, NULL)',
        [fileModuleName, `${fileModuleName}相关题目`]
      );
      moduleId = result.insertId;
      dbModuleMap[fileModuleName] = moduleId;
      console.log(`🆕 已创建模块「${fileModuleName}」(ID: ${moduleId})`);
    }

    // 4c. 获取数据库中该模块的现有题目
    const [dbQuestions] = await db.query(
      'SELECT id, content, answer FROM questions WHERE module_id = ? AND user_id IS NULL',
      [moduleId]
    );

    // 建立索引：content → { id, answer }
    const dbContentMap = {};
    for (const q of dbQuestions) {
      dbContentMap[q.content] = { id: q.id, answer: q.answer };
    }

    // 4d. 执行同步
    let added = 0;
    let updated = 0;
    let skipped = 0;

    // 文件中的 content 集合，用于检测删除
    const fileContentSet = new Set();

    for (const fq of fileQuestions) {
      fileContentSet.add(fq.content);

      const existing = dbContentMap[fq.content];

      if (!existing) {
        // 新增题目 - 自动计算 sort_order
        const [[{ maxOrder }]] = await db.query(
          'SELECT COALESCE(MAX(sort_order), 0) as maxOrder FROM questions WHERE module_id = ? AND deleted_at IS NULL',
          [moduleId]
        );
        await db.query(
          'INSERT INTO questions (module_id, type, content, answer, sort_order, created_by, user_id) VALUES (?, ?, ?, ?, ?, NULL, NULL)',
          [moduleId, fq.type, fq.content, fq.answer, maxOrder + 1]
        );
        added++;
      } else if (existing.answer !== fq.answer) {
        // 答案有变更，更新
        await db.query(
          'UPDATE questions SET answer = ? WHERE id = ?',
          [fq.answer, existing.id]
        );
        updated++;
      } else {
        skipped++;
      }
    }

    // 4e. 检测需要删除的题目（数据库中有的但文件中已删除）
    let deleted = 0;
    for (const [content, dbQ] of Object.entries(dbContentMap)) {
      if (!fileContentSet.has(content)) {
        // 软删除（移入回收站）
        await db.query(
          'UPDATE questions SET deleted_at = NOW() WHERE id = ?',
          [dbQ.id]
        );
        deleted++;
      }
    }

    console.log(`📄 ${fileName} → 「${fileModuleName}」:`);
    console.log(`   ➕ 新增 ${added} 题 | ✏️ 更新 ${updated} 题 | 🗑️ 删除 ${deleted} 题 | ⏭️ 跳过 ${skipped} 题`);

    totalAdded += added;
    totalUpdated += updated;
    totalDeleted += deleted;
    totalSkipped += skipped;
  }

  // 5. 输出汇总
  console.log('\n========================================');
  console.log('  同步完成！');
  console.log('========================================');
  console.log(`  ➕ 新增: ${totalAdded} 题`);
  console.log(`  ✏️ 更新: ${totalUpdated} 题`);
  console.log(`  🗑️ 删除: ${totalDeleted} 题`);
  console.log(`  ⏭️ 跳过: ${totalSkipped} 题（无变化）`);
  console.log(`  📊 总计: ${totalAdded + totalUpdated + totalDeleted + totalSkipped} 题`);

  process.exit(0);
}

main().catch(err => {
  console.error('\n❌ 同步失败:', err.message);
  process.exit(1);
});
