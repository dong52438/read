/**
 * 根据 model/model 中的模块名，在 term/ 目录下创建对应的空文件
 */
const fs = require('fs');
const path = require('path');

// 读取 model/model 文件，用 GBK 解码
const buf = fs.readFileSync(path.join(__dirname, 'model', 'model'));
const content = buf.toString('utf-8');
const moduleNames = content.split('\n').map(s => s.trim()).filter(Boolean);

const termDir = path.join(__dirname, 'term');

let created = 0;
let exists = 0;

for (const name of moduleNames) {
  const filePath = path.join(termDir, name);
  try {
    if (!fs.existsSync(filePath)) {
      // 用 appendFileSync 创建空文件，避免编码问题
      fs.appendFileSync(filePath, '', 'utf-8');
      console.log('[创建] ' + name);
      created++;
    } else {
      console.log('[已存在] ' + name);
      exists++;
    }
  } catch (err) {
    console.error('[失败] ' + name + ': ' + err.message);
  }
}

console.log('\n✅ 完成！新增 ' + created + ' 个文件，已存在 ' + exists + ' 个');
