const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('../database');
const { generateToken, authMiddleware } = require('../middleware/auth');
const { calculateCultivation } = require('../cultivation');
const { checkAccountLock, recordLoginFail, clearLoginFail, getFailInfo, MAX_FAIL_COUNT } = require('../middleware/security');

// 头像上传配置
const avatarDir = path.join(__dirname, '..', 'uploads', 'avatars');
if (!fs.existsSync(avatarDir)) {
  fs.mkdirSync(avatarDir, { recursive: true });
}
const avatarStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, avatarDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || '.jpg';
    cb(null, `avatar_${req.user.id}_${Date.now()}${ext}`);
  }
});
const uploadAvatar = multer({
  storage: avatarStorage,
  limits: { fileSize: 2 * 1024 * 1024 }, // 2MB
  fileFilter: (req, file, cb) => {
    const allowed = ['.jpg', '.jpeg', '.png', '.gif', '.webp'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('仅支持 jpg/png/gif/webp 格式'));
    }
  }
});

// 判断是手机号还是邮箱
function detectAccountType(account) {
  // 手机号：纯数字，11位
  if (/^\d{11}$/.test(account)) return 'phone';
  // 邮箱：包含@符号
  if (/@/.test(account)) return 'email';
  return null;
}

// POST /api/auth/register - 用户注册（支持手机号或邮箱）
router.post('/register', async (req, res) => {
  try {
    const { account, password, nickname } = req.body;
    if (!account || !password) {
      return res.status(400).json({ code: 400, message: '账号和密码不能为空' });
    }

    const type = detectAccountType(account);
    if (!type) {
      return res.status(400).json({ code: 400, message: '请输入有效的手机号（11位数字）或邮箱地址' });
    }

    if (password.length < 6 || password.length > 50) {
      return res.status(400).json({ code: 400, message: '密码长度需在6-50个字符之间' });
    }

    // 检查账号是否已注册（手机号或邮箱唯一）
    let existing;
    if (type === 'phone') {
      [existing] = await db.query('SELECT id FROM users WHERE phone = ?', [account]);
    } else {
      [existing] = await db.query('SELECT id FROM users WHERE email = ?', [account]);
    }
    if (existing.length > 0) {
      return res.status(409).json({ code: 409, message: '该账号已注册，请直接登录' });
    }

    // 加密密码
    const hashedPassword = await bcrypt.hash(password, 10);
    const displayName = nickname || account;

    let result;
    if (type === 'phone') {
      [result] = await db.query(
        'INSERT INTO users (phone, password, nickname) VALUES (?, ?, ?)',
        [account, hashedPassword, displayName]
      );
    } else {
      [result] = await db.query(
        'INSERT INTO users (email, password, nickname) VALUES (?, ?, ?)',
        [account, hashedPassword, displayName]
      );
    }

    const token = generateToken({ id: result.insertId, account, nickname: displayName, role: 'user' });
    const cultivation = calculateCultivation(0)
    res.json({
      code: 200,
      message: '注册成功',
      data: { id: result.insertId, account, nickname: displayName, role: 'user', token, cultivation }
    });
  } catch (err) {
    console.error('注册失败:', err);
    res.status(500).json({ code: 500, message: '注册失败: ' + err.message });
  }
});

// POST /api/auth/login - 用户登录（支持手机号或邮箱，含限流保护）
router.post('/login', checkAccountLock, async (req, res) => {
  try {
    const { account, password } = req.body;
    if (!account || !password) {
      return res.status(400).json({ code: 400, message: '账号和密码不能为空' });
    }

    const type = detectAccountType(account);
    if (!type) {
      return res.status(400).json({ code: 400, message: '请输入有效的手机号（11位数字）或邮箱地址' });
    }

    const ip = req.ip || req.connection.remoteAddress || 'unknown';

    // 根据类型查询用户
    let rows;
    if (type === 'phone') {
      [rows] = await db.query('SELECT * FROM users WHERE phone = ?', [account]);
    } else {
      [rows] = await db.query('SELECT * FROM users WHERE email = ?', [account]);
    }

    if (rows.length === 0) {
      recordLoginFail(ip, account);
      return res.status(401).json({ code: 401, message: '账号或密码错误' });
    }

    const user = rows[0];

    // 检查账号状态
    if (user.status === 'disabled') {
      return res.status(403).json({ code: 403, message: '账号已被禁用，请联系管理员' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      const failInfo = recordLoginFail(ip, account);
      const remaining = MAX_FAIL_COUNT - failInfo.count;
      if (remaining > 0 && remaining <= 3) {
        return res.status(401).json({
          code: 401,
          message: `账号或密码错误，还剩 ${remaining} 次机会将被锁定`
        });
      }
      if (failInfo.lockedUntil) {
        return res.status(429).json({
          code: 429,
          message: `连续错误次数过多，账号已锁定15分钟`
        });
      }
      return res.status(401).json({ code: 401, message: '账号或密码错误' });
    }

    // 登录成功，清除失败记录
    clearLoginFail(ip, account);

    // 更新最后登录时间
    await db.query('UPDATE users SET last_login = NOW() WHERE id = ?', [user.id]);

    const token = generateToken({ id: user.id, account, nickname: user.nickname, role: user.role });
    const cultivation = calculateCultivation(user.questions_answered || 0)
    res.json({
      code: 200,
      message: '登录成功',
      data: {
        id: user.id,
        account,
        nickname: user.nickname,
        role: user.role,
        token,
        cultivation
      }
    });
  } catch (err) {
    console.error('登录失败:', err);
    res.status(500).json({ code: 500, message: '登录失败: ' + err.message });
  }
});

// GET /api/auth/profile - 获取当前用户信息
router.get('/profile', authMiddleware, async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT id, phone, email, nickname, avatar, role, status, study_time, questions_answered, created_at, last_login, cultivation_level, cultivation_title FROM users WHERE id = ?',
      [req.user.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ code: 404, message: '用户不存在' });
    }
    const user = rows[0]
    const cultivation = calculateCultivation(user.questions_answered || 0)
    res.json({ code: 200, data: { ...user, cultivation } });
  } catch (err) {
    console.error('获取用户信息失败:', err);
    res.status(500).json({ code: 500, message: '获取用户信息失败: ' + err.message });
  }
});

// PUT /api/auth/profile - 更新个人资料（昵称、头像）
router.put('/profile', authMiddleware, async (req, res) => {
  try {
    const { nickname, avatar } = req.body;
    const updates = [];
    const params = [];

    if (nickname !== undefined) {
      if (!nickname || !nickname.trim()) {
        return res.status(400).json({ code: 400, message: '昵称不能为空' });
      }
      if (nickname.trim().length > 50) {
        return res.status(400).json({ code: 400, message: '昵称不能超过50个字符' });
      }
      updates.push('nickname = ?');
      params.push(nickname.trim());
    }

    if (avatar !== undefined) {
      // 如果传的是 base64 数据（data:image/...），拒绝并提示使用上传接口
      if (typeof avatar === 'string' && avatar.startsWith('data:image')) {
        return res.status(400).json({ code: 400, message: '请使用头像上传接口上传图片文件' });
      }
      updates.push('avatar = ?');
      params.push(avatar || null);
    }

    if (updates.length === 0) {
      return res.status(400).json({ code: 400, message: '没有需要更新的字段' });
    }

    params.push(req.user.id);
    await db.query(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`, params);

    // 返回更新后的用户信息
    const [rows] = await db.query(
      'SELECT id, phone, email, nickname, avatar, role, study_time, questions_answered FROM users WHERE id = ?',
      [req.user.id]
    );
    const cultivation = calculateCultivation(rows[0].questions_answered || 0)
    res.json({ code: 200, message: '更新成功', data: { ...rows[0], cultivation } });
  } catch (err) {
    console.error('更新个人资料失败:', err);
    res.status(500).json({ code: 500, message: '更新失败: ' + err.message });
  }
});

// POST /api/auth/avatar - 上传头像文件
router.post('/avatar', authMiddleware, (req, res, next) => {
  uploadAvatar.single('avatar')(req, res, (err) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return res.status(400).json({ code: 400, message: '头像文件不能超过2MB' });
        }
        return res.status(400).json({ code: 400, message: err.message });
      }
      return res.status(400).json({ code: 400, message: err.message });
    }
    next();
  });
}, async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ code: 400, message: '请选择头像文件' });
    }

    // 删除旧头像文件（如果不是默认头像且是文件路径）
    const [oldUser] = await db.query('SELECT avatar FROM users WHERE id = ?', [req.user.id]);
    if (oldUser.length > 0 && oldUser[0].avatar) {
      const oldAvatar = oldUser[0].avatar;
      // 如果旧头像是以 /uploads/avatars/ 开头的文件路径，删除旧文件
      if (oldAvatar.startsWith('/uploads/avatars/')) {
        const oldPath = path.join(__dirname, '..', oldAvatar);
        if (fs.existsSync(oldPath)) {
          fs.unlinkSync(oldPath);
        }
      }
    }

    // 头像访问路径
    const avatarUrl = '/uploads/avatars/' + req.file.filename;

    await db.query('UPDATE users SET avatar = ? WHERE id = ?', [avatarUrl, req.user.id]);

    const [rows] = await db.query(
      'SELECT id, phone, email, nickname, avatar, role, study_time, questions_answered FROM users WHERE id = ?',
      [req.user.id]
    );
    const cultivation = calculateCultivation(rows[0].questions_answered || 0)
    res.json({ code: 200, message: '头像上传成功', data: { ...rows[0], cultivation } });
  } catch (err) {
    console.error('上传头像失败:', err);
    res.status(500).json({ code: 500, message: '上传失败: ' + err.message });
  }
});

// PUT /api/auth/password - 修改密码
router.put('/password', authMiddleware, async (req, res) => {
  try {
    const { oldPassword, newPassword } = req.body;
    if (!oldPassword || !newPassword) {
      return res.status(400).json({ code: 400, message: '请填写原密码和新密码' });
    }
    if (newPassword.length < 6 || newPassword.length > 50) {
      return res.status(400).json({ code: 400, message: '新密码长度需在6-50个字符之间' });
    }

    const [rows] = await db.query('SELECT password FROM users WHERE id = ?', [req.user.id]);
    if (rows.length === 0) {
      return res.status(404).json({ code: 404, message: '用户不存在' });
    }

    const isMatch = await bcrypt.compare(oldPassword, rows[0].password);
    if (!isMatch) {
      return res.status(400).json({ code: 400, message: '原密码错误' });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await db.query('UPDATE users SET password = ? WHERE id = ?', [hashedPassword, req.user.id]);
    res.json({ code: 200, message: '密码修改成功' });
  } catch (err) {
    console.error('修改密码失败:', err);
    res.status(500).json({ code: 500, message: '修改失败: ' + err.message });
  }
});

// 简单加密/解密 API Key（使用 Node.js crypto）
const crypto = require('crypto');
const ENCRYPT_KEY = process.env.JWT_SECRET || 'shuati_jwt_secret_2024';
const ALGORITHM = 'aes-256-cbc';

function encrypt(text) {
  if (!text) return null;
  const key = crypto.scryptSync(ENCRYPT_KEY, 'salt', 32);
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  return iv.toString('hex') + ':' + encrypted;
}

function decrypt(encryptedText) {
  if (!encryptedText) return null;
  try {
    const key = crypto.scryptSync(ENCRYPT_KEY, 'salt', 32);
    const parts = encryptedText.split(':');
    const iv = Buffer.from(parts[0], 'hex');
    const encrypted = parts[1];
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  } catch {
    return null;
  }
}

// GET /api/auth/ai-config - 获取用户的 AI 配置
router.get('/ai-config', authMiddleware, async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT ai_api_key, ai_provider, ai_base_url, ai_model FROM users WHERE id = ?',
      [req.user.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ code: 404, message: '用户不存在' });
    }
    const config = rows[0];
    // 解密 API Key，只返回前8位+后4位
    let maskedKey = '';
    if (config.ai_api_key) {
      const decrypted = decrypt(config.ai_api_key);
      if (decrypted && decrypted.length > 12) {
        maskedKey = decrypted.substring(0, 8) + '****' + decrypted.substring(decrypted.length - 4);
      } else {
        maskedKey = '********';
      }
    }
    res.json({
      code: 200,
      data: {
        hasKey: !!config.ai_api_key,
        maskedKey,
        provider: config.ai_provider,
        baseUrl: config.ai_base_url,
        model: config.ai_model
      }
    });
  } catch (err) {
    console.error('获取AI配置失败:', err);
    res.status(500).json({ code: 500, message: '获取失败: ' + err.message });
  }
});

// PUT /api/auth/ai-config - 保存用户的 AI 配置
router.put('/ai-config', authMiddleware, async (req, res) => {
  try {
    const { apiKey, provider, baseUrl, model } = req.body;
    const encryptedKey = apiKey ? encrypt(apiKey) : null;

    await db.query(
      'UPDATE users SET ai_api_key = ?, ai_provider = ?, ai_base_url = ?, ai_model = ? WHERE id = ?',
      [encryptedKey, provider || null, baseUrl || null, model || null, req.user.id]
    );
    res.json({ code: 200, message: 'AI配置保存成功' });
  } catch (err) {
    console.error('保存AI配置失败:', err);
    res.status(500).json({ code: 500, message: '保存失败: ' + err.message });
  }
});

// GET /api/auth/ai-key - 获取解密后的完整 API Key（仅内部导入使用）
router.get('/ai-key', authMiddleware, async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT ai_api_key FROM users WHERE id = ?',
      [req.user.id]
    );
    if (rows.length === 0 || !rows[0].ai_api_key) {
      return res.json({ code: 200, data: { apiKey: '' } });
    }
    const decrypted = decrypt(rows[0].ai_api_key);
    res.json({ code: 200, data: { apiKey: decrypted || '' } });
  } catch (err) {
    res.status(500).json({ code: 500, message: '获取失败' });
  }
});

module.exports = router;
