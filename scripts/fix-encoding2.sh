#!/bin/bash
# 修复中文编码 - 在容器内执行避免SSH编码问题

MYSQL_CMD="docker exec shuati-mysql mysql -uroot -pShuati@2026!Secure"

echo "=== 清空数据 ==="
$MYSQL_CMD shuati -e "SET FOREIGN_KEY_CHECKS=0; TRUNCATE answer_records; TRUNCATE favorites; TRUNCATE exam_sessions; TRUNCATE questions; TRUNCATE modules; TRUNCATE users; SET FOREIGN_KEY_CHECKS=1;" 2>/dev/null

echo "=== 复制 init.sql 到容器内 ==="
docker cp /root/shuati/backend/init.sql shuati-mysql:/tmp/init.sql

echo "=== 在容器内用 sed 替换数据库名 ==="
docker exec shuati-mysql sed -i 's/`刷题系统`/`shuati`/g' /tmp/init.sql

echo "=== 在容器内执行 init.sql (避免SSH编码问题) ==="
docker exec shuati-mysql mysql -uroot -pShuati@2026!Secure --default-character-set=utf8mb4 shuati -e "source /tmp/init.sql" 2>/dev/null

echo "=== 复制并执行迁移文件 ==="
cd /root/shuati/backend
for f in migrate.sql migrate-avatar.sql migrate-cultivation.sql migrate-feedback.sql migrate-feedback-pin.sql migrate-feedback-replies.sql migrate-feedback-reply-nested.sql migrate-questions-answered.sql migrate-reference-files.sql migrate-user-questions.sql; do
  if [ -f "$f" ]; then
    echo "  -> $f"
    docker cp "$f" shuati-mysql:/tmp/mig.sql
    docker exec shuati-mysql sed -i 's/`刷题系统`/`shuati`/g' /tmp/mig.sql
    docker exec shuati-mysql mysql -uroot -pShuati@2026!Secure --default-character-set=utf8mb4 shuati -e "source /tmp/mig.sql" 2>/dev/null
  fi
done

echo "=== 添加缺失列 ==="
$MYSQL_CMD shuati -e "ALTER TABLE questions ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP NULL DEFAULT NULL, ADD COLUMN IF NOT EXISTS sort_order INT DEFAULT 0, ADD COLUMN IF NOT EXISTS user_id INT NULL;" 2>/dev/null
$MYSQL_CMD shuati -e "ALTER TABLE modules ADD COLUMN IF NOT EXISTS group_name VARCHAR(100) DEFAULT '默认分组';" 2>/dev/null

echo "=== 验证中文 ==="
docker exec shuati-mysql mysql -uroot -pShuati@2026!Secure --default-character-set=utf8mb4 shuati -e "SELECT id, name FROM modules;" 2>/dev/null

echo "=== 数据统计 ==="
$MYSQL_CMD shuati -e "SELECT COUNT(*) as modules FROM modules; SELECT COUNT(*) as questions FROM questions; SELECT COUNT(*) as users FROM users;" 2>/dev/null
