const jwt = require('jsonwebtoken');
const crypto = require('crypto');

// JWT密钥：优先使用环境变量，否则自动生成随机密钥（每次重启会变，适合开发环境）
// 生产环境务必在 .env 中设置 JWT_SECRET
const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
const JWT_EXPIRES = process.env.JWT_EXPIRES || '24h'; // 默认24小时，比7天更安全

if (!process.env.JWT_SECRET) {
  console.warn('[安全警告] JWT_SECRET 未在环境变量中设置，使用随机密钥（重启后Token将失效）');
}

// 生成JWT Token
function generateToken(user) {
  return jwt.sign(
    { id: user.id, account: user.account, nickname: user.nickname, role: user.role || 'user' },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES }
  );
}

// 验证JWT Token中间件
function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ code: 401, message: '未登录，请先登录' });
  }
  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ code: 401, message: 'Token已过期或无效，请重新登录' });
  }
}

// 可选验证（不强制登录）
function optionalAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    try {
      req.user = jwt.verify(token, JWT_SECRET);
    } catch (err) {
      // token无效，忽略
    }
  }
  next();
}

module.exports = { generateToken, authMiddleware, optionalAuth };
