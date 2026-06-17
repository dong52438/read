const express = require('express');
const router = express.Router();
const db = require('../database');
const multer = require('multer');
const path = require('path');
const { safeGet, safeSet, safeDelPattern } = require('../redis');
const { authMiddleware, optionalAuth } = require('../middleware/auth');

// 配置文件上传
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '../uploads'));
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    const allowed = ['.pdf', '.doc', '.docx', '.png', '.jpg', '.jpeg', '.gif'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('不支持的文件格式，仅支持PDF、Word、图片'));
    }
  },
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB
});

// 缓存键前缀
const CACHE_KEY_QUESTIONS_PREFIX = 'questions:list:';

/**
 * 生成题目列表缓存的键
 * 缓存粒度：按 module_id + type + scope 组合，不缓存带关键词搜索的请求
 */
function getQuestionsCacheKey(params) {
  // 带关键词搜索的不缓存（结果动态变化）
  if (params.keyword) return null;
  // 个人/管理员的也不缓存（用户专属数据）
  if (params.scope !== 'official') return null;
  return `${CACHE_KEY_QUESTIONS_PREFIX}${params.module_id || 'all'}_${params.type || 'all'}`;
}

// GET /api/questions - 获取题目列表
// scope=official（默认）: 官方公共题目（user_id IS NULL）
// scope=mine: 当前用户个人私有题目
// scope=all: 所有题目（仅管理员）
router.get('/', optionalAuth, async (req, res) => {
  const { module_id, type, scope = 'official', keyword, searchField = 'all', page = 1, page_size = 100 } = req.query;
  const userId = req.user ? req.user.id : null;
  const isAdmin = req.user && req.user.role === 'admin';

  // 尝试从缓存获取（仅限第一页 + 官方公共 + 无关键词）
  const cacheKey = getQuestionsCacheKey({ module_id, type, scope, keyword });
  if (cacheKey && parseInt(page) === 1) {
    const cached = await safeGet(cacheKey);
    if (cached) {
      const cachedData = JSON.parse(cached);
      // 如果用户已登录，仍然需要附加熟练度信息
      if (userId && cachedData.data.length > 0) {
        const questionIds = cachedData.data.map(r => r.id);
        const placeholders = questionIds.map(() => '?').join(',');
        const [masteryRows] = await db.query(
          `SELECT question_id, mastery FROM question_mastery WHERE user_id = ? AND question_id IN (${placeholders})`,
          [userId, ...questionIds]
        );
        const masteryMap = {};
        masteryRows.forEach(m => { masteryMap[m.question_id] = m.mastery; });
        cachedData.data.forEach(r => { r._mastery = masteryMap[r.id] || null; });
      }
      return res.json(cachedData);
    }
  }

  let sql = 'SELECT q.*, u.nickname as creator_name, m.name as module_name FROM questions q LEFT JOIN users u ON q.created_by = u.id LEFT JOIN modules m ON q.module_id = m.id WHERE q.deleted_at IS NULL';
  let countSql = 'SELECT COUNT(*) as total FROM questions q WHERE q.deleted_at IS NULL';
  const params = [];
  const countParams = [];

  // 题库隔离：根据 scope 过滤
  if (scope === 'mine') {
    if (!userId) {
      return res.status(401).json({ code: 401, message: '请先登录' });
    }
    sql += ' AND q.user_id = ?';
    countSql += ' AND q.user_id = ?';
    params.push(userId);
    countParams.push(userId);
  } else if (scope === 'all') {
    if (!isAdmin) {
      return res.status(403).json({ code: 403, message: '权限不足' });
    }
  } else {
    // 官方公共题目（默认）
    sql += ' AND q.user_id IS NULL';
    countSql += ' AND q.user_id IS NULL';
  }

  if (module_id) {
    sql += ' AND q.module_id = ?';
    countSql += ' AND q.module_id = ?';
    params.push(module_id);
    countParams.push(module_id);
  }
  if (type) {
    sql += ' AND q.type = ?';
    countSql += ' AND q.type = ?';
    params.push(type);
    countParams.push(type);
  }
  if (keyword && keyword.trim()) {
    const kw = `%${keyword.trim()}%`;
    if (searchField === 'content') {
      sql += ' AND q.content LIKE ?';
      countSql += ' AND q.content LIKE ?';
      params.push(kw);
      countParams.push(kw);
    } else if (searchField === 'answer') {
      sql += ' AND q.answer LIKE ?';
      countSql += ' AND q.answer LIKE ?';
      params.push(kw);
      countParams.push(kw);
    } else {
      sql += ' AND (q.content LIKE ? OR q.answer LIKE ?)';
      countSql += ' AND (q.content LIKE ? OR q.answer LIKE ?)';
      params.push(kw, kw);
      countParams.push(kw, kw);
    }
  }

  const offset = (parseInt(page) - 1) * parseInt(page_size);
  // 优先按 sort_order 排序，没有 sort_order 则按 id 排序
  sql += ' ORDER BY COALESCE(q.sort_order, q.id) ASC, q.id ASC LIMIT ? OFFSET ?';
  params.push(parseInt(page_size), offset);

  try {
    const [[{ total }]] = await db.query(countSql, countParams);
    const [rows] = await db.query(sql, params);

    // 如果用户已登录，为每道题附加熟练度信息
    if (userId) {
      const questionIds = rows.map(r => r.id);
      if (questionIds.length > 0) {
        const placeholders = questionIds.map(() => '?').join(',');
        const [masteryRows] = await db.query(
          `SELECT question_id, mastery FROM question_mastery WHERE user_id = ? AND question_id IN (${placeholders})`,
          [userId, ...questionIds]
        );
        const masteryMap = {};
        masteryRows.forEach(m => { masteryMap[m.question_id] = m.mastery; });
        rows.forEach(r => { r._mastery = masteryMap[r.id] || null; });
      }
    }

    const result = {
      code: 200,
      data: rows,
      total,
      page: parseInt(page),
      page_size: parseInt(page_size)
    };

    // 缓存第一页的官方公共题目列表
    if (cacheKey && parseInt(page) === 1) {
      await safeSet(cacheKey, JSON.stringify(result), 600); // 10分钟过期
    }

    res.json(result);
  } catch (err) {
    res.status(500).json({ code: 500, message: err.message });
  }
});

// POST /api/questions - 新增题目+文件上传
// 管理员创建官方题目（user_id=NULL），普通用户创建个人题目（user_id=当前用户）
router.post('/', authMiddleware, upload.single('file'), async (req, res) => {
  const { module_id, type, content, options, answer } = req.body;
  if (!module_id || !type || !content || !answer) {
    return res.status(400).json({ code: 400, message: '缺少必填字段' });
  }
  const file_path = req.file ? '/uploads/' + req.file.filename : null;
  try {
    const isAdmin = req.user.role === 'admin';
    const userId = isAdmin ? null : req.user.id;

    // 计算 sort_order
    const [[{ maxOrder }]] = await db.query(
      'SELECT COALESCE(MAX(sort_order), 0) as maxOrder FROM questions WHERE module_id = ? AND deleted_at IS NULL',
      [module_id]
    );

    const [result] = await db.query(
      'INSERT INTO questions (module_id, type, content, options, answer, file_path, sort_order, created_by, user_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [module_id, type, content, options || null, answer, file_path, maxOrder + 1, req.user.id, userId]
    );
    // 清除题目列表缓存
    safeDelPattern(`${CACHE_KEY_QUESTIONS_PREFIX}*`).catch(() => {});
    res.json({ code: 200, message: '添加成功', id: result.insertId });
  } catch (err) {
    res.status(500).json({ code: 500, message: err.message });
  }
});

// DELETE /api/questions/batch - 批量软删除题目（移入回收站）
router.delete('/batch', authMiddleware, async (req, res) => {
  const { ids } = req.body;
  if (!ids || !Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ code: 400, message: '请提供要删除的题目ID列表' });
  }

  try {
    const isAdmin = req.user.role === 'admin';

    if (isAdmin) {
      const placeholders = ids.map(() => '?').join(',');
      const [result] = await db.query(`UPDATE questions SET deleted_at = NOW() WHERE id IN (${placeholders}) AND deleted_at IS NULL`, ids);
      res.json({ code: 200, message: `成功移入回收站 ${result.affectedRows} 道题目` });
    } else {
      const placeholders = ids.map(() => '?').join(',');
      const [rows] = await db.query(
        `SELECT id, user_id FROM questions WHERE id IN (${placeholders}) AND deleted_at IS NULL`, ids
      );
      const ownIds = rows.filter(q => q.user_id === req.user.id).map(q => q.id);
      const skipped = ids.length - ownIds.length;

      if (ownIds.length === 0) {
        return res.status(403).json({ code: 403, message: '没有权限删除这些题目' });
      }

      const placeholders2 = ownIds.map(() => '?').join(',');
      const [result] = await db.query(`UPDATE questions SET deleted_at = NOW() WHERE id IN (${placeholders2}) AND deleted_at IS NULL`, ownIds);
      res.json({
        code: 200,
        message: `成功移入回收站 ${result.affectedRows} 道题目` + (skipped > 0 ? `，${skipped} 道无权限跳过` : '')
      });
    }
  } catch (err) {
    res.status(500).json({ code: 500, message: err.message });
  }
});

// GET /api/questions/trash - 获取回收站列表
router.get('/trash', authMiddleware, async (req, res) => {
  try {
    const isAdmin = req.user.role === 'admin';
    let sql, params;

    if (isAdmin) {
      sql = `SELECT q.*, u.nickname as creator_name, m.name as module_name,
             DATEDIFF(DATE_ADD(q.deleted_at, INTERVAL 10 DAY), NOW()) as days_remaining
             FROM questions q
             LEFT JOIN users u ON q.created_by = u.id
             LEFT JOIN modules m ON q.module_id = m.id
             WHERE q.deleted_at IS NOT NULL
             ORDER BY q.deleted_at DESC`;
      params = [];
    } else {
      sql = `SELECT q.*, u.nickname as creator_name, m.name as module_name,
             DATEDIFF(DATE_ADD(q.deleted_at, INTERVAL 10 DAY), NOW()) as days_remaining
             FROM questions q
             LEFT JOIN users u ON q.created_by = u.id
             LEFT JOIN modules m ON q.module_id = m.id
             WHERE q.deleted_at IS NOT NULL AND q.user_id = ?
             ORDER BY q.deleted_at DESC`;
      params = [req.user.id];
    }

    const [rows] = await db.query(sql, params);
    res.json({ code: 200, data: rows });
  } catch (err) {
    res.status(500).json({ code: 500, message: err.message });
  }
});

// POST /api/questions/trash/restore - 恢复回收站题目
router.post('/trash/restore', authMiddleware, async (req, res) => {
  const { ids } = req.body;
  if (!ids || !Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ code: 400, message: '请提供要恢复的题目ID列表' });
  }

  try {
    const isAdmin = req.user.role === 'admin';

    if (isAdmin) {
      const placeholders = ids.map(() => '?').join(',');
      const [result] = await db.query(`UPDATE questions SET deleted_at = NULL WHERE id IN (${placeholders}) AND deleted_at IS NOT NULL`, ids);
      res.json({ code: 200, message: `成功恢复 ${result.affectedRows} 道题目` });
    } else {
      const placeholders = ids.map(() => '?').join(',');
      const [rows] = await db.query(
        `SELECT id, user_id FROM questions WHERE id IN (${placeholders}) AND deleted_at IS NOT NULL`, ids
      );
      const ownIds = rows.filter(q => q.user_id === req.user.id).map(q => q.id);
      const skipped = ids.length - ownIds.length;

      if (ownIds.length === 0) {
        return res.status(403).json({ code: 403, message: '没有权限恢复这些题目' });
      }

      const placeholders2 = ownIds.map(() => '?').join(',');
      const [result] = await db.query(`UPDATE questions SET deleted_at = NULL WHERE id IN (${placeholders2}) AND deleted_at IS NOT NULL`, ownIds);
      res.json({
        code: 200,
        message: `成功恢复 ${result.affectedRows} 道题目` + (skipped > 0 ? `，${skipped} 道无权限跳过` : '')
      });
    }
  } catch (err) {
    res.status(500).json({ code: 500, message: err.message });
  }
});

// DELETE /api/questions/trash/permanent - 彻底删除（从回收站永久删除）
router.delete('/trash/permanent', authMiddleware, async (req, res) => {
  const { ids } = req.body;
  if (!ids || !Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ code: 400, message: '请提供要彻底删除的题目ID列表' });
  }

  try {
    const isAdmin = req.user.role === 'admin';

    if (isAdmin) {
      const placeholders = ids.map(() => '?').join(',');
      const [result] = await db.query(`DELETE FROM questions WHERE id IN (${placeholders}) AND deleted_at IS NOT NULL`, ids);
      res.json({ code: 200, message: `已彻底删除 ${result.affectedRows} 道题目` });
    } else {
      const placeholders = ids.map(() => '?').join(',');
      const [rows] = await db.query(
        `SELECT id, user_id FROM questions WHERE id IN (${placeholders}) AND deleted_at IS NOT NULL`, ids
      );
      const ownIds = rows.filter(q => q.user_id === req.user.id).map(q => q.id);
      const skipped = ids.length - ownIds.length;

      if (ownIds.length === 0) {
        return res.status(403).json({ code: 403, message: '没有权限彻底删除这些题目' });
      }

      const placeholders2 = ownIds.map(() => '?').join(',');
      const [result] = await db.query(`DELETE FROM questions WHERE id IN (${placeholders2}) AND deleted_at IS NOT NULL`, ownIds);
      res.json({
        code: 200,
        message: `已彻底删除 ${result.affectedRows} 道题目` + (skipped > 0 ? `，${skipped} 道无权限跳过` : '')
      });
    }
  } catch (err) {
    res.status(500).json({ code: 500, message: err.message });
  }
});

// POST /api/questions/trash/clean - 自动清理超过10天的回收站数据
router.post('/trash/clean', authMiddleware, async (req, res) => {
  try {
    const isAdmin = req.user.role === 'admin';
    let result;

    if (isAdmin) {
      [result] = await db.query('DELETE FROM questions WHERE deleted_at IS NOT NULL AND deleted_at < DATE_SUB(NOW(), INTERVAL 10 DAY)');
    } else {
      [result] = await db.query('DELETE FROM questions WHERE deleted_at IS NOT NULL AND deleted_at < DATE_SUB(NOW(), INTERVAL 10 DAY) AND user_id = ?', [req.user.id]);
    }

    res.json({ code: 200, message: `已清理 ${result.affectedRows} 道过期题目` });
  } catch (err) {
    res.status(500).json({ code: 500, message: err.message });
  }
});

// PUT /api/questions/batch/move - 批量移动题目到指定模块
router.put('/batch/move', authMiddleware, async (req, res) => {
  const { ids, module_id } = req.body;
  if (!ids || !Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ code: 400, message: '请提供要移动的题目ID列表' });
  }
  if (!module_id) {
    return res.status(400).json({ code: 400, message: '请指定目标模块' });
  }

  try {
    const [moduleRows] = await db.query('SELECT id FROM modules WHERE id = ?', [module_id]);
    if (moduleRows.length === 0) {
      return res.status(400).json({ code: 400, message: '目标模块不存在' });
    }

    const isAdmin = req.user.role === 'admin';

    if (isAdmin) {
      const placeholders = ids.map(() => '?').join(',');
      const [result] = await db.query(
        `UPDATE questions SET module_id = ? WHERE id IN (${placeholders})`,
        [module_id, ...ids]
      );
      res.json({ code: 200, message: `成功移动 ${result.affectedRows} 道题目` });
    } else {
      const placeholders = ids.map(() => '?').join(',');
      const [rows] = await db.query(
        `SELECT id, user_id FROM questions WHERE id IN (${placeholders})`, ids
      );
      const ownIds = rows.filter(q => q.user_id === req.user.id).map(q => q.id);
      const skipped = ids.length - ownIds.length;

      if (ownIds.length === 0) {
        return res.status(403).json({ code: 403, message: '没有权限移动这些题目' });
      }

      const placeholders2 = ownIds.map(() => '?').join(',');
      const [result] = await db.query(
        `UPDATE questions SET module_id = ? WHERE id IN (${placeholders2})`,
        [module_id, ...ownIds]
      );
      res.json({
        code: 200,
        message: `成功移动 ${result.affectedRows} 道题目` + (skipped > 0 ? `，${skipped} 道无权限跳过` : '')
      });
    }
  } catch (err) {
    res.status(500).json({ code: 500, message: err.message });
  }
});

// DELETE /api/questions/:id - 软删除题目（移入回收站）
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const [rows] = await db.query('SELECT user_id, deleted_at FROM questions WHERE id = ?', [req.params.id]);
    if (rows.length === 0) {
      return res.status(404).json({ code: 404, message: '题目不存在' });
    }

    const question = rows[0];
    const isAdmin = req.user.role === 'admin';
    const isOwner = question.user_id === req.user.id;

    if (!isAdmin && !isOwner) {
      return res.status(403).json({ code: 403, message: '只能删除自己创建的题目' });
    }

    await db.query('UPDATE questions SET deleted_at = NOW() WHERE id = ?', [req.params.id]);
    res.json({ code: 200, message: '已移入回收站，10天内可恢复' });
  } catch (err) {
    res.status(500).json({ code: 500, message: err.message });
  }
});

// PUT /api/questions/:id - 修改题目
router.put('/:id', authMiddleware, async (req, res) => {
  try {
    const [rows] = await db.query('SELECT user_id FROM questions WHERE id = ?', [req.params.id]);
    if (rows.length === 0) {
      return res.status(404).json({ code: 404, message: '题目不存在' });
    }

    const question = rows[0];
    const isAdmin = req.user.role === 'admin';
    const isOwner = question.user_id === req.user.id;

    if (!isAdmin && !isOwner) {
      return res.status(403).json({ code: 403, message: '只能修改自己创建的题目' });
    }

    const { type, content, options, answer } = req.body;
    await db.query(
      'UPDATE questions SET type = ?, content = ?, options = ?, answer = ? WHERE id = ?',
      [type, content, options || null, answer, req.params.id]
    );
    // 清除题目列表缓存
    safeDelPattern(`${CACHE_KEY_QUESTIONS_PREFIX}*`).catch(() => {});
    res.json({ code: 200, message: '修改成功' });
  } catch (err) {
    res.status(500).json({ code: 500, message: err.message });
  }
});

module.exports = router;
