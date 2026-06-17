const express = require('express');
const router = express.Router();
const db = require('../database');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const iconv = require('iconv-lite');
const mammoth = require('mammoth');
const { authMiddleware } = require('../middleware/auth');
const { adminMiddleware } = require('../middleware/admin');

// 配置文件上传
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, '../uploads/reference');
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    const allowed = ['.pdf', '.doc', '.docx', '.png', '.jpg', '.jpeg', '.gif', '.txt', '.xls', '.xlsx', '.ppt', '.pptx'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('不支持的文件格式，仅支持PDF、Word、Excel、PPT、图片、文本文件'));
    }
  },
  limits: { fileSize: 50 * 1024 * 1024 } // 50MB
});

// POST /api/reference/upload - 上传文件（仅管理员）
router.post('/upload', authMiddleware, adminMiddleware, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ code: 400, message: '请选择文件' });
    }

    const { description } = req.body;

    // 修复中文文件名乱码：multer 在 Windows 下使用 latin1 编码，需转为 UTF-8
    const originalName = iconv.decode(Buffer.from(req.file.originalname, 'latin1'), 'utf8');

    const filePath = '/uploads/reference/' + req.file.filename;

    const [result] = await db.query(
      'INSERT INTO reference_files (user_id, original_name, stored_name, file_path, file_size, mime_type, description) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [req.user.id, originalName, req.file.filename, filePath, req.file.size, req.file.mimetype, description || '']
    );

    res.json({
      code: 200,
      message: '上传成功',
      data: {
        id: result.insertId,
        original_name: originalName,
        file_path: filePath,
        file_size: req.file.size
      }
    });
  } catch (err) {
    console.error('上传文件失败:', err);
    res.status(500).json({ code: 500, message: '上传失败: ' + err.message });
  }
});

// GET /api/reference - 获取文件列表（所有人可查看）
router.get('/', authMiddleware, async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT rf.*, u.nickname as uploader_name
       FROM reference_files rf
       LEFT JOIN users u ON rf.user_id = u.id
       ORDER BY rf.created_at DESC`
    );

    res.json({ code: 200, data: rows });
  } catch (err) {
    console.error('获取文件列表失败:', err);
    res.status(500).json({ code: 500, message: '获取失败: ' + err.message });
  }
});

// DELETE /api/reference/:id - 删除文件（仅管理员）
router.delete('/:id', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM reference_files WHERE id = ?', [req.params.id]);
    if (rows.length === 0) {
      return res.status(404).json({ code: 404, message: '文件不存在' });
    }

    const file = rows[0];
    const isAdmin = req.user.role === 'admin';
    const isOwner = file.user_id === req.user.id;

    if (!isAdmin && !isOwner) {
      return res.status(403).json({ code: 403, message: '只能删除自己的文件' });
    }

    // 删除物理文件
    const filePath = path.join(__dirname, '..', file.file_path);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    await db.query('DELETE FROM reference_files WHERE id = ?', [req.params.id]);
    res.json({ code: 200, message: '已删除' });
  } catch (err) {
    console.error('删除文件失败:', err);
    res.status(500).json({ code: 500, message: '删除失败: ' + err.message });
  }
});

// GET /api/reference/preview/:id - 在线预览文件内容
router.get('/preview/:id', authMiddleware, async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM reference_files WHERE id = ?', [req.params.id]);
    if (rows.length === 0) {
      return res.status(404).json({ code: 404, message: '文件不存在' });
    }

    const file = rows[0];
    const filePath = path.join(__dirname, '..', file.file_path);
    
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ code: 404, message: '文件不存在' });
    }

    const ext = path.extname(file.original_name || file.stored_name).toLowerCase();

    // .docx 文件使用 mammoth 转为 HTML
    if (ext === '.docx') {
      const result = await mammoth.convertToHtml({ path: filePath });
      res.json({
        code: 200,
        data: {
          type: 'html',
          content: result.value,
          original_name: file.original_name
        }
      });
      return;
    }

    // .txt 文件直接读取文本
    if (ext === '.txt') {
      const content = fs.readFileSync(filePath, 'utf-8');
      res.json({
        code: 200,
        data: {
          type: 'text',
          content: content,
          original_name: file.original_name
        }
      });
      return;
    }

    // .doc 旧格式无法直接转换，返回文件URL让前端下载
    if (ext === '.doc') {
      res.json({
        code: 200,
        data: {
          type: 'download',
          message: '旧版 Word 格式 (.doc) 不支持在线预览，请下载后查看',
          file_path: file.file_path,
          original_name: file.original_name
        }
      });
      return;
    }

    // PDF/图片等直接返回文件路径
    res.json({
      code: 200,
      data: {
        type: 'file',
        file_path: file.file_path,
        original_name: file.original_name,
        mime_type: file.mime_type
      }
    });
  } catch (err) {
    console.error('预览文件失败:', err);
    res.status(500).json({ code: 500, message: '预览失败: ' + err.message });
  }
});

module.exports = router;
