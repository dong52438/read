const express = require('express');
const router = express.Router();
const db = require('../database');
const { authMiddleware } = require('../middleware/auth');

// 艾宾浩斯遗忘曲线间隔（分钟）
// Level 0: 刚学 → Level 1: 1天 → Level 2: 2天 → Level 3: 4天 → Level 4: 7天 → Level 5: 15天 → Level 6: 30天 → Level 7: 已掌握
const REVIEW_INTERVALS = [
  0,              // Level 0 → 1: 1天
  1 * 24 * 60,    // Level 1 → 2: 2天
  2 * 24 * 60,    // Level 2 → 3: 4天
  4 * 24 * 60,    // Level 3 → 4: 7天
  7 * 24 * 60,    // Level 4 → 5: 15天
  15 * 24 * 60,   // Level 5 → 6: 30天
  30 * 24 * 60,   // Level 6 → 7: 已掌握
];

// Level 名称
const LEVEL_NAMES = ['刚学习', '1天后复习', '2天后复习', '4天后复习', '7天后复习', '15天后复习', '30天后复习', '已掌握'];

// POST /api/mastery/save - 保存/更新题目熟练度（含间隔复习）
router.post('/save', authMiddleware, async (req, res) => {
  try {
    const { question_id, mastery } = req.body;
    if (!question_id || !mastery) {
      return res.status(400).json({ code: 400, message: '缺少参数' });
    }
    if (!['known', 'vague', 'unfamiliar', 'forgot'].includes(mastery)) {
      return res.status(400).json({ code: 400, message: '熟练度值无效' });
    }

    // 检查题目是否存在
    const [[qCheck]] = await db.query('SELECT id FROM questions WHERE id = ?', [question_id]);
    if (!qCheck) {
      return res.status(400).json({ code: 400, message: '题目不存在' });
    }

    // 先尝试插入（如果记录不存在），避免外键约束
    try {
      await db.query(
        `INSERT IGNORE INTO question_mastery (user_id, question_id, mastery) VALUES (?, ?, ?)`,
        [req.user.id, question_id, mastery]
      );
    } catch (e) {
      // 题目不存在等情况，静默忽略
      return res.json({ code: 200, message: '保存成功' });
    }

    // 查询现有记录
    const [existing] = await db.query(
      'SELECT * FROM question_mastery WHERE user_id = ? AND question_id = ?',
      [req.user.id, question_id]
    );

    let reviewLevel = 0;
    let nextReviewAt = null;
    let reviewCount = 0;

    if (existing.length > 0) {
      const cur = existing[0];
      reviewLevel = cur.review_level || 0;
      reviewCount = cur.review_count || 0;

      if (mastery === 'known') {
        // 认识：升级到下一级
        if (reviewLevel < 7) {
          reviewLevel = Math.min(reviewLevel + 1, 7);
        }
        // 计算下次复习时间
        if (reviewLevel < 7) {
          const intervalMin = REVIEW_INTERVALS[reviewLevel - 1] || REVIEW_INTERVALS[0];
          nextReviewAt = new Date(Date.now() + intervalMin * 60000);
        } else {
          nextReviewAt = null; // 已掌握，不再复习
        }
        reviewCount++;
      } else {
        // 模糊/不熟/忘记：降级回 Level 1
        reviewLevel = 1;
        const intervalMin = REVIEW_INTERVALS[0]; // 1天后
        nextReviewAt = new Date(Date.now() + intervalMin * 60000);
      }
    } else {
      // 新记录
      if (mastery === 'known') {
        reviewLevel = 1;
        nextReviewAt = new Date(Date.now() + REVIEW_INTERVALS[0] * 60000);
        reviewCount = 1;
      } else {
        reviewLevel = 0;
        nextReviewAt = null;
      }
    }

    await db.query(
      `INSERT INTO question_mastery (user_id, question_id, mastery, review_level, next_review_at, review_count, last_review_at)
       VALUES (?, ?, ?, ?, ?, ?, NOW())
       ON DUPLICATE KEY UPDATE 
         mastery = VALUES(mastery),
         review_level = VALUES(review_level),
         next_review_at = VALUES(next_review_at),
         review_count = VALUES(review_count),
         last_review_at = NOW()`,
      [req.user.id, question_id, mastery, reviewLevel, nextReviewAt, reviewCount]
    );

    // 更新用户的答题数量（每评价一题算答了一题）
    await db.query(
      `UPDATE users SET questions_answered = questions_answered + 1 WHERE id = ?`,
      [req.user.id]
    );

    // 获取最新的 questions_answered 并计算 cultivation
    const [[updatedUser]] = await db.query(
      'SELECT questions_answered FROM users WHERE id = ?',
      [req.user.id]
    );
    const { calculateCultivation } = require('../cultivation');
    const cultivation = calculateCultivation(updatedUser.questions_answered || 0);

    res.json({
      code: 200,
      message: '保存成功',
      data: {
        review_level: reviewLevel,
        review_level_name: LEVEL_NAMES[reviewLevel] || '未知',
        next_review_at: nextReviewAt,
        review_count: reviewCount,
        questions_answered: updatedUser.questions_answered,
        cultivation
      }
    });
  } catch (err) {
    console.error('保存熟练度失败:', err);
    res.status(500).json({ code: 500, message: '保存失败: ' + err.message });
  }
});

// POST /api/mastery/batch-save - 批量保存熟练度
router.post('/batch-save', authMiddleware, async (req, res) => {
  try {
    const { records } = req.body;
    if (!Array.isArray(records) || records.length === 0) {
      return res.status(400).json({ code: 400, message: '缺少数据' });
    }

    for (const r of records) {
      if (!r.question_id || !r.mastery) continue;
      await db.query(
        `INSERT INTO question_mastery (user_id, question_id, mastery)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE mastery = VALUES(mastery)`,
        [req.user.id, r.question_id, r.mastery]
      );
    }

    res.json({ code: 200, message: '批量保存成功', count: records.length });
  } catch (err) {
    console.error('批量保存熟练度失败:', err);
    res.status(500).json({ code: 500, message: '保存失败: ' + err.message });
  }
});

// GET /api/mastery - 获取用户某模块的熟练度列表
router.get('/', authMiddleware, async (req, res) => {
  try {
    const { module_id, mastery } = req.query;
    let sql = `SELECT qm.question_id, qm.mastery, qm.updated_at, qm.review_level, qm.next_review_at, qm.review_count,
               q.content, q.type, q.options, q.answer, q.module_id,
               m.name as module_name
               FROM question_mastery qm
               JOIN questions q ON qm.question_id = q.id
               LEFT JOIN modules m ON q.module_id = m.id
               WHERE qm.user_id = ?`;
    const params = [req.user.id];

    if (module_id) {
      sql += ' AND q.module_id = ?';
      params.push(module_id);
    }
    if (mastery) {
      sql += ' AND qm.mastery = ?';
      params.push(mastery);
    }

    sql += ' ORDER BY qm.updated_at DESC';

    const [rows] = await db.query(sql, params);
    res.json({ code: 200, data: rows });
  } catch (err) {
    console.error('获取熟练度失败:', err);
    res.status(500).json({ code: 500, message: '获取失败: ' + err.message });
  }
});

// GET /api/mastery/stats - 获取用户熟练度统计
router.get('/stats', authMiddleware, async (req, res) => {
  try {
    const { module_id } = req.query;
    let sql = `SELECT mastery, COUNT(*) as count
               FROM question_mastery
               WHERE user_id = ?`;
    const params = [req.user.id];

    if (module_id) {
      sql += ` AND question_id IN (SELECT id FROM questions WHERE module_id = ?)`;
      params.push(module_id);
    }

    sql += ' GROUP BY mastery';

    const [rows] = await db.query(sql, params);
    const stats = { known: 0, vague: 0, unfamiliar: 0, forgot: 0 };
    rows.forEach(r => { stats[r.mastery] = r.count; });

    res.json({ code: 200, data: stats });
  } catch (err) {
    console.error('获取熟练度统计失败:', err);
    res.status(500).json({ code: 500, message: '获取失败: ' + err.message });
  }
});

// GET /api/mastery/review - 获取待复习的题目（艾宾浩斯到期）
router.get('/review', authMiddleware, async (req, res) => {
  try {
    const { module_id } = req.query;
    let sql = `SELECT qm.question_id, qm.mastery, qm.review_level, qm.next_review_at, qm.review_count,
               q.content, q.type, q.options, q.answer, q.module_id,
               m.name as module_name
               FROM question_mastery qm
               JOIN questions q ON qm.question_id = q.id
               LEFT JOIN modules m ON q.module_id = m.id
               WHERE qm.user_id = ?
                 AND qm.next_review_at IS NOT NULL
                 AND qm.next_review_at <= NOW()
                 AND qm.review_level < 7`;
    const params = [req.user.id];

    if (module_id) {
      sql += ' AND q.module_id = ?';
      params.push(module_id);
    }

    sql += ' ORDER BY qm.next_review_at ASC';

    const [rows] = await db.query(sql, params);
    res.json({ code: 200, data: rows });
  } catch (err) {
    console.error('获取待复习题目失败:', err);
    res.status(500).json({ code: 500, message: '获取失败: ' + err.message });
  }
});

// GET /api/mastery/review-stats - 获取复习统计概览
router.get('/review-stats', authMiddleware, async (req, res) => {
  try {
    // 到期待复习数量
    const [[{ dueCount }]] = await db.query(
      `SELECT COUNT(*) as dueCount FROM question_mastery
       WHERE user_id = ? AND next_review_at IS NOT NULL AND next_review_at <= NOW() AND review_level < 7`,
      [req.user.id]
    );

    // 今日已复习数量
    const [[{ todayCount }]] = await db.query(
      `SELECT COUNT(*) as todayCount FROM question_mastery
       WHERE user_id = ? AND last_review_at >= CURDATE()`,
      [req.user.id]
    );

    // 各等级分布
    const [levelStats] = await db.query(
      `SELECT review_level, COUNT(*) as count FROM question_mastery
       WHERE user_id = ? GROUP BY review_level ORDER BY review_level`,
      [req.user.id]
    );

    res.json({
      code: 200,
      data: {
        due_count: dueCount,
        today_count: todayCount,
        level_stats: levelStats,
        level_names: LEVEL_NAMES
      }
    });
  } catch (err) {
    console.error('获取复习统计失败:', err);
    res.status(500).json({ code: 500, message: '获取失败: ' + err.message });
  }
});

// GET /api/mastery/module-stats - 获取各模块的熟练度统计（含题目总数）
router.get('/module-stats', authMiddleware, async (req, res) => {
  try {
    // 获取所有官方模块
    const [modules] = await db.query('SELECT id, name FROM modules WHERE user_id IS NULL ORDER BY id DESC');

    const result = await Promise.all(modules.map(async (m) => {
      // 该模块题目总数（排除软删除）
      const [[{ total }]] = await db.query(
        'SELECT COUNT(*) as total FROM questions WHERE module_id = ? AND deleted_at IS NULL', [m.id]
      );

      // 该模块用户已评价的熟练度统计（排除软删除题目）
      const [masteryRows] = await db.query(
        `SELECT mastery, COUNT(*) as count FROM question_mastery
         WHERE user_id = ? AND question_id IN (SELECT id FROM questions WHERE module_id = ? AND deleted_at IS NULL)
         GROUP BY mastery`,
        [req.user.id, m.id]
      );

      const stats = { known: 0, vague: 0, unfamiliar: 0, forgot: 0 };
      masteryRows.forEach(r => { stats[r.mastery] = r.count; });

      const evaluated = stats.known + stats.vague + stats.unfamiliar + stats.forgot;

      return {
        module_id: m.id,
        module_name: m.name,
        total_questions: total,
        evaluated_questions: evaluated,
        stats
      };
    }));

    res.json({ code: 200, data: result });
  } catch (err) {
    console.error('获取模块熟练度统计失败:', err);
    res.status(500).json({ code: 500, message: '获取失败: ' + err.message });
  }
});

module.exports = router;
