/**
 * 将 term/网络协议基础心法 中的题目按模块类型分发到 term/ 下对应的文件中
 *
 * 文件中的JSON结构包含12个模块：
 *   模块1：网络协议与接口基础 → term/网络协议基础心法（保留）
 *   模块2：接口测试核心 → term/接口测试真解
 *   模块3：抓包工具（Fiddler & Charles） → term/抓包工具通天灵宝
 *   模块4：测试理论与流程 → term/测试理论总纲
 *   模块5：MySQL数据库 → term/MySQL 数据库金丹修炼心法
 *   模块6：Linux操作系统 → term/Linux 御剑心法
 *   模块7：Python编程 → term/Python 编程诀
 *   模块8：UI自动化 → term/UI 自动化真经
 *   模块9：接口自动化 → term/接口自动化诀
 *   模块10：App测试与ADB → term/App 测试秘典
 *   模块11：AI测试 → term/AI 测试心法
 *   模块12：个人与场景面试问题 → term/面试问道篇
 */

const fs = require('fs');
const path = require('path');

// 模块键名 → 目标文件名映射
const moduleToFile = {
  '模块1：网络协议与接口基础': '网络协议基础心法',
  '模块2：接口测试核心': '接口测试真解',
  '模块3：抓包工具（Fiddler & Charles）': '抓包工具通天灵宝',
  '模块4：测试理论与流程': '测试理论总纲',
  '模块5：MySQL数据库': 'MySQL 数据库金丹修炼心法',
  '模块6：Linux操作系统': 'Linux 御剑心法',
  '模块7：Python编程': 'Python 编程诀',
  '模块8：UI自动化': 'UI 自动化真经',
  '模块9：接口自动化': '接口自动化诀',
  '模块10：App测试与ADB': 'App 测试秘典',
  '模块11：AI测试': 'AI 测试心法',
  '模块12：个人与场景面试问题': '面试问道篇'
};

const sourceFile = path.join(__dirname, 'term', '网络协议基础心法');
const termDir = path.join(__dirname, 'term');

try {
  // 读取源文件
  const raw = fs.readFileSync(sourceFile, 'utf8');
  const data = JSON.parse(raw);

  console.log('成功解析源文件，包含以下模块：\n');

  for (const [moduleKey, questions] of Object.entries(data)) {
    const targetFile = moduleToFile[moduleKey];
    if (!targetFile) {
      console.warn(`⚠ 未找到模块 "${moduleKey}" 对应的目标文件，跳过`);
      continue;
    }

    const targetPath = path.join(termDir, targetFile);
    const questionCount = questions.length;

    // 构建输出内容：每个模块的题目保持原JSON格式
    const outputObj = {};
    // 使用简化的键名（去掉"模块N："前缀）
    const simpleKey = moduleKey.replace(/^模块\d+：/, '');
    outputObj[simpleKey] = questions;

    const outputJson = JSON.stringify(outputObj, null, 2);

    // 写入目标文件
    fs.writeFileSync(targetPath, outputJson, 'utf8');

    console.log(`✅ [${moduleKey}] → term/${targetFile}  (${questionCount} 题)`);
  }

  console.log('\n🎉 所有题目已按模块分发完成！');

} catch (err) {
  console.error('❌ 出错：', err.message);
  process.exit(1);
}
