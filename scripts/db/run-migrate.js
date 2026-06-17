// 数据库迁移脚本 - 使用Node.js执行
// 运行方式: cd backend && node run-migrate.js

const mysql = require('mysql2');
require('dotenv').config();

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || '刷题系统',
  waitForConnections: true,
  connectionLimit: 5,
  multipleStatements: true,
  charset: 'utf8mb4'
});

const db = pool.promise();

const migrations = [
  // 更新 users 表
  "ALTER TABLE `users` ADD COLUMN IF NOT EXISTS `role` ENUM('user', 'admin') DEFAULT 'user' COMMENT '角色' AFTER `nickname`",
  "ALTER TABLE `users` ADD COLUMN IF NOT EXISTS `status` ENUM('active', 'disabled') DEFAULT 'active' COMMENT '状态' AFTER `role`",
  "ALTER TABLE `users` ADD COLUMN IF NOT EXISTS `study_time` INT DEFAULT 0 COMMENT '累计学习时长（秒）' AFTER `status`",
  "ALTER TABLE `users` ADD COLUMN IF NOT EXISTS `phone` VARCHAR(20) COMMENT '手机号' AFTER `id`",
  "ALTER TABLE `users` ADD COLUMN IF NOT EXISTS `email` VARCHAR(100) COMMENT '邮箱' AFTER `phone`",

  // 更新 modules 表
  "ALTER TABLE `modules` ADD COLUMN IF NOT EXISTS `question_count` INT DEFAULT 0 COMMENT '题目数量' AFTER `description`",
// 删除 exam_sessions 表（考试模块已移除）
"DROP TABLE IF EXISTS `exam_sessions`",


  // 创建错题本表
  `CREATE TABLE IF NOT EXISTS \`error_book\` (
    \`id\` INT AUTO_INCREMENT PRIMARY KEY,
    \`user_id\` INT NOT NULL COMMENT '用户ID',
    \`question_id\` INT NOT NULL COMMENT '题目ID',
    \`module_id\` INT COMMENT '模块ID',
    \`user_answer\` TEXT COMMENT '用户错误答案',
    \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '记录时间',
    UNIQUE KEY \`uk_user_question\` (\`user_id\`, \`question_id\`),
    INDEX \`idx_user_module\` (\`user_id\`, \`module_id\`)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='错题本表'`,

  // 创建题目纠错表
  `CREATE TABLE IF NOT EXISTS \`error_corrections\` (
    \`id\` INT AUTO_INCREMENT PRIMARY KEY,
    \`user_id\` INT NOT NULL COMMENT '提交用户ID',
    \`question_id\` INT NOT NULL COMMENT '题目ID',
    \`correction_content\` TEXT NOT NULL COMMENT '纠错内容',
    \`status\` ENUM('pending', 'accepted', 'rejected') DEFAULT 'pending' COMMENT '处理状态',
    \`admin_reply\` TEXT COMMENT '管理员回复',
    \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '提交时间',
    \`processed_at\` TIMESTAMP NULL COMMENT '处理时间',
    INDEX \`idx_status\` (\`status\`)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='题目纠错表'`,

  // 创建学习时长记录表
  `CREATE TABLE IF NOT EXISTS \`study_sessions\` (
    \`id\` INT AUTO_INCREMENT PRIMARY KEY,
    \`user_id\` INT NOT NULL COMMENT '用户ID',
    \`duration\` INT NOT NULL DEFAULT 0 COMMENT '学习时长（秒）',
    \`start_time\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '开始时间',
    \`end_time\` TIMESTAMP NULL COMMENT '结束时间',
    INDEX \`idx_user_time\` (\`user_id\`, \`start_time\`)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='学习时长记录表'`,

  // 创建练习会话表
  `CREATE TABLE IF NOT EXISTS \`practice_sessions\` (
    \`id\` INT AUTO_INCREMENT PRIMARY KEY,
    \`user_id\` INT NOT NULL COMMENT '用户ID',
    \`module_id\` INT NOT NULL COMMENT '模块ID',
    \`practice_mode\` ENUM('sequential', 'random', 'wrong', 'favorite', 'unanswered') NOT NULL COMMENT '练习模式',
    \`current_index\` INT DEFAULT 0 COMMENT '当前题目索引',
    \`total_questions\` INT DEFAULT 0 COMMENT '总题数',
    \`completed_count\` INT DEFAULT 0 COMMENT '已完成数',
    \`status\` ENUM('in_progress', 'completed') DEFAULT 'in_progress' COMMENT '状态',
    \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    \`updated_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    INDEX \`idx_user_status\` (\`user_id\`, \`status\`)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='练习会话表'`,

  // 插入管理员账号
  `INSERT IGNORE INTO \`users\` (\`phone\`, \`password\`, \`nickname\`, \`role\`, \`status\`) VALUES
   ('13800000000', '$2b$10$Tlz4/qhK3eIYxU06L0P8HOOZR1MWUR/tqBqJ8PXk.tQ5dZAPQ9kDa', '系统管理员', 'admin', 'active')`,

  // 更新模块题目数量
  "UPDATE `modules` m SET `question_count` = (SELECT COUNT(*) FROM `questions` q WHERE q.module_id = m.id)"
];

async function runMigrations() {
  console.log('开始执行数据库迁移...\n');

  for (let i = 0; i < migrations.length; i++) {
    const sql = migrations[i];
    const shortSql = sql.substring(0, 80).replace(/\n/g, ' ') + '...';
    try {
      await db.query(sql);
      console.log(`[${i + 1}/${migrations.length}] ✓ ${shortSql}`);
    } catch (err) {
      // 忽略 "Duplicate column" 和 "Duplicate key" 错误（字段已存在）
      if (err.code === 'ER_DUP_FIELDNAME' || err.code === 'ER_DUP_ENTRY') {
        console.log(`[${i + 1}/${migrations.length}] ⊘ 已存在，跳过: ${shortSql}`);
      } else {
        console.error(`[${i + 1}/${migrations.length}] ✗ 失败: ${shortSql}`);
        console.error(`  错误码: ${err.code}`);
        console.error(`  错误信息: ${err.message || err.sqlMessage || JSON.stringify(err)}`);
      }
    }
  }

  console.log('\n数据库迁移完成！');
  pool.end();
}

runMigrations().catch(err => {
  console.error('迁移脚本执行失败:', err);
  pool.end();
  process.exit(1);
});
