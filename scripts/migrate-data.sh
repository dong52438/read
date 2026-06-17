#!/bin/bash
# 从旧数据库迁移数据到新数据库
# 旧数据库名包含中文，需要特殊处理

MYSQL_CMD="docker exec shuati-mysql mysql -uroot -pShuati@2026!Secure"
OLD_DB=$(echo -e '\xe5\x88\xb7\xe9\xa2\x98\xe7\xb3\xbb\xe7\xbb\x9f')
NEW_DB="shuati"

echo "=== 检查旧数据库 ==="
$MYSQL_CMD -e "USE \`$OLD_DB\`; SHOW TABLES;" 2>/dev/null

echo "=== 检查旧数据库数据量 ==="
$MYSQL_CMD -e "SELECT COUNT(*) as cnt FROM \`$OLD_DB\`.modules; SELECT COUNT(*) as cnt FROM \`$OLD_DB\`.questions; SELECT COUNT(*) as cnt FROM \`$OLD_DB\`.users;" 2>/dev/null

echo "=== 检查新数据库数据量 ==="
$MYSQL_CMD -e "SELECT COUNT(*) as cnt FROM $NEW_DB.modules; SELECT COUNT(*) as cnt FROM $NEW_DB.questions; SELECT COUNT(*) as cnt FROM $NEW_DB.users;" 2>/dev/null

echo "=== 导出旧数据库 ==="
docker exec shuati-mysql mysqldump -uroot -pShuati@2026!Secure --no-create-info --complete-insert --set-charset "$OLD_DB" > /tmp/old_data.sql 2>/dev/null

if [ -s /tmp/old_data.sql ]; then
    echo "导出成功，开始导入到新数据库..."
    # 替换数据库名
    sed "s/\`$OLD_DB\`/\`$NEW_DB\`/g" /tmp/old_data.sql | docker exec -i shuati-mysql mysql -uroot -pShuati@2026!Secure $NEW_DB 2>/dev/null
    echo "导入完成！"
else
    echo "旧数据库无数据或导出失败"
fi

echo "=== 最终新数据库数据量 ==="
$MYSQL_CMD -e "SELECT COUNT(*) as modules FROM $NEW_DB.modules; SELECT COUNT(*) as questions FROM $NEW_DB.questions; SELECT COUNT(*) as users FROM $NEW_DB.users;" 2>/dev/null
