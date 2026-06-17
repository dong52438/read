require('dotenv').config({ path: __dirname + '/.env' });
const db = require('./database');

async function dedup() {
  try {
    // 1. 查找跨模块的重复题目（按 content 去重，不管 module_id）
    const [duplicates] = await db.query(`
      SELECT content, COUNT(*) as cnt, GROUP_CONCAT(id ORDER BY id) as ids, GROUP_CONCAT(module_id ORDER BY id) as module_ids
      FROM questions
      WHERE deleted_at IS NULL
      GROUP BY content
      HAVING COUNT(*) > 1
    `);

    console.log(`发现 ${duplicates.length} 组重复题目（含跨模块）`);

    if (duplicates.length === 0) {
      console.log('没有重复题目，无需处理');
      process.exit(0);
    }

    let totalDeleted = 0;

    for (const dup of duplicates) {
      const ids = dup.ids.split(',').map(Number);
      const moduleIds = dup.module_ids.split(',').map(Number);
      const keepId = ids[0]; // 保留第一个
      const idsToDelete = ids.slice(1);

      if (idsToDelete.length > 0) {
        const placeholders = idsToDelete.map(() => '?').join(',');

        // 删除关联记录（忽略表不存在的错误）
        for (const table of ['answer_records', 'favorites', 'mastery', 'question_progress']) {
          try {
            await db.query(`DELETE FROM ${table} WHERE question_id IN (${placeholders})`, idsToDelete);
          } catch (e) { /* 表可能不存在，忽略 */ }
        }
        
        // 删除重复题目
        const [result] = await db.query(
          `DELETE FROM questions WHERE id IN (${placeholders})`,
          idsToDelete
        );

        totalDeleted += result.affectedRows;
        console.log(`  保留 ID:${keepId}，删除 ${idsToDelete.join(',')}: "${dup.content.substring(0, 50)}..."`);
      }
    }

    console.log(`\n========================================`);
    console.log(`去重完成！共删除 ${totalDeleted} 条重复题目`);
    console.log(`========================================`);

    // 2. 统计
    const [[{ total }]] = await db.query('SELECT COUNT(*) as total FROM questions WHERE deleted_at IS NULL');
    const [modules] = await db.query(`
      SELECT m.name, COUNT(q.id) as cnt
      FROM modules m
      LEFT JOIN questions q ON q.module_id = m.id AND q.deleted_at IS NULL
      GROUP BY m.id, m.name
      ORDER BY m.id
    `);

    console.log(`\n当前题库统计 (共 ${total} 道):`);
    for (const m of modules) {
      console.log(`  ${m.name}: ${m.cnt} 道`);
    }

    process.exit(0);
  } catch (err) {
    console.error('去重失败:', err.message);
    process.exit(1);
  }
}

dedup();
