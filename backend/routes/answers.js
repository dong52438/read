const express = require('express');
const router = express.Router();
const db = require('../database');
const { authMiddleware } = require('../middleware/auth');

// POST /api/answers/submit - 提交答题记录
router.post('/submit', authMiddleware, async (req, res) => {
  try {
    const { question_id, selected_answer, is_correct, module_id } = req.body;
    if (!question_id || selected_answer === undefined || selected_answer === null) {
      return res.status(400).json({ code: 400, message: '缺少必填参数' });
    }

    await db.query(
      `INSERT INTO answer_records (user_id, question_id, module_id, selected_answer, is_correct)
       VALUES (?, ?, ?, ?, ?)`,
      [req.user.id, question_id, module_id || null, String(selected_answer), is_correct ? 1 : 0]
    );

    res.json({ code: 200, message: '提交成功' });
  } catch (err) {
    console.error('提交答题记录失败:', err);
    res.status(500).json({ code: 500, message: '提交失败: ' + err.message });
  }
});

// POST /api/answers/batch-submit - 批量提交答题记录（用于考试模式）
router.post('/batch-submit', authMiddleware, async (req, res) => {
  try {
    const { records } = req.body;
    if (!Array.isArray(records) || records.length === 0) {
      return res.status(400).json({ code: 400, message: '答题记录不能为空' });
    }

    const values = records.map(r => [
      req.user.id, r.question_id, r.module_id || null,
      String(r.selected_answer), r.is_correct ? 1 : 0
    ]);

    const placeholders = values.map(() => '(?, ?, ?, ?, ?)').join(', ');
    const flatValues = values.flat();

    await db.query(
      `INSERT INTO answer_records (user_id, question_id, module_id, selected_answer, is_correct)
       VALUES ${placeholders}`,
      flatValues
    );

    res.json({ code: 200, message: '批量提交成功', count: records.length });
  } catch (err) {
    console.error('批量提交答题记录失败:', err);
    res.status(500).json({ code: 500, message: '批量提交失败: ' + err.message });
  }
});

// GET /api/answers/history - 获取答题历史
router.get('/history', authMiddleware, async (req, res) => {
  try {
    const { module_id, page = 1, page_size = 20 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(page_size);

    let countSql = `SELECT COUNT(*) as total FROM answer_records ar
                    JOIN questions q ON ar.question_id = q.id
                    WHERE ar.user_id = ?`;
    let dataSql = `SELECT ar.*, q.content as question_content, q.type as question_type,
                   q.answer as correct_answer, q.module_id
                   FROM answer_records ar
                   JOIN questions q ON ar.question_id = q.id
                   WHERE ar.user_id = ?`;
    const params = [req.user.id];

    if (module_id) {
      countSql += ' AND ar.module_id = ?';
      dataSql += ' AND ar.module_id = ?';
      params.push(parseInt(module_id));
    }

    dataSql += ' ORDER BY ar.created_at DESC LIMIT ? OFFSET ?';

    const [[{ total }]] = await db.query(countSql, params);
    const [rows] = await db.query(dataSql, [...params, parseInt(page_size), offset]);

    res.json({
      code: 200,
      data: {
        records: rows,
        total,
        page: parseInt(page),
        page_size: parseInt(page_size),
        total_pages: Math.ceil(total / parseInt(page_size))
      }
    });
  } catch (err) {
    console.error('获取答题历史失败:', err);
    res.status(500).json({ code: 500, message: '获取答题历史失败: ' + err.message });
  }
});

// GET /api/answers/stats - 获取答题统计
router.get('/stats', authMiddleware, async (req, res) => {
  try {
    const { module_id } = req.query;
    let sql = `SELECT
                COUNT(*) as total_answers,
                SUM(CASE WHEN is_correct = 1 THEN 1 ELSE 0 END) as correct_count,
                ROUND(SUM(CASE WHEN is_correct = 1 THEN 1 ELSE 0 END) / COUNT(*) * 100, 1) as accuracy
               FROM answer_records WHERE user_id = ?`;
    const params = [req.user.id];

    if (module_id) {
      sql += ' AND module_id = ?';
      params.push(parseInt(module_id));
    }

    const [[stats]] = await db.query(sql, params);

    // 各模块统计
    let moduleStatsSql = `SELECT
                           m.id, m.name,
                           COUNT(ar.id) as total_answers,
                           SUM(CASE WHEN ar.is_correct = 1 THEN 1 ELSE 0 END) as correct_count,
                           ROUND(SUM(CASE WHEN ar.is_correct = 1 THEN 1 ELSE 0 END) / COUNT(*) * 100, 1) as accuracy
                          FROM answer_records ar
                          JOIN modules m ON ar.module_id = m.id
                          WHERE ar.user_id = ?
                          GROUP BY m.id, m.name
                          ORDER BY total_answers DESC`;
    const [moduleStats] = await db.query(moduleStatsSql, [req.user.id]);

    res.json({
      code: 200,
      data: {
        overall: {
          total_answers: stats.total_answers || 0,
          correct_count: stats.correct_count || 0,
          accuracy: stats.accuracy || 0
        },
        module_stats: moduleStats
      }
    });
  } catch (err) {
    console.error('获取答题统计失败:', err);
    res.status(500).json({ code: 500, message: '获取答题统计失败: ' + err.message });
  }
});

// GET /api/answers/progress - 获取学习进度（各模块完成情况）
router.get('/progress', authMiddleware, async (req, res) => {
  try {
    const [modules] = await db.query('SELECT id, name FROM modules');

    const progressData = await Promise.all(modules.map(async (m) => {
      const [[{ total }]] = await db.query(
        'SELECT COUNT(*) as total FROM questions WHERE module_id = ? AND deleted_at IS NULL', [m.id]
      );
      const [[{ answered }]] = await db.query(
        'SELECT COUNT(DISTINCT question_id) as answered FROM answer_records WHERE user_id = ? AND module_id = ?',
        [req.user.id, m.id]
      );
      const [[{ correct }]] = await db.query(
        'SELECT COUNT(DISTINCT question_id) as correct FROM answer_records WHERE user_id = ? AND module_id = ? AND is_correct = 1',
        [req.user.id, m.id]
      );

      return {
        module_id: m.id,
        module_name: m.name,
        total_questions: total,
        answered_questions: answered,
        correct_questions: correct,
        progress: total > 0 ? Math.round(answered / total * 100) : 0,
        accuracy: answered > 0 ? Math.round(correct / answered * 100) : 0
      };
    }));

    res.json({ code: 200, data: progressData });
  } catch (err) {
    console.error('获取学习进度失败:', err);
    res.status(500).json({ code: 500, message: '获取学习进度失败: ' + err.message });
  }
});

// GET /api/answers/leaderboard - 做题排行榜（前20名，需登录）
router.get('/leaderboard', authMiddleware, async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT u.id, u.nickname,
              COUNT(ar.id) as answer_count,
              SUM(CASE WHEN ar.is_correct = 1 THEN 1 ELSE 0 END) as correct_count,
              ROUND(SUM(CASE WHEN ar.is_correct = 1 THEN 1 ELSE 0 END) / COUNT(ar.id) * 100, 1) as accuracy
       FROM users u
       JOIN answer_records ar ON u.id = ar.user_id
       WHERE u.role = 'user'
       GROUP BY u.id, u.nickname
       ORDER BY answer_count DESC
       LIMIT 20`
    );

    // 标记当前用户
    const currentUserId = req.user.id;
    const data = rows.map((r, index) => ({
      rank: index + 1,
      user_id: r.id,
      nickname: r.nickname || '匿名用户',
      answer_count: r.answer_count || 0,
      correct_count: r.correct_count || 0,
      accuracy: r.accuracy || 0,
      is_me: r.id === currentUserId
    }));

    res.json({ code: 200, data });
  } catch (err) {
    console.error('获取排行榜失败:', err);
    res.status(500).json({ code: 500, message: '获取排行榜失败: ' + err.message });
  }
});

module.exports = router;
