const path = require('path');
const mysql = require(path.join(__dirname, 'backend', 'node_modules', 'mysql2'));

(async () => {
  const c = await mysql.createConnection({
    host: 'localhost', port: 3307, user: 'root',
    password: '123456', database: '刷题系统', charset: 'utf8mb4'
  }).promise();

  // 检查 questions 表结构
  const [cols] = await c.query('DESCRIBE questions');
  console.log('=== questions 表结构 ===');
  cols.forEach(col => console.log(`  ${col.Field}: ${col.Type}`));

  // 检查刚导入的数据
  const [rows] = await c.query(
    'SELECT id, module_id, type, content, answer FROM questions WHERE user_id IS NULL LIMIT 5'
  );
  console.log('\n=== 前5条导入数据 ===');
  rows.forEach(r => {
    console.log(`  id=${r.id}, type=${r.type}, content=${r.content?.substring(0,30)}..., answer=${r.answer?.substring(0,30)}...`);
  });

  // 统计
  const [[{total}]] = await c.query('SELECT COUNT(*) as total FROM questions WHERE user_id IS NULL');
  console.log(`\n总共官方题目: ${total} 道`);

  await c.end();
})();
