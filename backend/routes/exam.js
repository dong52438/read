const express = require('express');
const router = express.Router();
const db = require('../database');
const { safeGet, safeSet } = require('../redis');
const { authMiddleware } = require('../middleware/auth');

// 缓存键前缀
const CACHE_KEY_EXAM_PREFIX = 'exam:module:';

// POST /api/exam/start - 开始考试/练习
router.post('/start', authMiddleware, async (req, res) => {
  try {
    const { module_id, type, count = 10 } = req.body;
    if (!module_id) {
      return res.status(400).json({ code: 400, message: '请选择模块' });
    }

    const limit = Math.min(parseInt(count), 50); // 最多50题

    // 尝试从缓存获取该模块的题目ID列表
    const cacheKey = `${CACHE_KEY_EXAM_PREFIX}${module_id}`;
    let questionIds = null;
    const cached = await safeGet(cacheKey);
    if (cached) {
      questionIds = JSON.parse(cached);
    }

    let questions;

    if (questionIds && questionIds.length > 0) {
      // 从缓存中随机抽取
      const shuffled = [...questionIds].sort(() => Math.random() - 0.5);
      const selectedIds = shuffled.slice(0, limit);

      // 批量查询 MySQL 获取完整题目（不包含答案）
      const placeholders = selectedIds.map(() => '?').join(',');
      const [rows] = await db.query(
        `SELECT id, module_id, type, content, options, file_path FROM questions WHERE id IN (${placeholders})`,
        selectedIds
      );
      questions = rows;
    } else {
      // 缓存未命中，直接从数据库查询
      let sql = 'SELECT * FROM questions WHERE module_id = ?';
      const params = [module_id];

      if (type) {
        sql += ' AND type = ?';
        params.push(type);
      }

      sql += ' ORDER BY RAND() LIMIT ?';
      params.push(limit);

      const [rows] = await db.query(sql, params);
      questions = rows;

      // 异步缓存该模块的所有题目ID（不阻塞响应）
      if (!type) {
        db.query('SELECT id FROM questions WHERE module_id = ?', [module_id])
          .then(([idRows]) => {
            const ids = idRows.map(r => r.id);
            if (ids.length > 0) {
              safeSet(cacheKey, JSON.stringify(ids), 3600);
            }
          })
          .catch(() => {});
      }
    }

    // 创建考试会话
    const [session] = await db.query(
      `INSERT INTO exam_sessions (user_id, module_id, total_questions)
       VALUES (?, ?, ?)`,
      [req.user.id, module_id, questions.length]
    );

    // 返回题目（不包含答案）
    const safeQuestions = questions.map(q => ({
      id: q.id,
      module_id: q.module_id,
      type: q.type,
      content: q.content,
      options: q.options,
      file_path: q.file_path
    }));

    res.json({
      code: 200,
      data: {
        session_id: session.insertId,
        questions: safeQuestions,
        total: safeQuestions.length
      }
    });
  } catch (err) {
    console.error('开始考试失败:', err);
    res.status(500).json({ code: 500, message: '开始考试失败: ' + err.message });
  }
});

// POST /api/exam/submit - 提交考试答案
router.post('/submit', authMiddleware, async (req, res) => {
  try {
    const { session_id, answers } = req.body;
    if (!session_id || !Array.isArray(answers)) {
      return res.status(400).json({ code: 400, message: '参数错误' });
    }

    // 验证考试会话属于当前用户
    const [sessions] = await db.query(
      'SELECT * FROM exam_sessions WHERE id = ? AND user_id = ?',
      [session_id, req.user.id]
    );
    if (sessions.length === 0) {
      return res.status(404).json({ code: 404, message: '考试会话不存在' });
    }

    const session = sessions[0];
    if (session.status === 'completed') {
      return res.status(400).json({ code: 400, message: '该考试已提交' });
    }

    // 逐题评分
    let correctCount = 0;
    const details = [];

    for (const answer of answers) {
      const [questions] = await db.query(
        'SELECT id, content, type, options, answer FROM questions WHERE id = ?',
        [answer.question_id]
      );
      if (questions.length === 0) continue;

      const isCorrect = String(answer.selected_answer).trim() === String(questions[0].answer).trim();
      if (isCorrect) correctCount++;

      details.push({
        question_id: answer.question_id,
        question_content: questions[0].content,
        question_type: questions[0].type,
        question_options: questions[0].options,
        selected_answer: answer.selected_answer,
        correct_answer: questions[0].answer,
        is_correct: isCorrect
      });

      // 记录答题
      await db.query(
        `INSERT INTO answer_records (user_id, question_id, module_id, selected_answer, is_correct, session_id)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [req.user.id, answer.question_id, session.module_id, String(answer.selected_answer), isCorrect ? 1 : 0, session_id]
      );
    }

    // 更新考试会话
    const score = Math.round(correctCount / answers.length * 100);
    await db.query(
      'UPDATE exam_sessions SET status = ?, score = ?, correct_count = ?, completed_at = NOW() WHERE id = ?',
      ['completed', score, correctCount, session_id]
    );

    res.json({
      code: 200,
      data: {
        session_id,
        total: answers.length,
        correct: correctCount,
        wrong: answers.length - correctCount,
        score,
        details
      }
    });
  } catch (err) {
    console.error('提交考试失败:', err);
    res.status(500).json({ code: 500, message: '提交考试失败: ' + err.message });
  }
});

// GET /api/exam/history - 考试历史记录
router.get('/history', authMiddleware, async (req, res) => {
  try {
    const { page = 1, page_size = 20 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(page_size);

    const [[{ total }]] = await db.query(
      'SELECT COUNT(*) as total FROM exam_sessions WHERE user_id = ?',
      [req.user.id]
    );

    const [rows] = await db.query(
      `SELECT es.*, m.name as module_name
       FROM exam_sessions es
       JOIN modules m ON es.module_id = m.id
       WHERE es.user_id = ?
       ORDER BY es.created_at DESC
       LIMIT ? OFFSET ?`,
      [req.user.id, parseInt(page_size), offset]
    );

    res.json({
      code: 200,
      data: {
        sessions: rows,
        total,
        page: parseInt(page),
        page_size: parseInt(page_size),
        total_pages: Math.ceil(total / parseInt(page_size))
      }
    });
  } catch (err) {
    console.error('获取考试历史失败:', err);
    res.status(500).json({ code: 500, message: '获取考试历史失败: ' + err.message });
  }
});

// GET /api/exam/session/:id - 获取考试详情
router.get('/session/:id', authMiddleware, async (req, res) => {
  try {
    const [sessions] = await db.query(
      `SELECT es.*, m.name as module_name
       FROM exam_sessions es
       JOIN modules m ON es.module_id = m.id
       WHERE es.id = ? AND es.user_id = ?`,
      [req.params.id, req.user.id]
    );
    if (sessions.length === 0) {
      return res.status(404).json({ code: 404, message: '考试记录不存在' });
    }

    // 获取答题详情
    const [records] = await db.query(
      `SELECT ar.*, q.content as question_content, q.type as question_type,
              q.answer as correct_answer, q.options
       FROM answer_records ar
       JOIN questions q ON ar.question_id = q.id
       WHERE ar.session_id = ?`,
      [req.params.id]
    );

    res.json({
      code: 200,
      data: {
        session: sessions[0],
        records
      }
    });
  } catch (err) {
    console.error('获取考试详情失败:', err);
    res.status(500).json({ code: 500, message: '获取考试详情失败: ' + err.message });
  }
});

// PUT /api/exam/session/:id - 修改考试记录
router.put('/session/:id', authMiddleware, async (req, res) => {
  try {
    const { score, correct_count, total_questions, status } = req.body;

    const [sessions] = await db.query(
      'SELECT * FROM exam_sessions WHERE id = ? AND user_id = ?',
      [req.params.id, req.user.id]
    );
    if (sessions.length === 0) {
      return res.status(404).json({ code: 404, message: '考试记录不存在' });
    }

    const session = sessions[0];
    const updates = [];
    const params = [];

    if (score !== undefined) {
      updates.push('score = ?');
      params.push(parseInt(score));
    }
    if (correct_count !== undefined) {
      updates.push('correct_count = ?');
      params.push(parseInt(correct_count));
    }
    if (total_questions !== undefined) {
      updates.push('total_questions = ?');
      params.push(parseInt(total_questions));
    }
    if (status !== undefined) {
      if (!['in_progress', 'completed'].includes(status)) {
        return res.status(400).json({ code: 400, message: '状态值不合法' });
      }
      updates.push('status = ?');
      params.push(status);
      if (status === 'completed' && !session.completed_at) {
        updates.push('completed_at = NOW()');
      }
      if (status === 'in_progress') {
        updates.push('completed_at = NULL');
      }
    }

    if (updates.length === 0) {
      return res.status(400).json({ code: 400, message: '没有可更新的字段' });
    }

    await db.query(
      `UPDATE exam_sessions SET ${updates.join(', ')} WHERE id = ?`,
      [...params, req.params.id]
    );

    const [updatedSessions] = await db.query(
      `SELECT es.*, m.name as module_name
       FROM exam_sessions es
       JOIN modules m ON es.module_id = m.id
       WHERE es.id = ?`,
      [req.params.id]
    );

    res.json({ code: 200, data: updatedSessions[0] });
  } catch (err) {
    console.error('修改考试记录失败:', err);
    res.status(500).json({ code: 500, message: '修改考试记录失败: ' + err.message });
  }
});

// DELETE /api/exam/session/:id - 删除考试记录及其答题详情
router.delete('/session/:id', authMiddleware, async (req, res) => {
  try {
    const [sessions] = await db.query(
      'SELECT * FROM exam_sessions WHERE id = ? AND user_id = ?',
      [req.params.id, req.user.id]
    );
    if (sessions.length === 0) {
      return res.status(404).json({ code: 404, message: '考试记录不存在' });
    }

    await db.query('DELETE FROM answer_records WHERE session_id = ?', [req.params.id]);
    await db.query('DELETE FROM exam_sessions WHERE id = ?', [req.params.id]);

    res.json({ code: 200, message: '删除成功' });
  } catch (err) {
    console.error('删除考试记录失败:', err);
    res.status(500).json({ code: 500, message: '删除考试记录失败: ' + err.message });
  }
});

module.exports = router;
