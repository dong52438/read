/**
 * 修复题目排序脚本
 *
 * 问题：
 * 1. 题目标识不对 - 不同模块间存在重复题目，ID混乱
 * 2. 单个模块的题目ID号码太乱 - 因为全局自增ID，同一模块内的题目ID不连续
 *
 * 解决方案：
 * 1. 给 questions 表添加 sort_order 字段
 * 2. 按 module_id 分组，为每个模块内的题目重新编号（从1开始）
 * 3. 删除跨模块的重复题目（保留最早创建的）
 *
 * 使用方式：cd backend && node fix-question-ordering.js
 */
require('dotenv').config({ path: __dirname + '/.env' });
const db = require('./database');

async function main() {
  console.log('========================================');
  console.log('  题目排序修复脚本');
  console.log('========================================\n');

  try {
    // ========== 第一步：添加 sort_order 字段 ==========
    console.log('📌 第一步：添加 sort_order 字段');
    try {
      await db.query('ALTER TABLE questions ADD COLUMN sort_order INT DEFAULT NULL COMMENT "模块内排序序号"');
      console.log('  ✅ sort_order 字段添加成功');
    } catch (e) {
      if (e.message.includes('Duplicate column')) {
        console.log('  ⚠️ sort_order 字段已存在，跳过');
      } else {
        throw e;
      }
    }

    // ========== 第二步：检测并删除跨模块重复题目 ==========
    console.log('\n📌 第二步：检测跨模块重复题目');
    
    // 查找内容相同但分布在多个模块的题目
    // 注意：questions 表没有 created_at 字段，所以用 id 大小判断先后
    const [duplicates] = await db.query(`
      SELECT q1.id as keep_id, q1.module_id as keep_module,
             q2.id as delete_id, q2.module_id as delete_module,
             q1.content
      FROM questions q1
      JOIN questions q2 ON q1.content = q2.content AND q1.id < q2.id
      WHERE q1.deleted_at IS NULL AND q2.deleted_at IS NULL
      ORDER BY q1.content
    `);

    if (duplicates.length === 0) {
      console.log('  ✅ 没有发现跨模块重复题目');
    } else {
      console.log(`  ⚠️ 发现 ${duplicates.length} 组重复题目`);
      
      // 保留 id 较小的（较早创建的），删除 id 较大的（较晚创建的）
      const toDelete = new Set();
      
      for (const dup of duplicates) {
        // q1.id < q2.id，所以保留 q1，删除 q2
        toDelete.add(dup.delete_id);
      }

      if (toDelete.size > 0) {
        const idsToDelete = [...toDelete];
        console.log(`  🗑️ 将删除 ${idsToDelete.length} 条重复题目`);
        
        // 先清理关联表
        for (const table of ['answer_records', 'favorites', 'question_mastery']) {
          try {
            const placeholders = idsToDelete.map(() => '?').join(',');
            await db.query(`DELETE FROM ${table} WHERE question_id IN (${placeholders})`, idsToDelete);
          } catch (e) { /* 表可能不存在，忽略 */ }
        }
        
        // 硬删除重复题目
        const placeholders = idsToDelete.map(() => '?').join(',');
        const [result] = await db.query(
          `DELETE FROM questions WHERE id IN (${placeholders})`,
          idsToDelete
        );
        console.log(`  ✅ 已删除 ${result.affectedRows} 条重复题目`);
      } else {
        console.log('  ⚠️ 没有需要删除的重复题目');
      }
    }

    // ========== 第三步：按模块重新编号 sort_order ==========
    console.log('\n📌 第三步：按模块重新编号 sort_order');
    
    const [modules] = await db.query(
      'SELECT id, name FROM modules ORDER BY id'
    );
    
    let totalUpdated = 0;
    for (const mod of modules) {
      // 获取该模块所有未删除的题目，按 id 排序
      const [questions] = await db.query(
        'SELECT id FROM questions WHERE module_id = ? AND deleted_at IS NULL ORDER BY id ASC',
        [mod.id]
      );
      
      if (questions.length === 0) continue;
      
      // 逐个更新 sort_order
      for (let i = 0; i < questions.length; i++) {
        await db.query(
          'UPDATE questions SET sort_order = ? WHERE id = ?',
          [i + 1, questions[i].id]
        );
      }
      
      console.log(`  📦 ${mod.name}: ${questions.length} 题 → sort_order 1~${questions.length}`);
      totalUpdated += questions.length;
    }
    
    console.log(`\n  ✅ 共更新 ${totalUpdated} 道题目的 sort_order`);

    // ========== 第四步：验证结果 ==========
    console.log('\n📌 第四步：验证结果');
    
    const [modules2] = await db.query('SELECT id, name FROM modules ORDER BY id');
    for (const mod of modules2) {
      const [questions] = await db.query(
        'SELECT id, sort_order, content FROM questions WHERE module_id = ? AND deleted_at IS NULL ORDER BY sort_order ASC LIMIT 5',
        [mod.id]
      );
      
      if (questions.length > 0) {
        console.log(`\n  📖 ${mod.name} (前5题):`);
        questions.forEach(q => {
          console.log(`    ID:${q.id} | sort:${q.sort_order} | ${(q.content || '').substring(0, 40)}`);
        });
        if (questions.length === 5) {
          console.log('    ...');
        }
      }
    }

    // ========== 第五步：统计 ==========
    const [[{ total }]] = await db.query(
      'SELECT COUNT(*) as total FROM questions WHERE deleted_at IS NULL'
    );
    const [[{ totalModules }]] = await db.query(
      'SELECT COUNT(*) as totalModules FROM modules'
    );
    
    console.log('\n========================================');
    console.log('  修复完成！');
    console.log('========================================');
    console.log(`  📊 总题目数: ${total}`);
    console.log(`  📂 总模块数: ${totalModules}`);
    console.log(`  🔢 sort_order 已按模块重新编号`);
    console.log(`  🗑️ 重复题目已清理`);
    console.log('\n  ⚠️ 注意：请重启后端服务使排序生效！');

    process.exit(0);
  } catch (err) {
    console.error('\n❌ 修复失败:', err.message);
    console.error(err.stack);
    process.exit(1);
  }
}

main();
