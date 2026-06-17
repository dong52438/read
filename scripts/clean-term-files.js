/**
 * 清理 term/ 目录下乱码文件名的文件，只保留正确中文名的
 */
const fs = require('fs');
const path = require('path');

const termDir = path.join(__dirname, 'term');
const files = fs.readdirSync(termDir);

// 正确的模块名列表
const validNames = [
  '网络协议基础心法',
  '接口测试真解',
  '抓包工具通天灵宝',
  '测试理论总纲',
  'MySQL 数据库金丹修炼心法',
  'Linux 御剑心法',
  'Python 编程诀',
  'UI 自动化真经',
  '接口自动化诀',
  'App 测试秘典',
  'AI 测试心法',
  '面试问道篇',
  '门派心法（公司相关）',
  'Playwright 灵符诀',
  'MySQL 中阶功法',
  '数据库题目筑基题库'
];

console.log('term/ 目录下所有文件:');
for (const f of files) {
  const isDir = fs.statSync(path.join(termDir, f)).isDirectory();
  const isValid = validNames.includes(f);
  console.log(`  ${isDir ? '[DIR]' : '[FILE]'} ${isValid ? '✓' : '✗'} ${f}`);
  
  if (!isValid && !isDir) {
    fs.unlinkSync(path.join(termDir, f));
    console.log(`    -> 已删除`);
  }
}

console.log('\n✅ 清理完成');
