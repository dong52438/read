const express = require('express');
const router = express.Router();
const db = require('../../database');
const { adminMiddleware } = require('../../middleware/admin');

// 所有路由都需要管理员权限
router.use(adminMiddleware);

// GET /api/admin/stats/overview - 系统总览统计
router.get('/overview', async (req, res) => {
  try {
    const [[{ totalUsers }]] = await db.query('SELECT COUNT(*) as totalUsers FROM users');
    const [[{ totalQuestions }]] = await db.query('SELECT COUNT(*) as totalQuestions FROM questions WHERE deleted_at IS NULL');
    const [[{ totalModules }]] = await db.query('SELECT COUNT(*) as totalModules FROM modules');
    const [[{ todayUsers }]] = await db.query(
      'SELECT COUNT(*) as todayUsers FROM users WHERE DATE(created_at) = CURDATE()'
    );
    const [[{ todayAnswers }]] = await db.query(
      'SELECT COUNT(*) as todayAnswers FROM answer_records WHERE DATE(created_at) = CURDATE()'
    );

    res.json({
      code: 200,
      data: {
        totalUsers: totalUsers || 0,
        totalQuestions: totalQuestions || 0,
        totalModules: totalModules || 0,
        todayUsers: todayUsers || 0,
        todayAnswers: todayAnswers || 0
      }
    });
  } catch (err) {
    console.error('获取系统统计失败:', err);
    res.status(500).json({ code: 500, message: '获取统计失败: ' + err.message });
  }
});

// GET /api/admin/stats/modules - 各模块题目数量统计
router.get('/modules', async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT m.id, m.name, COUNT(q.id) as question_count
       FROM modules m
       LEFT JOIN questions q ON m.id = q.module_id AND q.deleted_at IS NULL
       GROUP BY m.id, m.name
       ORDER BY question_count DESC`
    );
    res.json({ code: 200, data: rows });
  } catch (err) {
    console.error('获取模块统计失败:', err);
    res.status(500).json({ code: 500, message: '获取统计失败: ' + err.message });
  }
});

// GET /api/admin/stats/leaderboard - 做题量排行榜（前10名）
router.get('/leaderboard', async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT u.id, u.nickname, u.phone, COUNT(ar.id) as answer_count,
              SUM(CASE WHEN ar.is_correct = 1 THEN 1 ELSE 0 END) as correct_count,
              ROUND(SUM(CASE WHEN ar.is_correct = 1 THEN 1 ELSE 0 END) / COUNT(ar.id) * 100, 1) as accuracy
       FROM users u
       LEFT JOIN answer_records ar ON u.id = ar.user_id
       WHERE u.role = 'user'
       GROUP BY u.id, u.nickname, u.phone
       HAVING answer_count > 0
       ORDER BY answer_count DESC
       LIMIT 10`
    );
    res.json({ code: 200, data: rows });
  } catch (err) {
    console.error('获取排行榜失败:', err);
    res.status(500).json({ code: 500, message: '获取排行榜失败: ' + err.message });
  }
});

module.exports = router;
