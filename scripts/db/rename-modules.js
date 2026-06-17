/**
 * 模块名称功法化重命名脚本
 * 
 * 将模块名称改为功法风格，同时保留原有含义。
 * 更新以下内容：
 * 1. term/ 目录下的文件名（重命名）
 * 2. model/model 文件中的模块名列表
 * 3. 数据库 modules 表的 name 字段
 */

require('dotenv').config({ path: __dirname + '/.env' });
const db = require('./database');
const fs = require('fs');
const path = require('path');

// ============================================
// 功法风格名称映射表
// ============================================
// key: 当前 term/ 文件名（也是 model/model 中的旧名称）
// value: 新的功法风格名称
const renameMap = {
  // --- 已有功法风格名称（保持不变，但需要同步到 DB 和 model/model）---
  'MySQL 数据库金丹修炼心法': 'MySQL 数据库金丹修炼心法',
  '抓包工具通天灵宝': '抓包工具通天灵宝',
  '门派心法（公司相关）': '门派心法（公司相关）',
  'mysql中阶功法': 'MySQL 中阶功法',
  '数据库题目筑基题库': '数据库题目筑基题库',

  // --- 需要重命名的 ---
  '网络协议与接口基础': '网络协议基础心法',
  '接口测试核心': '接口测试真解',
  '测试理论与流程': '测试理论总纲',
  'Linux 操作系统': 'Linux 御剑心法',
  'Python 编程': 'Python 编程诀',
  'UI 自动化': 'UI 自动化真经',
  '接口自动化': '接口自动化诀',
  'App 测试与 ADB': 'App 测试秘典',
  'AI 测试': 'AI 测试心法',
  '个人与场景面试问题': '面试问道篇',
  'playwright': 'Playwright 灵符诀',
};

// DB 旧名 → 新名映射
// 注意：DB 中的名称可能与 term 文件名不同（如 "MySQL 数据库" vs "MySQL 数据库金丹修炼心法"）
const dbRenameMap = {
  '网络协议与接口基础': '网络协议基础心法',
  '接口测试核心': '接口测试真解',
  '抓包工具': '抓包工具通天灵宝',
  '测试理论与流程': '测试理论总纲',
  'MySQL 数据库': 'MySQL 数据库金丹修炼心法',
  'Linux 操作系统': 'Linux 御剑心法',
  'Python 编程': 'Python 编程诀',
  'UI 自动化': 'UI 自动化真经',
  '接口自动化': '接口自动化诀',
  'App 测试与 ADB': 'App 测试秘典',
  'AI 测试': 'AI 测试心法',
  '个人与场景面试问题': '面试问道篇',
  '公司相关': '门派心法（公司相关）',
  'playwright': 'Playwright 灵符诀',
  'mysql题目部分': 'MySQL 中阶功法',
};

const TERM_DIR = path.join(__dirname, '..', 'term');
const MODEL_FILE = path.join(__dirname, '..', 'model', 'model');

async function main() {
  console.log('========================================');
  console.log('  模块名称功法化重命名');
  console.log('========================================\n');

  // ==========================================
  // 1. 重命名 term/ 目录下的文件
  // ==========================================
  console.log('📁 重命名 term/ 目录下的文件...');
  if (!fs.existsSync(TERM_DIR)) {
    console.log('   ⚠️  term/ 目录不存在，跳过\n');
    process.exit(1);
  }

  const files = fs.readdirSync(TERM_DIR).filter(f => fs.statSync(path.join(TERM_DIR, f)).isFile());
  let renamed = 0;

  for (const file of files) {
    const newName = renameMap[file];
    if (newName && newName !== file) {
      const oldPath = path.join(TERM_DIR, file);
      const newPath = path.join(TERM_DIR, newName);
      
      if (fs.existsSync(newPath)) {
        console.log(`   ⚠️  目标文件已存在: "${newName}"，跳过重命名 "${file}"`);
        continue;
      }

      fs.renameSync(oldPath, newPath);
      console.log(`   ✅ "${file}" → "${newName}"`);
      renamed++;
    } else if (newName === file) {
      console.log(`   ⏭️  "${file}" 已为功法风格，保持不变`);
    } else {
      console.log(`   ⏭️  "${file}" 不在映射表中，跳过`);
    }
  }
  console.log(`   📊 重命名完成，共重命名 ${renamed} 个文件\n`);

  // ==========================================
  // 2. 更新 model/model 文件
  // ==========================================
  console.log('📄 更新 model/model 文件...');
  if (!fs.existsSync(MODEL_FILE)) {
    console.log('   ⚠️  model/model 文件不存在，跳过\n');
    process.exit(1);
  }

  const modelContent = fs.readFileSync(MODEL_FILE, 'utf-8');
  let modelLines = modelContent.split('\n').map(s => s.trim()).filter(Boolean);
  let modelUpdated = 0;
  let newModelLines = [];

  for (const line of modelLines) {
    const newName = renameMap[line];
    if (newName) {
      newModelLines.push(newName);
      if (newName !== line) {
        console.log(`   ✅ "${line}" → "${newName}"`);
        modelUpdated++;
      } else {
        console.log(`   ⏭️  "${line}" 保持不变`);
      }
    } else {
      // 检查是否已经是新名称（防止重复更新）
      const isNewName = Object.values(renameMap).includes(line);
      if (isNewName) {
        newModelLines.push(line);
        console.log(`   ⏭️  "${line}" 已为新名称，保留`);
      } else {
        // 不在映射表中的行，保留原样
        newModelLines.push(line);
        console.log(`   ⏭️  "${line}" 不在映射表中，保留`);
      }
    }
  }

  // 检查是否有新名称不在 modelLines 中（需要新增）
  const allNewNames = Object.values(renameMap);
  const uniqueNewNames = [...new Set(allNewNames)];
  for (const newName of uniqueNewNames) {
    if (!newModelLines.includes(newName)) {
      newModelLines.push(newName);
      console.log(`   ➕ 新增 "${newName}" 到 model/model`);
      modelUpdated++;
    }
  }

  fs.writeFileSync(MODEL_FILE, newModelLines.join('\n') + '\n', 'utf-8');
  console.log(`   📊 model/model 更新完成\n`);

  // ==========================================
  // 3. 更新数据库模块名称
  // ==========================================
  console.log('📦 更新数据库模块名称...');
  let dbUpdated = 0;
  for (const [oldName, newName] of Object.entries(dbRenameMap)) {
    const [result] = await db.query(
      'UPDATE modules SET name = ? WHERE name = ? AND user_id IS NULL',
      [newName, oldName]
    );
    if (result.affectedRows > 0) {
      console.log(`   ✅ "${oldName}" → "${newName}"`);
      dbUpdated++;
    } else {
      console.log(`   ⚠️  未找到模块 "${oldName}"，跳过`);
    }
  }
  console.log(`   📊 数据库更新完成，共更新 ${dbUpdated} 个模块\n`);

  // ==========================================
  // 4. 验证结果
  // ==========================================
  console.log('========================================');
  console.log('  🔍 验证结果');
  console.log('========================================\n');

  // 验证 term/ 目录
  console.log('📁 term/ 目录文件:');
  const finalFiles = fs.readdirSync(TERM_DIR).filter(f => fs.statSync(path.join(TERM_DIR, f)).isFile());
  for (const f of finalFiles) {
    console.log(`   ${f}`);
  }

  // 验证 model/model
  console.log('\n📄 model/model 内容:');
  const finalModel = fs.readFileSync(MODEL_FILE, 'utf-8');
  console.log(finalModel.split('\n').map(s => '   ' + s).join('\n'));

  // 验证数据库
  console.log('\n📦 数据库模块列表:');
  const [modules] = await db.query(
    'SELECT id, name FROM modules WHERE user_id IS NULL ORDER BY id'
  );
  for (const m of modules) {
    console.log(`   ID ${m.id}: ${m.name}`);
  }

  console.log('\n✅ 全部完成！');
  process.exit(0);
}

main().catch(err => {
  console.error('\n❌ 执行失败:', err.message);
  process.exit(1);
});
