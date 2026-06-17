#!/usr/bin/env python3
"""修复 term/mysql 文件并导入到数据库"""
import json
import re
import pymysql

# 读取文件
with open('term/mysql', 'r', encoding='utf-8') as f:
    c = f.read()

print(f"File length: {len(c)}")

# Replace literal backslash-n with actual newlines
c = c.replace('\\n', '\n')
c = c.replace('\\"', '"')

# Remove BOM
if c and ord(c[0]) == 0xFEFF:
    c = c[1:]

# 清理字符串内部的非法控制字符
# 手动解析：找到所有 "question"/"title" 和 "answer" 对
results = []

# 方法1: 用正则提取 question/answer 对
pattern1 = re.compile(r'"question"\s*:\s*"((?:[^"\\]|\\.)*)"\s*,\s*"answer"\s*:\s*"((?:[^"\\]|\\.)*)"', re.DOTALL)
for m in pattern1.finditer(c):
    q = m.group(1).replace('\\n', ' ').replace('\\r', ' ').replace('\n', ' ').replace('\r', ' ')
    a = m.group(2).replace('\\n', ' ').replace('\\r', ' ').replace('\n', ' ').replace('\r', ' ')
    results.append((q, a))

# 方法2: 用正则提取 title/answer 对
pattern2 = re.compile(r'"title"\s*:\s*"((?:[^"\\]|\\.)*)"\s*,\s*"answer"\s*:\s*"((?:[^"\\]|\\.)*)"', re.DOTALL)
for m in pattern2.finditer(c):
    q = m.group(1).replace('\\n', ' ').replace('\\r', ' ').replace('\n', ' ').replace('\r', ' ')
    a = m.group(2).replace('\\n', ' ').replace('\\r', ' ').replace('\n', ' ').replace('\r', ' ')
    results.append((q, a))

print(f"Extracted {len(results)} questions")

# 写入数据库
conn = pymysql.connect(
    host='localhost',
    port=3307,
    user='root',
    password='123456',
    database='刷题系统',
    charset='utf8mb4'
)

try:
    with conn.cursor() as cur:
        # 获取模块ID
        cur.execute("SELECT id FROM modules WHERE name = '同步部分'")
        row = cur.fetchone()
        if not row:
            print("ERROR: Module not found!")
            exit(1)
        module_id = row[0]
        
        imported = 0
        skipped = 0
        label = 'MySQL'
        
        for q_text, a_text in results:
            if not q_text or not a_text:
                skipped += 1
                continue
            
            prefixed = f"【{label}】{q_text}"
            
            # 检查是否已存在
            cur.execute("SELECT id FROM questions WHERE content = %s AND module_id = %s", (prefixed, module_id))
            if cur.fetchone():
                skipped += 1
                continue
            
            cur.execute(
                "INSERT INTO questions (module_id, type, content, options, answer, created_by, user_id) VALUES (%s, %s, %s, %s, %s, %s, NULL)",
                (module_id, 'essay', prefixed, None, a_text, 1)
            )
            imported += 1
        
        conn.commit()
        print(f"Imported: {imported}, Skipped: {skipped}")
finally:
    conn.close()
