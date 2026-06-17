/**
 * 从 model/model 读取模块列表，导入到数据库
 */
const path = require('path');
const fs = require('fs');
const mysql = require(path.join(__dirname, 'backend', 'node_modules', 'mysql2'));

async function main() {
  // 读取模块列表
  const content = fs.readFileSync(path.join(__dirname, 'model', 'model'), 'utf-8');
  const moduleNames = content.split('\n').map(s => s.trim()).filter(Boolean);
  console.log(`读取到 ${moduleNames.length} 个模块:`);
  moduleNames.forEach((name, i) => console.log(`  ${i+1}. ${name}`));

  // 连接数据库
  const conn = await mysql.createConnection({
    host: 'localhost',
    port: 3307,
    user: 'root',
    password: '123456',
    database: '刷题系统',
    charset: 'utf8mb4'
  }).promise();

  console.log('\n已连接数据库');

  try {
    let added = 0;
    for (const name of moduleNames) {
      // 检查是否已存在
      const [rows] = await conn.query('SELECT id FROM modules WHERE name = ? AND user_id IS NULL', [name]);
      if (rows.length > 0) {
        console.log(`  [跳过] "${name}" 已存在 (id=${rows[0].id})`);
      } else {
        const [result] = await conn.query(
          'INSERT INTO modules (name, description, user_id) VALUES (?, ?, NULL)',
          [name, '']
        );
        console.log(`  [添加] "${name}" (id=${result.insertId})`);
        added++;
      }
    }
    console.log(`\n✅ 完成！新增 ${added} 个模块`);
  } catch (err) {
    console.error('错误:', err.message);
  } finally {
    await conn.end();
  }
}

main();
