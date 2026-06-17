/**
 * 清理测试用户脚本
 * 
 * 删除性能测试中创建的100个测试用户及其相关数据。
 * 
 * 使用方法：
 *   node 性能测试/cleanup-test-users.js
 */

const http = require('http');

const CONFIG = {
  host: 'localhost',
  port: 3000,
  phoneStart: '13800000001',
  userCount: 100,
};

function generatePhone(index) {
  const start = BigInt(CONFIG.phoneStart);
  return String(start + BigInt(index));
}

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
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(data ? { 'Content-Length': Buffer.byteLength(data) } : {}),
      },
      timeout: 10000,
    };

    const req = http.request(options, (res) => {
      let responseData = '';
      res.on('data', (chunk) => { responseData += chunk; });
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(responseData) });
        } catch (e) {
          resolve({ status: res.statusCode, data: responseData });
        }
      });
    });
    req.on('error', (err) => reject(err));
    if (data) req.write(data);
    req.end();
  });
}

async function main() {
  console.log('='.repeat(60));
  console.log('   🧹 清理测试用户');
  console.log('='.repeat(60));
  console.log('');

  // 1. 用管理员账号登录
  console.log('  请使用管理员账号登录...');
  console.log('  提示: 如果不知道管理员密码，可以手动在数据库执行:');
  console.log('  DELETE FROM users WHERE phone LIKE \'13800000%\'');
  console.log('');

  // 先尝试用默认管理员登录
  const loginRes = await request('POST', '/api/auth/login', {
    account: 'admin',
    password: 'admin123',
  });

  let token = null;
  if (loginRes.status === 200 && loginRes.data.code === 200) {
    token = loginRes.data.data.token;
    console.log('  ✅ 管理员登录成功');
  } else {
    console.log('  ⚠️  默认管理员登录失败，请手动清理数据库');
    console.log('');
    console.log('  手动清理 SQL:');
    console.log('  -- 删除测试用户');
    console.log(`  DELETE FROM users WHERE phone >= '${CONFIG.phoneStart}' AND phone < '${generatePhone(CONFIG.userCount)}';`);
    console.log('  -- 删除测试用户的答题记录');
    console.log(`  DELETE ar FROM answer_records ar`);
    console.log(`  JOIN users u ON ar.user_id = u.id`);
    console.log(`  WHERE u.phone >= '${CONFIG.phoneStart}' AND u.phone < '${generatePhone(CONFIG.userCount)}';`);
    console.log('  -- 删除测试用户的考试会话');
    console.log(`  DELETE es FROM exam_sessions es`);
    console.log(`  JOIN users u ON es.user_id = u.id`);
    console.log(`  WHERE u.phone >= '${CONFIG.phoneStart}' AND u.phone < '${generatePhone(CONFIG.userCount)}';`);
    return;
  }

  // 2. 获取用户列表（管理员API）
  console.log('  正在查询测试用户...');
  const usersRes = await request('GET', '/api/admin/users?page=1&page_size=200', null, token);

  if (usersRes.status !== 200 || !usersRes.data.data) {
    console.log('  ❌ 获取用户列表失败');
    return;
  }

  const allUsers = usersRes.data.data.records || usersRes.data.data || [];
  const testUsers = allUsers.filter(u => {
    const phone = u.phone || '';
    return phone.startsWith('13800000');
  });

  console.log(`  找到 ${testUsers.length} 个测试用户`);
  console.log('');

  if (testUsers.length === 0) {
    console.log('  没有需要清理的测试用户 ✅');
    return;
  }

  // 3. 逐个删除
  let deleted = 0;
  for (const user of testUsers) {
    try {
      const delRes = await request('DELETE', `/api/admin/users/${user.id}`, null, token);
      if (delRes.status === 200 && delRes.data.code === 200) {
        deleted++;
        process.stdout.write(`\r  已删除: ${deleted}/${testUsers.length}`);
      }
    } catch (e) {
      // ignore
    }
  }

  console.log('');
  console.log('');
  console.log(`  ✅ 成功删除 ${deleted} 个测试用户`);
  console.log('');
  console.log('  💡 如果还有残留数据（答题记录等），请在数据库执行:');
  console.log(`  DELETE ar FROM answer_records ar`);
  console.log(`  LEFT JOIN users u ON ar.user_id = u.id`);
  console.log(`  WHERE u.id IS NULL;`);
  console.log(`  DELETE es FROM exam_sessions es`);
  console.log(`  LEFT JOIN users u ON es.user_id = u.id`);
  console.log(`  WHERE u.id IS NULL;`);
}

main().catch(console.error);
