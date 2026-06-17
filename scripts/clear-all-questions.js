/**
 * 清空所有题库数据
 * 删除：所有题目、答题记录、熟练度、收藏、考试会话、模块
 */
const path = require('path');
const mysql = require(path.join(__dirname, 'backend', 'node_modules', 'mysql2'));

async function main() {
  const conn = await mysql.createConnection({
    host: 'localhost',
    port: 3307,
    user: 'root',
    password: '123456',
    database: '刷题系统',
    charset: 'utf8mb4'
  }).promise();

  console.log('已连接数据库');

  try {
    // 1. 先查一下当前数据量
    const [[{ qCount }]] = await conn.query('SELECT COUNT(*) as qCount FROM questions');
    const [[{ mCount }]] = await conn.query('SELECT COUNT(*) as mCount FROM modules');
    console.log(`当前题目数: ${qCount}, 模块数: ${mCount}`);

    // 2. 删除关联数据
    console.log('\n删除答题记录...');
    const [r1] = await conn.query('DELETE FROM answer_records');
    console.log(`  删除了 ${r1.affectedRows} 条`);

    console.log('删除熟练度...');
    const [r2] = await conn.query('DELETE FROM question_mastery');
    console.log(`  删除了 ${r2.affectedRows} 条`);

    console.log('删除收藏...');
    const [r3] = await conn.query('DELETE FROM favorites');
    console.log(`  删除了 ${r3.affectedRows} 条`);

    console.log('删除考试会话...');
    const [r3b] = await conn.query('DELETE FROM exam_sessions');
    console.log(`  删除了 ${r3b.affectedRows} 条`);

    console.log('删除题目...');
    const [r4] = await conn.query('DELETE FROM questions');
    console.log(`  删除了 ${r4.affectedRows} 条`);

    console.log('删除模块...');
    const [r5] = await conn.query('DELETE FROM modules');
    console.log(`  删除了 ${r5.affectedRows} 条`);

    // 3. 验证
    const [[{ qLeft }]] = await conn.query('SELECT COUNT(*) as qLeft FROM questions');
    const [[{ mLeft }]] = await conn.query('SELECT COUNT(*) as mLeft FROM modules');
    console.log(`\n✅ 清理完成！剩余题目: ${qLeft}, 剩余模块: ${mLeft}`);

  } catch (err) {
    console.error('错误:', err.message);
  } finally {
    await conn.end();
  }
}

main();
