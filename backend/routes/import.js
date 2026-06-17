const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const mammoth = require('mammoth');
let pdfParse;
try {
  pdfParse = require('pdf-parse');
} catch (e) {
  console.warn('[import] pdf-parse 模块加载失败，PDF解析功能将不可用:', e.message);
  pdfParse = null;
}
const OpenAI = require('openai');
const db = require('../database');
const { authMiddleware } = require('../middleware/auth');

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
    const allowed = ['.pdf', '.docx', '.txt'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (ext === '.doc') {
      cb(new Error('不支持旧版 .doc 格式，请将文件另存为 .docx 格式后重新上传'));
    } else if (allowed.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('不支持的文件格式，仅支持 PDF、Word(.docx)、TXT'));
    }
  },
  limits: { fileSize: 20 * 1024 * 1024 } // 20MB
});

// 初始化 OpenAI 客户端
function getOpenAIClient(apiKey, baseURL) {
  return new OpenAI({
    apiKey: apiKey,
    baseURL: baseURL || process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1'
  });
}

// 从文件中提取文本
async function extractText(filePath, originalName) {
  const ext = path.extname(originalName).toLowerCase();

  if (ext === '.txt') {
    return fs.readFileSync(filePath, 'utf-8');
  }

  if (ext === '.docx' || ext === '.doc') {
    const result = await mammoth.extractRawText({ path: filePath });
    return result.value;
  }

  if (ext === '.pdf') {
    if (!pdfParse) {
      throw new Error('PDF解析模块未加载，请联系管理员检查服务器环境');
    }
    const dataBuffer = fs.readFileSync(filePath);
    const data = await pdfParse(dataBuffer);
    return data.text;
  }

  throw new Error('不支持的文件格式');
}

// 使用 OpenAI 从文本中生成题目
async function generateQuestions(text, options = {}) {
  const {
    apiKey,
    baseURL,
    count = 10,
    types = ['choice', 'essay'],
    model = 'gpt-3.5-turbo'
  } = options;

  if (!apiKey) {
    throw new Error('请提供 OpenAI API Key');
  }

  // 截取文本（避免超出 token 限制）
  const maxChars = 8000;
  const truncatedText = text.length > maxChars ? text.substring(0, maxChars) + '...' : text;

  const prompt = `请阅读以下文档内容，根据文档内容生成题目。

要求：
1. 只返回标准JSON数组格式，不要任何其他文字
2. 格式严格如下：
[{"question": "题目内容", "answer": "答案内容"}]
3. 题目类型：全部为简答题
4. 覆盖所有核心知识点和关键细节，不得遗漏重要内容，一道题都不要少
5. 编号重新排序
6. 答案要求：
   - 答案必须完全来自文档原文，不得添加文档外的内容

材料：
${truncatedText}

只返回JSON数组。`;

  const openai = getOpenAIClient(apiKey, baseURL);
  const completion = await openai.chat.completions.create({
    model: model,
    messages: [
      { role: 'system', content: '你是出题助手。只返回JSON数组，不要任何多余文字。题目内容要简洁精炼。' },
      { role: 'user', content: prompt }
    ],
    temperature: 0.5,
    max_tokens: 4000
  });

  const content = completion.choices[0].message.content.trim();

  // 尝试解析JSON
  let questions;
  try {
    // 处理可能的 markdown 代码块包裹
    const jsonStr = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    questions = JSON.parse(jsonStr);
  } catch (e) {
    throw new Error('AI返回的内容无法解析为题目格式，请重试');
  }

  // 验证和规范化题目，清理冗余内容
  return questions.map(q => {
    let content = (q.question || q.content || '').trim();
    // 移除常见冗余前缀
    content = content.replace(/^(题目|问题|题)[：:]\s*/i, '');
    content = content.replace(/^\d+[.、)\]]\s*/, '');
    
    let answer = (q.answer || '').trim();
    // 简答题答案也清理前缀
    answer = answer.replace(/^(答案|参考答案|答)[：:]\s*/i, '');

    return {
      type: 'essay',
      content: content,
      options: null,
      answer: answer
    };
  }).filter(q => q.content && q.answer);
}

// POST /api/questions/import - 上传文档并AI生成题目
router.post('/import', authMiddleware, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ code: 400, message: '请上传文件' });
    }

    const { module_id, api_key, base_url, count = 10, types, model } = req.body;
    if (!module_id) {
      return res.status(400).json({ code: 400, message: '请选择模块' });
    }
    if (!api_key) {
      return res.status(400).json({ code: 400, message: '请提供 OpenAI API Key' });
    }

    // 提取文本
    const text = await extractText(req.file.path, req.file.originalname);
    if (!text || text.trim().length < 50) {
      return res.status(400).json({ code: 400, message: '文档内容过少，无法生成题目' });
    }

    // 解析题型
    let questionTypes = ['choice', 'essay'];
    if (types) {
      try {
        questionTypes = typeof types === 'string' ? JSON.parse(types) : types;
      } catch (_) {}
    }

    // AI生成题目
    const questions = await generateQuestions(text, {
      apiKey: api_key,
      baseURL: base_url,
      count: Math.min(parseInt(count), 30),
      types: questionTypes,
      model: model || 'gpt-3.5-turbo'
    });

    if (questions.length === 0) {
      return res.status(400).json({ code: 400, message: '未能从文档中生成有效题目，请检查文档内容' });
    }

    // 返回生成的题目（预览，不直接入库）
    res.json({
      code: 200,
      message: `成功从文档中识别出 ${questions.length} 道题目`,
      data: {
        filename: req.file.originalname,
        text_length: text.length,
        questions: questions
      }
    });
  } catch (err) {
    console.error('文档导入失败:', err);
    res.status(500).json({ code: 500, message: '文档导入失败: ' + err.message });
  }
});

// POST /api/questions/batch-save - 批量保存AI生成的题目
// 管理员保存为官方题目（user_id=NULL），普通用户保存为个人题目（user_id=当前用户）
router.post('/batch-save', authMiddleware, async (req, res) => {
  try {
    const { module_id, questions } = req.body;
    if (!module_id || !Array.isArray(questions) || questions.length === 0) {
      return res.status(400).json({ code: 400, message: '参数错误' });
    }

    const isAdmin = req.user.role === 'admin';
    const userId = isAdmin ? null : req.user.id;

    let savedCount = 0;
    // 预先计算当前模块最大 sort_order
    const [[{ maxOrder }]] = await db.query(
      'SELECT COALESCE(MAX(sort_order), 0) as maxOrder FROM questions WHERE module_id = ? AND deleted_at IS NULL',
      [module_id]
    );
    let order = maxOrder;
    for (const q of questions) {
      if (!q.content || !q.answer) continue;
      order++;
      await db.query(
        'INSERT INTO questions (module_id, type, content, options, answer, sort_order, created_by, user_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [module_id, q.type || 'choice', q.content, q.options || null, q.answer, order, req.user.id, userId]
      );
      savedCount++;
    }

    res.json({
      code: 200,
      message: `成功保存 ${savedCount} 道题目`,
      data: { count: savedCount }
    });
  } catch (err) {
    console.error('批量保存题目失败:', err);
    res.status(500).json({ code: 500, message: '保存失败: ' + err.message });
  }
});

module.exports = router;
