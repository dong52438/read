#!/bin/bash
# 修复中文编码问题
# 删除旧数据，用正确编码重新导入

MYSQL_CMD="docker exec shuati-mysql mysql -uroot -pShuati@2026!Secure"

echo "=== 清空新数据库表数据 ==="
$MYSQL_CMD shuati -e "SET FOREIGN_KEY_CHECKS=0; TRUNCATE TABLE answer_records; TRUNCATE TABLE favorites; TRUNCATE TABLE exam_sessions; TRUNCATE TABLE questions; TRUNCATE TABLE modules; TRUNCATE TABLE users; SET FOREIGN_KEY_CHECKS=1;" 2>/dev/null

echo "=== 用正确编码重新导入 init.sql ==="
sed 's/`刷题系统`/`shuati`/g' /root/shuati/backend/init.sql | docker exec -i shuati-mysql mysql -uroot -pShuati@2026!Secure --default-character-set=utf8mb4 shuati 2>/dev/null

echo "=== 执行迁移 ==="
cd /root/shuati/backend
for f in migrate.sql migrate-avatar.sql migrate-cultivation.sql migrate-feedback.sql migrate-feedback-pin.sql migrate-feedback-replies.sql migrate-feedback-reply-nested.sql migrate-questions-answered.sql migrate-reference-files.sql migrate-user-questions.sql; do
  if [ -f "$f" ]; then
    echo "  -> $f"
    sed 's/`刷题系统`/`shuati`/g' "$f" | docker exec -i shuati-mysql mysql -uroot -pShuati@2026!Secure --default-character-set=utf8mb4 shuati 2>/dev/null
  fi
done

echo "=== 添加缺失列 ==="
$MYSQL_CMD shuati -e "ALTER TABLE questions ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP NULL DEFAULT NULL, ADD COLUMN IF NOT EXISTS sort_order INT DEFAULT 0, ADD COLUMN IF NOT EXISTS user_id INT NULL;" 2>/dev/null
$MYSQL_CMD shuati -e "ALTER TABLE modules ADD COLUMN IF NOT EXISTS group_name VARCHAR(100) DEFAULT '默认分组';" 2>/dev/null

echo "=== 验证中文 ==="
$MYSQL_CMD --default-character-set=utf8mb4 shuati -e "SELECT id, name FROM modules;" 2>/dev/null

echo "=== 数据统计 ==="
$MYSQL_CMD shuati -e "SELECT COUNT(*) as modules FROM modules; SELECT COUNT(*) as questions FROM questions; SELECT COUNT(*) as users FROM users;" 2>/dev/null
