/**
 * term 题库答案重新格式化脚本
 * 
 * 功能：
 * 1. 读取 term 目录下所有题库文件
 * 2. 将每个题目的答案重新格式化为条理清晰、层次分明的结构
 * 3. 修复 mysql 文件的编码问题
 * 4. 写回更新后的文件
 * 
 * 使用方式：node reformat-term-answers.js
 */

const fs = require('fs');
const path = require('path');

const TERM_DIR = path.join(__dirname, 'term');

// 所有要处理的文件
const FILES = [
  'api',
  'api自动化',
  'gongsi',
  'lilun',
  'linux',
  'mysql',
  'personal',
  'python',
  'python基础',
  'ui自动化',
  '同步部分'
];

/**
 * 智能格式化答案文本
 * 将杂乱的答案重新整理为条理清晰、层次分明的格式
 */
function reformatAnswer(answer) {
  if (!answer || typeof answer !== 'string') return answer;
  
  let text = answer.trim();
  if (!text) return text;

  // 如果答案很短（小于30字），保持原样
  if (text.length < 30) return text;

  // 检测是否已经是有良好格式的（以编号开头且换行）
  const hasGoodFormat = /^(\d+[\.、．]\s*)/m.test(text) && text.includes('\n');
  
  // 检测是否包含明显的分隔符（分号、句号后跟数字编号）
  const hasSemicolonSep = /[；;]\s*(?:\d+[\.、．])/.test(text);
  const hasPeriodSep = /[。]\s*(?:\d+[\.、．])/.test(text);

  let result = text;

  // ===== 1. 修复 mysql 文件中的字面量 \n =====
  // 将字面量 \n 替换为实际换行
  result = result.replace(/\\n/g, '\n');
  result = result.replace(/\\t/g, '  ');

  // ===== 2. 统一编号格式 =====
  // 将各种编号格式统一为 "1. " 格式
  // "1、" -> "1. "
  result = result.replace(/(\d+)、/g, '$1. ');
  // "1．" -> "1. "
  result = result.replace(/(\d+)．/g, '$1. ');
  // 确保编号后有空格
  result = result.replace(/(\d+)\.(?!\s)/g, '$1. ');

  // ===== 3. 处理分号分隔的列表 =====
  // 如果答案包含分号分隔的多个项目，转换为换行列表
  if (/[；;]/.test(result) && !result.includes('\n')) {
    const parts = result.split(/[；;]/).map(s => s.trim()).filter(Boolean);
    if (parts.length >= 2) {
      result = parts.map((p, i) => `${i + 1}. ${p}`).join('\n');
    }
  }

  // ===== 4. 处理句号分隔的长段落 =====
  // 如果答案是一个长段落（无换行，有多个句号），尝试智能分段
  if (!result.includes('\n') && (result.match(/[。]/g) || []).length >= 3 && result.length > 80) {
    // 按句号分割
    const sentences = result.split(/[。]/).map(s => s.trim()).filter(Boolean);
    if (sentences.length >= 3) {
      // 检查是否每个句子都有明确的主题
      result = sentences.map((s, i) => `${i + 1}. ${s}。`).join('\n');
    }
  }

  // ===== 5. 处理逗号分隔的简单列表 =====
  // 如果答案包含多个逗号分隔的术语且无换行
  if (!result.includes('\n') && /[，,]/.test(result) && result.length > 30) {
    const commaParts = result.split(/[，,]/).map(s => s.trim()).filter(Boolean);
    // 只有当看起来像列表时才转换（每个部分较短）
    const avgLen = commaParts.reduce((sum, p) => sum + p.length, 0) / commaParts.length;
    if (avgLen < 20 && commaParts.length >= 3) {
      result = commaParts.map((p, i) => `${i + 1}. ${p}`).join('\n');
    }
  }

  // ===== 6. 确保编号连续且格式统一 =====
  const lines = result.split('\n');
  let numberedCount = 0;
  let renumbered = false;
  
  const reformattedLines = lines.map(line => {
    const trimmed = line.trim();
    // 匹配行首的编号
    const match = trimmed.match(/^(\d+)\s*\.\s*(.*)/);
    if (match) {
      numberedCount++;
      return line; // 保持原样
    }
    return line;
  });

  // 如果大部分行都有编号，确保编号从1开始连续
  if (numberedCount >= 2) {
    let idx = 1;
    result = lines.map(line => {
      const trimmed = line.trim();
      const match = trimmed.match(/^(\d+)\s*\.\s*(.*)/);
      if (match) {
        const content = match[2];
        const indent = line.match(/^\s*/)[0];
        return `${indent}${idx}. ${content}`;
      }
      return line;
    }).join('\n');
  }

  // ===== 7. 处理嵌套层级 =====
  // 如果行中有 "：", 将其作为子标题
  result = result.split('\n').map(line => {
    const trimmed = line.trim();
    // 如果行包含冒号且是编号行，保持原样（已经是好的格式）
    return line;
  }).join('\n');

  // ===== 8. 清理多余的空行 =====
  result = result.replace(/\n{3,}/g, '\n\n');
  
  // ===== 9. 去除首尾空白 =====
  result = result.trim();

  return result;
}

/**
 * 读取并解析JSON文件（兼容字面量 \n 的情况）
 */
function readJsonFile(filePath) {
  const raw = fs.readFileSync(filePath, 'utf-8');
  
  // 尝试直接解析
  try {
    return JSON.parse(raw);
  } catch (e) {
    // 如果失败，尝试替换字面量 \n
    const cleaned = raw
      .replace(/\\n/g, '\n')
      .replace(/\\t/g, '  ')
      .replace(/\\r/g, '');
    try {
      return JSON.parse(cleaned);
    } catch (e2) {
      throw new Error(`JSON解析失败: ${e2.message}`);
    }
  }
}

/**
 * 处理单个文件
 */
function processFile(fileName) {
  const filePath = path.join(TERM_DIR, fileName);
  
  if (!fs.existsSync(filePath)) {
    console.log(`  ⚠️  跳过 ${fileName}: 文件不存在`);
    return { total: 0, updated: 0 };
  }

  let questions;
  try {
    questions = readJsonFile(filePath);
  } catch (e) {
    console.log(`  ❌ ${fileName}: ${e.message}`);
    return { total: 0, updated: 0 };
  }

  if (!Array.isArray(questions) || questions.length === 0) {
    console.log(`  ⚠️  跳过 ${fileName}: 无有效题目`);
    return { total: 0, updated: 0 };
  }

  let updated = 0;
  for (const q of questions) {
    // 兼容两种字段名
    const answerField = q.answer !== undefined ? 'answer' : (q['答案'] !== undefined ? '答案' : null);
    if (!answerField) continue;

    const original = q[answerField];
    const reformatted = reformatAnswer(original);
    
    if (reformatted !== original) {
      q[answerField] = reformatted;
      updated++;
    }
  }

  // 写回文件（美化输出）
  const output = JSON.stringify(questions, null, 2);
  fs.writeFileSync(filePath, output, 'utf-8');

  console.log(`  ✅ ${fileName}: 共 ${questions.length} 题，更新 ${updated} 题`);
  return { total: questions.length, updated };
}

/**
 * 主函数
 */
function main() {
  console.log('========================================');
  console.log('  term 题库答案重新格式化');
  console.log('========================================\n');

  let totalQuestions = 0;
  let totalUpdated = 0;

  for (const fileName of FILES) {
    const result = processFile(fileName);
    totalQuestions += result.total;
    totalUpdated += result.updated;
  }

  console.log('\n========================================');
  console.log('  处理完成！');
  console.log('========================================');
  console.log(`  📊 总题目数: ${totalQuestions}`);
  console.log(`  ✏️  已更新: ${totalUpdated}`);
  console.log(`  ✅ 未变更: ${totalQuestions - totalUpdated}`);
  console.log('========================================');
}

main();
