const express = require('express');
const router = express.Router();
const db = require('../database');
const { authMiddleware } = require('../middleware/auth');

// POST /api/favorites/toggle - 切换收藏状态
router.post('/toggle', authMiddleware, async (req, res) => {
  try {
    const { question_id } = req.body;
    if (!question_id) {
      return res.status(400).json({ code: 400, message: '缺少题目ID' });
    }

    // 检查是否已收藏
    const [existing] = await db.query(
      'SELECT id FROM favorites WHERE user_id = ? AND question_id = ?',
      [req.user.id, question_id]
    );

    if (existing.length > 0) {
      // 取消收藏
      await db.query('DELETE FROM favorites WHERE id = ?', [existing[0].id]);
      res.json({ code: 200, message: '已取消收藏', data: { favorited: false } });
    } else {
      // 添加收藏
      await db.query(
        'INSERT INTO favorites (user_id, question_id) VALUES (?, ?)',
        [req.user.id, question_id]
      );
      res.json({ code: 200, message: '已收藏', data: { favorited: true } });
    }
  } catch (err) {
    console.error('切换收藏失败:', err);
    res.status(500).json({ code: 500, message: '操作失败: ' + err.message });
  }
});

// GET /api/favorites - 获取收藏列表
router.get('/', authMiddleware, async (req, res) => {
  try {
    const { page = 1, page_size = 20 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(page_size);

    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) as total FROM favorites WHERE user_id = ?`,
      [req.user.id]
    );

    const [rows] = await db.query(
      `SELECT f.id as favorite_id, f.created_at as favorite_time,
              q.id, q.module_id, q.type, q.content, q.options, q.answer, q.file_path,
              m.name as module_name
       FROM favorites f
       JOIN questions q ON f.question_id = q.id
       JOIN modules m ON q.module_id = m.id
       WHERE f.user_id = ?
       ORDER BY f.created_at DESC
       LIMIT ? OFFSET ?`,
      [req.user.id, parseInt(page_size), offset]
    );

    res.json({
      code: 200,
      data: {
        favorites: rows,
        total,
        page: parseInt(page),
        page_size: parseInt(page_size),
        total_pages: Math.ceil(total / parseInt(page_size))
      }
    });
  } catch (err) {
    console.error('获取收藏列表失败:', err);
    res.status(500).json({ code: 500, message: '获取收藏列表失败: ' + err.message });
  }
});

// GET /api/favorites/check/:question_id - 检查是否已收藏
router.get('/check/:question_id', authMiddleware, async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT id FROM favorites WHERE user_id = ? AND question_id = ?',
      [req.user.id, req.params.question_id]
    );
    res.json({ code: 200, data: { favorited: rows.length > 0 } });
  } catch (err) {
    console.error('检查收藏状态失败:', err);
    res.status(500).json({ code: 500, message: '检查失败: ' + err.message });
  }
});

module.exports = router;
