require('dotenv').config();
const db = require('./database');
const fs = require('fs');
const path = require('path');

async function migrate() {
  try {
    console.log('开始执行题库隔离迁移...');
    
    // 检查 user_id 字段是否已存在
    const [columns] = await db.query(
      "SHOW COLUMNS FROM `modules` LIKE 'user_id'"
    );
    
    if (columns.length > 0) {
      console.log('user_id 字段已存在，跳过迁移');
      process.exit(0);
    }
    
    // 执行迁移 SQL
    const sql = fs.readFileSync(path.join(__dirname, 'migrate-user-isolation.sql'), 'utf-8');
    const statements = sql.split(';').filter(s => s.trim());
    
    for (const stmt of statements) {
      if (stmt.trim()) {
        await db.query(stmt.trim());
        console.log('✓ 执行成功:', stmt.trim().substring(0, 60) + '...');
      }
    }
    
    console.log('迁移完成！');
    process.exit(0);
  } catch (err) {
    console.error('迁移失败:', err.message);
    process.exit(1);
  }
}

migrate();
