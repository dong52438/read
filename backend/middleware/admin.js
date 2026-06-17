const { authMiddleware } = require('./auth');

// 管理员权限中间件（先验证登录，再验证管理员角色）
function adminMiddleware(req, res, next) {
  // 先执行认证
  authMiddleware(req, res, () => {
    // 认证通过后检查角色
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({ code: 403, message: '权限不足，需要管理员权限' });
    }
    next();
  });
}

module.exports = { adminMiddleware };
