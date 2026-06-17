require('dotenv').config({ path: __dirname + '/.env' });
const db = require('./database');

async function migrate() {
  const statements = [
    `ALTER TABLE question_mastery ADD COLUMN review_level INT DEFAULT 0 COMMENT '复习等级(0-7)' AFTER mastery`,
    `ALTER TABLE question_mastery ADD COLUMN next_review_at DATETIME NULL COMMENT '下次复习时间' AFTER review_level`,
    `ALTER TABLE question_mastery ADD COLUMN review_count INT DEFAULT 0 COMMENT '累计复习次数' AFTER next_review_at`,
    `ALTER TABLE question_mastery ADD COLUMN last_review_at DATETIME NULL COMMENT '上次复习时间' AFTER review_count`,
    `CREATE INDEX idx_next_review ON question_mastery (user_id, next_review_at)`
  ];

  for (const sql of statements) {
    try {
      await db.query(sql);
      console.log('✅ ' + sql.substring(0, 60) + '...');
    } catch (err) {
      if (err.code === 'ER_DUP_FIELDNAME' || err.code === 'ER_DUP_KEYNAME') {
        console.log('⏭️  跳过（已存在）: ' + sql.substring(0, 60) + '...');
      } else {
        console.error('❌ 失败:', err.message);
      }
    }
  }
  console.log('\n迁移完成！');
  process.exit(0);
}

migrate();
