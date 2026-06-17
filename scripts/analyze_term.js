const fs = require('fs');
const path = require('path');

const dir = 'c:/Users/PC/Desktop/nerding/term';
const files = fs.readdirSync(dir);
const results = [];

for (const f of files) {
  const fp = path.join(dir, f);
  const stat = fs.statSync(fp);
  if (!stat.isFile()) continue;
  
  try {
    const d = fs.readFileSync(fp, 'utf-8');
    const j = JSON.parse(d);
    const keys = Object.keys(j[0] || {});
    const info = {
      file: f,
      count: j.length,
      keys: keys,
      sampleAnswer: j[0] && j[0].answer ? j[0].answer.substring(0, 150) : (j[0] && j[0]['答案'] ? j[0]['答案'].substring(0, 150) : 'N/A')
    };
    results.push(info);
    console.log('=== ' + f + ' ===');
    console.log('  题目数: ' + j.length);
    console.log('  键名: ' + JSON.stringify(keys));
    console.log('  答案示例: ' + (info.sampleAnswer));
    console.log('');
  } catch (e) {
    console.log('=== ' + f + ' === ERROR: ' + e.message);
  }
}

// Summary
console.log('========================================');
console.log('总计: ' + results.length + ' 个文件');
let total = 0;
for (const r of results) {
  total += r.count;
  console.log('  ' + r.file + ': ' + r.count + ' 题');
}
console.log('总计题目: ' + total + ' 道');
