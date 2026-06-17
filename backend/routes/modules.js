const express = require('express');
const router = express.Router();
const db = require('../database');
const { safeGet, safeSet, safeDel } = require('../redis');
const { authMiddleware, optionalAuth } = require('../middleware/auth');
const { adminMiddleware } = require('../middleware/admin');

// 缓存键前缀
const CACHE_KEY_MODULES = 'modules:official';

// GET /api/modules - 获取模块列表
// scope=official（默认）: 官方公共模块（user_id IS NULL）
// scope=mine: 当前用户个人私有模块
// scope=all: 所有模块（仅管理员）
router.get('/', optionalAuth, async (req, res) => {
  try {
    const { scope = 'official' } = req.query;
    const userId = req.user ? req.user.id : null;
    const isAdmin = req.user && req.user.role === 'admin';

    // 只有官方公共模块列表适合缓存（数据不变、所有人共享）
    if (scope === 'official') {
      const cached = await safeGet(CACHE_KEY_MODULES);
      if (cached) {
        return res.json(JSON.parse(cached));
      }
    }

    let sql, params = [];

    if (scope === 'all') {
      // 全部模块（管理员）：JOIN users 返回模块所有者信息
      sql = 'SELECT m.*, u.nickname as owner_name, (SELECT COUNT(*) FROM questions WHERE module_id = m.id AND deleted_at IS NULL) as question_count FROM modules m LEFT JOIN users u ON m.user_id = u.id WHERE 1=1';
      if (!isAdmin) {
        return res.status(403).json({ code: 403, message: '权限不足' });
      }
    } else {
      sql = 'SELECT m.*, (SELECT COUNT(*) FROM questions WHERE module_id = m.id AND deleted_at IS NULL) as question_count FROM modules m WHERE 1=1';
      if (scope === 'mine') {
        // 个人模块：必须登录，只返回自己的
        if (!userId) {
          return res.status(401).json({ code: 401, message: '请先登录' });
        }
        sql += ' AND m.user_id = ?';
        params.push(userId);
      } else {
        // 官方公共模块（默认）
        sql += ' AND m.user_id IS NULL';
      }
    }

    sql += ' ORDER BY m.group_name, m.id ASC';
    const [rows] = await db.query(sql, params);

    // 缓存官方模块列表（TTL: 1小时）
    if (scope === 'official') {
      await safeSet(CACHE_KEY_MODULES, JSON.stringify({ code: 200, data: rows }), 3600);
    }

    res.json({ code: 200, data: rows });
  } catch (err) {
    res.status(500).json({ code: 500, message: err.message });
  }
});

// 清除模块列表缓存（在增删改操作后调用）
async function clearModulesCache() {
  await safeDel(CACHE_KEY_MODULES);
}

// POST /api/modules - 新增模块
// 管理员可以创建官方模块（不传 user_id 或显式传 null）
// 普通用户创建个人私有模块（自动绑定 user_id）
router.post('/', authMiddleware, async (req, res) => {
  const { name, description } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ code: 400, message: '模块名称不能为空' });
  }

  try {
    const isAdmin = req.user.role === 'admin';
    // 管理员创建官方模块（user_id=NULL），普通用户创建个人模块
    const userId = isAdmin ? null : req.user.id;

    const [result] = await db.query(
      'INSERT INTO modules (name, description, user_id) VALUES (?, ?, ?)',
      [name.trim(), description || null, userId]
    );
    await clearModulesCache();
    res.json({ code: 200, message: '添加成功', id: result.insertId });
  } catch (err) {
    res.status(500).json({ code: 500, message: err.message });
  }
});

// PUT /api/modules/:id - 修改模块
// 管理员可修改所有模块
// 普通用户只能修改自己创建的个人模块
router.put('/:id', authMiddleware, async (req, res) => {
  const { name, description } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ code: 400, message: '模块名称不能为空' });
  }

  try {
    const [rows] = await db.query('SELECT * FROM modules WHERE id = ?', [req.params.id]);
    if (rows.length === 0) {
      return res.status(404).json({ code: 404, message: '模块不存在' });
    }

    const module = rows[0];
    const isAdmin = req.user.role === 'admin';
    const isOwner = module.user_id === req.user.id;

    // 普通用户不能修改官方模块，只能修改自己的
    if (!isAdmin && !isOwner) {
      return res.status(403).json({ code: 403, message: '只能修改自己创建的模块' });
    }

    await db.query(
      'UPDATE modules SET name = ?, description = ? WHERE id = ?',
      [name.trim(), description || null, req.params.id]
    );
    await clearModulesCache();
    res.json({ code: 200, message: '修改成功' });
  } catch (err) {
    res.status(500).json({ code: 500, message: err.message });
  }
});

// DELETE /api/modules/:id - 删除模块（会级联删除关联题目）
// 管理员可删除所有模块
// 普通用户只能删除自己创建的个人模块
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM modules WHERE id = ?', [req.params.id]);
    if (rows.length === 0) {
      return res.status(404).json({ code: 404, message: '模块不存在' });
    }

    const module = rows[0];
    const isAdmin = req.user.role === 'admin';
    const isOwner = module.user_id === req.user.id;

    // 普通用户不能删除官方模块，只能删除自己的
    if (!isAdmin && !isOwner) {
      return res.status(403).json({ code: 403, message: '只能删除自己创建的模块' });
    }

    // 统计关联题目数
    const [[{ count }]] = await db.query(
      'SELECT COUNT(*) as count FROM questions WHERE module_id = ?', [req.params.id]
    );
    await db.query('DELETE FROM modules WHERE id = ?', [req.params.id]);
    const msg = count > 0
      ? `删除成功，同时删除了 ${count} 道关联题目`
      : '删除成功';
    await clearModulesCache();
    res.json({ code: 200, message: msg });
  } catch (err) {
    res.status(500).json({ code: 500, message: err.message });
  }
});

module.exports = router;
