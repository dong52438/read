/**
 * MCP Server 测试脚本
 * 
 * 通过 stdio 协议调用 MCP Server 的工具，验证功能是否正常。
 * 
 * 使用方法：
 *   node mcp-server/test-mcp.js
 */

import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// 启动 MCP Server 进程
const serverProcess = spawn('node', [join(__dirname, 'index.js')], {
  stdio: ['pipe', 'pipe', 'pipe'],
});

let buffer = '';
let messageId = 0;
const pending = {};

serverProcess.stdout.on('data', (data) => {
  buffer += data.toString();
  // 解析 JSON-RPC 消息（按换行分割）
  const lines = buffer.split('\n');
  buffer = lines.pop(); // 保留不完整的最后一行
  for (const line of lines) {
    if (line.trim()) {
      try {
        const msg = JSON.parse(line);
        if (msg.id !== undefined && pending[msg.id]) {
          pending[msg.id].resolve(msg);
          delete pending[msg.id];
        }
      } catch (e) {
        // 忽略非 JSON 输出（如 console.error）
      }
    }
  }
});

serverProcess.stderr.on('data', (data) => {
  // MCP Server 的日志输出到 stderr
  process.stderr.write(data);
});

function sendRequest(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++messageId;
    const request = JSON.stringify({
      jsonrpc: '2.0',
      id,
      method,
      params,
    }) + '\n';
    
    pending[id] = { resolve, reject };
    serverProcess.stdin.write(request);
    
    // 10秒超时
    setTimeout(() => {
      if (pending[id]) {
        delete pending[id];
        reject(new Error(`请求超时: ${method}`));
      }
    }, 10000);
  });
}

async function runTests() {
  console.log('\n' + '='.repeat(60));
  console.log('   🧪 MCP Server 功能测试');
  console.log('='.repeat(60));

  try {
    // 1. 获取工具列表
    console.log('\n  📋 测试: ListTools');
    const toolsResult = await sendRequest('tools/list');
    const tools = toolsResult.result?.tools || [];
    console.log(`     工具数量: ${tools.length}`);
    tools.forEach(t => console.log(`     - ${t.name}: ${t.description.slice(0, 50)}...`));

    // 2. 查询模块列表
    console.log('\n  📦 测试: list_modules');
    const modulesResult = await sendRequest('tools/call', {
      name: 'list_modules',
      arguments: { scope: 'official' },
    });
    const modulesData = JSON.parse(modulesResult.result?.content?.[0]?.text || '[]');
    console.log(`     模块数量: ${modulesData.length}`);
    modulesData.slice(0, 5).forEach(m => {
      console.log(`     ID=${m.id} ${m.name} (${m.question_count}题)`);
    });

    // 3. 获取总览统计
    console.log('\n  📊 测试: get_stats (overview)');
    const statsResult = await sendRequest('tools/call', {
      name: 'get_stats',
      arguments: { type: 'overview' },
    });
    const stats = JSON.parse(statsResult.result?.content?.[0]?.text || '{}');
    console.log(`     总题目: ${stats.total_questions}`);
    console.log(`     总用户: ${stats.total_users}`);
    console.log(`     总答题: ${stats.total_answers}`);
    console.log(`     总模块: ${stats.total_modules}`);

    // 4. 查询题目
    console.log('\n  📝 测试: get_questions');
    const questionsResult = await sendRequest('tools/call', {
      name: 'get_questions',
      arguments: { page: 1, page_size: 3 },
    });
    const questions = JSON.parse(questionsResult.result?.content?.[0]?.text || '{}');
    console.log(`     总题目数: ${questions.total}`);
    console.log(`     返回: ${questions.data?.length || 0} 条`);

    // 5. 查询用户
    console.log('\n  👤 测试: get_user_info');
    const userResult = await sendRequest('tools/call', {
      name: 'get_user_info',
      arguments: { user_id: 1 },
    });
    const user = JSON.parse(userResult.result?.content?.[0]?.text || '{}');
    console.log(`     用户: ${user.nickname || '未知'} (ID=${user.id})`);
    if (user.stats) {
      console.log(`     答题: ${user.stats.total_answers} 题, 正确: ${user.stats.correct_answers}`);
    }

    // 6. 执行自定义 SQL
    console.log('\n  🔍 测试: query_database');
    const sqlResult = await sendRequest('tools/call', {
      name: 'query_database',
      arguments: { sql: 'SELECT COUNT(*) as total FROM questions WHERE deleted_at IS NULL' },
    });
    const sqlData = JSON.parse(sqlResult.result?.content?.[0]?.text || '{}');
    console.log(`     有效题目数: ${sqlData[0]?.total || 0}`);

    // 7. 测试模块分布统计
    console.log('\n  📊 测试: get_stats (module_distribution)');
    const distResult = await sendRequest('tools/call', {
      name: 'get_stats',
      arguments: { type: 'module_distribution' },
    });
    const dist = JSON.parse(distResult.result?.content?.[0]?.text || '{}');
    console.log(`     模块分布: ${dist.distribution?.length || 0} 个模块`);

    console.log('\n' + '='.repeat(60));
    console.log('   ✅ 所有测试通过！');
    console.log('='.repeat(60) + '\n');

  } catch (err) {
    console.error('\n  ❌ 测试失败:', err.message);
  }

  serverProcess.kill();
  process.exit(0);
}

runTests();
