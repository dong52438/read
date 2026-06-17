require('dotenv').config({ path: __dirname + '/.env' });
const db = require('./database');

const modules = [
  { name: 'API接口测试', description: 'API接口测试相关题目' },
  { name: '公司相关', description: '公司业务相关题目' },
  { name: '理论基础', description: '软件测试理论基础知识题库' },
  { name: 'Linux', description: 'Linux操作系统相关题目' },
  { name: 'MySQL', description: 'MySQL数据库相关题目' },
  { name: '个人补充', description: '个人补充学习题目' },
  { name: 'Python自动化', description: 'Python自动化测试相关题目' },
  { name: 'Python基础', description: 'Python编程基础知识题库' },
  { name: '接口自动化', description: '接口自动化测试相关题目' },
  { name: 'UI自动化', description: 'UI(Web)自动化测试相关题目' }
];

async function createModules() {
  try {
    let created = 0;
    for (const mod of modules) {
      const [existing] = await db.query('SELECT id FROM modules WHERE name = ?', [mod.name]);
      if (existing.length > 0) {
        console.log(`跳过已存在模块: ${mod.name} (ID: ${existing[0].id})`);
        continue;
      }
      const [result] = await db.query(
        'INSERT INTO modules (name, description, user_id) VALUES (?, ?, NULL)',
        [mod.name, mod.description]
      );
      console.log(`创建模块: ${mod.name} (ID: ${result.insertId})`);
      created++;
    }
    console.log(`\n完成！新建 ${created} 个模块，可在网页管理后台上传题目。`);
    process.exit(0);
  } catch (err) {
    console.error('创建失败:', err.message);
    process.exit(1);
  }
}

createModules();
