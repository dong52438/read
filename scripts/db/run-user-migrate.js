const db = require('./database');

async function migrate() {
  try {
    // 检查字段是否已存在
    const [columns] = await db.query(
      "SHOW COLUMNS FROM questions LIKE 'created_by'"
    );
    
    if (columns.length > 0) {
      console.log('字段 created_by 已存在，跳过迁移');
      process.exit(0);
    }
    
    // 添加 created_by 字段
    await db.query(
      "ALTER TABLE questions ADD COLUMN created_by INT NULL COMMENT '创建者用户ID' AFTER file_path"
    );
    console.log('✓ 添加 created_by 字段成功');
    
    // 添加外键
    try {
      await db.query(
        "ALTER TABLE questions ADD FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL"
      );
      console.log('✓ 添加外键成功');
    } catch (e) {
      console.log('外键添加跳过（可能已存在）:', e.message);
    }
    
    console.log('迁移完成！');
    process.exit(0);
  } catch (err) {
    console.error('迁移失败:', err.message);
    process.exit(1);
  }
}

migrate();
