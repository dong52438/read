const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const db = require('../../database');
const { adminMiddleware } = require('../../middleware/admin');

// 所有路由都需要管理员权限
router.use(adminMiddleware);

// GET /api/admin/users - 用户列表（分页/搜索）
router.get('/', async (req, res) => {
  try {
    const { keyword, page = 1, page_size = 20 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(page_size);

    let countSql = 'SELECT COUNT(*) as total FROM users WHERE 1=1';
    let dataSql = `SELECT u.id, u.phone, u.email, u.nickname, u.role, u.status, u.study_time,
                   u.created_at, u.last_login,
                   (SELECT COUNT(*) FROM answer_records WHERE user_id = u.id) as answer_count
                   FROM users u WHERE 1=1`;
    const params = [];

    if (keyword) {
      const likeKeyword = `%${keyword}%`;
      countSql += ' AND (nickname LIKE ? OR phone LIKE ? OR email LIKE ?)';
      dataSql += ' AND (u.nickname LIKE ? OR u.phone LIKE ? OR u.email LIKE ?)';
      params.push(likeKeyword, likeKeyword, likeKeyword);
    }

    dataSql += ' ORDER BY u.created_at DESC LIMIT ? OFFSET ?';

    const [[{ total }]] = await db.query(countSql, params);
    const [rows] = await db.query(dataSql, [...params, parseInt(page_size), offset]);

    res.json({
      code: 200,
      data: {
        users: rows,
        total,
        page: parseInt(page),
        page_size: parseInt(page_size),
        total_pages: Math.ceil(total / parseInt(page_size))
      }
    });
  } catch (err) {
    console.error('获取用户列表失败:', err);
    res.status(500).json({ code: 500, message: '获取用户列表失败: ' + err.message });
  }
});

// PUT /api/admin/users/:id/status - 禁用/启用用户
router.put('/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    if (!['active', 'disabled'].includes(status)) {
      return res.status(400).json({ code: 400, message: '状态值无效，只能是 active 或 disabled' });
    }

    // 不能禁用自己
    if (parseInt(req.params.id) === req.user.id) {
      return res.status(400).json({ code: 400, message: '不能禁用自己的账号' });
    }

    const [result] = await db.query(
      'UPDATE users SET status = ? WHERE id = ?',
      [status, req.params.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ code: 404, message: '用户不存在' });
    }

    res.json({ code: 200, message: status === 'active' ? '已启用' : '已禁用' });
  } catch (err) {
    console.error('修改用户状态失败:', err);
    res.status(500).json({ code: 500, message: '操作失败: ' + err.message });
  }
});

// PUT /api/admin/users/:id/reset-password - 重置用户密码
router.put('/:id/reset-password', async (req, res) => {
  try {
    const { new_password } = req.body;
    if (!new_password || new_password.length < 6) {
      return res.status(400).json({ code: 400, message: '新密码长度不能少于6位' });
    }

    const hashedPassword = await bcrypt.hash(new_password, 10);
    const [result] = await db.query(
      'UPDATE users SET password = ? WHERE id = ?',
      [hashedPassword, req.params.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ code: 404, message: '用户不存在' });
    }

    res.json({ code: 200, message: '密码重置成功' });
  } catch (err) {
    console.error('重置密码失败:', err);
    res.status(500).json({ code: 500, message: '操作失败: ' + err.message });
  }
});

module.exports = router;
