const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config({ path: __dirname + '/.env' });
const { createClient } = require('./redis');

const app = express();
const PORT = process.env.PORT || 3000;

// 中间件
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// 静态文件 - 上传目录
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// 路由
const modulesRouter = require('./routes/modules');
const questionsRouter = require('./routes/questions');
const authRouter = require('./routes/auth');
const examRouter = require('./routes/exam');
const answersRouter = require('./routes/answers');
const favoritesRouter = require('./routes/favorites');
const adminUsersRouter = require('./routes/admin/users');
const adminStatsRouter = require('./routes/admin/stats');
const importRouter = require('./routes/import');
const masteryRouter = require('./routes/mastery');
const feedbackRouter = require('./routes/feedback');
const referenceRouter = require('./routes/reference');

app.use('/api/modules', modulesRouter);
app.use('/api/questions', questionsRouter);
app.use('/api/auth', authRouter);
app.use('/api/exam', examRouter);
app.use('/api/answers', answersRouter);
app.use('/api/favorites', favoritesRouter);
app.use('/api/admin/users', adminUsersRouter);
app.use('/api/admin/stats', adminStatsRouter);
app.use('/api/questions', importRouter);
app.use('/api/mastery', masteryRouter);
app.use('/api/feedback', feedbackRouter);
app.use('/api/reference', referenceRouter);

// 生产模式：服务前端静态文件
const frontendDist = path.join(__dirname, '../frontend/dist');
const fs = require('fs');
if (fs.existsSync(frontendDist)) {
  app.use(express.static(frontendDist));
  // SPA 路由回退：非 API 请求都返回 index.html
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) {
      return next();
    }
    res.sendFile(path.join(frontendDist, 'index.html'));
  });
  console.log('已加载前端静态文件:', frontendDist);
}

// 404 处理
app.use((req, res) => {
  res.status(404).json({ code: 404, message: '接口不存在: ' + req.method + ' ' + req.originalUrl });
});

// 错误处理
app.use((err, req, res, next) => {
  console.error('服务器错误:', err.stack);
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ code: 413, message: '请求体过大' });
  }
  res.status(500).json({ code: 500, message: err.message || '服务器内部错误' });
});

// 初始化 Redis（异步，不影响服务启动）
createClient().then(() => {
  const { isConnected } = require('./redis');
  if (isConnected) {
    console.log('[Redis] 缓存服务已就绪');
  }
});

app.listen(PORT, () => {
  console.log(`后端服务已启动，端口: ${PORT}`);
  console.log(`API 地址: http://localhost:${PORT}/api/modules`);
  console.log(`认证 API: http://localhost:${PORT}/api/auth`);
  console.log(`答题 API: http://localhost:${PORT}/api/answers`);
  console.log(`收藏 API: http://localhost:${PORT}/api/favorites`);
});
