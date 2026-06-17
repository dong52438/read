require('dotenv').config({ path: __dirname + '/.env' });
const db = require('./database');

async function migrate() {
  try {
    await db.query(`
      CREATE TABLE IF NOT EXISTS feedback (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        nickname VARCHAR(50) DEFAULT '',
        type VARCHAR(20) DEFAULT '其他',
        title VARCHAR(200) NOT NULL,
        content TEXT NOT NULL,
        contact VARCHAR(100) DEFAULT '',
        status ENUM('pending', 'read', 'done') DEFAULT 'pending',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        INDEX idx_status (status),
        INDEX idx_created (created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='建议反馈表'
    `);
    console.log('✅ feedback 表创建成功');
    process.exit(0);
  } catch (err) {
    console.error('迁移失败:', err.message);
    process.exit(1);
  }
}

migrate();
