const express = require('express');
const router = express.Router();
const db = require('../database');
const { authMiddleware, optionalAuth } = require('../middleware/auth');
const { calculateCultivation } = require('../cultivation');

// 脱敏手机号：138****1234
function maskPhone(phone) {
  if (!phone) return '';
  const s = String(phone);
  if (/^\d{11}$/.test(s)) {
    return s.slice(0, 3) + '****' + s.slice(7);
  }
  return s;
}

// 将相对路径的头像转为完整URL
function fullAvatarUrl(avatar) {
  if (!avatar) return '';
  if (avatar.startsWith('http://') || avatar.startsWith('https://')) return avatar;
  // 后端静态文件在 /uploads 路径下，Vite 代理 /uploads -> 后端
  // Flutter 直接访问后端 /uploads
  return avatar;
}

// POST /api/feedback - 发布留言（所有人可见）
router.post('/', authMiddleware, async (req, res) => {
  try {
    const { content } = req.body;
    if (!content || !content.trim()) {
      return res.status(400).json({ code: 400, message: '请输入留言内容' });
    }

    await db.query(
      'INSERT INTO feedback (user_id, nickname, type, title, content, contact) VALUES (?, ?, ?, ?, ?, ?)',
      [req.user.id, req.user.nickname || '', '留言', '留言', content.trim(), '']
    );

    res.json({ code: 200, message: '留言已发布！' });
  } catch (err) {
    console.error('发布留言失败:', err);
    res.status(500).json({ code: 500, message: '发布失败: ' + err.message });
  }
});

// GET /api/feedback - 获取留言列表（所有人可见，含回复，置顶优先）
router.get('/', optionalAuth, async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT f.id, f.user_id, f.nickname, f.content, f.created_at, f.is_pinned,
              u.nickname as user_nickname, u.avatar as user_avatar,
              u.questions_answered as user_questions_answered
       FROM feedback f
       LEFT JOIN users u ON f.user_id = u.id
       ORDER BY f.is_pinned DESC, f.created_at DESC
       LIMIT 200`
    );

    // 为每条留言获取回复（含嵌套回复信息）
    const feedbackIds = rows.map(r => r.id);
    const repliesMap = {};
    if (feedbackIds.length > 0) {
      const placeholders = feedbackIds.map(() => '?').join(',');
      const [replies] = await db.query(
        `SELECT r.*, u.nickname as replier_nickname, u.avatar as replier_avatar,
                u.questions_answered as replier_questions_answered
         FROM feedback_replies r
         LEFT JOIN users u ON r.user_id = u.id
         WHERE r.feedback_id IN (${placeholders})
         ORDER BY r.created_at ASC`,
        feedbackIds
      );
      replies.forEach(r => {
        if (!repliesMap[r.feedback_id]) repliesMap[r.feedback_id] = [];
        const cultivation = calculateCultivation(r.replier_questions_answered || 0)
        repliesMap[r.feedback_id].push({
          id: r.id,
          user_id: r.user_id,
          nickname: maskPhone(r.replier_nickname || r.nickname) || '未知用户',
          avatar: fullAvatarUrl(r.replier_avatar),
          cultivation,
          content: r.content,
          created_at: r.created_at,
          parent_reply_id: r.parent_reply_id || null,
          parent_user_id: r.parent_user_id || null,
          parent_nickname: r.parent_nickname || ''
        });
      });
    }

    const list = rows.map(r => {
      const cultivation = calculateCultivation(r.user_questions_answered || 0)
      return {
        id: r.id,
        user_id: r.user_id,
        nickname: maskPhone(r.user_nickname || r.nickname) || '未知用户',
        avatar: fullAvatarUrl(r.user_avatar),
        cultivation,
        content: r.content,
        created_at: r.created_at,
        is_pinned: !!r.is_pinned,
        replies: repliesMap[r.id] || []
      }
    });

    res.json({ code: 200, data: list });
  } catch (err) {
    console.error('获取留言失败:', err);
    res.status(500).json({ code: 500, message: '获取失败: ' + err.message });
  }
});

// POST /api/feedback/:id/reply - 回复留言（支持嵌套回复）
router.post('/:id/reply', authMiddleware, async (req, res) => {
  try {
    const { content, parent_reply_id } = req.body;
    if (!content || !content.trim()) {
      return res.status(400).json({ code: 400, message: '请输入回复内容' });
    }

    // 检查留言是否存在
    const [rows] = await db.query('SELECT id FROM feedback WHERE id = ?', [req.params.id]);
    if (rows.length === 0) {
      return res.status(404).json({ code: 404, message: '留言不存在' });
    }

    let parentUserId = null;
    let parentNickname = '';

    // 如果是回复某条回复，获取被回复者的信息
    if (parent_reply_id) {
      const [parentReplies] = await db.query(
        `SELECT r.user_id, u.nickname as replier_nickname
         FROM feedback_replies r
         LEFT JOIN users u ON r.user_id = u.id
         WHERE r.id = ? AND r.feedback_id = ?`,
        [parent_reply_id, req.params.id]
      );
      if (parentReplies.length > 0) {
        parentUserId = parentReplies[0].user_id;
        parentNickname = parentReplies[0].replier_nickname || '';
      }
    }

    await db.query(
      'INSERT INTO feedback_replies (feedback_id, user_id, nickname, content, parent_reply_id, parent_user_id, parent_nickname) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [req.params.id, req.user.id, req.user.nickname || '', content.trim(), parent_reply_id || null, parentUserId, parentNickname]
    );

    res.json({ code: 200, message: '回复成功！' });
  } catch (err) {
    console.error('回复失败:', err);
    res.status(500).json({ code: 500, message: '回复失败: ' + err.message });
  }
});

// DELETE /api/feedback/:id - 删除留言（作者或管理员）
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const [rows] = await db.query('SELECT user_id FROM feedback WHERE id = ?', [req.params.id]);
    if (rows.length === 0) {
      return res.status(404).json({ code: 404, message: '留言不存在' });
    }

    const isAdmin = req.user.role === 'admin';
    const isOwner = rows[0].user_id === req.user.id;

    if (!isAdmin && !isOwner) {
      return res.status(403).json({ code: 403, message: '只能删除自己的留言' });
    }

    await db.query('DELETE FROM feedback WHERE id = ?', [req.params.id]);
    res.json({ code: 200, message: '已删除' });
  } catch (err) {
    res.status(500).json({ code: 500, message: '删除失败: ' + err.message });
  }
});

// DELETE /api/feedback/reply/:replyId - 删除回复（作者或管理员）
router.delete('/reply/:replyId', authMiddleware, async (req, res) => {
  try {
    const [rows] = await db.query('SELECT user_id FROM feedback_replies WHERE id = ?', [req.params.replyId]);
    if (rows.length === 0) {
      return res.status(404).json({ code: 404, message: '回复不存在' });
    }

    const isAdmin = req.user.role === 'admin';
    const isOwner = rows[0].user_id === req.user.id;

    if (!isAdmin && !isOwner) {
      return res.status(403).json({ code: 403, message: '只能删除自己的回复' });
    }

    await db.query('DELETE FROM feedback_replies WHERE id = ?', [req.params.replyId]);
    res.json({ code: 200, message: '回复已删除' });
  } catch (err) {
    res.status(500).json({ code: 500, message: '删除失败: ' + err.message });
  }
});

// PUT /api/feedback/:id/pin - 置顶/取消置顶留言（仅管理员）
router.put('/:id/pin', authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ code: 403, message: '仅管理员可操作' });
    }

    const { pinned } = req.body;
    const [rows] = await db.query('SELECT id FROM feedback WHERE id = ?', [req.params.id]);
    if (rows.length === 0) {
      return res.status(404).json({ code: 404, message: '留言不存在' });
    }

    await db.query('UPDATE feedback SET is_pinned = ? WHERE id = ?', [pinned ? 1 : 0, req.params.id]);
    res.json({ code: 200, message: pinned ? '已置顶' : '已取消置顶' });
  } catch (err) {
    console.error('置顶操作失败:', err);
    res.status(500).json({ code: 500, message: '操作失败: ' + err.message });
  }
});

module.exports = router;
