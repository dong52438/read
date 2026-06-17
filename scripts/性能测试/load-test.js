/**
 * 性能测试脚本 - 创建100个用户并测试速刷功能
 * 
 * 测试流程（速刷模式）：
 * 1. 批量注册100个用户（手机号 13800000001 ~ 13800000100）
 * 2. 每个用户登录
 * 3. 每个用户获取10道题目（GET /api/questions）
 * 4. 每个用户提交答案（POST /api/answers/batch-submit）
 * 5. 输出完整性能报告
 * 
 * 使用方法：
 *   node 性能测试/load-test.js
 * 
 * 配置项见下方 CONFIG 对象
 */

const http = require('http');

// ============================================================
// 配置项 - 按需修改
// ============================================================
const CONFIG = {
  // 后端地址
  host: 'localhost',
  port: 3000,
  
  // 测试用户数量
  userCount: 100,
  
  // 手机号起始（将依次递增）
  phoneStart: '13800000001',
  
  // 统一密码
  password: 'test123456',
  
  // 速刷配置
  practice: {
    moduleId: 38,     // 使用模块ID 38（playwright，121题最多）
    count: 10,        // 每次刷10道题
  },

  // 并发数（同时注册/登录的批次大小）
  concurrency: 5,

  // 请求超时（毫秒）
  timeout: 30000,
};

// ============================================================
// 工具函数
// ============================================================

/**
 * 发送 HTTP 请求
 */
function request(method, path, body = null, token = null) {
  return new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : null;
    
    const options = {
      hostname: CONFIG.host,
      port: CONFIG.port,
      path,
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
        ...(data ? { 'Content-Length': Buffer.byteLength(data) } : {}),
      },
      timeout: CONFIG.timeout,
    };

    const req = http.request(options, (res) => {
      let responseData = '';
      res.on('data', (chunk) => { responseData += chunk; });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(responseData);
          resolve({ status: res.statusCode, data: parsed });
        } catch (e) {
          resolve({ status: res.statusCode, data: responseData });
        }
      });
    });

    req.on('error', (err) => reject(err));
    req.on('timeout', () => { req.destroy(); reject(new Error('请求超时')); });

    if (data) req.write(data);
    req.end();
  });
}

/**
 * 生成手机号
 */
function generatePhone(index) {
  const start = BigInt(CONFIG.phoneStart);
  return String(start + BigInt(index));
}

/**
 * 休眠
 */
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// ============================================================
// 统计收集器
// ============================================================
const stats = {
  register: { success: 0, failed: 0, times: [], errors: [] },
  login: { success: 0, failed: 0, times: [], errors: [] },
  fetchQuestions: { success: 0, failed: 0, times: [], errors: [] },
  submitAnswers: { success: 0, failed: 0, times: [], errors: [] },
  totalStartTime: 0,
  totalEndTime: 0,
};

function recordTiming(category, label, startTime, success, errorMsg = null) {
  const elapsed = Date.now() - startTime;
  if (success) {
    stats[category].success++;
    stats[category].times.push(elapsed);
  } else {
    stats[category].failed++;
    stats[category].errors.push({ label, error: errorMsg });
  }
}

// ============================================================
// 测试步骤
// ============================================================

/**
 * 步骤1: 注册用户
 */
async function registerUser(phone, password, nickname, index) {
  const start = Date.now();
  try {
    const res = await request('POST', '/api/auth/register', {
      account: phone,
      password,
      nickname,
    });
    
    if (res.status === 200 && res.data.code === 200) {
      recordTiming('register', phone, start, true);
      return { success: true, token: res.data.data.token, userId: res.data.data.id };
    } else {
      // 如果已注册，标记为成功但需要登录
      if (res.status === 409) {
        recordTiming('register', phone, start, true);
        return { success: true, alreadyExists: true };
      }
      recordTiming('register', phone, start, false, `HTTP ${res.status}: ${res.data.message || JSON.stringify(res.data)}`);
      return { success: false, error: res.data.message };
    }
  } catch (err) {
    recordTiming('register', phone, start, false, err.message);
    return { success: false, error: err.message };
  }
}

/**
 * 步骤2: 登录用户
 */
async function loginUser(phone, password, index) {
  const start = Date.now();
  try {
    const res = await request('POST', '/api/auth/login', {
      account: phone,
      password,
    });
    
    if (res.status === 200 && res.data.code === 200) {
      recordTiming('login', phone, start, true);
      return { success: true, token: res.data.data.token, userId: res.data.data.id };
    } else {
      recordTiming('login', phone, start, false, `HTTP ${res.status}: ${res.data.message || JSON.stringify(res.data)}`);
      return { success: false, error: res.data.message };
    }
  } catch (err) {
    recordTiming('login', phone, start, false, err.message);
    return { success: false, error: err.message };
  }
}

/**
 * 步骤3: 获取题目（速刷模式）
 */
async function fetchQuestions(token, phone) {
  const start = Date.now();
  try {
    const path = `/api/questions?module_id=${CONFIG.practice.moduleId}&page=1&page_size=${CONFIG.practice.count}&scope=official`;
    const res = await request('GET', path, null, token);
    
    if (res.status === 200 && res.data.code === 200) {
      const questions = res.data.data || [];
      recordTiming('fetchQuestions', phone, start, true);
      return { success: true, questions };
    } else {
      recordTiming('fetchQuestions', phone, start, false, `HTTP ${res.status}: ${res.data.message || JSON.stringify(res.data)}`);
      return { success: false, error: res.data.message };
    }
  } catch (err) {
    recordTiming('fetchQuestions', phone, start, false, err.message);
    return { success: false, error: err.message };
  }
}

/**
 * 步骤4: 批量提交答案
 * 对每道题随机选择一个答案提交
 */
async function submitAnswers(token, questions, phone) {
  const start = Date.now();
  try {
    if (!questions || questions.length === 0) {
      recordTiming('submitAnswers', phone, start, false, '没有题目可提交');
      return { success: false, error: '没有题目' };
    }

    const records = questions.map(q => {
      let selectedAnswer = 'A'; // 默认答案
      let isCorrect = false;

      // 如果有 options（选择题），随机选一个
      if (q.options) {
        let options = q.options;
        if (typeof options === 'string') {
          try { options = JSON.parse(options); } catch (e) {}
        }
        if (typeof options === 'object' && options !== null) {
          const keys = Object.keys(options);
          if (keys.length > 0) {
            selectedAnswer = options[keys[Math.floor(Math.random() * keys.length)]];
          }
        }
      }

      // 如果题目有正确答案，检查是否选对了
      if (q.answer && String(q.answer) === String(selectedAnswer)) {
        isCorrect = true;
      }

      return {
        question_id: q.id,
        selected_answer: String(selectedAnswer),
        is_correct: isCorrect,
        module_id: q.module_id || CONFIG.practice.moduleId,
      };
    });

    const res = await request('POST', '/api/answers/batch-submit', { records }, token);

    if (res.status === 200 && res.data.code === 200) {
      recordTiming('submitAnswers', phone, start, true);
      return { success: true, count: res.data.count };
    } else {
      recordTiming('submitAnswers', phone, start, false, `HTTP ${res.status}: ${res.data.message || JSON.stringify(res.data)}`);
      return { success: false, error: res.data.message };
    }
  } catch (err) {
    recordTiming('submitAnswers', phone, start, false, err.message);
    return { success: false, error: err.message };
  }
}

/**
 * 完成单个用户的完整流程（速刷模式）
 */
async function runUserFlow(phone, password, nickname, index) {
  const result = {
    phone,
    nickname,
    index,
    register: null,
    login: null,
    fetchQuestions: null,
    submitAnswers: null,
  };

  // 1. 注册
  const regResult = await registerUser(phone, password, nickname, index);
  result.register = regResult.success ? '✅' : '❌';

  if (!regResult.success) {
    return result;
  }

  // 如果用户已存在，需要登录获取 token
  let token = regResult.token;
  if (regResult.alreadyExists) {
    const loginResult = await loginUser(phone, password, index);
    result.login = loginResult.success ? '✅' : '❌';
    
    if (!loginResult.success) {
      return result;
    }
    token = loginResult.token;
  } else {
    result.login = '✅ (注册即登录)';
  }

  // 3. 获取题目（速刷）
  const questionsResult = await fetchQuestions(token, phone);
  result.fetchQuestions = questionsResult.success ? '✅' : '❌';

  if (!questionsResult.success) {
    return result;
  }

  // 4. 提交答案
  const answerResult = await submitAnswers(token, questionsResult.questions, phone);
  result.submitAnswers = answerResult.success ? '✅' : '❌';

  return result;
}

// ============================================================
// 报告生成
// ============================================================

function printReport(results) {
  const totalUsers = CONFIG.userCount;
  const totalTime = ((stats.totalEndTime - stats.totalStartTime) / 1000).toFixed(2);

  console.log('\n');
  console.log('='.repeat(70));
  console.log('            📊 性能测试报告（速刷模式）');
  console.log('='.repeat(70));
  console.log(`  测试时间:       ${new Date().toLocaleString('zh-CN')}`);
  console.log(`  目标用户数:     ${totalUsers}`);
  console.log(`  实际完成:       ${results.filter(r => r.register === '✅').length} 人`);
  console.log(`  完整流程:       ${results.filter(r => r.submitAnswers === '✅').length} 人`);
  console.log(`  总耗时:         ${totalTime} 秒`);
  console.log(`  并发数:         ${CONFIG.concurrency}`);
  console.log(`  速刷配置:       模块ID=${CONFIG.practice.moduleId}, ${CONFIG.practice.count}题/人`);
  console.log(`  后端地址:       http://${CONFIG.host}:${CONFIG.port}`);
  console.log('-'.repeat(70));

  // 注册统计
  const reg = stats.register;
  console.log('\n  📝 注册性能');
  console.log(`     成功: ${reg.success}  |  失败: ${reg.failed}`);
  if (reg.times.length > 0) {
    const avg = (reg.times.reduce((a, b) => a + b, 0) / reg.times.length).toFixed(0);
    const min = Math.min(...reg.times).toFixed(0);
    const max = Math.max(...reg.times).toFixed(0);
    console.log(`     平均耗时: ${avg}ms  |  最短: ${min}ms  |  最长: ${max}ms`);
  }

  // 登录统计
  const log = stats.login;
  console.log('\n  🔑 登录性能');
  console.log(`     成功: ${log.success}  |  失败: ${log.failed}`);
  if (log.times.length > 0) {
    const avg = (log.times.reduce((a, b) => a + b, 0) / log.times.length).toFixed(0);
    const min = Math.min(...log.times).toFixed(0);
    const max = Math.max(...log.times).toFixed(0);
    console.log(`     平均耗时: ${avg}ms  |  最短: ${min}ms  |  最长: ${max}ms`);
  }

  // 获取题目统计
  const fetch = stats.fetchQuestions;
  console.log('\n  📖 获取题目性能');
  console.log(`     成功: ${fetch.success}  |  失败: ${fetch.failed}`);
  if (fetch.times.length > 0) {
    const avg = (fetch.times.reduce((a, b) => a + b, 0) / fetch.times.length).toFixed(0);
    const min = Math.min(...fetch.times).toFixed(0);
    const max = Math.max(...fetch.times).toFixed(0);
    console.log(`     平均耗时: ${avg}ms  |  最短: ${min}ms  |  最长: ${max}ms`);
  }

  // 提交答案统计
  const ans = stats.submitAnswers;
  console.log('\n  ✅ 提交答案性能');
  console.log(`     成功: ${ans.success}  |  失败: ${ans.failed}`);
  if (ans.times.length > 0) {
    const avg = (ans.times.reduce((a, b) => a + b, 0) / ans.times.length).toFixed(0);
    const min = Math.min(...ans.times).toFixed(0);
    const max = Math.max(...ans.times).toFixed(0);
    console.log(`     平均耗时: ${avg}ms  |  最短: ${min}ms  |  最长: ${max}ms`);
  }

  // 错误汇总
  const allErrors = [
    ...stats.register.errors,
    ...stats.login.errors,
    ...stats.fetchQuestions.errors,
    ...stats.submitAnswers.errors,
  ];
  if (allErrors.length > 0) {
    console.log('\n  ❌ 错误汇总（前10条）');
    allErrors.slice(0, 10).forEach((e, i) => {
      console.log(`     ${i + 1}. [${e.label}] ${e.error}`);
    });
    if (allErrors.length > 10) {
      console.log(`     ... 还有 ${allErrors.length - 10} 条错误`);
    }
  }

  // 吞吐量
  const totalRequests = reg.success + log.success + fetch.success + ans.success;
  const throughput = (totalRequests / parseFloat(totalTime)).toFixed(2);
  console.log('\n  🚀 吞吐量');
  console.log(`     总请求数: ${totalRequests}`);
  console.log(`     QPS: ${throughput} 请求/秒`);
  const completeRate = ((results.filter(r => r.submitAnswers === '✅').length / totalUsers) * 100).toFixed(1);
  console.log(`     用户完成率: ${completeRate}%`);

  // 用户详情表
  console.log('\n  👤 用户详情（前20名）');
  console.log('     ' + '='.repeat(60));
  console.log(`     ${'序号'.padEnd(6)} ${'手机号'.padEnd(14)} ${'注册'.padEnd(6)} ${'登录'.padEnd(12)} ${'取题'.padEnd(6)} ${'答题'.padEnd(6)}`);
  console.log('     ' + '-'.repeat(60));
  results.slice(0, 20).forEach(r => {
    console.log(`     ${String(r.index + 1).padEnd(6)} ${r.phone.padEnd(14)} ${(r.register || '⬜').padEnd(6)} ${(r.login || '⬜').padEnd(12)} ${(r.fetchQuestions || '⬜').padEnd(6)} ${(r.submitAnswers || '⬜').padEnd(6)}`);
  });

  if (results.length > 30) {
    console.log(`     ... 中间 ${results.length - 30} 人略去 ...`);
    console.log('     👇 后10名');
    results.slice(-10).forEach(r => {
      console.log(`     ${String(r.index + 1).padEnd(6)} ${r.phone.padEnd(14)} ${(r.register || '⬜').padEnd(6)} ${(r.login || '⬜').padEnd(12)} ${(r.fetchQuestions || '⬜').padEnd(6)} ${(r.submitAnswers || '⬜').padEnd(6)}`);
    });
  }

  console.log('\n' + '='.repeat(70));
  console.log('            测试完成');
  console.log('='.repeat(70));
  console.log('\n  提示: 注册的用户已存入数据库，可在后台管理查看。');
  console.log('  提示: 如需清理测试用户，执行: node 性能测试/cleanup-test-users.js\n');
}

// ============================================================
// 主流程
// ============================================================

async function main() {
  console.log('='.repeat(70));
  console.log('            🚀 性能测试 - 创建100用户速刷');
  console.log('='.repeat(70));
  console.log(`  开始时间: ${new Date().toLocaleString('zh-CN')}`);
  console.log(`  目标用户: ${CONFIG.userCount} 人`);
  console.log(`  并发数:   ${CONFIG.concurrency}`);
  console.log(`  速刷配置: 模块ID=${CONFIG.practice.moduleId}, ${CONFIG.practice.count}题/人`);
  console.log('-'.repeat(70));

  stats.totalStartTime = Date.now();

  const results = [];
  const batchSize = CONFIG.concurrency;

  for (let i = 0; i < CONFIG.userCount; i += batchSize) {
    const batchEnd = Math.min(i + batchSize, CONFIG.userCount);
    const batchPromises = [];

    for (let j = i; j < batchEnd; j++) {
      const phone = generatePhone(j);
      const nickname = `测试用户_${j + 1}`;
      batchPromises.push(runUserFlow(phone, CONFIG.password, nickname, j));
    }

    const batchResults = await Promise.all(batchPromises);
    results.push(...batchResults);

    // 进度显示
    const done = Math.min(i + batchSize, CONFIG.userCount);
    const successCount = results.filter(r => r.register === '✅').length;
    const completeCount = results.filter(r => r.submitAnswers === '✅').length;
    const progress = ((done / CONFIG.userCount) * 100).toFixed(1);
    const elapsed = ((Date.now() - stats.totalStartTime) / 1000).toFixed(1);
    process.stdout.write(`\r  进度: ${done}/${CONFIG.userCount} (${progress}%)  |  注册成功: ${successCount}  |  答题完成: ${completeCount}  |  耗时: ${elapsed}s`);

    // 批次间短暂间隔
    if (batchEnd < CONFIG.userCount) {
      await sleep(500);
    }
  }

  stats.totalEndTime = Date.now();
  console.log('\n' + '-'.repeat(70));
  console.log('  所有用户处理完成，生成报告...\n');

  printReport(results);
}

main().catch(err => {
  console.error('测试执行失败:', err);
  process.exit(1);
});
