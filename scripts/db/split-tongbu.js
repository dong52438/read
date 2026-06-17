/**
 * 将「同步部分」模块中的题目按分类前缀拆分到各自对应的模块中
 *
 * 映射关系：
 *   【AI同步】     -> 同步部分 (保留不动)
 *   【API接口】    -> API接口测试 (ID:13)
 *   【接口自动化】  -> 接口自动化 (ID:20)
 *   【公司相关】    -> 公司相关 (ID:14)
 *   【理论基础】    -> 理论基础 (ID:15)
 *   【Linux】      -> Linux (ID:16)
 *   【MySQL】      -> MySQL (ID:5)
 *   【个人补充】    -> 个人补充 (ID:17)
 *   【Python】     -> Python (ID:7)
 *   【Python基础】 -> Python基础 (ID:19)
 *   【UI自动化】   -> UI自动化 (ID:21)
 *
 * 使用方式：cd backend && node split-tongbu.js
 */
require('dotenv').config({ path: __dirname + '/.env' });
const db = require('./database');

// 前缀 -> 目标模块名称映射
const PREFIX_MODULE_MAP = {
  'API接口': 'API接口测试',
  '接口自动化': '接口自动化',
  '公司相关': '公司相关',
  '理论基础': '理论基础',
  'Linux': 'Linux',
  'MySQL': 'MySQL',
  '个人补充': '个人补充',
  'Python': 'Python',
  'Python基础': 'Python基础',
  'UI自动化': 'UI自动化',
  'AI同步': '同步部分' // 保留在原模块
};

async function main() {
  console.log('========================================');
  console.log('  拆分「同步部分」题目到各模块');
  console.log('========================================\n');

  try {
    // 1. 获取所有模块 ID
    const [modules] = await db.query('SELECT id, name FROM modules');
    const moduleNameToId = {};
    for (const m of modules) {
      moduleNameToId[m.name] = m.id;
    }
    console.log('目标模块映射:');
    for (const [prefix, modName] of Object.entries(PREFIX_MODULE_MAP)) {
      const modId = moduleNameToId[modName];
      if (modId) {
        console.log(`  【${prefix}】 -> ${modName} (ID: ${modId})`);
      } else {
        console.log(`  【${prefix}】 -> ${modName} (⚠️ 模块不存在，将创建)`);
      }
    }

    // 2. 获取同步部分模块 ID
    const sourceModuleId = moduleNameToId['同步部分'];
    if (!sourceModuleId) {
      console.error('❌ 未找到「同步部分」模块');
      process.exit(1);
    }
    console.log(`\n源模块: 同步部分 (ID: ${sourceModuleId})`);

    // 3. 获取同步部分所有题目
    const [questions] = await db.query(
      'SELECT id, content, type, options, answer, created_by, user_id FROM questions WHERE module_id = ?',
      [sourceModuleId]
    );
    console.log(`总题目数: ${questions.length}\n`);

    // 4. 按前缀分组统计
    const prefixGroups = {};
    for (const q of questions) {
      const m = q.content.match(/^【(.+?)】/);
      const prefix = m ? m[1] : '未知';
      if (!prefixGroups[prefix]) prefixGroups[prefix] = [];
      prefixGroups[prefix].push(q);
    }

    console.log('各分类统计:');
    for (const [prefix, qs] of Object.entries(prefixGroups).sort((a, b) => b[1].length - a[1].length)) {
      console.log(`  【${prefix}】: ${qs.length} 题`);
    }

    // 5. 执行拆分
    console.log('\n开始拆分...\n');
    let totalMoved = 0;
    let totalSkipped = 0;
    let totalRemaining = 0;

    for (const [prefix, qs] of Object.entries(prefixGroups)) {
      const targetModuleName = PREFIX_MODULE_MAP[prefix];
      if (!targetModuleName) {
        console.log(`  ⚠️  前缀【${prefix}】无对应模块映射，保留在同步部分 (${qs.length} 题)`);
        totalRemaining += qs.length;
        continue;
      }

      // AI同步 保留在原模块
      if (prefix === 'AI同步') {
        console.log(`  🔒 【${prefix}】保留在同步部分 (${qs.length} 题)`);
        totalRemaining += qs.length;
        continue;
      }

      // 获取或创建目标模块
      let targetModuleId = moduleNameToId[targetModuleName];
      if (!targetModuleId) {
        // 创建新模块
        const [result] = await db.query(
          'INSERT INTO modules (name, description) VALUES (?, ?)',
          [targetModuleName, `${targetModuleName}相关题目`]
        );
        targetModuleId = result.insertId;
        moduleNameToId[targetModuleName] = targetModuleId;
        console.log(`  🆕 已创建模块「${targetModuleName}」(ID: ${targetModuleId})`);
      }

      // 移动题目到目标模块
      let moved = 0;
      let skipped = 0;
      for (const q of qs) {
        // 检查目标模块中是否已存在相同内容的题目（去重）
        const [existing] = await db.query(
          'SELECT id FROM questions WHERE content = ? AND module_id = ?',
          [q.content, targetModuleId]
        );
        if (existing.length > 0) {
          skipped++;
          continue;
        }

        // 计算目标模块的 sort_order
        const [[{ maxOrder }]] = await db.query(
          'SELECT COALESCE(MAX(sort_order), 0) as maxOrder FROM questions WHERE module_id = ? AND deleted_at IS NULL',
          [targetModuleId]
        );

        // 复制题目到目标模块（保留原题，不从同步部分删除）
        await db.query(
          'INSERT INTO questions (module_id, type, content, options, answer, sort_order, created_by, user_id) VALUES (?, ?, ?, ?, ?, ?, ?, NULL)',
          [targetModuleId, q.type, q.content, q.options, q.answer, maxOrder + 1, q.created_by || 1]
        );
        moved++;
      }

      console.log(`  📦 【${prefix}】-> ${targetModuleName}: 移动 ${moved} 题，跳过 ${skipped} 题`);
      totalMoved += moved;
      totalSkipped += skipped;
    }

    // 6. 统计结果
    console.log('\n========================================');
    console.log('  拆分完成！');
    console.log('========================================');
    console.log(`  📦 移动到各模块: ${totalMoved} 题`);
    console.log(`  ⏭️  跳过（已存在）: ${totalSkipped} 题`);
    console.log(`  🔒 保留在同步部分: ${totalRemaining} 题（AI同步 + 无映射）`);
    console.log(`  📊 总计: ${totalMoved + totalSkipped + totalRemaining} 题`);

    // 7. 验证各模块题目数
    console.log('\n各模块最终题目数:');
    for (const [prefix, modName] of Object.entries(PREFIX_MODULE_MAP)) {
      const modId = moduleNameToId[modName];
      if (modId) {
        const [cnt] = await db.query('SELECT COUNT(*) as c FROM questions WHERE module_id = ?', [modId]);
        console.log(`  ${modName}: ${cnt[0].c} 题`);
      }
    }

    process.exit(0);
  } catch (err) {
    console.error('\n❌ 拆分失败:', err.message);
    process.exit(1);
  }
}

main();
