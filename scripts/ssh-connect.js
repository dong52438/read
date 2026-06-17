/**
 * SSH 连接到云服务器 (121.40.220.32)
 * 
 * 使用方法:
 *   node ssh-connect.js          - 交互式连接
 *   node ssh-connect.js exec     - 执行命令后退出
 * 
 * 前提: npm install ssh2
 */

const SERVER = '121.40.220.32';
const USER = 'root';
const PASSWORD = 'Dd211314.';

const mode = process.argv[2] || 'shell';

if (mode === 'exec') {
  // 执行远程命令模式
  const { Client } = require('ssh2');
  const conn = new Client();

  const commands = process.argv.slice(3).join(' ') || 'echo "已连接到服务器"; hostname; docker --version 2>/dev/null; docker compose ps 2>/dev/null';

  conn.on('ready', () => {
    console.log(`✅ 已连接到 ${SERVER}\n`);
    conn.exec(commands, (err, stream) => {
      if (err) {
        console.error('❌ 命令执行失败:', err.message);
        conn.end();
        process.exit(1);
      }
      stream.on('close', (code) => {
        conn.end();
        process.exit(code);
      }).on('data', (data) => {
        process.stdout.write(data.toString());
      }).stderr.on('data', (data) => {
        process.stderr.write(data.toString());
      });
    });
  }).on('error', (err) => {
    console.error(`❌ 连接失败: ${err.message}`);
    process.exit(1);
  }).connect({
    host: SERVER,
    port: 22,
    username: USER,
    password: PASSWORD,
    readyTimeout: 10000,
  });
} else {
  // 交互式 Shell 模式
  console.log('========================================');
  console.log('  连接云服务器');
  console.log('========================================');
  console.log(`  服务器: ${SERVER}`);
  console.log(`  用户名: ${USER}`);
  console.log('========================================\n');
  console.log('请使用以下命令手动连接:\n');
  console.log(`  ssh ${USER}@${SERVER}\n`);
  console.log('密码: Dd211314.\n');
  console.log('或者使用本脚本执行远程命令:\n');
  console.log('  node ssh-connect.js exec "docker compose ps"');
  console.log('  node ssh-connect.js exec "docker compose logs backend --tail=50"');
  console.log('  node ssh-connect.js exec "free -h && df -h"');
  console.log('========================================\n');
}
