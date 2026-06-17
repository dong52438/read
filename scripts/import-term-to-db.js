/**
 * 将 term/ 目录下所有 JSON 文件中的题目按模块导入到数据库
 * 
 * 每个 JSON 文件格式: {"模块名": [{"问题": "...", "答案": "..."}, ...]}
 * 映射到数据库 questions 表: module_id, type='简答题', content, answer
 */

const path = require('path');
const fs = require('fs');
const mysql = require(path.join(__dirname, 'backend', 'node_modules', 'mysql2'));

// 文件名 → 模块名 映射（与 model/model 中的名称一致）
const fileToModuleName = {
  '网络协议基础心法': '网络协议基础心法',
  '接口测试真解': '接口测试真解',
  '抓包工具通天灵宝': '抓包工具通天灵宝',
  '测试理论总纲': '测试理论总纲',
  'MySQL 数据库金丹修炼心法': 'MySQL 数据库金丹修炼心法',
  'Linux 御剑心法': 'Linux 御剑心法',
  'Python 编程诀': 'Python 编程诀',
  'UI 自动化真经': 'UI 自动化真经',
  '接口自动化诀': '接口自动化诀',
  'App 测试秘典': 'App 测试秘典',
  'AI 测试心法': 'AI 测试心法',
  '面试问道篇': '面试问道篇'
};

const termDir = path.join(__dirname, 'term');

async function main() {
  // 连接数据库
  const conn = await mysql.createConnection({
    host: 'localhost',
    port: 3307,
    user: 'root',
    password: '123456',
    database: '刷题系统',
    charset: 'utf8mb4'
  }).promise();

  console.log('✅ 已连接数据库\n');

  // 获取所有官方模块（user_id IS NULL）
  const [modules] = await conn.query(
    'SELECT id, name FROM modules WHERE user_id IS NULL ORDER BY id'
  );
  const moduleMap = {};
  modules.forEach(m => { moduleMap[m.name] = m.id; });
  console.log('数据库中的模块:');
  modules.forEach(m => console.log(`  id=${m.id}: ${m.name}`));
  console.log();

  // 遍历 term/ 目录下的所有文件
  const files = fs.readdirSync(termDir);
  let totalInserted = 0;
  let totalSkipped = 0;

  for (const file of files) {
    const filePath = path.join(termDir, file);
    const stat = fs.statSync(filePath);
    if (!stat.isFile()) continue;

    // 获取对应的模块名
    const moduleName = fileToModuleName[file];
    if (!moduleName) {
      console.log(`⚠  跳过文件 "${file}"：未在映射表中找到对应模块`);
      continue;
    }

    const moduleId = moduleMap[moduleName];
    if (!moduleId) {
      console.log(`⚠  跳过文件 "${file}" → 模块 "${moduleName}" 在数据库中不存在`);
      continue;
    }

    // 读取并解析 JSON
    let data;
    try {
      const raw = fs.readFileSync(filePath, 'utf8');
      data = JSON.parse(raw);
    } catch (err) {
      console.log(`❌  文件 "${file}" JSON 解析失败: ${err.message}`);
      continue;
    }

    // 获取题目数组（JSON 键名可能是完整名称或简化名称）
    const keys = Object.keys(data);
    let questions = [];
    for (const key of keys) {
      if (Array.isArray(data[key])) {
        questions = data[key];
        break;
      }
    }

    if (questions.length === 0) {
      console.log(`⚠  文件 "${file}" 中未找到题目数组`);
      continue;
    }

    console.log(`📂 ${file} → 模块 "${moduleName}" (id=${moduleId}), ${questions.length} 题`);

    let inserted = 0;
    let skipped = 0;

    for (const q of questions) {
      const content = (q.问题 || q.content || '').trim();
      const answer = (q.答案 || q.answer || '').trim();

      if (!content || !answer) {
        skipped++;
        continue;
      }

      // 检查是否已存在相同内容的题目（同一模块下）
      const [existing] = await conn.query(
        'SELECT id FROM questions WHERE module_id = ? AND content = ? AND user_id IS NULL',
        [moduleId, content]
      );

      if (existing.length > 0) {
        skipped++;
        continue;
      }

      // 插入题目（type='essay' 对应数据库 ENUM 中的简答题）
      await conn.query(
        'INSERT INTO questions (module_id, type, content, answer, created_by, user_id) VALUES (?, ?, ?, ?, NULL, NULL)',
        [moduleId, 'essay', content, answer]
      );
      inserted++;
    }

    console.log(`   → 新增 ${inserted} 题，跳过 ${skipped} 题（已存在或无内容）`);
    totalInserted += inserted;
    totalSkipped += skipped;
  }

  console.log(`\n🎉 全部完成！共新增 ${totalInserted} 道题目，跳过 ${totalSkipped} 道`);
  await conn.end();
}

main().catch(err => {
  console.error('❌ 出错:', err.message);
  process.exit(1);
});
