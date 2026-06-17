/**
 * 上传 fix_autoplay.py 到服务器并执行
 */
const { Client } = require('ssh2');
const fs = require('fs');
const path = require('path');

const SERVER = '121.40.220.32';
const USER = 'root';
const PASSWORD = 'Dd211314.';

const scriptContent = fs.readFileSync(path.join(__dirname, 'fix_autoplay.py'), 'utf8');

const conn = new Client();

conn.on('ready', () => {
  console.log('✅ 已连接到服务器');
  
  // 先写入文件
  conn.exec(`cat > /tmp/fix_autoplay.py << 'PYEOF'
${scriptContent}
PYEOF
echo "文件写入完成"`, (err, stream) => {
    if (err) {
      console.error('❌ 写入文件失败:', err.message);
      conn.end();
      process.exit(1);
    }
    
    let output = '';
    stream.on('data', (data) => { output += data.toString(); });
    stream.stderr.on('data', (data) => { process.stderr.write(data.toString()); });
    stream.on('close', (code) => {
      console.log(output);
      
      if (code === 0) {
        // 执行 Python 脚本
        conn.exec('python3 /tmp/fix_autoplay.py', (err2, stream2) => {
          if (err2) {
            console.error('❌ 执行脚本失败:', err2.message);
            conn.end();
            process.exit(1);
          }
          
          stream2.on('data', (data) => { process.stdout.write(data.toString()); });
          stream2.stderr.on('data', (data) => { process.stderr.write(data.toString()); });
          stream2.on('close', (code2) => {
            // 验证修改结果
            conn.exec("grep -n '自动播放\\|attemptAutoPlay\\|firstInteractionHandler' /root/shuati/frontend/src/components/MusicPlayer.vue", (err3, stream3) => {
              if (err3) {
                console.error(err3.message);
                conn.end();
                process.exit(1);
              }
              
              stream3.on('data', (data) => { 
                const result = data.toString().trim();
                if (result) {
                  console.log('\n📋 文件中相关行:');
                  console.log(result);
                } else {
                  console.log('\n✅ 文件中已无自动播放相关代码！');
                }
              });
              stream3.stderr.on('data', (data) => { process.stderr.write(data.toString()); });
              stream3.on('close', () => { conn.end(); });
            });
          });
        });
      } else {
        conn.end();
        process.exit(1);
      }
    });
  });
}).on('error', (err) => {
  console.error('❌ 连接失败:', err.message);
  process.exit(1);
}).connect({
  host: SERVER,
  port: 22,
  username: USER,
  password: PASSWORD,
  readyTimeout: 10000,
});
