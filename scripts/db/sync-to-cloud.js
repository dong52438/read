/**
 * 本地数据库 -> 云端同步脚本
 * 通过 API 将本地 MySQL 中的模块和题目同步到云服务器
 */

const mysql = require('mysql2/promise');
const http = require('http');

// ========== 配置 ==========
const LOCAL_DB = {
  host: 'localhost',
  port: 3307,
  user: 'root',
  password: '123456',
  database: '刷题系统',
  charset: 'utf8mb4'
};

const REMOTE_API = 'http://121.40.220.32:3000';
const ADMIN_ACCOUNT = '13800000000';
const ADMIN_PASSWORD = 'admin123';

// ========== HTTP 请求工具 ==========
function httpRequest(url, options = {}) {
  return new Promise((resolve, reject) => {
    const urlObj = new URL(url);
    const reqOptions = {
      hostname: urlObj.hostname,
      port: urlObj.port || 80,
      path: urlObj.pathname + urlObj.search,
      method: options.method || 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...options.headers
      }
    };

    const req = http.request(reqOptions, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(data) });
        } catch (e) {
          resolve({ status: res.statusCode, data: data });
        }
      });
    });

    req.on('error', reject);
    req.setTimeout(30000, () => { req.destroy(); reject(new Error('请求超时')); });

    if (options.body) {
      const bodyStr = typeof options.body === 'string' ? options.body : JSON.stringify(options.body);
      req.write(bodyStr);
    }
    req.end();
  });
}

// ========== 主逻辑 ==========
async function main() {
  let localDb;
  try {
    // 1. 连接本地数据库
    console.log('📦 连接本地数据库...');
    localDb = await mysql.createConnection(LOCAL_DB);
    console.log('✅ 本地数据库连接成功');

    // 2. 登录远程 API 获取 token
    console.log('\n🔐 登录远程管理员账号...');
    const loginRes = await httpRequest(`${REMOTE_API}/api/auth/login`, {
      method: 'POST',
      body: { account: ADMIN_ACCOUNT, password: ADMIN_PASSWORD }
    });
    if (loginRes.status !== 200 || !loginRes.data.data?.token) {
      throw new Error(`登录失败: ${JSON.stringify(loginRes.data)}`);
    }
    const token = loginRes.data.data.token;
    console.log('✅ 登录成功，获取到 token');

    // 3. 获取远程现有模块
    console.log('\n📋 获取远程模块列表...');
    const remoteModulesRes = await httpRequest(`${REMOTE_API}/api/modules?scope=all`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const remoteModules = remoteModulesRes.data.data || [];
    const remoteModuleMap = {};
    remoteModules.forEach(m => { remoteModuleMap[m.name] = m; });
    console.log(`  远程已有 ${remoteModules.length} 个模块`);

    // 4. 获取本地模块
    const [localModules] = await localDb.query('SELECT * FROM modules ORDER BY id');
    console.log(`  本地有 ${localModules.length} 个模块`);

    // 5. 创建缺失的模块并建立 ID 映射
    const moduleIdMap = {}; // 本地 module_id -> 远程 module_id
    let newModuleCount = 0;

    for (const localMod of localModules) {
      if (remoteModuleMap[localMod.name]) {
        // 远程已存在同名模块，建立映射
        moduleIdMap[localMod.id] = remoteModuleMap[localMod.name].id;
        console.log(`  ⏭️  模块 "${localMod.name}" 已存在 (远程ID: ${moduleIdMap[localMod.id]})`);
      } else {
        // 创建新模块
        const createRes = await httpRequest(`${REMOTE_API}/api/modules`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          body: { name: localMod.name, description: localMod.description }
        });
        if (createRes.status === 200 && createRes.data.id) {
          moduleIdMap[localMod.id] = createRes.data.id;
          newModuleCount++;
          console.log(`  ✅ 创建模块 "${localMod.name}" (本地ID:${localMod.id} -> 远程ID:${createRes.data.id})`);
        } else {
          console.error(`  ❌ 创建模块 "${localMod.name}" 失败:`, JSON.stringify(createRes.data));
          // 尝试重新获取
          const retryRes = await httpRequest(`${REMOTE_API}/api/modules?scope=all`, {
            headers: { Authorization: `Bearer ${token}` }
          });
          const retryModules = retryRes.data.data || [];
          const found = retryModules.find(m => m.name === localMod.name);
          if (found) {
            moduleIdMap[localMod.id] = found.id;
            console.log(`  🔄 重新找到模块 "${localMod.name}" (远程ID: ${found.id})`);
          }
        }
      }
    }
    console.log(`\n📊 模块同步完成: 新建 ${newModuleCount} 个，映射 ${Object.keys(moduleIdMap).length} 个`);

    // 6. 获取远程现有题目（用于去重）
    console.log('\n📚 获取远程现有题目...');
    const remoteQuestionsRes = await httpRequest(`${REMOTE_API}/api/questions?scope=all&page_size=9999`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const remoteQuestions = remoteQuestionsRes.data.data || [];
    const remoteQuestionSet = new Set();
    remoteQuestions.forEach(q => {
      // 用 module_id + content 前50字符作为去重key
      remoteQuestionSet.add(`${q.module_id}::${(q.content || '').substring(0, 50)}`);
    });
    console.log(`  远程已有 ${remoteQuestions.length} 道题目`);

    // 7. 获取本地题目
    const [localQuestions] = await localDb.query(
      'SELECT * FROM questions WHERE deleted_at IS NULL ORDER BY module_id, sort_order, id'
    );
    console.log(`  本地有 ${localQuestions.length} 道题目`);

    // 8. 同步题目
    let successCount = 0;
    let skipCount = 0;
    let failCount = 0;
    const BATCH_SIZE = 5; // 每批并发数
    const BATCH_DELAY = 200; // 批次间延迟(ms)

    console.log(`\n🚀 开始同步题目 (每批 ${BATCH_SIZE} 道)...\n`);

    for (let i = 0; i < localQuestions.length; i += BATCH_SIZE) {
      const batch = localQuestions.slice(i, i + BATCH_SIZE);
      const promises = batch.map(async (q) => {
        const remoteModuleId = moduleIdMap[q.module_id];
        if (!remoteModuleId) {
          skipCount++;
          return { status: 'skip', reason: 'no module mapping' };
        }

        // 去重检查
        const dedupKey = `${remoteModuleId}::${(q.content || '').substring(0, 50)}`;
        if (remoteQuestionSet.has(dedupKey)) {
          skipCount++;
          return { status: 'skip', reason: 'duplicate' };
        }

        try {
          const body = {
            module_id: remoteModuleId,
            type: q.type,
            content: q.content,
            answer: q.answer
          };
          if (q.options) {
            body.options = typeof q.options === 'string' ? q.options : JSON.stringify(q.options);
          }

          const res = await httpRequest(`${REMOTE_API}/api/questions`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}` },
            body
          });

          if (res.status === 200 && res.data.id) {
            successCount++;
            remoteQuestionSet.add(dedupKey); // 添加到已同步集合
            return { status: 'ok', id: res.data.id };
          } else {
            failCount++;
            return { status: 'fail', error: JSON.stringify(res.data) };
          }
        } catch (err) {
          failCount++;
          return { status: 'error', error: err.message };
        }
      });

      const results = await Promise.all(promises);

      // 打印进度
      const processed = Math.min(i + BATCH_SIZE, localQuestions.length);
      const pct = ((processed / localQuestions.length) * 100).toFixed(1);
      const errors = results.filter(r => r.status === 'fail' || r.status === 'error');
      if (errors.length > 0) {
        console.log(`  ⚠️  批次 ${Math.floor(i/BATCH_SIZE)+1}: ${errors.length} 个失败`);
        errors.forEach(e => console.log(`     ${e.error}`));
      }
      if (processed % 100 === 0 || processed === localQuestions.length) {
        console.log(`  📈 进度: ${processed}/${localQuestions.length} (${pct}%) | ✅${successCount} ⏭️${skipCount} ❌${failCount}`);
      }

      // 批次间延迟
      if (i + BATCH_SIZE < localQuestions.length) {
        await new Promise(r => setTimeout(r, BATCH_DELAY));
      }
    }

    // 9. 最终验证
    console.log('\n🔍 验证远程数据...');
    const verifyRes = await httpRequest(`${REMOTE_API}/api/modules?scope=all`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const finalModules = verifyRes.data.data || [];
    let totalRemoteQuestions = 0;
    finalModules.forEach(m => {
      totalRemoteQuestions += m.question_count || 0;
      console.log(`  📁 ${m.name}: ${m.question_count || 0} 道题`);
    });

    console.log('\n' + '='.repeat(50));
    console.log('📊 同步完成统计:');
    console.log(`  ✅ 成功上传: ${successCount} 道`);
    console.log(`  ⏭️  跳过(已存在): ${skipCount} 道`);
    console.log(`  ❌ 失败: ${failCount} 道`);
    console.log(`  📦 远程总题目: ${totalRemoteQuestions} 道`);
    console.log(`  📁 远程总模块: ${finalModules.length} 个`);
    console.log('='.repeat(50));

  } catch (err) {
    console.error('\n❌ 同步出错:', err.message);
    console.error(err.stack);
  } finally {
    if (localDb) await localDb.end();
  }
}

main();
